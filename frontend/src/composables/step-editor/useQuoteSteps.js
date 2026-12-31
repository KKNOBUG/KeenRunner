import { ref } from 'vue'
import api from '@/api'
import { mapBackendStep, forEachStep, isQuoteStepType, buildQuoteStepsMapFromSteps } from '@/views/api_automation/steps/utils/stepTreeMap'

export { isQuoteStepType }

const QUOTE_INNER_PREFIX = 'quote-inner:'

export const getQuoteInnerKey = (quoteStepId, innerIdOrIndex) =>
    `${QUOTE_INNER_PREFIX}${quoteStepId}:${encodeURIComponent(String(innerIdOrIndex))}`

export const parseQuoteInnerKey = (key) => {
    if (!key || typeof key !== 'string' || !key.startsWith(QUOTE_INNER_PREFIX)) return null
    const rest = key.slice(QUOTE_INNER_PREFIX.length)
    const colon = rest.indexOf(':')
    if (colon === -1) return null
    const quoteStepId = rest.slice(0, colon)
    const token = decodeURIComponent(rest.slice(colon + 1))
    const flatIndex = parseInt(token, 10)
    return { quoteStepId, token, flatIndex }
}

export const getQuoteStepsFlattened = (list, depth = 0, out = []) => {
    if (!list || !Array.isArray(list)) return out
    for (const step of list) {
        out.push({ step, depth })
        if (step.children && step.children.length) {
            getQuoteStepsFlattened(step.children, depth + 1, out)
        }
    }
    return out
}

/**
 * 引用公共脚本/公共接口管理：加载、展示、暂存/恢复、删除
 *
 * @param {object} deps
 * @param {import('vue').Ref<Array>} deps.steps - 前端步骤树
 * @param {(id: string) => object|null} deps.findStep - 按 id 查找步骤
 * @param {(id: string) => object|null} deps.findStepParent - 查找父节点
 * @param {(id: string) => boolean} deps.removeStep - 从树中删除步骤
 * @param {import('vue').Ref<Map>} deps.stepExpandStates - 展开状态
 * @param {import('vue').Ref<Array>} deps.selectedKeys - 选中步骤
 */
