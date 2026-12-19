<template>
  <n-config-provider
    wh-full
    :locale="naiveLocale"
    :date-locale="naiveDateLocale"
    :theme="appStore.isDark ? darkTheme : undefined"
    :theme-overrides="themeOverrides"
  >
    <n-loading-bar-provider>
      <n-dialog-provider>
        <n-notification-provider>
          <n-message-provider>
            <slot></slot>
            <NaiveProviderContent />
          </n-message-provider>
        </n-notification-provider>
      </n-dialog-provider>
    </n-loading-bar-provider>
  </n-config-provider>
</template>

<script setup>
import { computed, defineComponent, h, watchEffect } from 'vue'
import {
  zhCN,
  dateZhCN,
  enUS,
  dateEnUS,
  darkTheme,
  useLoadingBar,
  useDialog,
  useMessage,
  useNotification,
} from 'naive-ui'
import { kebabCase } from 'lodash-es'
import { setupMessage, setupDialog } from '@/utils'
import { naiveThemeOverrides } from '~/settings'
import { buildThemeOverrides } from '~/settings/appearance'
import { useAppStore } from '@/store'

const appStore = useAppStore()

/**
 * Naive 组件内置文案（分页「/ 页」、日期选择器、空数据、表格等）随界面语言切换。
 * 只切 vue-i18n 会让这些内置文案一直是中文，英文界面里留下「10 / 页」这类断点。
 */
const naiveLocale = computed(() => (appStore.locale === 'en' ? enUS : zhCN))
const naiveDateLocale = computed(() => (appStore.locale === 'en' ? dateEnUS : dateZhCN))

// 启动时应用本地偏好（主题模式/品牌色/布局），必须在首屏渲染前完成
appStore.initPreferences()

/** 静态字号/语义色 + 当前品牌色的 Naive 主题覆盖 */
const themeOverrides = computed(() =>
  buildThemeOverrides(naiveThemeOverrides, appStore.primaryColor, appStore.isDark),
)

// 主题令牌同步到 CSS 变量：UnoCSS 的 color-primary 与自定义 SCSS 都消费这一组变量
watchEffect(() => {
  const common = themeOverrides.value.common
  const root = document.documentElement
  for (const key in common) {
    root.style.setProperty(`--${kebabCase(key)}`, common[key] || '')
  }
  root.style.setProperty('--primary-color-active', common.primaryColorPressed || common.primaryColor)
  window.localStorage.setItem('__THEME_COLOR__', common.primaryColor || '')
})

// 挂载naive组件的方法至window, 以便在全局使用
function setupNaiveTools() {
  window.$loadingBar = useLoadingBar()
  window.$notification = useNotification()

  window.$message = setupMessage(useMessage())
  window.$dialog = setupDialog(useDialog())
}

const NaiveProviderContent = defineComponent({
  setup() {
    setupNaiveTools()
  },
  render() {
    return h('div')
  },
})
</script>
