import CryptoJS from 'crypto-js'
import smCrypto from 'sm-crypto'

const { sm4 } = smCrypto

export const ENCRYPTION_ALGORITHM_OPTIONS = [
  { label: 'AES', value: 'AES' },
  { label: 'DES', value: 'DES' },
  { label: 'RC4', value: 'RC4' },
  { label: 'SM4', value: 'SM4' },
  { label: 'Rabbit', value: 'Rabbit' },
  { label: 'TripleDES（3DES）', value: 'TripleDES' },
]

const CRYPTO_JS_CIPHERS = {
  AES: CryptoJS.AES,
  DES: CryptoJS.DES,
  RC4: CryptoJS.RC4,
  Rabbit: CryptoJS.Rabbit,
  TripleDES: CryptoJS.TripleDES,
}

const normalizeBase64 = (value) => {
  const normalized = String(value ?? '').replace(/\s/g, '')
  if (!normalized || normalized.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(normalized)) {
    throw new Error('密文必须是完整的 Base64 字符串')
  }
  return normalized
}

const wordArrayToBytes = (wordArray) => {
  const bytes = new Uint8Array(wordArray.sigBytes)
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = (wordArray.words[index >>> 2] >>> (24 - (index % 4) * 8)) & 0xff
  }
  return bytes
}

const removePkcs7Padding = (bytes, blockSize) => {
  if (!bytes.length || bytes.length % blockSize !== 0) {
    throw new Error('密文长度不正确')
  }
  const paddingLength = bytes[bytes.length - 1]
  if (paddingLength < 1 || paddingLength > blockSize) {
    throw new Error('密文填充不正确')
  }
  for (let index = bytes.length - paddingLength; index < bytes.length; index += 1) {
    if (bytes[index] !== paddingLength) {
      throw new Error('密文填充不正确')
    }
  }
  return bytes.slice(0, -paddingLength)
}

const decodeUtf8 = (bytes) => new TextDecoder('utf-8', { fatal: true }).decode(bytes)

const resolveSm4Key = (secretKey) => (
  CryptoJS.SHA256(String(secretKey ?? '')).toString(CryptoJS.enc.Hex).slice(0, 32)
)

const encryptSm4 = (plaintext, secretKey) => {
  const iv = CryptoJS.lib.WordArray.random(16)
  const ciphertext = sm4.encrypt(plaintext, resolveSm4Key(secretKey), {
    mode: 'cbc',
    iv: iv.toString(CryptoJS.enc.Hex),
  })
  return iv.concat(CryptoJS.enc.Hex.parse(ciphertext)).toString(CryptoJS.enc.Base64)
}

const decryptSm4 = (ciphertext, secretKey) => {
  const payload = CryptoJS.enc.Base64.parse(normalizeBase64(ciphertext))
  if (payload.sigBytes < 32 || (payload.sigBytes - 16) % 16 !== 0) {
    throw new Error('SM4 密文长度不正确')
  }

  const payloadHex = payload.toString(CryptoJS.enc.Hex)
  const decrypted = sm4.decrypt(payloadHex.slice(32), resolveSm4Key(secretKey), {
    mode: 'cbc',
    iv: payloadHex.slice(0, 32),
    padding: 'none',
    output: 'array',
  })
  return decodeUtf8(removePkcs7Padding(new Uint8Array(decrypted), 16))
}

const decryptCryptoJs = (cipher, algorithm, ciphertext, secretKey) => {
  const blockSize = { AES: 16, DES: 8, TripleDES: 8 }[algorithm]
  const decrypted = cipher.decrypt(ciphertext, secretKey, blockSize ? { padding: CryptoJS.pad.NoPadding } : {})
  const bytes = wordArrayToBytes(decrypted)
  return decodeUtf8(blockSize ? removePkcs7Padding(bytes, blockSize) : bytes)
}

export function transformEncryptionText({ operation, algorithm, input, secretKey = '' }) {
  const text = String(input ?? '')
  if (!text) {
    throw new Error(operation === 'encrypt' ? '请输入待加密明文' : '请输入待解密的 Base64 密文')
  }

  if (algorithm === 'SM4') {
    return operation === 'encrypt' ? encryptSm4(text, secretKey) : decryptSm4(text, secretKey)
  }

  const cipher = CRYPTO_JS_CIPHERS[algorithm]
  if (!cipher) {
    throw new Error('不支持的加密算法')
  }
  if (operation === 'encrypt') {
    return cipher.encrypt(text, String(secretKey ?? '')).toString()
  }
  if (operation === 'decrypt') {
    return decryptCryptoJs(cipher, algorithm, normalizeBase64(text), String(secretKey ?? ''))
  }
  throw new Error('不支持的加解密操作')
}

export default function useEncryptionTool() {
  const algorithm = ref('AES')
  const secretKey = ref('')
  const inputText = ref('')
  const outputText = ref('')
  const errorMessage = ref('')
  const resultOperation = ref('')
  const resultAlgorithm = ref('')

  const resultTitle = computed(() => {
    if (resultOperation.value === 'decrypt') return '解密结果'
    if (resultOperation.value === 'encrypt') return '加密结果'
    return '操作结果'
  })

  watch([algorithm, secretKey, inputText], () => {
    outputText.value = ''
    errorMessage.value = ''
    resultOperation.value = ''
    resultAlgorithm.value = ''
  })

  const handleTransform = (operation) => {
    outputText.value = ''
    errorMessage.value = ''
    resultOperation.value = operation
    resultAlgorithm.value = ''
    if (operation === 'encrypt' && !inputText.value) {
      errorMessage.value = '请输入要加密的内容'
      return
    }
    try {
      outputText.value = transformEncryptionText({
        operation,
        algorithm: algorithm.value,
        input: inputText.value,
        secretKey: secretKey.value,
      })
      if (!outputText.value) {
        throw new Error('empty result')
      }
      resultOperation.value = operation
      resultAlgorithm.value = algorithm.value
    } catch {
      errorMessage.value = operation === 'encrypt'
        ? '加密失败，请检查输入内容后重试'
        : '解密失败，请检查算法、密钥和 Base64 密文是否正确'
    }
  }

  const handleEncrypt = () => handleTransform('encrypt')
  const handleDecrypt = () => handleTransform('decrypt')

  const handleUseResult = () => {
    if (outputText.value) inputText.value = outputText.value
  }

  const handleClear = () => {
    algorithm.value = 'AES'
    secretKey.value = ''
    inputText.value = ''
    outputText.value = ''
    errorMessage.value = ''
    resultOperation.value = ''
    resultAlgorithm.value = ''
  }

  return {
    algorithm,
    secretKey,
    inputText,
    outputText,
    errorMessage,
    resultTitle,
    resultAlgorithm,
    handleEncrypt,
    handleDecrypt,
    handleUseResult,
    handleClear,
  }
}
