import { computed } from 'vue'
import { usePermissionStore, useUserStore } from '@/store'

/**
 * 个人中心页数据组装。
 *
 * 数据全部来自登录后已加载的 user/permission store，页面无额外请求：
 * 身份卡取 userStore；统计卡中「拥有权限/可访问模块」取 permission store 的
 * 接口权限键与业务菜单树；「加入天数」由注册时间(created_time)按自然日差换算。
 */
export function useProfile() {
  const userStore = useUserStore()
  const permissionStore = usePermissionStore()

  /** 主角色名：超管固定“超级管理员”，其次取首个绑定角色，无绑定按“普通成员” */
  const primaryRoleName = computed(() => {
    if (userStore.isSuperUser) return '超级管理员'
    return userStore.roles[0]?.role_name || '普通成员'
  })

  /** 账号状态文本：state 0 启用、1 禁用 */
  const stateText = computed(() => (userStore.state === 0 ? '正常' : '禁用'))

  /** 注册日期（YYYY-MM-DD），无注册时间时返回占位符 */
  const joinDate = computed(() => (userStore.createdTime || '').slice(0, 10) || '—')

  /** 加入天数：注册时间至今的自然日差（'-' 替换为 '/' 兼容 Safari 日期解析） */
  const joinDays = computed(() => {
    const createdTime = userStore.createdTime
    if (!createdTime) return null
    const created = new Date(String(createdTime).replace(/-/g, '/'))
    if (Number.isNaN(created.getTime())) return null
    return Math.max(Math.floor((Date.now() - created.getTime()) / 86400000), 0)
  })

  /** 拥有权限：后端下发的接口权限键数量 */
  const apiCount = computed(() => permissionStore.accessApis.length)

  /** 可访问模块：后端菜单树中一级可见目录数量（不含首页等静态路由） */
  const moduleCount = computed(() => permissionStore.accessRoutes.filter((route) => !route.isHidden).length)

  /** 角色数量：超管语义上拥有全部角色按 1 计，否则取绑定角色数 */
  const roleCount = computed(() => (userStore.isSuperUser ? 1 : userStore.roles.length))

  /** 角色摘要：角色名顿号拼接，无绑定按“普通成员” */
  const roleSummary = computed(() => {
    if (userStore.isSuperUser) return '超级管理员'
    if (!userStore.roles.length) return '普通成员'
    return userStore.roles.map((role) => role.role_name).join('、')
  })

  return {
    primaryRoleName,
    stateText,
    joinDate,
    joinDays,
    apiCount,
    moduleCount,
    roleCount,
    roleSummary,
  }
}
