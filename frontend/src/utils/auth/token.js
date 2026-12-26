import { lStorage } from '@/utils'

const TOKEN_CODE = 'access_token'
const REFRESH_TOKEN_CODE = 'refresh_token'

export function getToken() {
  return lStorage.get(TOKEN_CODE)
}

export function setToken(token) {
  lStorage.set(TOKEN_CODE, token)
}

export function getRefreshToken() {
  return lStorage.get(REFRESH_TOKEN_CODE)
}

export function setRefreshToken(token) {
  lStorage.set(REFRESH_TOKEN_CODE, token)
}

// 会话清理入口：访问令牌与刷新令牌必须同时清除，避免残留刷新令牌被再次续签
export function removeToken() {
  lStorage.remove(TOKEN_CODE)
  lStorage.remove(REFRESH_TOKEN_CODE)
}
