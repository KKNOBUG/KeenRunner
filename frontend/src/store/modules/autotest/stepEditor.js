import { defineStore } from 'pinia'

/**
 * 用例编辑实例注册表（每条用例页签一个独立编辑实例）
 *
 * editorKey 与编辑实例的 KeepAlive 缓存键同口径（_tid 优先，无 _tid 兜底 case_id/case_code），
 * 供页签栏渲染脏标记/用例名、页签关闭确认、beforeunload 在实例外（含 KeepAlive 休眠态）查询。
 */
export const useStepEditorStore = defineStore('stepEditor', {
    state() {
        return {
            /** editorKey -> { dirty: boolean, caseName: string } */
            editors: {},
        }
    },
    getters: {
        /** 是否存在任一未保存的编辑实例（浏览器刷新/关闭前的兜底提示） */
        hasAnyDirtyEditor(state) {
            return Object.values(state.editors).some((editor) => editor?.dirty)
        },
    },
    actions: {
        /** 编辑实例挂载注册（用例名在加载完成后另行回写） */
        registerEditor(key, caseName = '') {
            if (!this.editors[key]) this.editors[key] = { dirty: false, caseName: '' }
            if (caseName) this.editors[key].caseName = caseName
        },
        /** 实例卸载（页签关闭/实例销毁）注销，避免注册表泄漏 */
        unregisterEditor(key) {
            delete this.editors[key]
        },
        /** 脏状态同步：未注册的实例自动补注册（防御性兜底） */
        setEditorDirty(key, dirty) {
            if (!this.editors[key]) this.editors[key] = { dirty: false, caseName: '' }
            this.editors[key].dirty = !!dirty
        },
        /** 用例名回写（加载/保存完成后），供页签标题与关闭确认文案 */
        setEditorName(key, caseName) {
            if (!this.editors[key]) this.editors[key] = { dirty: false, caseName: '' }
            this.editors[key].caseName = caseName || ''
        },
        /** 按 key 查询（页签渲染/关闭确认），未注册返回 null */
        getEditorState(key) {
            return this.editors[key] || null
        },
    },
})
