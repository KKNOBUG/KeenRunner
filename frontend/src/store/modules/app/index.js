import { watch } from 'vue'
import { defineStore } from 'pinia'
import { useDark, usePreferredDark } from '@vueuse/core'
import { lStorage } from '@/utils'
import api from '@/api'
import i18n from '~/i18n'
import {
  BREADCRUMB_SEPARATORS,
  DEFAULT_PREFERENCES,
  LAYOUT_PRESETS,
  PREFERENCES_STORAGE_KEY,
  TAGS_STYLE_OPTIONS,
  THEME_MODE_OPTIONS,
  isPreferenceColor,
  normalizeHex,
} from '~/settings/appearance'

/** 枚举型偏好的合法取值表：脏数据直接丢弃，保留当前值 */
const PREFERENCE_ENUM_OPTIONS = {
  themeMode: THEME_MODE_OPTIONS,
  layoutMode: LAYOUT_PRESETS,
  tagsStyle: TAGS_STYLE_OPTIONS,
  breadcrumbSeparator: BREADCRUMB_SEPARATORS.map((item) => ({ key: item })),
  assistantSide: [{ key: 'left' }, { key: 'right' }],
}

/** 颜色类偏好的键：空串=跟随主题，其余归一化为 #RRGGBB */
const PREFERENCE_COLOR_KEYS = new Set([
  'primaryColor', 'headerBgColor', 'headerTextColor',
  'sidebarBgColor', 'sidebarTextColor', 'sidebarActiveBgColor',
  'footerBgColor', 'footerTextColor',
])

const currentLocale = lStorage.get('locale')
const { locale } = i18n.global

const isDark = useDark()
const prefersDark = usePreferredDark()

/** 偏好键集合：只接受已知键，避免脏数据写进 store */
const PREFERENCE_KEYS = Object.keys(DEFAULT_PREFERENCES)

/** 上一次写入 localStorage 的快照串：内容未变则不重复写 */
let lastPersistedPreferences = ''
/** 是否已在本帧安排写入：拖滑杆这类高频变更合并成一次 */
let persistScheduled = false

/** 校验单个偏好值：类型/枚举/颜色不符时返回 null（调用方保留当前值） */
function sanitizePreferenceValue(key, value) {
  const defaultValue = DEFAULT_PREFERENCES[key]
  if (typeof defaultValue === 'boolean') return typeof value === 'boolean' ? value : null
  if (typeof defaultValue === 'number') {
    // 数值型偏好（如水印字号）：只接受有限数字，越界时夹到最近边界
    const number = Number(value)
    if (!Number.isFinite(number)) return null
    if (key === 'watermarkFontSize') return Math.min(30, Math.max(10, Math.round(number)))
    if (key === 'assistantSize') return Math.min(120, Math.max(45, Math.round(number)))
    if (key === 'assistantOpacity') return Math.min(100, Math.max(50, Math.round(number)))
    if (key === 'assistantOffset') return Math.min(100, Math.max(0, Math.round(number)))
    return number
  }
  if (PREFERENCE_ENUM_OPTIONS[key]) {
    return PREFERENCE_ENUM_OPTIONS[key].some((item) => item.key === value) ? value : null
  }
  if (PREFERENCE_COLOR_KEYS.has(key)) {
    if (!isPreferenceColor(value)) return null
    return value === '' ? '' : normalizeHex(value)
  }
  if (typeof defaultValue === 'string') return typeof value === 'string' ? value : null
  return value
}

/** 跟随系统时只需一个 watcher；多实例/热更新重复 init 不重复注册 */
let systemThemeWatcher = null
/** 账号侧已保存偏好快照（JSON 串）：抽屉关闭时与当前值比对，只在确有变化时保存一次 */
let preferenceSavedBaseline = ''

/** 账号偏好拉取竞态标记：登录页与路由初始化都会触发，同一时刻只允许一次请求 */
let preferencePullPromise = null
/** 偏好保存进行中的 Promise：抽屉「完成」与 v-model 关闭事件可能同时触发，合并为一次请求 */
let preferenceSavePromise = null
/**
 * 「本机已与账号同步过」的归属账号键。
 *
 * 用途：区分「账号侧为空」的两种含义——
 * - 该账号曾同步过，现在记录没了 => 被删除，应恢复默认；
 * - 该账号从未同步成功（首次使用、后端未就绪）=> 账号侧为空不代表默认，保留本机设置。
 */
const PREFERENCE_SYNC_OWNER_KEY = 'krun-ui-preference-synced-owner'

