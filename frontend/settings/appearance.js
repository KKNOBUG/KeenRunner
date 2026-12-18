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
  // 用“自动亮度”图标而非半明半暗图标：后者在 20px 下容易被读成“禁用/斜杠”
  { key: 'auto', label: '跟随系统', icon: 'mdi:brightness-auto' },
]

/**
 * 企业级主题色板：色值即品牌基色，悬停/按下由 mix 自动派生。
 * 冷色（浅蓝/克莱因蓝/深蓝）适合长时间阅读，紫/橙用于强调，灰色适合沉稳的政企场景。
 */
export const BRAND_PRESETS = [
  { key: 'blue', label: '蓝色', color: '#2080F0' },
  { key: 'sapphire', label: '宝石蓝', color: '#4B5CC4' },
  { key: 'klein', label: '克莱因蓝', color: '#002FA7' },
  { key: 'darkorchid', label: '紫色', color: '#BA55D3' },
  { key: 'indigo', label: '靛青紫', color: '#7C5CFF' },
  { key: 'violet', label: '紫罗兰', color: '#8A2BE2' },
  { key: 'yellow', label: '黄色', color: '#F0A020' },
  { key: 'chocolate', label: '巧克力', color: '#D2691E' },
  { key: 'orange', label: '金橙黄', color: '#F4511E' },
  { key: 'red', label: '红色', color: '#FF0000' },
  { key: 'peony', label: '牡丹红', color: '#FF69B4' },
  { key: 'cherry', label: '樱桃红', color: '#C93756' },
  { key: 'green', label: '绿色', color: '#18A058' },
  { key: 'chalchuite', label: '翡翠绿', color: '#38B48b' },
  { key: 'darkgreen', label: '葱花绿', color: '#006E54' },
  { key: 'gray', label: '灰色', color: '#808080' },
  { key: 'silver', label: '银灰', color: '#DCDCDC' },
  { key: 'slate', label: '中性灰', color: '#6B7280' },
]

/** 布局模式：vertical 垂直（侧栏+顶栏）/ double 双列（图标栏+二级菜单）/ horizontal 水平（顶部导航） */
export const LAYOUT_PRESETS = [
  { key: 'vertical', label: '垂直模式', desc: '侧边导航 + 顶栏，信息密度高' },
  { key: 'double', label: '双列模式', desc: '图标主栏 + 二级菜单，层级清晰' },
  { key: 'horizontal', label: '水平模式', desc: '顶部导航，内容区更宽' },
]

const HEX_PATTERN = /^#?([0-9a-fA-F]{6})$/

/** 标签栏风格：card 胶囊卡片（默认）/ line 下划线极简 */
export const TAGS_STYLE_OPTIONS = [
  { key: 'card', label: '卡片', desc: '胶囊页签，选中填色' },
  { key: 'line', label: '线条', desc: '仅下划线标识当前页，更克制' },
]

/** 面包屑分隔符候选：全部为等宽短字符，窄栏也不会换行 */
export const BREADCRUMB_SEPARATORS = ['/', '>', '·', '→']

/**
 * 默认偏好：与改造前的界面保持一致，避免升级后布局突变。
 *
 * 颜色类偏好统一用 '' 表示“跟随主题”，避免把品牌色写死进偏好；
 * 渐变只需一个主色 + 布尔开关，渐变终点由主色按 CSS color-mix 派生。
 */
export const DEFAULT_PREFERENCES = Object.freeze({
  themeMode: 'auto',
  primaryColor: '#F4511E',
  layoutMode: 'vertical',
  showHeader: true,
  showBreadcrumb: true,
  showSidebar: true,
  showTags: true,
  showFooter: false,
  // ---------- 无障碍 ----------
  grayscale: false,
  // ---------- 顶栏 ----------
  headerBgColor: '',
  headerTextColor: '',
  headerGradient: false,
  // ---------- 侧边栏 ----------
  sidebarCollapsed: false,
  sidebarLogo: true,
  sidebarBgColor: '',
  sidebarTextColor: '',
  sidebarActiveBgColor: '',
  sidebarGradient: false,
  sidebarAccordion: true,
  // ---------- 面包屑 ----------
  breadcrumbIcon: true,
  breadcrumbSeparator: '/',
  // ---------- 标签栏 ----------
  tagsIcon: false,
  tagsDraggable: false,
  tagsStyle: 'card',
  // ---------- 底栏 ----------
  footerBgColor: '',
  footerTextColor: '',
  footerGradient: false,
  // ---------- 智能悬浮球 ----------
  assistantSize: 72,
  assistantOpacity: 100,
  assistantSide: 'right',
  assistantOffset: 62,
  assistantIdleFade: true,
  // ---------- 通用 ----------
  watermarkEnabled: false,
  watermarkText: '',
  watermarkFontSize: 12,
  floatingAssistant: false,
  reduceMotion: false,
})

