import { createI18n } from 'vue-i18n'
import { lStorage } from '@/utils'

import messages from './messages'
import { registerDomainTranslator } from '@/utils/common/domainText'

const currentLocale = lStorage.get('locale')

const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: currentLocale || 'cn',
  fallbackLocale: 'cn',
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