export function useQuoteSteps({
    steps,
    findStep,
    findStepParent,
    removeStep,
    stepExpandStates,
    selectedKeys,
}) {
    const quoteStepsMap = ref({})
    const stashedQuoteStepsWhenPublic = ref([])
    const stashedDataSourceWhenPublic = ref([])
    /** 每个引用壳的加载版本：同一壳并发刷新时只采纳最后一次结果，避免旧响应覆盖新内容 */
    const quoteLoadVersion = new Map()

    const forEachStepWithQuote = (list, fn, { includeQuoteInner = true } = {}) => {
        if (!list || !Array.isArray(list)) return
        for (const step of list) {
            fn(step)
            if (step.children && step.children.length) forEachStepWithQuote(step.children, fn, { includeQuoteInner })
            if (includeQuoteInner && isQuoteStepType(step?.type)) {
                const inner = quoteStepsMap.value?.[step.id] || []
                if (Array.isArray(inner) && inner.length) {
                    forEachStepWithQuote(inner, fn, { includeQuoteInner: false })
                }
            }
        }
    }

    /** 一次 build_batch_tree 批量加载给定引用壳的内层步骤，按入参顺序与返回分组一一对应归位，禁止逐壳请求 */
    const loadQuoteStepsViaBatchTree = async (quoteSteps) => {
        const targets = (quoteSteps || []).filter((s) => isQuoteStepType(s?.type))
        if (!targets.length) return
        const versions = new Map()
        for (const s of targets) {
            const version = (quoteLoadVersion.get(s.id) || 0) + 1
            quoteLoadVersion.set(s.id, version)
            versions.set(s.id, version)
        }
        const withId = targets.filter((s) => s?.config?.quote_case_id)
        for (const s of targets) {
            if (!s?.config?.quote_case_id) {
                quoteStepsMap.value = { ...quoteStepsMap.value, [s.id]: [] }
            }
        }
        if (!withId.length) return
        const caseIds = [...new Set(withId.map((s) => Number(s.config.quote_case_id)))]
        try {
            const res = await api.batchStepTree({ case_ids: caseIds })
            const groups = Array.isArray(res?.data) ? res.data : []
            // 后端按入参顺序保序返回，groups[i] 即 caseIds[i] 的步骤树（内层与 /tree data 同构）
            const innerByCase = {}
            caseIds.forEach((cid, i) => {
                innerByCase[cid] = (groups[i] || []).map(mapBackendStep).filter(Boolean)
            })
            const next = { ...quoteStepsMap.value }
            for (const s of withId) {
                if (versions.get(s.id) !== quoteLoadVersion.get(s.id)) continue
                next[s.id] = innerByCase[Number(s.config.quote_case_id)] || []
            }
            quoteStepsMap.value = next
        } catch (e) {
            console.error('加载引用脚本步骤失败', e)
            const next = { ...quoteStepsMap.value }
            for (const s of withId) {
                if (versions.get(s.id) !== quoteLoadVersion.get(s.id)) continue
                next[s.id] = []
            }
            quoteStepsMap.value = next
        }
    }

    /** 刷新整棵树的引用内层步骤（调试打开前/源数据应用后/暂存恢复后），一次批量请求 */
    const refreshAllQuoteSteps = () => {
        const quoteSteps = []
        forEachStep(steps.value, (s) => {
            if (isQuoteStepType(s?.type)) quoteSteps.push(s)
        })
        return loadQuoteStepsViaBatchTree(quoteSteps)
    }

    /** 用已映射步骤树内嵌的 quote_steps 零请求填充引用映射（含 IF 分支子步骤） */
    const fillQuoteStepsMapFromSteps = (mappedList) => {
        quoteStepsMap.value = { ...quoteStepsMap.value, ...buildQuoteStepsMapFromSteps(mappedList) }
    }

    const getQuoteInnerStep = (key) => {
        const parsed = parseQuoteInnerKey(key)
        if (!parsed) return null
        const list = quoteStepsMap.value[parsed.quoteStepId] || []
        const flat = getQuoteStepsFlattened(list)
        const item = flat.find(x => String(x.step?.id ?? '') === parsed.token)
            || (Number.isInteger(parsed.flatIndex) ? flat[parsed.flatIndex] : null)
        if (!item) return null
        return { ...item.step, isQuoteInner: true }
    }

    const removeAllQuoteSteps = () => {
        const quoteIds = []
        forEachStep(steps.value, (step) => {
            if (isQuoteStepType(step.type)) {
                quoteIds.push(step.id)
            }
        })
        if (quoteIds.length === 0) return 0
        quoteIds.forEach((id) => {
            const step = findStep(id)
            if (step) {
                stepExpandStates.value.delete(id)
                removeStep(id)
            }
        })
        quoteIds.forEach((id) => {
            quoteStepsMap.value = { ...quoteStepsMap.value, [id]: [] }
        })
        const selectedKey = selectedKeys.value?.[0]
        const selectedQuoteId = parseQuoteInnerKey(selectedKey)?.quoteStepId
        if (quoteIds.includes(selectedKey) || (selectedQuoteId && quoteIds.includes(selectedQuoteId))) {
            selectedKeys.value = [steps.value[0]?.id].filter(Boolean)
        }
        return quoteIds.length
    }

    const collectQuoteStepsWithPosition = () => {
        const list = []
        forEachStep(steps.value, (step) => {
            if (!isQuoteStepType(step.type)) return
            const parent = findStepParent(step.id)
            const parentId = parent?.id ?? null
            const siblings = parentId === null ? steps.value : (parent?.children || [])
            const index = siblings.findIndex((s) => s.id === step.id)
            if (index === -1) return
            list.push({
                step: JSON.parse(JSON.stringify(step)),
                parentId,
                index,
            })
        })
        return list
    }

    const restoreStashedQuoteSteps = () => {
        const stashed = stashedQuoteStepsWhenPublic.value
        if (!stashed || stashed.length === 0) return 0
        const sorted = [...stashed].sort((a, b) => {
            const pa = a.parentId ?? ''
            const pb = b.parentId ?? ''
            if (pa !== pb) return String(pa).localeCompare(String(pb))
            return a.index - b.index
        })
        for (const { step, parentId, index } of sorted) {
            const list = parentId === null ? steps.value : (findStep(parentId)?.children || null)
            if (!list) continue
            const safeIndex = Math.min(index, list.length)
            list.splice(safeIndex, 0, step)
        }
        stashedQuoteStepsWhenPublic.value = []
        refreshAllQuoteSteps()
        return sorted.length
    }

    const stashAndClearDataSourceBindings = () => {
        const stashed = []
        forEachStep(steps.value, (step) => {
            if (step.type !== 'http' && step.type !== 'tcp') return
            const cfg = step.config
            if (!cfg || cfg.data_source_id == null) return
            stashed.push({
                stepId: step.id,
                data_source_id: cfg.data_source_id,
                data_source_name: cfg.data_source_name || '',
                data_source_desc: cfg.data_source_desc || '',
            })
            cfg.data_source_id = null
            cfg.data_source_name = ''
            cfg.data_source_desc = ''
        })
        return stashed
    }

    const restoreStashedDataSourceBindings = () => {
        const stashed = stashedDataSourceWhenPublic.value
        if (!stashed || stashed.length === 0) return 0
        for (const { stepId, data_source_id, data_source_name, data_source_desc } of stashed) {
            const cfg = findStep(stepId)?.config
            if (!cfg) continue
            cfg.data_source_id = data_source_id
            cfg.data_source_name = data_source_name
            cfg.data_source_desc = data_source_desc
        }
        stashedDataSourceWhenPublic.value = []
        return stashed.length
    }

    return {
        quoteStepsMap,
        stashedQuoteStepsWhenPublic,
        stashedDataSourceWhenPublic,
        forEachStepWithQuote,
        loadQuoteStepsViaBatchTree,
        refreshAllQuoteSteps,
        fillQuoteStepsMapFromSteps,
        getQuoteStepsFlattened,
        getQuoteInnerKey,
        getQuoteInnerStep,
        removeAllQuoteSteps,
        collectQuoteStepsWithPosition,
        restoreStashedQuoteSteps,
        stashAndClearDataSourceBindings,
        restoreStashedDataSourceBindings,
    }
}
