/**
 * 用例编辑页签统一打开入口（多编辑实例版）
 *
 * 模型：每条用例一个编辑实例，KeepAlive 缓存键、页签 path、脏注册表桶键均以 _tid 区分。
 * - 同用例已开页签：激活既有页签，不重复打开
 * - 纯新增：优先激活「未保存且从未编辑」的空白草稿页签，全部被编辑过才新开（避免误点堆积）
 * - 复制进入（case_info）为预填实例，每次新开、不参与草稿复用
 * - 未开页签：注入 _tid 新开；_tid 一经生成终身不变，新建保存回写 case_id 后实例不重建
 * - 同时打开的用例编辑页签有上限：超出提示阻断，避免 KeepAlive 实例无界增长
 */
import { router } from '@/router'
import { useStepEditorStore, useTagsStore } from '@/store'

export const CASE_EDITOR_PATH = '/autotest/steps'

/** 用例编辑页签同时打开上限（超出后拒绝新开并提示） */
export const MAX_CASE_EDITOR_TABS = 10

/** 生成编辑实例标识：时间戳 + 随机段，同一浏览器会话内唯一；右键「重新加载」轮换 _tid 同样走这里 */
export function generateEditorTid() {
    return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
}

/** 是否用例编辑页签 path（fullPath，含 query） */
export function isCaseEditorPath(path) {
    return String(path || '').startsWith(CASE_EDITOR_PATH)
}

/** 从页签 fullPath 解析用例标识（case_id / case_code / _tid / case_info） */
export function parseCaseEditorPath(path) {
    try {
        const idx = String(path).indexOf('?')
        if (idx === -1) return { caseId: null, caseCode: null, tid: null, caseInfo: null }
        const query = new URLSearchParams(String(path).slice(idx + 1))
        return {
            caseId: query.get('case_id'),
            caseCode: query.get('case_code'),
            tid: query.get('_tid'),
            caseInfo: query.get('case_info'),
        }
    } catch (_) {
        return { caseId: null, caseCode: null, tid: null, caseInfo: null }
    }
}

/**
 * 由页签 fullPath 解析编辑实例 key：与 KeepAlive 缓存键、脏注册表桶键同口径
 * （_tid 优先，无 _tid 兜底 case_id / case_code，最终兜底 draft）
 */
export function resolveCaseEditorKey(path) {
    const { tid, caseId, caseCode } = parseCaseEditorPath(path)
    return String(tid || caseId || caseCode || 'draft')
}

/**
 * 打开用例编辑页签：
 * - 同用例（case_id 优先，其次 case_code）已开页签：激活既有页签，不重复打开
 * - 纯新增（无标识、无复制预填）：存在「未保存且从未编辑」的空白草稿页签时激活复用，否则新开
 * - 未开：达到上限提示阻断；否则注入 _tid 新开实例
 * @param {{ caseId?: any, caseCode?: string|null, caseInfo?: string|null }} options
 *   caseInfo 为复制模式的序列化用例信息（含 is_copy 与 steps）
 * @returns {boolean} 是否成功进入；被上限阻断返回 false
 */
export function openCaseEditor({ caseId = null, caseCode = null, caseInfo = null } = {}) {
    const tagsStore = useTagsStore()
    const query = {}
    if (caseInfo) query.case_info = caseInfo
    if (caseId != null && caseId !== '') query.case_id = String(caseId)
    if (caseCode) query.case_code = String(caseCode)

    // 去重激活：同用例已开页签则激活
    if (query.case_id || query.case_code) {
        const duplicated = tagsStore.tags.find((tag) => {
            if (!isCaseEditorPath(tag.path)) return false
            const parsed = parseCaseEditorPath(tag.path)
            if (query.case_id) {
                return parsed.caseId != null && String(parsed.caseId) === query.case_id
            }
            return parsed.caseCode != null && String(parsed.caseCode) === query.case_code
        })
        if (duplicated) {
            router.push(duplicated.path)
            return true
        }
    }

    // 纯新增（无用例标识、无复制预填）：优先激活「空白草稿」页签（未保存过且从未编辑），
    // 避免误点/双击堆积多个空草稿；所有草稿都被编辑过（脏）时才新开
    if (!query.case_id && !query.case_code && !query.case_info) {
        const stepEditorStore = useStepEditorStore()
        const cleanDraft = tagsStore.tags.find((tag) => {
            if (!isCaseEditorPath(tag.path)) return false
            const parsed = parseCaseEditorPath(tag.path)
            if (parsed.caseId || parsed.caseCode || parsed.caseInfo) return false
            // 注册表无桶（刷新后实例尚未创建）等价于从未编辑：页签激活后加载的即空白草稿
            return !stepEditorStore.getEditorState(resolveCaseEditorKey(tag.path))?.dirty
        })
        if (cleanDraft) {
            router.push(cleanDraft.path)
            return true
        }
    }

    const openedCount = tagsStore.tags.filter((tag) => isCaseEditorPath(tag.path)).length
    if (openedCount >= MAX_CASE_EDITOR_TABS) {
        // 达到上限不再「只提示、点不动」：给一条可执行的出路——关掉最早打开的用例编辑页签后继续。
        // 用户点开用例名是主操作，直接阻断会让页面看起来失灵。
        const oldest = tagsStore.tags.find((tag) => isCaseEditorPath(tag.path))
        window.$dialog?.warning?.({
            title: '用例编辑页签已满',
            content: `已打开 ${MAX_CASE_EDITOR_TABS} 个用例编辑页签。可关闭最早打开的那个再继续编辑本条用例。`,
            positiveText: '关闭最早的并打开',
            negativeText: '取消',
            onPositiveClick: async () => {
                if (!oldest) return
                await tagsStore.removeTag(oldest.path)
                // removeTag 可能在脏数据确认时被取消，页签仍在则不再继续，避免又撞上限
                if (tagsStore.tags.some((tag) => tag.path === oldest.path)) return
                query._tid = generateEditorTid()
                router.push({ path: CASE_EDITOR_PATH, query })
            },
        })
        return false
    }

    query._tid = generateEditorTid()
    router.push({ path: CASE_EDITOR_PATH, query })
    return true
}
