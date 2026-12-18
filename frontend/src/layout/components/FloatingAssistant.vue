<template>
  <div
      v-if="appStore.floatingAssistant"
      ref="dockRef"
      class="assistant-dock"
      :class="[`is-${appStore.assistantSide}`, { 'is-idle': isIdle, 'is-open': menuOpen, 'is-dragging': dragging }]"
      :style="dockStyle"
      @pointerenter="handlePointerEnter"
      @pointerleave="handlePointerLeave"
  >
    <transition name="assistant-card">
      <div v-if="menuOpen" class="assistant-card" role="menu" @pointerdown.stop>
        <div class="assistant-card__head">
          <span class="assistant-card__avatar" aria-hidden="true">
            <TheIcon icon="mdi:robot-happy-outline" :size="14" />
          </span>
          <div class="assistant-card__title">
            <span class="assistant-card__name">智能助手</span>
            <span class="assistant-card__hint">快捷操作与偏好入口</span>
          </div>
        </div>
        <div class="assistant-card__list">
          <button
              v-for="(action, index) in actions"
              :key="action.key"
              type="button"
              class="assistant-action"
              role="menuitem"
              :style="{ '--enter-delay': `${index * 28}ms` }"
              @click="runAction(action)"
          >
            <span class="assistant-action__icon" :class="`tone-${action.tone}`">
              <TheIcon :icon="action.icon" :size="14" />
            </span>
            <span class="assistant-action__label">{{ action.label }}</span>
            <kbd v-if="action.kbd" class="assistant-action__kbd">{{ action.kbd }}</kbd>
          </button>
        </div>
      </div>
    </transition>

    <button
        ref="ballRef"
        type="button"
        class="assistant-ball"
        :class="`pose-${pose}`"
        :style="ballStyle"
        :title="ballTitle"
        aria-label="智能助手"
        :aria-expanded="menuOpen"
        @pointerdown="handlePointerDown"
        @pointermove="handlePointerMove"
        @pointerup="handlePointerUp"
        @pointercancel="handlePointerCancel"
        @keydown.enter.prevent="toggleMenu"
        @keydown.space.prevent="toggleMenu"
        @keydown.esc="menuOpen = false"
    >
      <span class="assistant-ball__glow" aria-hidden="true" />
      <svg class="assistant-robot" viewBox="0 0 64 64" aria-hidden="true">
        <defs>
          <linearGradient :id="gradId('head')" x1="12%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stop-color="var(--assistant-brand-light)" />
            <stop offset="100%" stop-color="var(--assistant-brand-deep)" />
          </linearGradient>
          <linearGradient :id="gradId('body')" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stop-color="var(--assistant-brand-deep)" />
            <stop offset="100%" stop-color="var(--assistant-brand-dark)" />
          </linearGradient>
          <linearGradient :id="gradId('screen')" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#1B2540" />
            <stop offset="100%" stop-color="#0C1424" />
          </linearGradient>
        </defs>

        <!-- 云朵头 -->
        <g class="robot-head">
          <circle cx="32" cy="23" r="16" :fill="`url(#${gradId('head')})`" />
          <circle cx="17" cy="27" r="10.5" :fill="`url(#${gradId('head')})`" />
          <circle cx="47" cy="27" r="10.5" :fill="`url(#${gradId('head')})`" />
          <circle cx="23" cy="14" r="9" :fill="`url(#${gradId('head')})`" />
          <circle cx="42" cy="14" r="9" :fill="`url(#${gradId('head')})`" />
          <ellipse cx="25" cy="12" rx="5" ry="3.2" fill="#FFFFFF" opacity="0.28" />
        </g>

        <!-- 屏幕脸 -->
        <g class="robot-face">
          <rect x="18.5" y="17" width="27" height="17" rx="5.5" :fill="`url(#${gradId('screen')})`" />
          <rect x="18.5" y="17" width="27" height="17" rx="5.5" fill="none" stroke="#2CE0C0" stroke-opacity="0.32" stroke-width="1" />

          <!-- 终端表情：>_ -->
          <g class="face face-terminal" stroke="#3BF0CE" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none">
            <path d="M25.5 22 L29.5 25.5 L25.5 29" />
            <path d="M33.5 29 L39 29" />
          </g>

          <!-- 开心表情：弯眼 -->
          <g class="face face-happy" stroke="#3BF0CE" stroke-width="2" stroke-linecap="round" fill="none">
            <path d="M25 27 Q27.5 23.5 30 27" />
            <path d="M34 27 Q36.5 23.5 39 27" />
          </g>

          <!-- 惊讶表情：圆眼 -->
          <g class="face face-wide">
            <circle cx="27" cy="25.5" r="2.6" fill="#3BF0CE" />
            <circle cx="37" cy="25.5" r="2.6" fill="#3BF0CE" />
          </g>
        </g>

        <!-- 身体 -->
        <g class="robot-body">
          <ellipse cx="32" cy="45" rx="10.5" ry="8.5" :fill="`url(#${gradId('body')})`" />
          <ellipse cx="32" cy="46" rx="5.6" ry="4.4" fill="var(--assistant-brand-light)" opacity="0.55" />
          <ellipse cx="32" cy="46" rx="2.4" ry="1.8" fill="#FF6FB5" opacity="0.85" />

          <!-- 手臂 -->
          <rect class="robot-arm robot-arm--left" x="14" y="38" width="8" height="5" rx="2.5" :fill="`url(#${gradId('body')})`" />
          <rect class="robot-arm robot-arm--right" x="42" y="38" width="8" height="5" rx="2.5" :fill="`url(#${gradId('body')})`" />

          <!-- 腿 -->
          <rect class="robot-leg robot-leg--left" x="25" y="51" width="5.5" height="8" rx="2.6" :fill="`url(#${gradId('body')})`" />
          <rect class="robot-leg robot-leg--right" x="33.5" y="51" width="5.5" height="8" rx="2.6" :fill="`url(#${gradId('body')})`" />
        </g>
      </svg>
    </button>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import TheIcon from '@/components/icon/TheIcon.vue'
