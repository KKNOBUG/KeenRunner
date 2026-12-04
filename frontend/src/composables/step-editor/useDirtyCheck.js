import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useStepEditorStore } from '@/store'

/**
 * 用例编辑页脏检测（多编辑实例版）
 *
 * 原理：将当前步骤树序列化为 JSON 快照，与保存/加载时建立的基准快照对比。
 * - 基准快照为实例内私有状态：每个用例编辑实例（KeepAlive 按 _tid 缓存）互不干扰
 * - 保存成功 → markSaved()；加载完成 → markLoaded()；用户编辑 → 快照变化 → isDirty = true
 * - 脏状态实时同步到 stepEditor store 分桶注册表，供页签关闭确认/脏标记在实例外查询
 *   （含 KeepAlive 休眠态，外界无法触达组件内部，只能查注册表）
 *
 * @param {() => string} getSnapshot - 返回当前步骤树序列化 JSON 的函数
 * @param {{ editorKey: import('vue').ComputedRef<string> }} options - editorKey 与 KeepAlive 缓存键同口径
 */
export function useDirtyCheck(getSnapshot, { editorKey }) {
    const store = useStepEditorStore()
    /** 脏检测基准：上次保存/加载时的序列化快照（JSON string），null 表示尚未建立基准 */
    const baseline = ref(null)

    const currentSnapshot = computed(() => getSnapshot())

    const isDirty = computed(() => {
        if (baseline.value === null) return false
        return baseline.value !== currentSnapshot.value
    })

    const markSaved = () => {
        baseline.value = currentSnapshot.value
    }

    const markLoaded = () => {
        baseline.value = currentSnapshot.value
    }

    const reset = () => {
        baseline.value = null
    }

    // 挂载即注册；脏状态变化实时同步分桶（editorKey 由调用方在实例创建时冻结，不会变化）
    watch(
        [editorKey, isDirty],
        ([key, dirty], [oldKey]) => {
            if (oldKey && oldKey !== key) store.unregisterEditor(oldKey)
            store.setEditorDirty(key, dirty)
        },
        { immediate: true }
    )
    // 实例销毁时注销（KeepAlive 休眠不触发；页签关闭场景由 steps 页在页签 watch 中自清注销）
    onBeforeUnmount(() => store.unregisterEditor(editorKey.value))

    return { isDirty, currentSnapshot, markSaved, markLoaded, reset }
}
