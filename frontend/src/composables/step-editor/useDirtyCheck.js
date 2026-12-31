import { onBeforeUnmount, ref, watch } from 'vue'
import { useStepEditorStore } from '@/store'

/**
 * 用例编辑页脏检测（多编辑实例版）
 * 依赖变化只排防抖计时器，停顿后才做一次序列化对比，避免逐字输入反复全树 stringify。
 *
 * @param {() => string} getSnapshot 返回当前步骤树序列化 JSON 的函数
 * @param {{ editorKey: import('vue').ComputedRef<string>, watchSources?: Array<() => any>, extraDirty?: (() => boolean)|null }} options
 */
export function useDirtyCheck(getSnapshot, { editorKey, watchSources = [], extraDirty = null }) {
    const store = useStepEditorStore()
    const baseline = ref(null)
    const isDirty = ref(false)
    let dirtyTimer = null

    const clearTimer = () => {
        if (dirtyTimer) {
            clearTimeout(dirtyTimer)
            dirtyTimer = null
        }
    }

    const evaluateNow = () => {
        clearTimer()
        const extra = typeof extraDirty === 'function' && extraDirty()
        isDirty.value = !!extra || (baseline.value !== null && baseline.value !== getSnapshot())
    }

    const scheduleEvaluate = () => {
        clearTimer()
        dirtyTimer = setTimeout(evaluateNow, 150)
    }

    if (watchSources.length) {
        watch(watchSources, scheduleEvaluate, { deep: true })
    }
    if (typeof extraDirty === 'function') {
        watch(extraDirty, scheduleEvaluate)
    }

    watch(
        [editorKey, isDirty],
        ([key, dirty], [oldKey] = []) => {
            if (oldKey && oldKey !== key) store.unregisterEditor(oldKey)
            store.setEditorDirty(key, dirty)
        },
        { immediate: true }
    )

    const markClean = () => {
        clearTimer()
        baseline.value = getSnapshot()
        isDirty.value = false
    }

    const reset = () => {
        clearTimer()
        baseline.value = null
        isDirty.value = false
    }

    onBeforeUnmount(() => {
        clearTimer()
        store.unregisterEditor(editorKey.value)
    })

    return {
        isDirty,
        markSaved: markClean,
        markLoaded: markClean,
        reset,
    }
}
