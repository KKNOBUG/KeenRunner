<template>
  <router-view v-slot="{ Component, route }">
    <!-- KeepAlive 的 include 匹配的是组件名（defineOptions），不是路由名；使用 meta.componentName 或 route.name 作为组件名 -->
    <!-- aliveKeys 以 route.path 为重置键：路由名已改为菜单全路径+ID 派生，缓存重置只认 path，与菜单名彻底解耦 -->
    <KeepAlive :include="keepAliveComponentNames" :max="KEEPALIVE_MAX">
      <component
          :is="Component"
          v-if="appStore.reloadFlag"
          :key="resolveComponentKey(route)"
      />
    </KeepAlive>
  </router-view>
</template>

<script setup>
import { useAppStore } from '@/store'
import { useRouter } from 'vue-router'
import { CASE_EDITOR_PATH, resolveCaseEditorKey } from '@/utils/common/caseEditorOpen'
const appStore = useAppStore()
const router = useRouter()

const allRoutes = router.getRoutes()

/**
 * KeepAlive 缓存上限。
 * 用例编辑器按 _tid 每开一条用例就多一个实例，关闭页签时 VNode 会被 KeepAlive 继续缓存
 * （Vue 的 KeepAlive 不会因页签关闭而销毁实例），不设上限会随使用时长无界增长，
 * 实测每次开关约留 3MB，几十轮后内存吃紧会出现整页白屏、刷新即恢复。
 * 上限 = 常驻缓存页面（菜单 keepalive 共 13 个）+ 用例编辑页签上限（10）+ 余量，
 * 既能兜住"同时打开的页签状态"，又能让已关闭页签的实例被 LRU 淘汰。
 */
const KEEPALIVE_MAX = 26

/** 递归收集需缓存的组件名：KeepAlive 的 include 匹配组件名（defineOptions），非路由名 */
function collectKeepAliveNames(routes, result = []) {
  for (const r of routes) {
    if (r.meta?.keepAlive) {
      const name = r.meta.componentName || r.name
      if (name && !result.includes(name)) result.push(name)
    }
    if (r.children?.length) collectKeepAliveNames(r.children, result)
  }
  return result
}

const keepAliveComponentNames = computed(() => collectKeepAliveNames(allRoutes))

/**
 * KeepAlive 实例键：
 * - 右键「重新加载」置 aliveKeys 时间戳前缀，同 path 的全部实例一起强制重建（前缀隔离互不撞键）
 * - 用例编辑页按编辑实例标识缓存（_tid 优先）：每条用例页签一个独立实例、独立脏状态
 * - 其余 keepAlive 页面沿用 path，非缓存页面用 fullPath（原口径）
 */
function resolveComponentKey(route) {
  let base = route.meta?.keepAlive ? route.path : route.fullPath
  if (route.path === CASE_EDITOR_PATH) {
    base = `${route.path}:${resolveCaseEditorKey(route.fullPath)}`
  }
  const aliveKey = appStore.aliveKeys[route.path]
  return aliveKey ? `${aliveKey}|${base}` : base
}
</script>
