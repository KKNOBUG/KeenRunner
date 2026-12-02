/**
 * 用例编辑跨页签联动：任务抽屉以新浏览器页签打开用例编辑（抽屉保持打开），
 * 编辑页保存成功后经 localStorage 事件通知同源其他页签刷新已选脚本。
 * storage 事件只在其他页签触发，天然满足「编辑页广播、任务抽屉订阅」的单向通知。
 */

const CASE_SAVED_KEY = 'krun_case_saved_event'
const CASE_EDITOR_PATH = '/autotest/steps'

/**
 * 解析用例编辑页地址，供锚点新页签打开；编辑页按 case_id/case_code 自行拉取步骤树，无需携带行数据。
 * 用例标识缺失或当前账号未授权用例编辑菜单时返回 null（渲染为纯文本，避免开出 404 页签）。
 */
export function resolveCaseEditorHref(router, row) {
  const caseId = Number(row?.case_id)
  if (!Number.isFinite(caseId) || caseId <= 0) return null
  if (!router.getRoutes().some((r) => r.path === CASE_EDITOR_PATH)) return null
  const query = { case_id: String(caseId) }
  if (row.case_code) query.case_code = String(row.case_code)
  return router.resolve({ path: CASE_EDITOR_PATH, query }).href
}

/** 用例编辑页保存成功后调用：写入事件键，同源其他页签经 storage 事件感知 */
export function broadcastCaseSaved(caseId) {
  const id = Number(caseId)
  if (!Number.isFinite(id) || id <= 0) return
  try {
    // ts 保证连续两次保存写入值不同，避免同值写入不触发 storage 事件
    window.localStorage.setItem(CASE_SAVED_KEY, JSON.stringify({ case_id: id, ts: Date.now() }))
  } catch (_) {
    // 隐私模式等写入受限场景不阻断保存主流程
  }
}

/** 订阅其他页签的用例保存事件，返回取消订阅函数 */
export function subscribeCaseSaved(handler) {
  const onStorage = (e) => {
    if (e.key !== CASE_SAVED_KEY || !e.newValue) return
    let payload = null
    try {
      payload = JSON.parse(e.newValue)
    } catch (_) {
      return
    }
    const id = Number(payload?.case_id)
    if (Number.isFinite(id) && id > 0) handler({ case_id: id })
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}