import { useAppStore } from '@/store'
import {
  ASSISTANT_OFFSET_RANGE,
  ASSISTANT_OPACITY_RANGE,
  ASSISTANT_SIZE_RANGE,
} from '~/settings/appearance'

defineOptions({ name: 'FloatingAssistant' })

/** 长按判定时长（ms）：按住不动到点直接展开菜单，避免与拖拽抢手势 */
const LONG_PRESS_MS = 420
/** 位移超过该值才进入拖拽，避免手抖把点击误判成拖动 */
const DRAG_THRESHOLD = 5
/** 无交互多久后进入淡出态（ms） */
const IDLE_FADE_MS = 4000
/** 停靠时距屏幕边缘的距离（px） */
const EDGE_GAP = 16

const appStore = useAppStore()

const dockRef = ref(null)
const ballRef = ref(null)
const menuOpen = ref(false)
const dragging = ref(false)
const pressed = ref(false)
const hovering = ref(false)
const isIdle = ref(false)

/** 拖拽过程中的临时坐标（px），松手后回落到「左右贴边 + 纵向百分比」的偏好 */
const dragPos = ref(null)

let longPressTimer = null
let idleTimer = null
let pressOrigin = null
let didDrag = false
let pressedLong = false
let pointerOffset = { x: 0, y: 0 }

const size = computed(() => clamp(appStore.assistantSize, ASSISTANT_SIZE_RANGE))
const baseOpacity = computed(() => clamp(appStore.assistantOpacity, ASSISTANT_OPACITY_RANGE) / 100)
const offsetPercent = computed(() => clamp(appStore.assistantOffset, ASSISTANT_OFFSET_RANGE))

/** SVG 渐变 id 需在同一实例内稳定，渲染中再随机会让定义与引用对不上 */
const uid = Math.random().toString(36).slice(2, 7)
const gradId = (name) => `assistant-${name}-${uid}`

const dockStyle = computed(() => {
  if (dragPos.value) {
    return { left: `${dragPos.value.x}px`, top: `${dragPos.value.y}px`, right: 'auto', transform: 'translate(-50%, -50%)' }
  }
  // 用 clamp 给上下留出卡片高度：极端位置展开时不会被视口裁掉
  return {
    top: `clamp(130px, ${offsetPercent.value}%, calc(100vh - 130px))`,
    transform: 'translateY(-50%)',
  }
})

