<template>
  <n-layout has-sider wh-full class="app-shell" :style="layoutCssVars">
    <n-layout-sider
        v-if="showSider"
        class="app-sider"
        collapse-mode="width"
        :collapsed-width="64"
        :width="siderWidth"
        :native-scrollbar="false"
        :collapsed="appStore.collapsed"
    >
      <DoubleSidebar v-if="isDoubleLayout" />
      <SideBar v-else />
    </n-layout-sider>

    <article flex-col flex-1 overflow-hidden>
      <header
          v-if="appStore.showHeader"
          class="app-header flex items-center px-15"
      >
        <AppHeader
            :show-collapse="!isHorizontalLayout"
            :show-breadcrumb="appStore.showBreadcrumb && !isHorizontalLayout"
        >
          <template v-if="isHorizontalLayout" #nav>
            <HorizontalMenu />
          </template>
        </AppHeader>
      </header>
      <section v-if="appStore.showTags" class="app-tags" hidden sm:block>
        <AppTags />
      </section>
      <section class="app-content" flex-1 overflow-hidden>
        <AppMain />
        <Watermark />
      </section>
      <footer v-if="appStore.showFooter" class="app-footer">
        <span class="app-footer__brand">© {{ currentYear }} {{ appTitle }}</span>
        <span class="app-footer__meta">
          <span>运行环境 · {{ buildMode }}</span>
          <span class="app-footer__sep" aria-hidden="true"></span>
          <span>内部系统 · 请勿外传</span>
        </span>
      </footer>
    </article>
  </n-layout>

  <!-- 顶栏隐藏后仍需能找回偏好设置：保留一个轻量悬浮入口 -->
  <button
      v-if="!appStore.showHeader"
      type="button"
      class="floating-pref-trigger"
      title="偏好设置"
      aria-label="打开偏好设置"
      @click="appStore.openPreferences()"
  >
    <icon-mdi:cog-outline />
  </button>

  <PreferencesDrawer />
  <FloatingAssistant />
</template>

<script setup>
import AppHeader from './components/header/index.vue'
import SideBar from './components/sidebar/index.vue'
import DoubleSidebar from './components/sidebar/DoubleSidebar.vue'
import HorizontalMenu from './components/header/components/HorizontalMenu.vue'
import AppMain from './components/AppMain.vue'
import AppTags from './components/tags/index.vue'
import PreferencesDrawer from './components/preferences/index.vue'
import Watermark from './components/Watermark.vue'
import FloatingAssistant from './components/FloatingAssistant.vue'
import { useAppStore, useStepEditorStore } from '@/store'
import { header, tags } from '~/settings'

// 移动端适配
import { useBreakpoints } from '@vueuse/core'

const appStore = useAppStore()
const appTitle = import.meta.env.VITE_TITLE || 'Keen Runner'
const buildMode = import.meta.env.MODE === 'production' ? '生产' : '开发'
const currentYear = new Date().getFullYear()

const breakpointsEnum = {
  xl: 1600,
  lg: 1199,
  md: 991,
  sm: 666,
  xs: 575,
}
const breakpoints = reactive(useBreakpoints(breakpointsEnum))
const isMobile = breakpoints.smaller('sm')
const isPad = breakpoints.between('sm', 'md')
const isPC = breakpoints.greater('md')

const isHorizontalLayout = computed(() => appStore.layoutMode === 'horizontal')
const isDoubleLayout = computed(() => appStore.layoutMode === 'double')
const showSider = computed(() => appStore.showSidebar && !isHorizontalLayout.value)

/**
 * 布局尺寸全部由 CSS 变量驱动（AppPage 上覆盖即可做页面级微调，无需改组件）：
 * --app-header-height / --app-tags-height / --app-footer-height / --app-sidebar-width / --app-sidebar-collapsed-width
 */
