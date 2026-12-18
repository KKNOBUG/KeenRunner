import { watch } from 'vue'
import { defineStore } from 'pinia'
import { useDark, usePreferredDark } from '@vueuse/core'
import { lStorage } from '@/utils'
import api from '@/api'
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
/** 偏好上行防抖计时器：连续拖拽/连点开关只发最后一次 */
let preferenceSyncTimer = null
/** 偏好上行防抖间隔（ms）：连续拖拽/连点同控件的多次变更合并为一次保存 */
const PREFERENCE_SYNC_DEBOUNCE_MS = 800
/** 账号偏好拉取竞态标记：登录页与路由初始化都会触发，同一时刻只允许一次请求 */
let preferencePullPromise = null

/**
 * 本账号会话是否有效：拉取账号偏好成功（不论账号侧有无记录）后才置真。
 * 置真之前的本地变更只写本机、不上行；拉取失败则保持假，避免把过期数据写回账号。
 */
let preferenceSessionActive = false

/** 会话清理（退出/换账号）时重置同步态，避免把上一个账号的设置写到下一个账号 */
export function resetAppPreferenceSyncSession() {
  preferenceSessionActive = false
  if (preferenceSyncTimer) {
    clearTimeout(preferenceSyncTimer)
    preferenceSyncTimer = null
  }
  preferencePullPromise = null
}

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
      /** 账号同步状态：idle 未尝试 / syncing 同步中 / synced 已同步 / offline 未登录或失败 */
      preferenceSyncState: 'idle',
      /** 账号侧的偏好更新时间（用于本地/服务端择新覆盖） */
      preferenceRemoteUpdatedTime: null,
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
      // 账号偏好尚未拉取成功时只写本机，避免把上一个账号或旧值写到当前账号
      if (preferenceSessionActive) this.schedulePreferenceSync()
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
      this.cancelPendingPreferenceSync()
      for (const key of PREFERENCE_KEYS) this[key] = DEFAULT_PREFERENCES[key]
      this.persistPreferences()
      this.applyThemeMode()
      this.applyReduceMotion()
      this.resetPreferenceOnServer()
    },
    openPreferences() {
      this.preferencesVisible = true
    },
    closePreferences() {
      this.preferencesVisible = false
    },

    // ==================== 偏好账号同步 ====================
    /**
     * 登录后拉取账号侧偏好并应用（幂等，可重复调用）。
     *
     * 同步是默认行为：登录后以账号侧偏好为准；账号侧无记录（含被删库）即恢复默认，
     * 不做「本机旧值回填」，避免表数据被删后又被自动写回。
     * 用竞态标记保证登录页与路由初始化重复调用时只请求一次，失败不阻断进入系统。
     */
    async loadPreferenceFromServer() {
      if (preferencePullPromise) return preferencePullPromise
      preferencePullPromise = (async () => {
        try {
          const res = await api.getUserPreference({ preference_key: 'appearance' })
          const payload = res?.data || {}
          const value = payload.preference_value
          if (payload.is_default || !value) {
            // 账号侧没有记录 = 偏好为默认：本机残留的旧偏好必须清掉，否则删库后永远回不到默认
            this.applyRemotePreference(DEFAULT_PREFERENCES)
            this.preferenceRemoteUpdatedTime = null
            this.preferenceSyncState = 'synced'
            preferenceSessionActive = true
            return
          }
          this.preferenceSyncState = 'syncing'
          this.applyRemotePreference(value)
          this.preferenceRemoteUpdatedTime = payload.updated_time || null
          this.preferenceSyncState = 'synced'
          preferenceSessionActive = true
        } catch (e) {
          // 拦截器已提示；同步失败不影响本机偏好可用性，且不开启上行避免写回陈旧数据
          this.preferenceSyncState = 'offline'
          console.error('[偏好同步] 拉取账号偏好失败', e)
        } finally {
          preferencePullPromise = null
        }
      })()
      return preferencePullPromise
    },
    /** 退出登录时重置同步会话态：下次登录重新拉取，且未开启同步时不往后端写 */
    resetPreferenceSyncSession() {
      resetAppPreferenceSyncSession()
      this.preferenceRemoteUpdatedTime = null
      this.preferenceSyncState = 'idle'
    },
    /** 应用服务端偏好：只接收已知键，非法值丢弃并保留当前值 */
    applyRemotePreference(value) {
      if (!value || typeof value !== 'object') return
      let touchedTheme = false
      for (const key of PREFERENCE_KEYS) {
        if (!(key in value)) continue
        const remote = value[key]
        if (typeof DEFAULT_PREFERENCES[key] === 'boolean' && typeof remote !== 'boolean') continue
        if (key === 'themeMode' && !THEME_MODE_OPTIONS.some((item) => item.key === remote)) continue
        if (key === 'layoutMode' && !LAYOUT_PRESETS.some((item) => item.key === remote)) continue
        this[key] = key === 'primaryColor' ? normalizeHex(remote) : remote
        if (key === 'themeMode') touchedTheme = true
      }
      this.persistPreferences()
      if (touchedTheme) this.applyThemeMode()
      this.applyReduceMotion()
    },
    /** 立即上行当前偏好（调用方负责判定是否需要同步） */
    async pushPreferenceToServer() {
      // 本账号偏好尚未成功拉取前不上行：防止把上一个账号或本机旧值写到账号上
      if (!preferenceSessionActive) return
      this.preferenceSyncState = 'syncing'
      try {
        const res = await api.saveUserPreference({
          preference_key: 'appearance',
          preference_value: this.preferenceSnapshot(),
        })
        this.preferenceRemoteUpdatedTime = res?.data?.updated_time || null
        this.preferenceSyncState = 'synced'
      } catch (e) {
        this.preferenceSyncState = 'offline'
        console.error('[偏好同步] 上行账号偏好失败', e)
      }
    },
    /**
     * 变更后防抖上行：用户连续点选多个配置项时，只在最后一次操作后的空闲窗口保存一次。
     */
    schedulePreferenceSync() {
      if (preferenceSyncTimer) clearTimeout(preferenceSyncTimer)
      preferenceSyncTimer = setTimeout(() => {
        preferenceSyncTimer = null
        this.pushPreferenceToServer()
      }, PREFERENCE_SYNC_DEBOUNCE_MS)
    },
    /** 手动保存：立即把当前偏好写入账号（抽屉「保存」按钮），不再等待防抖窗口 */
    async savePreferencesNow() {
      this.cancelPendingPreferenceSync()
      this.persistPreferences()
      if (!preferenceSessionActive) {
        window.$message?.warning?.('当前未登录或账号偏好尚未就绪，已暂时保存在本机')
        return false
      }
      await this.pushPreferenceToServer()
      return this.preferenceSyncState === 'synced'
    },
    /** 丢弃尚未发出的待保存变更（恢复默认后由服务端结果接管，避免旧快照被再写回） */
    cancelPendingPreferenceSync() {
      if (preferenceSyncTimer) {
        clearTimeout(preferenceSyncTimer)
        preferenceSyncTimer = null
      }
    },
    /** 账号侧重置：删除服务端记录，并以服务端返回的默认值覆盖本地 */
    async resetPreferenceOnServer() {
      try {
        const res = await api.resetUserPreference({ preference_key: 'appearance' })
        const payload = res?.data || {}
        this.applyRemotePreference(payload.preference_value || DEFAULT_PREFERENCES)
        this.preferenceRemoteUpdatedTime = null
        this.preferenceSyncState = 'synced'
      } catch (e) {
        this.preferenceSyncState = 'offline'
        console.error('[偏好同步] 重置账号偏好失败', e)
      }
    },
  },
})
