import { watch } from 'vue'
import { defineStore } from 'pinia'
import { useDark, usePreferredDark } from '@vueuse/core'
import { lStorage } from '@/utils'
import i18n from '~/i18n'
import {
  DEFAULT_PREFERENCES,
  LAYOUT_PRESETS,
  PREFERENCES_STORAGE_KEY,
  THEME_MODE_OPTIONS,
  normalizeHex,
} from '~/settings/appearance'

const currentLocale = lStorage.get('locale')
const { locale } = i18n.global

const isDark = useDark()
const prefersDark = usePreferredDark()

/** 偏好键集合：只接受已知键，避免脏数据写进 store */
const PREFERENCE_KEYS = Object.keys(DEFAULT_PREFERENCES)

/** 跟随系统时只需一个 watcher；多实例/热更新重复 init 不重复注册 */
let systemThemeWatcher = null

export const useAppStore = defineStore('app', {
  state() {
    return {
      reloadFlag: true,
      collapsed: false,
      fullScreen: true,
      /** keepAlive路由的key（按 route.path 存），重新赋值可重置keepAlive */
      aliveKeys: {},
      isDark,
      locale: currentLocale || 'en',
      /** 偏好设置抽屉显隐：页头齿轮与悬浮助手共用 */
      preferencesVisible: false,
      ...DEFAULT_PREFERENCES,
    }
  },
  actions: {
    async reloadPage() {
      $loadingBar.start()
      this.reloadFlag = false
      await nextTick()
      this.reloadFlag = true

      setTimeout(() => {
        document.documentElement.scrollTo({ left: 0, top: 0 })
        $loadingBar.finish()
      }, 100)
    },
    switchCollapsed() {
      this.collapsed = !this.collapsed
    },
    setCollapsed(collapsed) {
      this.collapsed = collapsed
    },
    setFullScreen(fullScreen) {
      this.fullScreen = fullScreen
    },
    setAliveKeys(key, val) {
      this.aliveKeys[key] = val
    },
    /** 设置暗黑模式（显式指定亮/暗，不保留跟随系统） */
    setDark(value) {
      this.setThemeMode(value ? 'dark' : 'light')
    },
    /** 切换/关闭 暗黑模式 */
    toggleDark() {
      this.setThemeMode(this.isDark ? 'light' : 'dark')
    },
    setLocale(newLocale) {
      this.locale = newLocale
      locale.value = newLocale
      lStorage.set('locale', newLocale)
    },

    // ==================== 外观与布局偏好 ====================
    /** 启动时读取本地偏好并应用（AppProvider 初始化阶段调用一次） */
    initPreferences() {
      const saved = lStorage.get(PREFERENCES_STORAGE_KEY)
      if (saved && typeof saved === 'object') {
        for (const key of PREFERENCE_KEYS) {
          const value = saved[key]
          if (value === undefined || value === null) continue
          if (typeof DEFAULT_PREFERENCES[key] === 'boolean' && typeof value !== 'boolean') continue
          if (key === 'themeMode' && !THEME_MODE_OPTIONS.some((item) => item.key === value)) continue
          if (key === 'layoutMode' && !LAYOUT_PRESETS.some((item) => item.key === value)) continue
          this[key] = key === 'primaryColor' ? normalizeHex(value) : value
        }
      }
      this.applyThemeMode()
      this.applyReduceMotion()
      if (!systemThemeWatcher) {
        systemThemeWatcher = watch(prefersDark, (value) => {
          if (this.themeMode === 'auto') this.isDark = value
        })
      }
    },
    /** 当前偏好的可持久化快照 */
    preferenceSnapshot() {
      const snapshot = {}
      for (const key of PREFERENCE_KEYS) snapshot[key] = this[key]
      return snapshot
    },
    persistPreferences() {
      lStorage.set(PREFERENCES_STORAGE_KEY, this.preferenceSnapshot())
    },
    /** 统一写入入口：负责持久化与主题/动效的副作用 */
    setPreferences(patch = {}) {
      let touchedTheme = false
      let touchedMotion = false
      for (const key of PREFERENCE_KEYS) {
        if (!(key in patch)) continue
        const value = key === 'primaryColor' ? normalizeHex(patch[key]) : patch[key]
        if (this[key] === value) continue
        this[key] = value
        if (key === 'themeMode') touchedTheme = true
        if (key === 'reduceMotion') touchedMotion = true
      }
      this.persistPreferences()
      if (touchedTheme) this.applyThemeMode()
      if (touchedMotion) this.applyReduceMotion()
    },
    setThemeMode(mode) {
      if (!['light', 'dark', 'auto'].includes(mode)) return
      this.setPreferences({ themeMode: mode })
    },
    setPrimaryColor(color) {
      this.setPreferences({ primaryColor: color })
    },
    setLayoutMode(mode) {
      // 水平布局的导航在顶栏，隐藏顶栏会让系统失去导航入口，切换时自动恢复顶栏
      const patch = { layoutMode: mode }
      if (mode === 'horizontal' && !this.showHeader) patch.showHeader = true
      this.setPreferences(patch)
    },
    /** 依据当前主题模式把 isDark 同步到 html.dark（useDark 负责类名与存储） */
    applyThemeMode() {
      if (this.themeMode === 'auto') {
        this.isDark = prefersDark.value
        return
      }
      this.isDark = this.themeMode === 'dark'
    },
    /** 减少动效：全局关闭过渡与动画，降低长时间停留的视觉疲劳 */
    applyReduceMotion() {
      if (typeof document === 'undefined') return
      document.documentElement.classList.toggle('reduce-motion', !!this.reduceMotion)
    },
    resetPreferences() {
      for (const key of PREFERENCE_KEYS) this[key] = DEFAULT_PREFERENCES[key]
      this.persistPreferences()
      this.applyThemeMode()
      this.applyReduceMotion()
    },
    openPreferences() {
      this.preferencesVisible = true
    },
    closePreferences() {
      this.preferencesVisible = false
    },
  },
})
