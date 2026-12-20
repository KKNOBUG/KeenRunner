/**
 * 滚动条「空闲隐藏、悬停显现」。
 *
 * 为什么需要 JS：Chrome 对 `容器:hover::-webkit-scrollbar-thumb` 这类
 * 「祖先 hover 驱动伪元素」的写法不可靠（实测悬停时也不重绘），
 * 而左侧菜单栏（Naive n-scrollbar）是用 DOM 元素 + opacity 实现的，天然能隐藏。
 * 这里用事件委托给容器加/去 `kc-scroll-active` 类，CSS 再据类着色，
 * 行为就与菜单栏一致：不占用视线，鼠标进来才出现。
 *
 * 全站只在这里注册一次，页面不需要写任何代码。
 */

/** 参与统一滚动条样式的容器类（见 styles/global.scss） */
const SCROLL_SELECTOR = '.cus-scroll, .cus-scroll-x, .cus-scroll-y, .overlay-scroll'

/** 显隐状态类 */
const ACTIVE_CLASS = 'kc-scroll-active'

/** 滚动结束后延迟收回高亮的毫秒数（滚轮滚动时容器没有 hover 也要看得见） */
const SCROLL_HOLD_MS = 800

/** 记录每个容器滚动结束后的定时器，避免重复挂 */
const holdTimers = new WeakMap()

/**
 * 在容器上短暂保持高亮（滚动时触发）。
 * @param {HTMLElement} el 滚动容器
 */
function holdActive(el) {
  el.classList.add(ACTIVE_CLASS)
  const prev = holdTimers.get(el)
  if (prev) clearTimeout(prev)
  holdTimers.set(el, setTimeout(() => {
    holdTimers.delete(el)
    if (!el.matches(':hover')) el.classList.remove(ACTIVE_CLASS)
  }, SCROLL_HOLD_MS))
}

/**
 * 注册全局委托监听；重复调用无副作用。
 */
export function setupScrollbarHint() {
  if (typeof document === 'undefined') return

  document.addEventListener('pointerover', (event) => {
    const el = event.target?.closest?.(SCROLL_SELECTOR)
    if (el) el.classList.add(ACTIVE_CLASS)
  }, true)

  document.addEventListener('pointerout', (event) => {
    const el = event.target?.closest?.(SCROLL_SELECTOR)
    if (!el) return
    // 移到容器内部其它节点时不算离开
    if (event.relatedTarget && el.contains(event.relatedTarget)) return
    const timer = holdTimers.get(el)
    if (timer) {
      clearTimeout(timer)
      holdTimers.delete(el)
    }
    el.classList.remove(ACTIVE_CLASS)
  }, true)

  // 滚轮/键盘滚动时也短暂显现（此时鼠标可能不在容器内）
  document.addEventListener('scroll', (event) => {
    const el = event.target
    if (el instanceof HTMLElement && el.matches?.(SCROLL_SELECTOR)) holdActive(el)
  }, true)
}
