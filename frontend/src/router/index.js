import {createRouter, createWebHashHistory, createWebHistory} from 'vue-router'
import {setupRouterGuard} from './guard'
import {basicRoutes, EMPTY_ROUTE, NOT_FOUND_ROUTE} from './routes'
import {getToken, isNullOrWhitespace} from '@/utils'
import {useAppStore, usePermissionStore, useUserStore} from '@/store'

const isHash = import.meta.env.VITE_USE_HASH === 'true'
export const router = createRouter({
    history: isHash ? createWebHashHistory('/') : createWebHistory('/'),
    routes: basicRoutes,
    scrollBehavior: () => ({left: 0, top: 0}),
})

export async function setupRouter(app) {
    await addDynamicRoutes()
    setupRouterGuard(router)
    app.use(router)
}

export async function resetRouter() {
    const basicRouteNames = getRouteNames(basicRoutes)
    router.getRoutes().forEach((route) => {
        const name = route.name
        if (!basicRouteNames.includes(name) && name !== NOT_FOUND_ROUTE.name) {
            router.removeRoute(name)
        }
    })
}

let dynamicRoutesPromise = null

export function addDynamicRoutes() {
    if (!dynamicRoutesPromise) {
        dynamicRoutesPromise = loadDynamicRoutes().finally(() => {
            dynamicRoutesPromise = null
        })
    }
    return dynamicRoutesPromise
}

async function loadDynamicRoutes() {
    const token = getToken()

    // 没有token情况
    if (isNullOrWhitespace(token)) {
        console.info("没有token的情况");
        router.addRoute(EMPTY_ROUTE)
        return
    }
    // 有token的情况
    const userStore = useUserStore()
    const permissionStore = usePermissionStore()
    !userStore.userId && (await userStore.getUserInfo())
    // getUserInfo 内 401 可能已清理会话，无有效 token 时不再拉取菜单与接口权限
    if (isNullOrWhitespace(getToken())) return
    // 账号偏好拉取放在动态路由之后：首次登录与刷新都会走到这里，不依赖路由级接口是否已下发；
    // 函数内部有竞态标记，重复调用只请求一次，失败也不阻断进入系统
    const appStore = useAppStore()
    try {
        const accessRoutes = await permissionStore.generateRoutes()
        await permissionStore.getAccessApis()
        accessRoutes.forEach((route) => {
            router.hasRoute(route.name) && router.removeRoute(route.name);
            router.addRoute(route);
        });
        router.hasRoute(EMPTY_ROUTE.name) && router.removeRoute(EMPTY_ROUTE.name)
        !router.hasRoute(NOT_FOUND_ROUTE.name) && router.addRoute(NOT_FOUND_ROUTE);
        appStore.setPreferenceOwner(userStore.username)
        appStore.loadPreferenceFromServer()
    } catch (error) {
        console.error('error', error)
        userStore.clearSession()
    }
}

export function getRouteNames(routes) {
    return routes.map((route) => getRouteName(route)).flat(1)
}

function getRouteName(route) {
    const names = [route.name]
    if (route.children && route.children.length) {
        names.push(...route.children.map((item) => getRouteName(item)).flat(1))
    }
    return names
}
