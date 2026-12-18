/**
 * 业务数值格式化：统一千分位与单位，避免各页面各自 toFixed 造成精度/分隔符不一致。
 * 空值统一返回占位符 '-'（与全站空值口径一致）。
 */

const formatterCache = new Map()

function resolveFormatter(minDigits, maxDigits) {
  const key = `${minDigits}-${maxDigits}`
  if (!formatterCache.has(key)) {
    formatterCache.set(
      key,
      new Intl.NumberFormat('zh-CN', {
        minimumFractionDigits: minDigits,
        maximumFractionDigits: maxDigits,
      }),
    )
  }
  return formatterCache.get(key)
}

/** 通用数值：默认整数千分位，可指定小数位 */
export function formatNumber(value, { minDigits = 0, maxDigits = 0, fallback = '-' } = {}) {
  if (value === null || value === undefined || value === '') return fallback
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return resolveFormatter(minDigits, maxDigits).format(number)
}

/** 计数：整数 + 千分位 */
export function formatCount(value, fallback = '-') {
  return formatNumber(value, { fallback })
}

/** 小数：固定小数位 + 千分位（如平均 RT/RPS） */
export function formatDecimal(value, digits = 2, fallback = '-') {
  return formatNumber(value, { minDigits: digits, maxDigits: digits, fallback })
}

/** 百分比：数值本身已是百分数（如 12.34 表示 12.34%） */
export function formatPercent(value, digits = 1, fallback = '-') {
  const number = Number(value)
  if (!Number.isFinite(number)) return fallback
  return `${formatNumber(number, { minDigits: digits, maxDigits: digits, fallback })}%`
}