const ballStyle = computed(() => ({
  '--assistant-size': `${size.value}px`,
  '--assistant-opacity': String(isIdle.value ? Math.max(0.32, baseOpacity.value * 0.5) : baseOpacity.value),
}))

/** 表情姿态：拖拽时惊讶、菜单展开或悬停时开心，其余为终端眨眼 */
const pose = computed(() => {
  if (dragging.value) return 'wide'
  if (menuOpen.value || hovering.value) return 'happy'
  return 'idle'
})

const ballTitle = computed(() => (menuOpen.value ? '收起智能助手' : '智能助手（拖拽可贴边）'))

const actions = computed(() => [
  { key: 'preferences', label: '偏好设置', icon: 'mdi:cog-outline', tone: 'blue', run: () => appStore.openPreferences() },
  {
    key: 'theme',
    label: appStore.isDark ? '切换为浅色' : '切换为深色',
    icon: appStore.isDark ? 'mdi:white-balance-sunny' : 'mdi:moon-waning-crescent',
    tone: 'violet',
    run: () => appStore.toggleDark(),
  },
  { key: 'search', label: '搜索菜单', icon: 'mdi:magnify', tone: 'teal', kbd: '⌘K', run: () => dispatchSearch() },
  { key: 'reload', label: '刷新当前页', icon: 'mdi:refresh', tone: 'amber', run: () => appStore.reloadPage() },
  ...(appStore.layoutMode === 'horizontal'
    ? []
    : [{
        key: 'collapse',
        label: appStore.collapsed ? '展开侧边栏' : '折叠侧边栏',
        icon: 'mdi:arrow-collapse-left',
        tone: 'slate',
        run: () => appStore.switchCollapsed(),
      }]),
])

function clamp(value, range) {
  const number = Number(value)
  const fallback = Number.isFinite(number) ? number : range.min
  return Math.min(range.max, Math.max(range.min, Math.round(fallback)))
}

function dispatchSearch() {
  // 复用顶栏搜索的全局快捷键入口，避免悬浮球再复制一份搜索实现
  const isMac = /mac|iphone|ipad/i.test(navigator.userAgent)
  window.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'k', metaKey: isMac, ctrlKey: !isMac, bubbles: true }),
  )
}

function toggleMenu() {
  menuOpen.value = !menuOpen.value
  resetIdle()
}

function runAction(action) {
  menuOpen.value = false
  action.run()
}

function handlePointerEnter() {
  isIdle.value = false
  hovering.value = true
  resetIdle()
}

function handlePointerLeave() {
  hovering.value = false
  resetIdle()
}

function handlePointerDown(event) {
  if (event.button !== undefined && event.button !== 0) return
  pressed.value = true
  didDrag = false
  pressedLong = false
  pressOrigin = { x: event.clientX, y: event.clientY }

  const rect = dockRef.value?.getBoundingClientRect()
  if (rect) pointerOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top }

  ballRef.value?.setPointerCapture?.(event.pointerId)
  longPressTimer = setTimeout(() => {
    pressedLong = true
    if (!didDrag) menuOpen.value = true
  }, LONG_PRESS_MS)

  resetIdle()
}

function handlePointerMove(event) {
  if (!pressed.value || !pressOrigin) return
  const dx = event.clientX - pressOrigin.x
  const dy = event.clientY - pressOrigin.y
  if (!didDrag && Math.hypot(dx, dy) < DRAG_THRESHOLD) return

  didDrag = true
  dragging.value = true
  menuOpen.value = false
  clearLongPress()

  const half = size.value / 2
  const x = Math.min(window.innerWidth - half - EDGE_GAP, Math.max(half + EDGE_GAP, event.clientX - pointerOffset.x + half))
  const y = Math.min(window.innerHeight - half - EDGE_GAP, Math.max(half + EDGE_GAP, event.clientY - pointerOffset.y + half))
  dragPos.value = { x, y }
}

