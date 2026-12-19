/**
 * 后端下发「值」的展示层翻译（不改数据库，只在渲染时映射）。
 *
 * 背景：菜单名、步骤类型、执行结果、用例类型这些文案由后端以中文存储，
 * 前端无法用 `t('key')` 直接取——它们的"键"就是中文原文本身。
 * 这里用语言包里的 `domain` 命名空间做「中文值 → 当前语言」的查表，
 * 查不到就原样返回，所以业务数据（部门名、角色名、用户昵称）不会被误翻。
 *
 * 约定：只有确实全站统一的枚举/固定文案才进 domain 字典；
 * 用户录入的数据一律不翻译，否则会出现"人名被翻译"的荒唐结果。
 *
 * 实现说明：这里**不能**静态 import `~/i18n`——i18n 会 import `@/utils`，
 * 而 `@/utils` 的 toneTag 又 import 本模块，形成循环依赖并导致
 * `Cannot access 'lStorage' before initialization`。
 * 因此由 `i18n/index.js` 在创建实例后把翻译函数注册进来（回调里访问 locale ref，
 * 仍保留响应式：语言切换会让依赖它的渲染重新执行）。
 */

/** @type {((value: string) => string) | null} */
let translate = null

/**
 * 注册翻译实现，由 i18n 实例创建后调用一次。
 * @param {(value: string) => string} fn 查表函数
 */
export function registerDomainTranslator(fn) {
  translate = fn
}

/**
 * 把后端中文值翻译成当前语言。
 * @param {string} value 后端下发的原始文案
 * @returns {string} 当前语言下的文案；未命中时返回原值
 */
export function domainText(value) {
  if (value === null || value === undefined || value === '') return value
  if (!translate) return value
  return translate(value)
}

/**
 * 组合式封装，便于在 setup 里按需取用。
 * @returns {{ dt: (value: string) => string }}
 */
export function useDomainText() {
  return { dt: domainText }
}
