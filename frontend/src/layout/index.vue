<template>
  <n-layout has-sider wh-full class="app-shell" :style="layoutCssVars">
    <n-layout-sider
        v-if="showSider"
        class="app-sider"
        :class="{ 'has-custom-bg': hasSidebarBg }"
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
          :class="{ 'has-custom-bg': hasHeaderBg }"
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
      <footer v-if="appStore.showFooter" class="app-footer" :class="{ 'has-custom-bg': hasFooterBg }">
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
const hasHeaderBg = computed(() => !!appStore.headerBgColor)
const hasSidebarBg = computed(() => !!appStore.sidebarBgColor)
const hasFooterBg = computed(() => !!appStore.footerBgColor)

/**
 * 区域背景：未自定义时回落主题色；渐变由主色向同色系的浅/深偏移派生，
 * 只用一个颜色 + 一个开关，避免让用户维护两个色值。
 */
function resolveRegionBackground(color, gradient, isDark) {
  if (!color) return ''
  if (!gradient) return color
  const toward = isDark ? '#FFFFFF' : '#000000'
  return `linear-gradient(135deg, ${color} 0%, color-mix(in srgb, ${color} 62%, ${toward}) 100%)`
}

const layoutCssVars = computed(() => {
  const isDark = appStore.isDark
  const vars = {
    '--app-header-height': `${header.height}px`,
    '--app-tags-height': `${tags.height}px`,
    '--app-footer-height': '32px',
    '--app-sidebar-width': isDoubleLayout.value ? '264px' : '220px',
    '--app-sidebar-collapsed-width': '64px',
  }
  const headerBg = resolveRegionBackground(appStore.headerBgColor, appStore.headerGradient, isDark)
  if (headerBg) vars['--app-header-bg'] = headerBg
  if (appStore.headerTextColor) vars['--app-header-text'] = appStore.headerTextColor
  const sidebarBg = resolveRegionBackground(appStore.sidebarBgColor, appStore.sidebarGradient, isDark)
  if (sidebarBg) vars['--app-sidebar-bg'] = sidebarBg
  if (appStore.sidebarTextColor) vars['--app-sidebar-text'] = appStore.sidebarTextColor
  if (appStore.sidebarActiveBgColor) vars['--app-sidebar-active-bg'] = appStore.sidebarActiveBgColor
  const footerBg = resolveRegionBackground(appStore.footerBgColor, appStore.footerGradient, isDark)
  if (footerBg) vars['--app-footer-bg'] = footerBg
  if (appStore.footerTextColor) vars['--app-footer-text'] = appStore.footerTextColor
  return vars
})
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
    // PC：恢复用户上次的侧栏折叠选择，而不是每次强制展开
    appStore.setCollapsed(!!appStore.sidebarCollapsed)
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
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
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
  background: var(--app-header-bg, var(--n-color));
  color: var(--app-header-text, inherit);
  box-shadow: 0 1px 0 color-mix(in srgb, var(--n-text-color) 8%, transparent);
  position: relative;
  z-index: var(--kc-z-raised);
  transition: background-color var(--kc-dur-base) ease, color var(--kc-dur-base) ease;
}

/* 自定义顶栏底色时，文字与图标统一跟随「默认字体颜色」：
   Naive 的面包屑/菜单分别读 textColor2/textColor3，这里一并覆盖，避免深底深字看不清 */