function handlePointerUp(event) {
  const wasDragging = didDrag
  const wasLong = pressedLong
  releasePointer(event)

  if (wasDragging) {
    snapToEdge()
    return
  }
  // 长按已经展开菜单，松手不再重复切换
  if (!wasLong) toggleMenu()
}

function handlePointerCancel(event) {
  releasePointer(event)
  if (didDrag) snapToEdge()
}

function releasePointer(event) {
  pressed.value = false
  clearLongPress()
  ballRef.value?.releasePointerCapture?.(event.pointerId)
  dragging.value = false
  pressOrigin = null
}

function clearLongPress() {
  if (longPressTimer) {
    clearTimeout(longPressTimer)
    longPressTimer = null
  }
}

/** 松手后吸附到最近一侧，并把纵向位置写回偏好（百分比，跨分辨率可用） */
function snapToEdge() {
  const position = dragPos.value
  didDrag = false
  if (!position) return
  dragPos.value = null
  const side = position.x < window.innerWidth / 2 ? 'left' : 'right'
  const offset = Math.round((position.y / window.innerHeight) * 100)
  appStore.setPreferences({
    assistantSide: side,
    assistantOffset: clamp(offset, ASSISTANT_OFFSET_RANGE),
  })
  resetIdle()
}

function resetIdle() {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = null
  isIdle.value = false
  if (!appStore.assistantIdleFade) return
  idleTimer = setTimeout(() => {
    if (!menuOpen.value && !dragging.value && !hovering.value) isIdle.value = true
  }, IDLE_FADE_MS)
}

/** 光标靠近时唤醒：以球心为圆心、半径随球径放大，避免必须精确悬停到球上 */
function handleWindowPointerMove(event) {
  if (!isIdle.value || !ballRef.value) return
  const rect = ballRef.value.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const radius = rect.width / 2 + 72
  if (Math.hypot(event.clientX - cx, event.clientY - cy) <= radius) {
    isIdle.value = false
    resetIdle()
  }
}

function handleWindowPointerDown(event) {
  if (!menuOpen.value) return
  if (dockRef.value?.contains(event.target)) return
  menuOpen.value = false
}

function handleKeydown(event) {
  if (event.key === 'Escape' && menuOpen.value) menuOpen.value = false
}

watch(
  () => appStore.assistantIdleFade,
  () => resetIdle(),
)

watch(
  () => appStore.floatingAssistant,
  (enabled) => {
    if (enabled) resetIdle()
  },
)

onMounted(() => {
  resetIdle()
  document.addEventListener('pointerdown', handleWindowPointerDown, true)
  window.addEventListener('pointermove', handleWindowPointerMove, { passive: true })
  window.addEventListener('keydown', handleKeydown)
})

onBeforeUnmount(() => {
  clearLongPress()
  if (idleTimer) clearTimeout(idleTimer)
  document.removeEventListener('pointerdown', handleWindowPointerDown, true)
  window.removeEventListener('pointermove', handleWindowPointerMove)
  window.removeEventListener('keydown', handleKeydown)
})
</script>

