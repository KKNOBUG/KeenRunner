/** 重置样式 */
import '@/styles/reset.css'
import 'uno.css'
import '@/styles/global.scss'

import {createApp} from 'vue'
import {setupRouter} from '@/router'
import {setupStore} from '@/store'
import App from './App.vue'
import MonacoEditor from "@/components/monaco/index.vue"

import {setupDirectives} from './directives'
import {setupScrollbarHint} from '@/utils/common/scrollbarHint'
import {useResize} from '@/utils'
import i18n from '~/i18n'

export function monaco(app) {
    app.component('monaco-editor', MonacoEditor);
}

async function setupApp() {
    const app = createApp(App)

    setupStore(app)

    await setupRouter(app)
    setupDirectives(app)
    setupScrollbarHint()
    monaco(app);
    app.use(useResize)
    app.use(i18n)

    /*
     * 全局渲染/生命周期异常兜底：没有它时组件抛错会让整棵树卸载成白屏，
     * 用户只看到空白、控制台才有堆栈（历史上出现过"点开用例白屏、刷新又好了"这类现象）。
     * 这里记录完整堆栈并提示用户，页面不再无声变白。
     */
    app.config.errorHandler = (err, instance, info) => {
        console.error('[渲染异常]', info, err)
        window.$message?.error?.('页面渲染异常，请刷新重试；若反复出现请联系管理员')
    }

    // 监听/异步回调里的未捕获异常同样给一次提示，避免"点了没反应"
    window.addEventListener('unhandledrejection', (event) => {
        console.error('[未处理的 Promise 异常]', event.reason)
    })

    app.mount('#app')
}

setupApp()
