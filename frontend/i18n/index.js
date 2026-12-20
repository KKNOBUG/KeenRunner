import { createI18n } from 'vue-i18n'
import { lStorage } from '@/utils'

import messages from './messages'
import { registerDomainTranslator } from '@/utils/common/domainText'

const currentLocale = lStorage.get('locale')

/**
 * 默认界面语言：vue-i18n 与 app store 必须共用。
 * 两边默认值不一致时，页面文案是中文、Naive 内置文案（日期选择器、分页、空状态等）
 * 却按英文渲染——创建时间/执行日期等 NDatePicker 显示英文就是这个原因。
 */
export const DEFAULT_LOCALE = 'cn'

const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: currentLocale || DEFAULT_LOCALE,
  fallbackLocale: DEFAULT_LOCALE,
  messages: messages,
})

/**
 * 后端中文值 → 当前语言：菜单名、步骤类型、执行结果等由后端以中文下发，
 * 语言包里用 `domain` 命名空间做映射（查不到则原样返回，不会误翻业务数据）。
 */
registerDomainTranslator((value) => {
  const dict = i18n.global.tm('domain')
  const map = dict && dict.value !== undefined ? dict.value : dict
  if (!map || typeof map !== 'object') return value
  return map[value] ?? value
})

export default i18n
