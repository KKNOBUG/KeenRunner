import {getToken, isNullOrWhitespace} from '@/utils'
import {NOT_FOUND_ROUTE} from '../routes'


// 白名单，包含无需验证 token 的路径
const WHITE_LIST = ['/login', '/404'];
const routeRecoveryAttempts = new Set();

export function createAuthGuard(router) {
    router.beforeEach(async (to) => {
        const token = getToken()

        /** 没有 token 的情况 */
        if (isNullOrWhitespace(token)) {
            // 如果当前路径在白名单中，直接放行
            if (WHITE_LIST.includes(to.path)) {
                return true;
            }
            // 重定向到登录页，并记录原路径
            return {path: '/login', query: {...to.query, redirect: to.path}};
        }

        /** 有 token 的情况 */
        if (to.path === '/login') {
            // 有 token 时访问登录页，重定向到首页
            return {path: '/'};
        }

        // 会话重置或跨标签页重新登录后动态路由可能未挂载，经兜底路由进入守卫后补齐路由并重放原导航
        const redirectedTarget = to.path === '/404' ? to.redirectedFrom?.fullPath : null;
        const targetFullPath = redirectedTarget || to.fullPath;
        const isRecoveryRetry = routeRecoveryAttempts.has(targetFullPath);
        routeRecoveryAttempts.delete(targetFullPath);
        const isUnmatched = !to.matched.length || to.name === NOT_FOUND_ROUTE.name || Boolean(redirectedTarget);
        if (isUnmatched && !isRecoveryRetry) {
            routeRecoveryAttempts.add(targetFullPath);
            const {addDynamicRoutes} = await import('@/router');
            await addDynamicRoutes();
            if (isNullOrWhitespace(getToken())) {
                routeRecoveryAttempts.delete(targetFullPath);
                return {path: '/login', query: {...to.query, redirect: to.path}};
            }
            return targetFullPath;
        }

        // 其他情况正常放行
        return true;
    })
}


