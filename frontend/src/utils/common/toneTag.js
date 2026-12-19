/**
 * 表格 / 列表里的语义标签：统一走 `--autotest-tone-*` 色板。
 *
 * 页面与组件不要再直接写 `h(NTag, { type: 'success' })` 或自定义色值：
 * Naive 的 type 色与语义色板是两套来源，混用会出现同义不同色。
 * 统一入口是本模块 + `styles/autotest-theme.scss` 的 `.tone-tag` 区块。
 */

import { domainText } from '@/utils/common/domainText'

/** 允许的色调：与 `.tone-tag.tone-*` 一一对应 */
export const TONE_TAGS = Object.freeze(['success', 'warning', 'danger', 'error', 'info', 'unknown'])

/**
 * 返回语义标签的 class 列表；未知色调回落到 unknown，避免出现无样式裸标签。
 * @param {string} tone 语义色调
 * @returns {string} 形如 `tone-tag tone-success`
 */
export function toneTagClass(tone) {
  const safe = TONE_TAGS.includes(tone) ? tone : 'unknown'
  return `tone-tag tone-${safe}`
}

/**
 * 渲染一个语义标签（供 n-data-table 的 render 使用）。
 * @param {import('vue').h} h Vue 的 h 函数（由调用方传入，避免本模块依赖 vue 运行时）
 * @param {string} tone 语义色调
 * @param {string} text 标签文案
 * @returns {import('vue').VNode}
 */
export function renderToneTag(h, tone, text) {
  // 标签文案多为后端枚举（成功/失败/启用…），统一过一遍展示层字典，切英文时不再残留中文
  return h('span', { class: toneTagClass(tone) }, text == null ? '-' : domainText(text))
}

/**
 * 按「文案 → 色调」映射取色，未命中时回落指定色调。
 * @param {Record<string, string>} map 文案到色调的映射
 * @param {string} text 文案
 * @param {string} [fallback='unknown'] 未命中时的色调
 * @returns {string} 语义色调
 */
export function toneOfText(map, text, fallback = 'unknown') {
  const key = String(text ?? '').trim()
  return map[key] || fallback
}

/** 执行结果文案 → 语义色调（报告、执行记录、任务列表共用一套口径） */
export const RESULT_TONE = Object.freeze({
  成功: 'success',
  失败: 'error',
  部分成功: 'warning',
  未执行: 'unknown',
  等待执行: 'unknown',
  正在执行: 'info',
})

/**
 * 按执行结果文案取色调，未登记时回落 unknown。
 * @param {string} text 结果文案
 * @returns {string} 语义色调
 */
export function resultTone(text) {
  return RESULT_TONE[String(text ?? '').trim()] || 'unknown'
}

/** 用例类型 → 语义色调：用户脚本蓝、公共接口绿、公共脚本黄（测试用例页与选脚本弹窗共用） */
export const CASE_TYPE_TONE = Object.freeze({
  用户脚本: 'info',
  公共接口: 'success',
  公共脚本: 'warning',
})

/** 用例属性 → 语义色调：正案例绿、反案例红 */
export const CASE_ATTR_TONE = Object.freeze({
  正案例: 'success',
  反案例: 'error',
})