.app-header.has-custom-bg {
  --n-text-color: var(--app-header-text, #FFFFFF);
  --n-text-color-2: var(--app-header-text, #FFFFFF);
  --n-text-color-3: color-mix(in srgb, var(--app-header-text, #FFFFFF) 78%, transparent);
  color: var(--app-header-text, #FFFFFF);
}

.app-header.has-custom-bg :deep(.n-icon),
.app-header.has-custom-bg :deep(.header-action),
.app-header.has-custom-bg :deep(.n-breadcrumb-item),
.app-header.has-custom-bg :deep(.n-breadcrumb-item__link) {
  color: var(--app-header-text, inherit);
}

.app-header.has-custom-bg :deep(.n-breadcrumb-item__link:hover) {
  color: var(--app-header-text, inherit);
  opacity: 0.8;
}

/* 水平布局：导航在顶栏内，菜单项文字同样跟随 */
.app-header.has-custom-bg :deep(.horizontal-menu .n-menu-item-content) {
  --n-item-text-color: var(--app-header-text, #FFFFFF);
  --n-item-text-color-hover: var(--app-header-text, #FFFFFF);
  --n-item-text-color-active: var(--app-header-text, #FFFFFF);
  --n-item-icon-color: var(--app-header-text, #FFFFFF);
  --n-item-icon-color-hover: var(--app-header-text, #FFFFFF);
  --n-item-icon-color-active: var(--app-header-text, #FFFFFF);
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
  /* 与 --kc-surface-subtle（深色 #101014）同源：改用令牌，避免深色底两处维护 */
  background: var(--kc-surface-subtle);
}

.app-sider {
  box-shadow: 1px 0 0 color-mix(in srgb, var(--n-text-color) 7%, transparent);
  z-index: var(--kc-z-lifted);
  background: var(--app-sidebar-bg, var(--n-color));
  transition: background-color var(--kc-dur-base) ease;
}

/* 侧边栏自定义背景：把菜单项文字/图标与选中态一并接管，保证对比度 */
.app-sider.has-custom-bg :deep(.n-layout-sider-scroll-container) {
  background: var(--app-sidebar-bg);
}

.app-sider.has-custom-bg :deep(.n-menu .n-menu-item-content) {
  --n-item-text-color: var(--app-sidebar-text, rgba(255, 255, 255, 0.78));
  --n-item-text-color-hover: var(--app-sidebar-text, #FFFFFF);
  --n-item-text-color-active: var(--app-sidebar-text, #FFFFFF);
  --n-item-text-color-child-active: var(--app-sidebar-text, #FFFFFF);
  --n-item-icon-color: var(--app-sidebar-text, rgba(255, 255, 255, 0.78));
  --n-item-icon-color-hover: var(--app-sidebar-text, #FFFFFF);
  --n-item-icon-color-active: var(--app-sidebar-text, #FFFFFF);
  color: var(--app-sidebar-text, inherit);
}

.app-sider.has-custom-bg :deep(.n-menu .n-menu-item-content--selected::before),
.app-sider.has-custom-bg :deep(.n-menu .n-menu-item-content:hover::before) {
  background-color: var(--app-sidebar-active-bg, color-mix(in srgb, var(--primary-color) 16%, transparent));
}

.app-sider.has-custom-bg :deep(.side-logo) {
  color: var(--app-sidebar-text, #FFFFFF);
}

.app-sider :deep(.n-layout-sider-scroll-container) {
  height: 100%;
}

.app-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-3);
  flex-shrink: 0;
  height: var(--app-footer-height);
  padding: 0 var(--kc-space-4);
  font-size: var(--kc-fs-2xs);
  line-height: 1;
  color: var(--app-footer-text, var(--n-text-color-3));
  background: var(--app-footer-bg, var(--n-color));
  box-shadow: 0 -1px 0 color-mix(in srgb, var(--n-text-color) 6%, transparent);
  font-variant-numeric: tabular-nums;
  transition: background-color var(--kc-dur-base) ease, color var(--kc-dur-base) ease;
}

.app-footer__meta {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-2);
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
  z-index: var(--kc-z-floating-top);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  /* 垂直居中于顶栏：顶栏隐藏/高度调整时跟随 */
  top: calc((var(--app-header-height, 60px) - 34px) / 2);
  width: 34px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: var(--kc-radius-md);
  color: var(--n-text-color-2);
  background: var(--n-color);
  box-shadow:
    0 1px 2px color-mix(in srgb, var(--n-text-color) 10%, transparent),
    0 10px 24px -18px color-mix(in srgb, var(--n-text-color) 55%, transparent);
  cursor: pointer;
  transition: color var(--kc-dur-fast) ease, transform var(--kc-dur-fast) ease;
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