/** 颜色类偏好键：统一按 #RRGGBB 校验，空串表示跟随主题 */
export const COLOR_PREFERENCE_KEYS = Object.freeze([
  'headerBgColor',
  'headerTextColor',
  'sidebarBgColor',
  'sidebarTextColor',
  'sidebarActiveBgColor',
  'footerBgColor',
  'footerTextColor',
])

/** 悬浮球停靠方向与数值边界：与后端 schema 同口径 */
export const ASSISTANT_SIDE_OPTIONS = [
  { key: 'left', label: '靠左' },
  { key: 'right', label: '靠右' },
]

export const ASSISTANT_SIZE_RANGE = Object.freeze({ min: 48, max: 120 })
export const ASSISTANT_OPACITY_RANGE = Object.freeze({ min: 60, max: 100 })
export const ASSISTANT_OFFSET_RANGE = Object.freeze({ min: 8, max: 92 })

/** 是否合法颜色（空串代表跟随主题，视为合法） */
export function isPreferenceColor(value) {
  if (value === '') return true
  return HEX_PATTERN.test(String(value || '').trim())
}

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

function hexToHsl(hex) {
  const { r, g, b } = hexToRgb(hex)
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const lightness = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l: lightness }
  const delta = max - min
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue
  if (max === rn) hue = (gn - bn) / delta + (gn < bn ? 6 : 0)
  else if (max === gn) hue = (bn - rn) / delta + 2
  else hue = (rn - gn) / delta + 4
  return { h: (hue / 6) * 360, s: saturation, l: lightness }
}

function hslToHex(hue, saturation, lightness) {
  const s = Math.max(0, Math.min(1, saturation))
  const l = Math.max(0, Math.min(1, lightness))
  const hueToRgb = (p, q, t) => {
    let value = t
    if (value < 0) value += 1
    if (value > 1) value -= 1
    if (value < 1 / 6) return p + (q - p) * 6 * value
    if (value < 1 / 2) return q
    if (value < 2 / 3) return p + (q - p) * (2 / 3 - value) * 6
    return p
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const channel = (t) => toHex(hueToRgb(p, q, t) * 255)
  return `#${channel(hue / 360 + 1 / 3)}${channel(hue / 360)}${channel(hue / 360 - 1 / 3)}`.toUpperCase()
}

/** WCAG 相对亮度，用于校验深色底上的主色对比度 */
function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex)
  const channel = (value) => {
    const normalized = value / 255
    return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

/** 深色底（#18181C）上的对比度，目标 ≥ 4.5，保证小号文字可读 */
function contrastOnDarkSurface(hex) {
  const foreground = relativeLuminance(hex)
  const background = relativeLuminance('#18181C')
  return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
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
    // 深色主题：按 HSL 提亮并轻微降饱和，保证深色底上的文字/边框可读（principle：越靠前的表面越亮、强调色降饱和）
    const hsl = hexToHsl(base)
    const saturation = Math.min(hsl.s, 0.9)
    let lightness = Math.max(hsl.l, 0.64)
    let lifted = hslToHex(hsl.h, saturation, lightness)
    // 极深色（如克莱因蓝/流霞紫）再小幅提亮，直到深底对比度达标
    while (contrastOnDarkSurface(lifted) < 4.5 && lightness < 0.82) {
      lightness += 0.01
      lifted = hslToHex(hsl.h, saturation, lightness)
    }
    return {
      primaryColor: lifted,
      primaryColorHover: mixHex(lifted, '#FFFFFF', 0.14),
      primaryColorPressed: mixHex(lifted, '#000000', 0.12),
      primaryColorSuppl: mixHex(lifted, '#FFFFFF', 0.2),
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