const layoutCssVars = computed(() => ({
  '--app-header-height': `${header.height}px`,
  '--app-tags-height': `${tags.height}px`,
  '--app-footer-height': '32px',
  '--app-sidebar-width': isDoubleLayout.value ? '264px' : '220px',
  '--app-sidebar-collapsed-width': '64px',
}))
const siderWidth = computed(() => (isDoubleLayout.value ? 264 : 220))

watchEffect(() => {
  if (isMobile.value) {
    // Mobile
    appStore.setCollapsed(true)
    appStore.setFullScreen(false)
  }

  if (isPad.value) {
    // IPad
    appStore.setCollapsed(true)
    appStore.setFullScreen(false)
  }

  if (isPC.value) {
    // PC
    appStore.setCollapsed(false)
    appStore.setFullScreen(true)
  }
})

// 浏览器刷新/关闭兜底：任一用例编辑实例有未保存修改时弹出浏览器原生确认
const handleBeforeUnload = (event) => {
  if (!useStepEditorStore().hasAnyDirtyEditor) return
  event.preventDefault()
  event.returnValue = ''
}
onMounted(() => window.addEventListener('beforeunload', handleBeforeUnload))
onBeforeUnmount(() => window.removeEventListener('beforeunload', handleBeforeUnload))
</script>

<style scoped>
/* 以柔和阴影替代硬描边：切换深浅色底色时边界自然过渡 */
.app-shell {
  --app-header-height: 60px;
  --app-tags-height: 50px;
  --app-footer-height: 32px;
  --app-sidebar-width: 220px;
  --app-sidebar-collapsed-width: 64px;
}

.app-header {
  flex-shrink: 0;
  height: var(--app-header-height);
  background: var(--n-color);
  box-shadow: 0 1px 0 color-mix(in srgb, var(--n-text-color) 8%, transparent);
  position: relative;
  z-index: 2;
}

.app-tags {
  flex-shrink: 0;
  height: var(--app-tags-height);
  background: var(--n-color);
  box-shadow: 0 1px 0 color-mix(in srgb, var(--n-text-color) 6%, transparent);
}

.app-content {
  position: relative;
  min-height: 0;
  background: var(--n-color-embedded);
}

html.dark .app-content {
  background: #101014;
}

.app-sider {
  box-shadow: 1px 0 0 color-mix(in srgb, var(--n-text-color) 7%, transparent);
  z-index: 3;
}

.app-sider :deep(.n-layout-sider-scroll-container) {
  height: 100%;
}

.app-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-shrink: 0;
  height: var(--app-footer-height);
  padding: 0 16px;
  font-size: 11px;
  line-height: 1;
  color: var(--n-text-color-3);
  background: var(--n-color);
  box-shadow: 0 -1px 0 color-mix(in srgb, var(--n-text-color) 6%, transparent);
  font-variant-numeric: tabular-nums;
}

.app-footer__meta {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.app-footer__sep {
  width: 1px;
  height: 10px;
  background: color-mix(in srgb, var(--n-text-color) 14%, transparent);
}

/* 顶栏隐藏时的兜底设置入口 */
.floating-pref-trigger {
  position: fixed;
  top: 14px;
  right: 14px;
  z-index: 20;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  /* 垂直居中于顶栏：顶栏隐藏/高度调整时跟随 */
  top: calc((var(--app-header-height, 60px) - 34px) / 2);
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: 10px;
  color: var(--n-text-color-2);
  background: var(--n-color);
  box-shadow:
    0 1px 2px color-mix(in srgb, var(--n-text-color) 10%, transparent),
    0 10px 24px -18px color-mix(in srgb, var(--n-text-color) 55%, transparent);
  cursor: pointer;
  transition: color 0.16s ease, transform 0.16s ease;
}

.floating-pref-trigger:hover {
  color: var(--primary-color);
  transform: translateY(-1px);
}

@media (max-width: 666px) {
  .app-footer {
    display: none;
  }
}
</style>
