import JSEncrypt from 'jsencrypt'
// 直连 http 实例，不经 api/index.js，避免 api → utils → crypto → api 循环导入
import { request } from '@/utils/http'

/** RSA-2048 单块明文上限（PKCS1 v1.5：256 - 11 = 245 字节） */
const MAX_PLAIN_BYTES = 245

let publicKeyPromise = null

/**
 * 清空公钥内存缓存（解密失败怀疑密钥轮换时调用，下次加密重新拉取）
 */
export function clearPublicKeyCache() {
  publicKeyPromise = null
}

/**
 * 懒加载传输加密公钥：一次会话至多请求一次，Promise 缓存防并发重复请求；
 * 请求失败清缓存，下次调用重试。
 * @returns {Promise<string>} 公钥 PEM
 */
export function ensurePublicKey() {
  if (!publicKeyPromise) {
    publicKeyPromise = request.post('/base/security/get_public_key')
      .then((res) => {
        const pem = res?.data?.public_key_pem
        if (!pem) throw new Error('公钥获取失败：响应缺少 public_key_pem')
        return pem
      })
      .catch((e) => {
        publicKeyPromise = null
        throw e
      })
  }
  return publicKeyPromise
}

/**
 * 加密传输密码（仅密码字符串本身，非信封）。
 * 登录密码与环境配置密码共用同一公钥；明文 UTF-8 字节数不得超过 245。
 * 返回 base64 密文（固定 344 字符），与后端解密/保存期格式校验同口径。
 * @param {string} plain 明文密码
 * @returns {Promise<string>} base64 密文
 */
export async function encryptPassword(plain) {
  const bytes = new TextEncoder().encode(plain).length
  if (bytes > MAX_PLAIN_BYTES) {
    throw new Error(`密码过长（${bytes}字节），单条密码不能超过${MAX_PLAIN_BYTES}字节`)
  }
  const pem = await ensurePublicKey()
  const encryptor = new JSEncrypt()
  encryptor.setPublicKey(pem)
  const cipher = encryptor.encrypt(plain)
  if (!cipher) {
    clearPublicKeyCache()
    throw new Error('密码加密失败，请重试')
  }
  return cipher
}