/**
 * 本账号会话是否有效：拉取账号偏好成功（不论账号侧有无记录）后才置真。
 * 置真之前的本地变更只写本机、不上行；拉取失败则保持假，避免把过期数据写回账号。
 */
let preferenceSessionActive = false

/** 会话清理（退出/换账号）时重置同步态，避免把上一个账号的设置写到下一个账号 */
export function resetAppPreferenceSyncSession() {
  preferenceSessionActive = false
  preferenceSavedBaseline = ''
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
      /** 当前登录账号（拉取时由路由层写入，用于判断「账号侧为空」的归属） */
      preferenceOwner: '',
      ...DEFAULT_PREFERENCES,
    }
  },
  getters: {
    /** 是否存在尚未保存到账号的偏好改动（抽屉关闭/页面卸载前提示用） */
    hasUnsavedPreferenceChanges: (state) => {
      if (!preferenceSessionActive) return false
      const snapshot = {}
      for (const key of PREFERENCE_KEYS) snapshot[key] = state[key]
      return JSON.stringify(snapshot) !== preferenceSavedBaseline
    },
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
          const safe = sanitizePreferenceValue(key, value)
          if (safe !== null) this[key] = safe
        }
      }
      this.normalizeLayoutPreferences()
      this.applyThemeMode()
      this.applyReduceMotion()
      this.applyGrayscale()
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
      const snapshot = this.preferenceSnapshot()
      const serialized = JSON.stringify(snapshot)
      // 内容没变就不写；拖滑杆这类高频变更合并到下一帧，避免每像素都落一次 localStorage
      if (serialized === lastPersistedPreferences) return
      lastPersistedPreferences = serialized
      if (persistScheduled) return
      persistScheduled = true
      queueMicrotask(() => {
        persistScheduled = false
        lStorage.set(PREFERENCES_STORAGE_KEY, this.preferenceSnapshot())
      })
    },
    /** 统一写入入口：负责持久化与主题/动效的副作用 */
    setPreferences(patch = {}) {
      let touchedTheme = false
      let touchedMotion = false
      let touchedGrayscale = false
      for (const key of PREFERENCE_KEYS) {
        if (!(key in patch)) continue
        // 统一走同一套校验：颜色归一化、数值夹取、枚举与类型不符直接丢弃，避免脏值进入状态
        const value = key === 'primaryColor' ? normalizeHex(patch[key]) : patch[key]
        const safe = sanitizePreferenceValue(key, value)
        if (safe === null || this[key] === safe) continue
        this[key] = safe
        if (key === 'themeMode') touchedTheme = true
        if (key === 'reduceMotion') touchedMotion = true
        if (key === 'grayscale') touchedGrayscale = true
        if (key === 'sidebarCollapsed') this.setCollapsed(value)
      }
      this.persistPreferences()
      if (touchedTheme) this.applyThemeMode()
      if (touchedMotion) this.applyReduceMotion()
      if (touchedGrayscale) this.applyGrayscale()
      // 变更只写本机：账号侧在抽屉关闭（完成/×/遮罩）时统一保存一次，避免逐项请求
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
    /**
     * 纠正互相矛盾的布局组合：水平布局的主导航在顶栏内，
     * 若把顶栏也隐藏，用户将失去唯一导航入口（只剩页签与悬浮球），这里强制恢复顶栏。
     */
    normalizeLayoutPreferences() {
      if (this.layoutMode === 'horizontal' && !this.showHeader) this.showHeader = true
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
    /**
     * 灰色模式：整站去色（WCAG 之外的通用无障碍手段）。
     * 加在 body 上而不是 #app：弹层/抽屉 teleport 到 body，加在 #app 上会漏掉它们。
     */
    applyGrayscale() {
      if (typeof document === 'undefined') return
      document.body.classList.toggle('grayscale-mode', !!this.grayscale)
    },
    /** 侧边栏折叠：同步偏好，供下次进入与桌面端恢复时使用 */
    setSidebarCollapsed(collapsed) {
      this.setCollapsed(collapsed)
      this.setPreferences({ sidebarCollapsed: !!collapsed })
    },
    resetPreferences() {
      for (const key of PREFERENCE_KEYS) this[key] = DEFAULT_PREFERENCES[key]
      this.persistPreferences()
      this.applyThemeMode()
      this.applyReduceMotion()
      this.applyGrayscale()
      this.setCollapsed(this.sidebarCollapsed)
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
            const owner = String(lStorage.get(PREFERENCE_SYNC_OWNER_KEY) || '').toUpperCase()
            const currentUser = String(this.preferenceOwner || '').toUpperCase()
            if (owner && currentUser && owner === currentUser) {
              // 该账号此前同步过、记录已不存在 => 视为被删除：恢复默认并清除本机残留
              this.applyRemotePreference(DEFAULT_PREFERENCES)
              this.preferenceRemoteUpdatedTime = null
              this.preferenceSyncState = 'synced'
              preferenceSessionActive = true
              preferenceSavedBaseline = JSON.stringify(this.preferenceSnapshot())
              return
            }
            // 从未同步成功（首次使用 / 后端未就绪）：保留本机设置并尝试上行，避免每次刷新把本地设置冲掉
            preferenceSessionActive = true
            this.preferenceSyncState = 'idle'
            await this.pushPreferenceToServer()
            return
          }
          this.preferenceSyncState = 'syncing'
          this.applyRemotePreference(value)
          this.preferenceRemoteUpdatedTime = payload.updated_time || null
          this.preferenceSyncState = 'synced'
          preferenceSessionActive = true
          preferenceSavedBaseline = JSON.stringify(this.preferenceSnapshot())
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
    /** 由路由层在拿到用户信息后写入当前账号，供偏好归属判断使用 */
    setPreferenceOwner(username) {
      this.preferenceOwner = String(username || '')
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
        const safe = sanitizePreferenceValue(key, value[key])
        if (safe === null) continue
        this[key] = safe
        if (key === 'themeMode') touchedTheme = true
      }
      this.normalizeLayoutPreferences()
      this.persistPreferences()
      if (touchedTheme) this.applyThemeMode()
      this.applyReduceMotion()
      this.applyGrayscale()
      // 折叠态是布局状态而非纯展示值，需同步给侧边栏
      this.setCollapsed(!!this.sidebarCollapsed)
    },
    /** 立即上行当前偏好（调用方负责判定是否需要同步） */
    async pushPreferenceToServer() {
      // 本账号偏好尚未成功拉取前不上行：防止把上一个账号或本机旧值写到账号上
      if (!preferenceSessionActive) return
      // 已有保存在进行中：复用同一个请求，避免「完成」与关闭事件各发一次
      if (preferenceSavePromise) return preferenceSavePromise
      this.preferenceSyncState = 'syncing'
      preferenceSavePromise = (async () => {
        try {
          const res = await api.saveUserPreference({
            preference_key: 'appearance',
            preference_value: this.preferenceSnapshot(),
          })
          this.preferenceRemoteUpdatedTime = res?.data?.updated_time || null
          this.preferenceSyncState = 'synced'
          preferenceSavedBaseline = JSON.stringify(this.preferenceSnapshot())
          if (this.preferenceOwner) lStorage.set(PREFERENCE_SYNC_OWNER_KEY, String(this.preferenceOwner).toUpperCase())
        } catch (e) {
          this.preferenceSyncState = 'offline'
          console.error('[偏好同步] 上行账号偏好失败', e)
        } finally {
          preferenceSavePromise = null
        }
      })()
      return preferenceSavePromise
    },
    /**
     * 偏好抽屉关闭（完成 / × / 遮罩 / Esc）时统一保存。
     *
     * 只有当前值与账号侧已保存值不同才发一次请求：点「完成」后不再重复保存，
     * 未改任何项时也不会产生空保存。
     *
     * @returns {Promise<boolean>} 是否已保存到账号（未登录/无变更/失败时返回 false）
     */
    async savePreferencesOnClose() {
      this.persistPreferences()
      if (!preferenceSessionActive) return false
      if (JSON.stringify(this.preferenceSnapshot()) === preferenceSavedBaseline) return false
      await this.pushPreferenceToServer()
      return this.preferenceSyncState === 'synced'
    },
    /** 账号侧重置：删除服务端记录，并以服务端返回的默认值覆盖本地 */
    async resetPreferenceOnServer() {
      try {
        const res = await api.resetUserPreference({ preference_key: 'appearance' })
        const payload = res?.data || {}
        this.applyRemotePreference(payload.preference_value || DEFAULT_PREFERENCES)
        this.preferenceRemoteUpdatedTime = null
        this.preferenceSyncState = 'synced'
        preferenceSavedBaseline = JSON.stringify(this.preferenceSnapshot())
      } catch (e) {
        this.preferenceSyncState = 'offline'
        console.error('[偏好同步] 重置账号偏好失败', e)
      }
    },
  },
})
