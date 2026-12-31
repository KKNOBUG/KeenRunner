import { getToken, getRefreshToken, setToken, setRefreshToken } from '@/utils'
import { resolveResError } from './helpers'
import { useUserStore } from '@/store'

// 单飞续签：并发的401过期响应共享同一次刷新，避免刷新令牌被旋转后互相判定为重放
let refreshingPromise = null

function refreshTokenPair() {
  if (!refreshingPromise) {
    refreshingPromise = (async () => {
      // 动态引入避免拦截器与api模块之间的循环依赖
      const { default: api } = await import('@/api')
      const res = await api.tokenRenew({ refresh_token: getRefreshToken() })
      setToken(res.data.access_token)
      setRefreshToken(res.data.refresh_token)
    })().finally(() => {
      refreshingPromise = null
    })
  }
  return refreshingPromise
}

/**
 * 请求拦截器：在请求发送之前对请求配置进行处理
 * @param {Object} config - 请求配置对象，包含请求的各种信息，如 URL、方法、头信息等
 * @returns {Object} - 修改后的请求配置对象
 */
export function reqResolve(config) {
  // 处理不需要token的请求，如果配置中 noNeedToken 为 true，则直接返回原始配置
  if (config.noNeedToken) {
    return config
  }
  // 从工具函数中获取 token
  const token = getToken()
  // 鉴权头统一为 Authorization: Bearer；已显式设置时不覆盖
  if (token) {
    config.headers.Authorization = config.headers.Authorization || `Bearer ${token}`
  }
  // 返回处理后的请求配置
  return config
}

/**
 * 请求拦截器：当请求发生错误时进行处理
 * @param {Object} error - 包含错误信息的对象
 * @returns {Promise} - 拒绝的 Promise，携带错误信息
 */
export function reqReject(error) {
  // 直接拒绝 Promise，将错误信息传递给后续处理
  return Promise.reject(error)
}

/**
 * 响应拦截器：在响应成功返回时对响应数据进行处理
 * @param {Object} response - 响应对象，包含响应的状态码、头信息、数据等
 * @returns {Promise<Object>} - 拒绝或解决的 Promise，携带响应数据或错误信息
 */
export function resResolve(response) {
  // 从响应对象中解构出数据、状态码和状态文本
  const { data, status, statusText } = response

  // 检查响应数据是否存在
  if (!data) {
    const code = status
    const message = resolveResError(code, statusText || '响应数据为空')
    window.$message?.error(message, { keepAliveOnHover: true })
    return Promise.reject({ code, message, error: response })
  }

  // 将 code 转换为字符串进行比较，以处理可能的类型不匹配问题（数字 vs 字符串）
  const responseCode = String(data.code || '')
  const responseStatus = String(data.status || '')

  // 检查响应数据的 code 和 status 字段是否符合成功条件
  // 成功条件：code 必须是 '000000' 且 status 必须是 'success'
  const isSuccess = responseCode === '000000' && responseStatus === 'success'

  if (!isSuccess) {
    // 如果不符合成功条件，获取错误码，优先使用响应数据中的 code，若不存在则使用状态码
    const code = data.code ?? status
    /** 根据code处理对应的操作，并返回处理后的message */
    // 调用 resolveResError 函数处理错误信息
    const message = resolveResError(code, data.message ?? statusText ?? '请求失败')
    // silent 请求（如刷新令牌续签）不弹提示，由调用方统一收口
    if (!response.config?.silent) {
      window.$message?.error(message, { keepAliveOnHover: true })
    }
    // 拒绝 Promise，携带错误码、错误消息和错误数据
    return Promise.reject({ code, message, error: data || response })
  }

  // 如果响应数据符合成功条件，返回成功的 Promise，携带响应数据
  return Promise.resolve(data)
}

/**
 * 响应拦截器：当响应发生错误时进行处理
 * @param {Object} error - 响应错误对象，包含错误信息和错误信息
 * @returns {Promise} - 拒绝的 Promise，携带错误码、错误信息和错误对象
 */
export async function resReject(error) {
  // 检查错误对象是否存在或是否包含响应信息
  if (!error || !error.response) {
    // 如果不存在响应信息，获取错误码
    const code = error?.code
    /** 根据code处理对应的操作，并返回处理后的message */
    // 调用 resolveResError 函数处理错误信息
    const message = resolveResError(code, error.message)
    // 显示错误信息
    if (!error?.config?.silent) {
      window.$message?.error(message)
    }
    // 拒绝 Promise，携带错误码、错误消息和错误对象
    return Promise.reject({ code, message, error })
  }
  // 从错误对象的响应中解构出数据和状态码
  const { data, status } = error.response

  // 访问令牌过期（RFC 6750 认证挑战头）：先用刷新令牌无感续签，成功后重放原请求，业务无感知
  const wwwAuthenticate = String(error.response.headers?.['www-authenticate'] || '')
  const isTokenExpired = wwwAuthenticate.includes('invalid_token') && wwwAuthenticate.includes('expired')
  if (status === 401 && isTokenExpired && !error.config?._isRetry && getRefreshToken()) {
    try {
      await refreshTokenPair()
      const { request } = await import('@/utils')
      const retryConfig = { ...error.config, _isRetry: true }
      // 删除旧凭证头，由请求拦截器按新令牌重建
      if (retryConfig.headers) {
        delete retryConfig.headers.Authorization
      }
      return request(retryConfig)
    } catch (refreshError) {
      // 续签失败落入下方统一会话清理
    }
  }

  // Token认证失败统一清理本地会话；仅做本地退出，避免再次调用logout形成循环请求
  const rawCode = data?.code
  const isUnauthorized = status === 401 || rawCode === 401 || rawCode === '400401' || String(rawCode) === '401'
  if (isUnauthorized) {
    const code = rawCode ?? status
    const message = '登录已过期，请重新登录'
    // 旧 token 发出的请求迟到返回 401 时，不得清掉重登/续签后已写入的新 token 与动态路由
    const requestAuth = String(error.config?.headers?.Authorization || '')
    const requestToken = requestAuth.startsWith('Bearer ') ? requestAuth.slice(7) : ''
    const isStaleTokenRequest = Boolean(requestToken) && requestToken !== getToken()
    // 仅在仍持有token且非旧令牌请求时清理会话并提示一次；登出后并发到达的401不再重复清理/提示/跳转
    if (getToken() && !isStaleTokenRequest) {
      useUserStore().clearSession()
      window.$message?.error(message, { keepAliveOnHover: true })
    }
    return Promise.reject({ code, message, error: data || error.response })
  }

  // 后端返回的response数据，获取错误码，优先使用响应数据中的 code，若不存在则使用状态码
  const code = rawCode ?? status
  // 调用 resolveResError 函数处理错误信息
  const message = resolveResError(code, data?.message ?? error.message ?? '请求失败')
  // 显示错误信息
  if (!error.config?.silent) {
    window.$message?.error(message, { keepAliveOnHover: true })
  }
  // 拒绝 Promise，携带错误码、错误消息和错误响应数据
  return Promise.reject({ code, message, error: error.response?.data || error.response })
}
