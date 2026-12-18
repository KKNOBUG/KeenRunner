/**
 * 应用外观偏好：品牌色板、主题模式、布局元数据与 Naive UI 主题覆盖计算
 *
 * 设计原则：
 * - 品牌色只有一处来源（本文件的 BRAND_PRESETS）；Naive 组件、UnoCSS 原子类与自定义 CSS
 *   均通过 --primary-color(--primary-color-hover/pressed/suppl) 消费，切换即全局生效。
 * - 深浅色共用同一组基色，深色下自动提亮，避免高饱和品牌色在深底上过重。
 */

/** 偏好配置在 localStorage 中的键（Storage 内部会转大写） */
export const PREFERENCES_STORAGE_KEY = 'krun-ui-preferences'

/** 主题模式：light 浅色 / dark 深色 / auto 跟随系统 */
export const THEME_MODE_OPTIONS = [
  { key: 'light', label: '浅色', icon: 'mdi:white-balance-sunny' },
  { key: 'dark', label: '深色', icon: 'mdi:moon-waning-crescent' },
  { key: 'auto', label: '跟随系统', icon: 'mdi:theme-light-dark' },
]

/**
 * 企业级主题色板：色值即品牌基色，悬停/按下由 mix 自动派生。
 * 冷色（浅蓝/克莱因蓝/深蓝）适合长时间阅读，紫/橙用于强调，灰色适合沉稳的政企场景。
 */
export const BRAND_PRESETS = [
  { key: 'azure', label: '浅蓝', color: '#2080F0' },
  { key: 'klein', label: '克莱因蓝', color: '#002FA7' },
  { key: 'deep-blue', label: '深蓝', color: '#1E40AF' },
  { key: 'violet', label: '流霞紫', color: '#7C5CFF' },
  { key: 'orange', label: '橙红', color: '#F4511E' },
  { key: 'slate', label: '中性灰', color: '#6B7280' },
]

/** 布局模式：vertical 垂直（侧栏+顶栏）/ double 双列（图标栏+二级菜单）/ horizontal 水平（顶部导航） */
export const LAYOUT_PRESETS = [
  { key: 'vertical', label: '垂直模式', desc: '侧边导航 + 顶栏，信息密度高' },
  { key: 'double', label: '双列模式', desc: '图标主栏 + 二级菜单，层级清晰' },
  { key: 'horizontal', label: '水平模式', desc: '顶部导航，内容区更宽' },
]

/** 默认偏好：与改造前的界面保持一致，避免升级后布局突变 */
export const DEFAULT_PREFERENCES = Object.freeze({
  themeMode: 'auto',
  primaryColor: '#F4511E',
  layoutMode: 'vertical',
  showHeader: true,
  showBreadcrumb: true,
  showSidebar: true,
  showTags: true,
  showFooter: false,
  watermarkEnabled: false,
  watermarkText: '',
  floatingAssistant: false,
  reduceMotion: false,
})

const HEX_PATTERN = /^#?([0-9a-fA-F]{6})$/

/** 归一化为 #RRGGBB（非法色值回落到品牌橙红，避免主题变量为空导致组件失色） */
export function normalizeHex(color, fallback = DEFAULT_PREFERENCES.primaryColor) {
  const matched = HEX_PATTERN.exec(String(color || '').trim())
  if (!matched) return normalizeHex(fallback, '#F4511E')
  return `#${matched[1].toUpperCase()}`
}

function hexToRgb(hex) {
  const value = normalizeHex(hex)
  return {
    r: parseInt(value.slice(1, 3), 16),
    g: parseInt(value.slice(3, 5), 16),
    b: parseInt(value.slice(5, 7), 16),
  }
}

function toHex(channel) {
  return Math.max(0, Math.min(255, Math.round(channel))).toString(16).padStart(2, '0')
}

/** 按权重把基色混向目标色（0 保持基色，1 完全变目标色） */
export function mixHex(base, target, weight) {
  const from = hexToRgb(base)
  const to = hexToRgb(target)
  const ratio = Math.max(0, Math.min(1, Number(weight) || 0))
  return `#${toHex(from.r + (to.r - from.r) * ratio)}${toHex(from.g + (to.g - from.g) * ratio)}${toHex(from.b + (to.b - from.b) * ratio)}`.toUpperCase()
}

/**
 * 生成 Naive UI 主色四件套。
 * 浅色：悬停提亮 12%、按下压暗 16%；深色：整体提亮，避免深底上发闷。
 */
export function buildPrimaryPalette(primaryColor, isDark) {
  const base = normalizeHex(primaryColor)
  if (isDark) {
    return {
      primaryColor: mixHex(base, '#FFFFFF', 0.16),
      primaryColorHover: mixHex(base, '#FFFFFF', 0.3),
      primaryColorPressed: mixHex(base, '#FFFFFF', 0.06),
      primaryColorSuppl: mixHex(base, '#FFFFFF', 0.26),
    }
  }
  return {
    primaryColor: base,
    primaryColorHover: mixHex(base, '#FFFFFF', 0.12),
    primaryColorPressed: mixHex(base, '#000000', 0.16),
    primaryColorSuppl: mixHex(base, '#FFFFFF', 0.12),
  }
}

/** 在静态主题覆盖（字号、语义色等）之上叠加当前品牌色，保持其余配置不变 */
export function buildThemeOverrides(baseOverrides, primaryColor, isDark) {
  const palette = buildPrimaryPalette(primaryColor, isDark)
  return {
    ...(baseOverrides || {}),
    common: {
      ...(baseOverrides?.common || {}),
      ...palette,
    },
  }
}
