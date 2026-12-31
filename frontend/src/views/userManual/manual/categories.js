export const MANUAL_CATEGORIES = [
  { key: 'quick-start', label: '快速上手' },
  { key: 'system', label: '系统管理' },
  { key: 'program', label: '应用管理' },
  { key: 'interface', label: '接口管理' },
  { key: 'autotest', label: 'API 自动化' },
  { key: 'web-autotest', label: 'WEB 自动化' },
  { key: 'app-autotest', label: 'APP 自动化' },
  { key: 'performance', label: '性能测试' },
  { key: 'task', label: '任务管理' },
  { key: 'toolbox', label: '便捷工具' },
  { key: 'other-menus', label: '其他菜单入口' },
]

export const MANUAL_CATEGORY_MAP = Object.fromEntries(MANUAL_CATEGORIES.map(item => [item.key, item]))
