export const BASE_PRESETS = [2, 8, 10, 16, 32, 58, 62, 64]
export const MAX_INPUT_LENGTH = 10000

const DEFAULT_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz+/'
const SPECIAL_ALPHABETS = {
  32: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',
  58: '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',
  64: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',
}

export function resolveBaseAlphabet(base) {
  if (!Number.isInteger(base) || base < 2 || base > 64) {
    throw new Error('进制必须是 2～64 的整数')
  }
  return SPECIAL_ALPHABETS[base] || DEFAULT_ALPHABET.slice(0, base)
}

const parseInteger = (input, base) => {
  const alphabet = resolveBaseAlphabet(base)
  const text = String(input ?? '').trim()
  if (!text) {
    throw new Error('请输入待转换数字')
  }
  if (text.length > MAX_INPUT_LENGTH) {
    throw new Error(`输入内容不能超过 ${MAX_INPUT_LENGTH} 个字符`)
  }
  const negative = text.startsWith('-')
  const digits = negative ? text.slice(1) : text
  if (!digits) {
    throw new Error('负号后必须输入数字')
  }

  let value = 0n
  const bigBase = BigInt(base)
  for (let index = 0; index < digits.length; index += 1) {
    const digit = alphabet.indexOf(digits[index])
    if (digit < 0) {
      throw new Error(`第 ${index + 1} 位字符“${digits[index]}”不是 ${base} 进制允许的数字`)
    }
    value = value * bigBase + BigInt(digit)
  }

  const zero = alphabet[0]
  let normalized = digits
  while (normalized.length > 1 && normalized.startsWith(zero)) {
    normalized = normalized.slice(1)
  }
  return {
    value: negative ? -value : value,
    normalized: `${negative && value !== 0n ? '-' : ''}${normalized}`,
  }
}

const serializeInteger = (value, base) => {
  const alphabet = resolveBaseAlphabet(base)
  const negative = value < 0n
  let remaining = negative ? -value : value
  if (remaining === 0n) return alphabet[0]

  const bigBase = BigInt(base)
  const digits = []
  while (remaining > 0n) {
    digits.push(alphabet[Number(remaining % bigBase)])
    remaining /= bigBase
  }
  return `${negative ? '-' : ''}${digits.reverse().join('')}`
}

export function convertBaseInteger(input, base) {
  const parsed = parseInteger(input, base)
  return {
    normalized: parsed.normalized,
    results: BASE_PRESETS.map((targetBase) => ({
      base: targetBase,
      value: serializeInteger(parsed.value, targetBase),
    })),
  }
}

export default function useBaseConversion() {
  const inputBase = ref(10)
  const customBase = ref(36)
  const numberInput = ref('')
  const resultRows = ref([])
  const errorMessage = ref('')
  const normalizedInput = ref('')
  const sourceBase = ref(null)

  const resolvedInputBase = computed(() => (
    inputBase.value === 'custom' ? customBase.value : inputBase.value
  ))
  const currentAlphabet = computed(() => {
    const base = resolvedInputBase.value
    return Number.isInteger(base) && base >= 2 && base <= 64 ? resolveBaseAlphabet(base) : ''
  })

  const handleConvert = () => {
    errorMessage.value = ''
    try {
      const converted = convertBaseInteger(numberInput.value, resolvedInputBase.value)
      normalizedInput.value = converted.normalized
      sourceBase.value = resolvedInputBase.value
      resultRows.value = converted.results
    } catch (error) {
      resultRows.value = []
      normalizedInput.value = ''
      sourceBase.value = null
      errorMessage.value = error.message
    }
  }

  const handleClear = () => {
    inputBase.value = 10
    customBase.value = 36
    numberInput.value = ''
    resultRows.value = []
    errorMessage.value = ''
    normalizedInput.value = ''
    sourceBase.value = null
  }

  return {
    inputBase,
    customBase,
    numberInput,
    resultRows,
    errorMessage,
    normalizedInput,
    sourceBase,
    resolvedInputBase,
    currentAlphabet,
    handleConvert,
    handleClear,
  }
}
