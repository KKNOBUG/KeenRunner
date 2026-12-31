import { ref, onUnmounted } from 'vue'

const STORAGE_KEY = 'autotest-steps-left-panel-width'
const WIDTH_DEFAULT = 350
const WIDTH_MIN = 200
const WIDTH_MAX = 600

/**
 * 左侧步骤树面板拖拽调宽 + 折叠/展开 + localStorage 持久化
 */
export function useLeftPanelResize() {
    const leftPanelWidth = ref(WIDTH_DEFAULT)
    const leftPanelCollapsed = ref(false)
    const leftPanelResizing = ref(false)

    let startX = 0
    let startWidth = WIDTH_DEFAULT
    let lastClientX = 0
    let rafId = null

    const resolveDynamicMax = () => {
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1440
        return Math.min(WIDTH_MAX, Math.max(280, Math.floor(vw * 0.5)))
    }

    const clamp = (w) => Math.min(resolveDynamicMax(), Math.max(WIDTH_MIN, w))

    const loadWidth = () => {
        try {
            const raw = localStorage.getItem(STORAGE_KEY)
            if (raw == null) return
            const parsed = Number(raw)
            if (!Number.isFinite(parsed)) return
            leftPanelWidth.value = clamp(parsed)
        } catch { /* ignore */ }
    }

    const saveWidth = () => {
        try {
            localStorage.setItem(STORAGE_KEY, String(leftPanelWidth.value))
        } catch { /* ignore */ }
    }

    const applyMove = () => {
        rafId = null
        leftPanelWidth.value = clamp(startWidth + lastClientX - startX)
    }

    const onMove = (event) => {
        lastClientX = event.clientX
        if (rafId == null) {
            rafId = requestAnimationFrame(applyMove)
        }
    }

    const stopResize = () => {
        if (rafId != null) {
            cancelAnimationFrame(rafId)
            rafId = null
            leftPanelWidth.value = clamp(startWidth + lastClientX - startX)
        }
        leftPanelResizing.value = false
        saveWidth()
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('mouseup', stopResize)
        window.removeEventListener('blur', stopResize)
        document.body.style.cursor = ''
        document.body.style.userSelect = ''
    }

    const startResize = (event) => {
        if (event.button !== 0) return
        if (event.detail > 1) return
        leftPanelResizing.value = true
        startX = event.clientX
        lastClientX = event.clientX
        startWidth = leftPanelWidth.value
        document.body.style.cursor = 'col-resize'
        document.body.style.userSelect = 'none'
        document.addEventListener('mousemove', onMove)
        document.addEventListener('mouseup', stopResize)
        window.addEventListener('blur', stopResize)
    }

    const collapse = () => {
        stopResize()
        leftPanelCollapsed.value = true
    }

    const expand = () => {
        leftPanelCollapsed.value = false
    }

    onUnmounted(() => {
        stopResize()
    })

    return {
        leftPanelWidth,
        leftPanelCollapsed,
        leftPanelResizing,
        loadLeftPanelWidth: loadWidth,
        startResizeLeftPanel: startResize,
        collapseLeftPanel: collapse,
        expandLeftPanel: expand,
    }
}
