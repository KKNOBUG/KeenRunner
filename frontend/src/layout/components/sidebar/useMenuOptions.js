import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAppStore, usePermissionStore } from '@/store'
import { isExternal, renderCustomIcon, renderIcon } from '@/utils'
import { domainText } from '@/utils/common/domainText'

/**
 * 菜单树构建与选中/跳转逻辑：侧边栏、双列主栏、水平导航共用同一份数据，
 * 避免三种布局各自维护一套路径拼接规则（否则切换布局可能点不进同一页面）。
 */
export function resolveMenuPath(basePath, path) {
  if (isExternal(path)) return path
  return (
    '/' +
    [basePath, path]
      .filter((item) => !!item && item !== '/')
      .map((item) => item.replace(/(^\/)|(\/$)/g, ''))
      .join('/')
  )
}

function resolveMenuIcon(meta) {
  if (meta?.customIcon) return renderCustomIcon(meta.customIcon, { size: 18 })
  if (meta?.icon) return renderIcon(meta.icon, { size: 18 })
  return null
}

/** 把后端菜单路由转换成 n-menu 的 options，保留目录层级并处理单子路由折叠与排序 */
export function buildMenuItem(route, basePath = '') {
  let menuItem = {
    label: domainText((route.meta && route.meta.title) || route.name),
    key: route.name,
    path: resolveMenuPath(basePath, route.path),
    icon: resolveMenuIcon(route.meta),
    order: route.meta?.order || 0,
  }

  const visibleChildren = route.children
    ? route.children.filter((item) => item.name && !item.isHidden)
    : []

  if (!visibleChildren.length) {
    // 无子菜单的叶子路由会被包装成 path='' 的隐藏默认子路由，激活时 route.name 是该默认子路由的 name
    const defaultChild = route.children?.find(child => child.path === '' && child.isHidden)
    if (defaultChild) menuItem.key = defaultChild.name
    return menuItem
  }

  if (visibleChildren.length === 1 && route.meta?.menuType !== 'catalog') {
    // 目录始终保留层级；其他节点的单个子路由提升展示
    const singleRoute = visibleChildren[0]
    menuItem = {
      ...menuItem,
      label: domainText(singleRoute.meta?.title || singleRoute.name),
      key: singleRoute.name,
      path: resolveMenuPath(menuItem.path, singleRoute.path),
      icon: resolveMenuIcon(singleRoute.meta),
    }
    const visibleItems = singleRoute.children
      ? singleRoute.children.filter((item) => item.name && !item.isHidden)
      : []

    if (visibleItems.length === 1) {
      menuItem = buildMenuItem(visibleItems[0], menuItem.path)
    } else if (visibleItems.length > 1) {
      menuItem.children = visibleItems
        .map((item) => buildMenuItem(item, menuItem.path))
        .sort((a, b) => a.order - b.order)
    }
  } else {
    menuItem.children = visibleChildren
      .map((item) => buildMenuItem(item, menuItem.path))
      .sort((a, b) => a.order - b.order)
  }
  return menuItem
}

/** 是否命中菜单项（自身或任意后代） */
export function menuItemContainsKey(item, key) {
  if (!item || !key) return false
  if (item.key === key) return true
  return (item.children || []).some((child) => menuItemContainsKey(child, key))
}

export function useMenuOptions() {
  const router = useRouter()
  const route = useRoute()
  const permissionStore = usePermissionStore()
  const appStore = useAppStore()

  const activeKey = computed(() => route.meta?.activeMenu || route.name)

  const menuOptions = computed(() =>
    permissionStore.menus.map((item) => buildMenuItem(item)).sort((a, b) => a.order - b.order),
  )

  function handleMenuSelect(key, item) {
    if (!item) return
    if (isExternal(item.path)) {
      window.open(item.path)
      return
    }
    if (item.path === route.path) {
      appStore.reloadPage()
      return
    }
    router.push(item.path)
  }

  return { menuOptions, activeKey, handleMenuSelect }
}
