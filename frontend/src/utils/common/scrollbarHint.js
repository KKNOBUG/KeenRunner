/**
 * 滚动条「空闲隐藏、悬停显现」。
 *
 * 为什么需要 JS：Chrome 对 `容器:hover::-webkit-scrollbar-thumb` 这类
 * 「祖先 hover 驱动伪元素」的写法不可靠（实测悬停时也不重绘），
 * 而左侧菜单栏（Naive n-scrollbar）是用 DOM 元素 + opacity 实现的，天然能隐藏。
 * 这里用事件委托给容器加/去 `kc-scroll-active` 类，CSS 再据类着色，
 * 行为就与菜单栏一致：不占用视线，鼠标进来才出现。
 *
 * 滚轮/键盘滚动时容器没有 hover 也要可见，因此额外保持 800ms；
 * 只有真正可滚动（对应方向 overflow 为 auto/scroll）的元素才会被标记，
 * 内容没超出时不会留下一个空的高亮态。
 *
 * 全站只在这里注册一次，页面不需要写任何代码。
 */

/** 显式声明了滚动语义的容器：优先命中，命中后仍要校验是否真的可滚动 */
const SCROLL_SELECTOR = '.cus-scroll-y, .overlay-scroll'

/** 显隐状态类 */
const ACTIVE_CLASS = 'kc-scroll-active'

/** 滚动结束后延迟收回高亮的毫秒数（滚轮滚动时容器没有 hover 也要看得见） */
const SCROLL_HOLD_MS = 800

/** 记录每个容器滚动结束后的定时器，避免重复挂 */
const holdTimers = new WeakMap()

/** 当前高亮的滚动容器：进入其内部时跳过重复探测 */
let activeEl = null

/** 防止重复注册监听 */
let installed = false

/**
 * 容器是否在某个方向真的可以滚动。
 * @param {HTMLElement} el 待检测元素
 * @returns {boolean}
 */
function isScrollable(el) {
  if (!(el instanceof HTMLElement)) return false

  const vertical = el.scrollHeight > el.clientHeight + 1
  const horizontal = el.scrollWidth > el.clientWidth + 1
  if (!vertical && !horizontal) return false

  // 先比较尺寸再取计算样式：绝大多数祖先没有溢出，避免每次 pointerover 都做样式解析
  const style = getComputedStyle(el)
  if (vertical
      && (style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflowY === 'overlay')) {
    return true
  }
  return horizontal
      && (style.overflowX === 'auto' || style.overflowX === 'scroll' || style.overflowX === 'overlay')
}

/**
 * 从事件目标向上找最近的可滚动容器。
 * 先看显式标记类，再按计算样式兜底，覆盖弹窗内容区、代码块等未加类的原生滚动区。
 * @param {EventTarget | null} target 事件目标
 * @returns {HTMLElement | null}
 */
function findScrollable(target) {
  if (!(target instanceof Element)) return null

  const marked = target.closest(SCROLL_SELECTOR)
  if (marked && isScrollable(marked)) return marked

  let el = target
  while (el && el !== document.documentElement) {
    if (isScrollable(el)) return el
    el = el.parentElement
  }
  return null
}

/**
 * 切换当前高亮容器。
 * @param {HTMLElement} el 新的滚动容器
 */
function activate(el) {
  if (el === activeEl) return
  if (activeEl) activeEl.classList.remove(ACTIVE_CLASS)
  activeEl = el
  el.classList.add(ACTIVE_CLASS)
}

/**
 * 在容器上短暂保持高亮（滚动时触发）。
 * @param {HTMLElement} el 滚动容器
 */
function holdActive(el) {
  if (activeEl && activeEl !== el) {
    const prevTimer = holdTimers.get(activeEl)
    if (prevTimer) {
      clearTimeout(prevTimer)
      holdTimers.delete(activeEl)
    }
    activeEl.classList.remove(ACTIVE_CLASS)
  }
  activeEl = el
  el.classList.add(ACTIVE_CLASS)
  const prev = holdTimers.get(el)
  if (prev) clearTimeout(prev)
  holdTimers.set(el, setTimeout(() => {
    holdTimers.delete(el)
    if (!el.matches(':hover')) {
      el.classList.remove(ACTIVE_CLASS)
      if (activeEl === el) activeEl = null
    }
  }, SCROLL_HOLD_MS))
}

/**
 * 注册全局委托监听；重复调用无副作用。
 */
export function setupScrollbarHint() {
  if (typeof document === 'undefined') return
  if (installed) return
  installed = true

  document.addEventListener('pointerover', (event) => {
    const target = event.target
    if (!(target instanceof Element)) return

    /*
     * 已在高亮容器内部时，大部分 pointerover 无需再做布局读取；
     * 只有进入更内层的显式滚动容器才切换高亮。
     */
    if (activeEl && activeEl.contains(target)) {
      const nested = target.closest(SCROLL_SELECTOR)
      if (!nested || nested === activeEl || !isScrollable(nested)) return
      activate(nested)
      return
    }

    const el = findScrollable(target)
    if (el) activate(el)
  }, true)

  document.addEventListener('pointerout', (event) => {
    if (!activeEl) return
    const target = event.target
    if (!(target instanceof Element)) return
    // 移到容器内部其它节点时不算离开
    if (!activeEl.contains(target)) return
    if (event.relatedTarget && activeEl.contains(event.relatedTarget)) return

    const timer = holdTimers.get(activeEl)
    if (timer) {
      clearTimeout(timer)
      holdTimers.delete(activeEl)
    }
    activeEl.classList.remove(ACTIVE_CLASS)
    activeEl = null
  }, true)

  // 滚轮/键盘滚动时也短暂显现（此时鼠标可能不在容器内）
  document.addEventListener('scroll', (event) => {
    const el = event.target
    if (el instanceof HTMLElement && isScrollable(el)) holdActive(el)
  }, { capture: true, passive: true })
}