<style scoped>
.assistant-dock {
  --assistant-brand-light: color-mix(in srgb, var(--primary-color) 72%, #FFFFFF);
  --assistant-brand-deep: var(--primary-color);
  --assistant-brand-dark: color-mix(in srgb, var(--primary-color) 68%, #0B1020);
  /* 悬浮球自带表面/文字令牌：layout 作用域没有 Naive 组件的 --n-color/--n-text-color */
  --assistant-surface: rgba(255, 255, 255, 0.76);
  --assistant-surface-strong: rgba(255, 255, 255, 0.9);
  --assistant-text: #1F2733;
  --assistant-border: rgba(15, 23, 42, 0.08);
  position: fixed;
  z-index: 18;
  display: flex;
  align-items: center;
  gap: 10px;
}

html.dark .assistant-dock {
  --assistant-surface: rgba(28, 28, 34, 0.72);
  --assistant-surface-strong: rgba(34, 34, 40, 0.9);
  --assistant-text: #E7E9EE;
  --assistant-border: rgba(255, 255, 255, 0.12);
}

.assistant-dock.is-right {
  right: 16px;
}

.assistant-dock.is-left {
  left: 16px;
  flex-direction: row-reverse;
}

/* ---------- 悬浮球本体 ---------- */
.assistant-ball {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--assistant-size, 56px);
  height: var(--assistant-size, 56px);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background:
    radial-gradient(120% 120% at 30% 20%, rgba(255, 255, 255, 0.85), rgba(255, 255, 255, 0.24) 46%, transparent 70%),
    var(--assistant-surface);
  -webkit-backdrop-filter: blur(12px) saturate(170%);
  backdrop-filter: blur(12px) saturate(170%);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--primary-color) 22%, transparent),
    0 2px 6px color-mix(in srgb, #0B1020 14%, transparent),
    0 18px 34px -20px color-mix(in srgb, var(--primary-color) 62%, transparent);
  opacity: var(--assistant-opacity, 0.92);
  cursor: grab;
  touch-action: none;
  transition:
    opacity 0.42s ease,
    transform 0.34s cubic-bezier(0.34, 1.56, 0.64, 1),
    box-shadow 0.24s ease;
}

.assistant-ball:hover {
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--primary-color) 42%, transparent),
    0 3px 8px color-mix(in srgb, #0B1020 16%, transparent),
    0 22px 40px -20px color-mix(in srgb, var(--primary-color) 76%, transparent);
  transform: translateY(-1px) scale(1.04);
}

.assistant-dock.is-idle .assistant-ball {
  transform: scale(0.94);
}

.assistant-dock.is-dragging .assistant-ball {
  cursor: grabbing;
  transform: scale(1.1);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--primary-color) 50%, transparent),
    0 8px 16px color-mix(in srgb, #0B1020 18%, transparent),
    0 26px 46px -18px color-mix(in srgb, var(--primary-color) 82%, transparent);
}

.assistant-dock.is-open .assistant-ball {
  transform: scale(1.06);
}

/* 呼吸光晕：只在非淡出态显示，避免整块变亮抢视线 */
.assistant-ball__glow {
  position: absolute;
  inset: -6%;
  border-radius: 50%;
  background: radial-gradient(circle, color-mix(in srgb, var(--primary-color) 34%, transparent), transparent 68%);
  opacity: 0;
  animation: assistant-pulse 3.6s ease-in-out infinite;
  pointer-events: none;
}

.assistant-dock.is-idle .assistant-ball__glow {
  animation: none;
  opacity: 0;
}

@keyframes assistant-pulse {
  0%, 100% { opacity: 0; transform: scale(0.94); }
  50% { opacity: 0.75; transform: scale(1.06); }
}

.assistant-robot {
  width: 78%;
  height: 78%;
  overflow: visible;
  animation: assistant-float 4.4s ease-in-out infinite;
}

.assistant-dock.is-idle .assistant-robot {
  animation-duration: 7s;
}

@keyframes assistant-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-6%); }
}

/* 手臂与腿的轻微摆动，让静止态也有生命感 */
.robot-arm--left { transform-origin: 18px 40px; animation: assistant-arm-left 2.8s ease-in-out infinite; }
.robot-arm--right { transform-origin: 46px 40px; animation: assistant-arm-right 2.8s ease-in-out infinite; }
.robot-leg--left { transform-origin: 27px 52px; animation: assistant-leg-left 2.8s ease-in-out infinite; }
.robot-leg--right { transform-origin: 36px 52px; animation: assistant-leg-right 2.8s ease-in-out infinite; }

@keyframes assistant-arm-left {
  0%, 100% { transform: rotate(-6deg); }
  50% { transform: rotate(8deg); }
}

@keyframes assistant-arm-right {
  0%, 100% { transform: rotate(6deg); }
  50% { transform: rotate(-10deg); }
}

@keyframes assistant-leg-left {
  0%, 100% { transform: rotate(3deg); }
  50% { transform: rotate(-5deg); }
}

@keyframes assistant-leg-right {
  0%, 100% { transform: rotate(-3deg); }
  50% { transform: rotate(6deg); }
}

/* ---------- 表情切换 ---------- */
.face {
  opacity: 0;
  transition: opacity 0.2s ease;
}

