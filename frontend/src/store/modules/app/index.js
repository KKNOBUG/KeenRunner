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
/** 偏好上行防抖间隔（ms） */
const PREFERENCE_SYNC_DEBOUNCE_MS = 600
/** 「同步到账号」开关的本地键：与偏好快照分开存，避免把开关本身同步到服务端 */
const PREFERENCE_SYNC_STORAGE_KEY = 'krun-ui-preference-sync'
/** 账号偏好拉取竞态标记：登录页与路由初始化都会触发，同一时刻只允许一次请求 */
let preferencePullPromise = null

/** 本次「登录会话」起始时间戳：早于它的偏好变更来自上一个账号，不参与上行同步 */
let preferenceSyncSessionStart = 0

/** 会话清理（退出/换账号）时重置同步态，避免把上一个账号的设置写到下一个账号 */
export function resetAppPreferenceSyncSession() {
  preferenceSyncSessionStart = Date.now()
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
      /** 是否同步到账号（关闭时仅存本机 localStorage） */
      syncPreferenceToAccount: false,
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
      this.syncPreferenceToAccount = lStorage.get(PREFERENCE_SYNC_STORAGE_KEY) === true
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
      this.schedulePreferenceSync()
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
      if (this.syncPreferenceToAccount) this.resetPreferenceOnServer()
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
     * 以服务端竞态标记标定，抢占成功才真正请求：登录页与路由初始化都会走动态路由，
     * 没有标记时重复调用会被直接跳过。开关打开时，服务端尚无记录则把本机偏好上行一次（首次迁移）。
     * 无论开关是否开启都拉取一次，便于共享浏览器里换账号时恢复该账号的偏好，且不会串号：
     * - 开关打开：以服务端为准，应用后上行；
     * - 开关关闭：仅当账号侧已有记录时应用该账号的偏好，未设置过的账号保留本机偏好。
     */
    async loadPreferenceFromServer() {
      if (preferencePullPromise) return preferencePullPromise
      preferencePullPromise = (async () => {
        try {
          const res = await api.getUserPreference({ preference_key: 'appearance' })
          const payload = res?.data || {}
          const value = payload.preference_value
          const isDefault = payload.is_default || !value
          if (isDefault) {
            if (this.syncPreferenceToAccount) await this.pushPreferenceToServer()
            return
          }
          if (!this.syncPreferenceToAccount) {
            this.applyRemotePreference(value)
            this.preferenceRemoteUpdatedTime = payload.updated_time || null
            return
          }
          this.preferenceSyncState = 'syncing'
          this.applyRemotePreference(value)
          this.preferenceRemoteUpdatedTime = payload.updated_time || null
          this.preferenceSyncState = 'synced'
        } catch (e) {
          // 拦截器已提示；同步失败不影响本机偏好可用性
          if (this.syncPreferenceToAccount) this.preferenceSyncState = 'offline'
          console.error('[偏好同步] 拉取账号偏好失败', e)
        } finally {
          preferencePullPromise = null
        }
      })()
      // 拉取完成即视为本账号会话开始：此后的本地变更才允许上行
      preferenceSyncSessionStart = Date.now()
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
    /** 立即上行当前偏好 */
    async pushPreferenceToServer() {
      if (!this.syncPreferenceToAccount) return
      // 尚未完成本账号偏好拉取前不上行：防止把上一个账号或本机初始化前的设置写到账号上
      if (!preferenceSyncSessionStart) return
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
    /** 变更后防抖上行：连续拖拽/开关只发最后一次，避免打断交互 */
    schedulePreferenceSync() {
      if (!this.syncPreferenceToAccount) return
      if (preferenceSyncTimer) clearTimeout(preferenceSyncTimer)
      preferenceSyncTimer = setTimeout(() => {
        preferenceSyncTimer = null
        this.pushPreferenceToServer()
      }, PREFERENCE_SYNC_DEBOUNCE_MS)
    },
    /** 账号侧重置：删除服务端记录，回到默认偏好 */
    async resetPreferenceOnServer() {
      try {
        await api.resetUserPreference({ preference_key: 'appearance' })
        this.preferenceRemoteUpdatedTime = null
        this.preferenceSyncState = 'synced'
      } catch (e) {
        this.preferenceSyncState = 'offline'
        console.error('[偏好同步] 重置账号偏好失败', e)
      }
    },
    /** 切换“同步到账号”开关：开启时立即上行一次，关闭时停在本机 */
    setPreferenceSync(enabled) {
      this.syncPreferenceToAccount = !!enabled
      lStorage.set(PREFERENCE_SYNC_STORAGE_KEY, this.syncPreferenceToAccount)
      if (this.syncPreferenceToAccount) this.pushPreferenceToServer()
      else this.preferenceSyncState = 'idle'
    },
  },
})
