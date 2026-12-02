/**
 * 已保存用例「执行」：拉取步骤树、加载引用脚本、打开 ExecConfigModal（用例列表等入口）
 */
import api from '@/api'
import { mapBackendStep, buildQuoteStepsMapFromSteps } from './stepTreeMap'

export function toPositiveCaseId(v) {
  if (v == null || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < 1) return null
  return Math.floor(n)
}

export function resolveCaseIdFromSteps(steps, fallbackCaseId) {
  const fromParam = toPositiveCaseId(fallbackCaseId)
  if (fromParam != null) return fromParam
  let found = null
  const walk = (arr) => {
    if (!Array.isArray(arr) || found != null) return
    for (const s of arr) {
      const cid = s?.original?.case_id ?? s?.case_id
      const n = toPositiveCaseId(cid)
      if (n != null) {
        found = n
        return
      }
      walk(s.children)
    }
  }
  walk(steps)
  return found
}

/**
 * @param {import('vue').Ref} execConfigModalRef ExecConfigModal 组件 ref
 * @param {{ caseId?: *, caseCode?: string, projectOptions?: Array, executeType?: string }} options
 * @param executeType 后端 execute_type：用例列表一般为「定时执行」
 */
export async function openSavedCaseExecModal(
    execConfigModalRef,
    { caseId, caseCode, projectOptions = [], executeType = '定时执行' },
) {
  const params = {}
  if (caseId) params.case_id = caseId
  if (caseCode) params.case_code = caseCode

  const res = await api.getAutoTestStepTree(params)
  const data = Array.isArray(res?.data) ? res.data : []
  const execSourceSteps = data.map(mapBackendStep).filter(Boolean)
  // 树响应已内嵌引用链，零请求填充引用内层映射
  const quoteStepsMap = buildQuoteStepsMapFromSteps(execSourceSteps)

  const resolveCaseId = () => resolveCaseIdFromSteps(execSourceSteps, caseId)
  const numericCaseId = resolveCaseId()
  if (numericCaseId == null) {
    window.$message?.warning?.('缺少用例 ID（case_id），无法执行，请先保存用例或从用例管理进入')
    return
  }

  await execConfigModalRef.value?.openRun({
    sourceSteps: execSourceSteps,
    quoteStepsMap: { ...quoteStepsMap },
    caseId: numericCaseId,
    projectOptions,
    resolveCaseId,
    executeType,
  })
}