.pose-idle .face-terminal {
  opacity: 1;
  animation: assistant-blink 4.2s step-end infinite;
}

.pose-happy .face-happy,
.pose-wide .face-wide {
  opacity: 1;
}

@keyframes assistant-blink {
  0%, 92%, 100% { opacity: 1; }
  94%, 98% { opacity: 0.15; }
}

/* ---------- 展开卡片 ---------- */
.assistant-card {
  width: 184px;
  padding: 8px;
  border-radius: 14px;
  background: var(--assistant-surface-strong);
  -webkit-backdrop-filter: blur(16px) saturate(180%);
  backdrop-filter: blur(16px) saturate(180%);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--assistant-text) 8%, transparent),
    0 4px 10px color-mix(in srgb, #0B1020 10%, transparent),
    0 24px 48px -24px color-mix(in srgb, #0B1020 46%, transparent);
}

.assistant-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 4px 8px;
  margin-bottom: 4px;
  border-bottom: 1px solid color-mix(in srgb, var(--assistant-text) 8%, transparent);
}

.assistant-card__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: 8px;
  color: #fff;
  background: linear-gradient(135deg, var(--assistant-brand-light), var(--assistant-brand-deep));
}

.assistant-card__title {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.assistant-card__name {
  font-size: 12px;
  font-weight: 600;
  color: var(--assistant-text);
}

.assistant-card__hint {
  font-size: 10px;
  opacity: 0.55;
  color: var(--assistant-text);
}

.assistant-card__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.assistant-action {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 32px;
  padding: 0 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--assistant-text);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  opacity: 0;
  transform: translateY(4px);
  animation: assistant-item-in 0.26s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  animation-delay: var(--enter-delay, 0ms);
  transition: background-color 0.14s ease;
}

.assistant-action:hover {
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
}

@keyframes assistant-item-in {
  to { opacity: 1; transform: translateY(0); }
}

.assistant-action__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex-shrink: 0;
  border-radius: 7px;
  color: #fff;
}

/* 线性渐变图标底：每种动作一个色相，形成可扫读的视觉分组 */
.assistant-action__icon.tone-blue { background: linear-gradient(135deg, #6EA8FF, #2F6BFF); }
.assistant-action__icon.tone-violet { background: linear-gradient(135deg, #B58CFF, #7A4BFF); }
.assistant-action__icon.tone-teal { background: linear-gradient(135deg, #59E3C8, #17A98C); }
.assistant-action__icon.tone-amber { background: linear-gradient(135deg, #FFCB6B, #F2913A); }
.assistant-action__icon.tone-slate { background: linear-gradient(135deg, #9AA7BD, #5D6B85); }

.assistant-action__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.assistant-action__kbd {
  flex-shrink: 0;
  padding: 1px 5px;
  border-radius: 5px;
  background: color-mix(in srgb, currentColor 10%, transparent);
  font-family: inherit;
  font-size: 10px;
  opacity: 0.6;
}

/* 卡片入场：从贴边一侧弹性展开 */
.assistant-card-enter-active {
  transition:
    opacity 0.2s ease,
    transform 0.34s cubic-bezier(0.34, 1.56, 0.64, 1);
  transform-origin: center right;
}

.assistant-dock.is-left .assistant-card-enter-active {
  transform-origin: center left;
}

.assistant-card-enter-from {
  opacity: 0;
  transform: scale(0.86) translateX(6px);
}

.assistant-dock.is-left .assistant-card-enter-from {
  transform: scale(0.86) translateX(-6px);
}

.assistant-card-leave-active {
  transition: opacity 0.14s ease, transform 0.14s ease;
}

.assistant-card-leave-to {
  opacity: 0;
  transform: scale(0.94);
}

/* 减少动效：只保留透明度过渡 */
html.reduce-motion .assistant-robot,
html.reduce-motion .robot-arm,
html.reduce-motion .robot-leg,
html.reduce-motion .assistant-ball__glow {
  animation: none;
}

html.reduce-motion .assistant-action {
  animation: none;
  opacity: 1;
  transform: none;
}
</style>
