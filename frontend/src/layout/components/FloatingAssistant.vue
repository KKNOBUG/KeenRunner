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
      <span class="assistant-ball__bubble" aria-hidden="true" />

      <svg class="assistant-robot" viewBox="0 0 96 96" aria-hidden="true">
        <defs>
          <!-- 渐变统一用 userSpaceOnUse：各部件共享同一光源方向，云朵不会出现逐圆球的接缝 -->
          <radialGradient :id="gradId('head')" gradientUnits="userSpaceOnUse" cx="35" cy="20" r="52">
            <stop offset="0%" stop-color="var(--assistant-brand-glow)" />
            <stop offset="46%" stop-color="var(--assistant-brand-light)" />
            <stop offset="100%" stop-color="var(--assistant-brand-deep)" />
          </radialGradient>
          <linearGradient :id="gradId('screen')" gradientUnits="userSpaceOnUse" x1="30" y1="25" x2="66" y2="48">
            <stop offset="0%" stop-color="#2A3858" />
            <stop offset="46%" stop-color="#16203A" />
            <stop offset="100%" stop-color="#0A1120" />
          </linearGradient>
          <linearGradient :id="gradId('glass')" gradientUnits="userSpaceOnUse" x1="0" y1="25" x2="0" y2="38">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.24" />
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
          </linearGradient>
          <linearGradient :id="gradId('body')" gradientUnits="userSpaceOnUse" x1="34" y1="55" x2="64" y2="82">
            <stop offset="0%" stop-color="var(--assistant-brand-light)" />
            <stop offset="55%" stop-color="var(--assistant-brand-deep)" />
            <stop offset="100%" stop-color="var(--assistant-brand-dark)" />
          </linearGradient>
          <linearGradient :id="gradId('limb')" gradientUnits="userSpaceOnUse" x1="26" y1="52" x2="70" y2="84">
            <stop offset="0%" stop-color="var(--assistant-brand-light)" />
            <stop offset="100%" stop-color="var(--assistant-brand-deep)" />
          </linearGradient>
          <radialGradient :id="gradId('gem')" gradientUnits="userSpaceOnUse" cx="46.5" cy="68" r="5.5">
            <stop offset="0%" stop-color="#FFC2E6" />
            <stop offset="60%" stop-color="#FF74B8" />
            <stop offset="100%" stop-color="#D94A92" />
          </radialGradient>
          <radialGradient :id="gradId('shell')" gradientUnits="userSpaceOnUse" cx="34" cy="18" r="34">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.42" />
            <stop offset="55%" stop-color="#FFFFFF" stop-opacity="0.06" />
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
          </radialGradient>

          <filter :id="gradId('soft')" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.4" />
          </filter>

          <clipPath :id="gradId('headClip')">
            <circle cx="48" cy="32" r="21" />
            <circle cx="29" cy="38" r="14" />
            <circle cx="67" cy="38" r="14" />
            <circle cx="35" cy="20" r="13" />
            <circle cx="61" cy="20" r="13" />
            <circle cx="48" cy="17" r="12" />
          </clipPath>
          <clipPath :id="gradId('screenClip')">
            <rect x="30.5" y="25.5" width="35" height="22" rx="8" />
          </clipPath>
        </defs>

        <!-- 落地投影：让玩偶“站”在气泡上，而不是浮在空气里 -->
        <ellipse
            class="robot-shadow"
            cx="48" cy="87" rx="18" ry="3.6"
            fill="#0B1020" opacity="0.18"
            :filter="`url(#${gradId('soft')})`"
        />

        <g class="robot">
          <!-- 腿：胶囊 + 深色关节 + 外八脚掌 -->
          <g class="robot-legs">
            <g class="robot-leg robot-leg--left">
              <rect x="39" y="67" width="7" height="15" rx="3.5" :fill="`url(#${gradId('limb')})`" />
              <rect x="39.5" y="68.6" width="2.6" height="4.6" rx="1.3" fill="#FFFFFF" opacity="0.36" />
              <circle cx="42.5" cy="70.4" r="2.9" fill="#151E32" />
              <ellipse cx="38.4" cy="84" rx="5.8" ry="3.5" :fill="`url(#${gradId('limb')})`" />
              <ellipse cx="37" cy="83" rx="2.2" ry="1.2" fill="#FFFFFF" opacity="0.4" />
            </g>
            <g class="robot-leg robot-leg--right">
              <rect x="50" y="67" width="7" height="15" rx="3.5" :fill="`url(#${gradId('limb')})`" />
              <rect x="50.5" y="68.6" width="2.6" height="4.6" rx="1.3" fill="#FFFFFF" opacity="0.32" />
              <circle cx="53.5" cy="70.4" r="2.9" fill="#151E32" />
              <ellipse cx="57.6" cy="84" rx="5.8" ry="3.5" :fill="`url(#${gradId('limb')})`" />
              <ellipse cx="56.2" cy="83" rx="2.2" ry="1.2" fill="#FFFFFF" opacity="0.36" />
            </g>
          </g>

          <!-- 手臂：先画，肩部被身体压住形成插接 -->
          <g class="robot-arms">
            <g class="robot-arm robot-arm--left">
              <rect x="26" y="60" width="14" height="8" rx="4" :fill="`url(#${gradId('limb')})`" />
              <rect x="27" y="61.2" width="5" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.36" />
              <circle cx="39.5" cy="64" r="3.4" fill="#151E32" />
              <circle cx="26.6" cy="64.6" r="5" :fill="`url(#${gradId('limb')})`" />
              <circle cx="25.2" cy="62.8" r="1.7" fill="#FFFFFF" opacity="0.46" />
            </g>
            <g class="robot-arm robot-arm--right">
              <rect x="56" y="60" width="14" height="8" rx="4" :fill="`url(#${gradId('limb')})`" />
              <rect x="57" y="61.2" width="5" height="2.6" rx="1.3" fill="#FFFFFF" opacity="0.32" />
              <circle cx="56.5" cy="64" r="3.4" fill="#151E32" />
              <circle cx="69.4" cy="64.6" r="5" :fill="`url(#${gradId('limb')})`" />
              <circle cx="68" cy="62.8" r="1.7" fill="#FFFFFF" opacity="0.44" />
            </g>
          </g>

          <!-- 身体：蛋形 + 顶部高光 + 粉色宝石 -->
          <g class="robot-body">
            <ellipse cx="48" cy="65" rx="12" ry="10.5" :fill="`url(#${gradId('body')})`" />
            <ellipse cx="43.6" cy="59" rx="6.6" ry="4" fill="#FFFFFF" opacity="0.28" transform="rotate(-20 43.6 59)" />
            <ellipse cx="48" cy="66.6" rx="4" ry="2.9" :fill="`url(#${gradId('gem')})`" />
            <ellipse cx="46.6" cy="65.5" rx="1.3" ry="0.85" fill="#FFFFFF" opacity="0.6" />
          </g>

          <!-- 云朵头 -->
          <g class="robot-head">
            <g>
              <circle cx="48" cy="32" r="21" :fill="`url(#${gradId('head')})`" />
              <circle cx="29" cy="38" r="14" :fill="`url(#${gradId('head')})`" />
              <circle cx="67" cy="38" r="14" :fill="`url(#${gradId('head')})`" />
              <circle cx="35" cy="20" r="13" :fill="`url(#${gradId('head')})`" />
              <circle cx="61" cy="20" r="13" :fill="`url(#${gradId('head')})`" />
              <circle cx="48" cy="17" r="12" :fill="`url(#${gradId('head')})`" />
            </g>

            <!-- 高光与暗部裁进头形内：球面感来自这两层 -->
            <g :clip-path="`url(#${gradId('headClip')})`">
              <ellipse cx="38" cy="20" rx="26" ry="18" :fill="`url(#${gradId('shell')})`" />
              <ellipse cx="56" cy="58" rx="30" ry="12" fill="#0B1020" opacity="0.08" />
              <ellipse cx="33" cy="17" rx="7" ry="3.6" fill="#FFFFFF" opacity="0.45" transform="rotate(-26 33 17)" />
            </g>

            <!-- 屏幕脸：深色玻璃 + 顶部反光 + 青色描边 -->
            <rect x="30.5" y="25.5" width="35" height="22" rx="8" :fill="`url(#${gradId('screen')})`" />
            <g :clip-path="`url(#${gradId('screenClip')})`">
              <rect x="30.5" y="25.5" width="35" height="11" :fill="`url(#${gradId('glass')})`" />
            </g>
            <rect
                x="31" y="26" width="34" height="21" rx="7.5"
                fill="none" stroke="#37E6C6" stroke-opacity="0.28" stroke-width="0.9"
            />

            <g class="robot-eyes">
              <!-- 终端表情：>_ -->
              <g class="face face-terminal" fill="none" stroke="#3BF0CE" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M38.6 32 L43.6 36.5 L38.6 41" />
                <path d="M48.6 41 L56.4 41" />
              </g>
              <!-- 开心表情：弯眼 -->
              <g class="face face-happy" fill="none" stroke="#3BF0CE" stroke-width="2.4" stroke-linecap="round">
                <path d="M38.4 38 Q41.4 33.4 44.4 38" />
                <path d="M51.6 38 Q54.6 33.4 57.6 38" />
              </g>
              <!-- 惊讶表情：圆眼 -->
              <g class="face face-wide">
                <circle cx="41.6" cy="36" r="3.1" fill="#3BF0CE" />
                <circle cx="54.4" cy="36" r="3.1" fill="#3BF0CE" />
                <circle cx="40.6" cy="35" r="1" fill="#FFFFFF" opacity="0.8" />
                <circle cx="53.4" cy="35" r="1" fill="#FFFFFF" opacity="0.8" />
              </g>
            </g>
          </g>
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
  // 空闲时保留可辨识度：不低于基础透明度的 68%，且不低于 0.55
  '--assistant-opacity': String(isIdle.value ? Math.max(0.55, baseOpacity.value * 0.68) : baseOpacity.value),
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

/** 光标靠近时唤醒；离开感应圈后复位悬停态（pointerleave 在滚动/失焦等场景可能不触发） */
function handleWindowPointerMove(event) {
  if (!ballRef.value) return
  const rect = ballRef.value.getBoundingClientRect()
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const distance = Math.hypot(event.clientX - cx, event.clientY - cy)
  if (distance <= rect.width / 2 + 72) {
    if (isIdle.value) {
      isIdle.value = false
      resetIdle()
    }
    return
  }
  if (hovering.value) {
    hovering.value = false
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
  --assistant-brand-glow: color-mix(in srgb, var(--primary-color) 42%, #FFFFFF);
  --assistant-brand-light: color-mix(in srgb, var(--primary-color) 78%, #FFFFFF);
  --assistant-brand-deep: var(--primary-color);
  --assistant-brand-dark: color-mix(in srgb, var(--primary-color) 62%, #0B1020);
  /* 悬浮球自带表面/文字令牌：layout 作用域没有 Naive 组件的 --n-color/--n-text-color */
  --assistant-surface: rgba(255, 255, 255, 0.78);
  --assistant-surface-strong: rgba(255, 255, 255, 0.92);
  --assistant-text: #1F2733;
  --assistant-border: rgba(15, 23, 42, 0.08);
  --assistant-bubble-core: color-mix(in srgb, var(--primary-color) 26%, #FFFFFF);
  --assistant-bubble-mid: color-mix(in srgb, var(--primary-color) 16%, #FFFFFF);
  --assistant-bubble-edge: color-mix(in srgb, var(--primary-color) 9%, transparent);
  position: fixed;
  z-index: 18;
  display: flex;
  align-items: center;
  gap: 10px;
}

html.dark .assistant-dock {
  --assistant-bubble-core: color-mix(in srgb, var(--primary-color) 26%, #15151A);
  --assistant-bubble-mid: color-mix(in srgb, var(--primary-color) 15%, #15151A);
  --assistant-bubble-edge: color-mix(in srgb, var(--primary-color) 10%, transparent);
  --assistant-surface: rgba(28, 28, 34, 0.74);
  --assistant-surface-strong: rgba(34, 34, 40, 0.92);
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

/* ---------- 悬浮球 ---------- */
.assistant-ball {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: var(--assistant-size, 72px);
  height: var(--assistant-size, 72px);
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  opacity: var(--assistant-opacity, 1);
  cursor: grab;
  touch-action: none;
  transition:
    opacity 0.42s ease,
    transform 0.34s cubic-bezier(0.34, 1.56, 0.64, 1),
    filter 0.24s ease;
}

/* 气泡背景：统一沿用主题色，中心通透、边缘收拢，给玩偶一层柔和底光 */
.assistant-ball__bubble {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background:
    radial-gradient(circle at 50% 40%,
      var(--assistant-bubble-core) 0%,
      var(--assistant-bubble-mid) 42%,
      var(--assistant-bubble-edge) 72%,
      transparent 88%);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--primary-color) 26%, transparent),
    inset 0 -12px 22px -12px color-mix(in srgb, var(--primary-color) 55%, transparent),
    0 3px 9px color-mix(in srgb, #0B1020 12%, transparent),
    0 20px 34px -20px color-mix(in srgb, var(--primary-color) 62%, transparent);
  -webkit-backdrop-filter: blur(6px) saturate(150%);
  backdrop-filter: blur(6px) saturate(150%);
  transition: box-shadow 0.24s ease, transform 0.34s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.assistant-ball:hover .assistant-ball__bubble {
  transform: scale(1.06);
  box-shadow:
    inset 0 0 0 1px color-mix(in srgb, var(--primary-color) 34%, transparent),
    inset 0 -10px 22px -10px color-mix(in srgb, var(--primary-color) 55%, transparent),
    0 4px 10px color-mix(in srgb, #0B1020 12%, transparent),
    0 24px 40px -20px color-mix(in srgb, var(--primary-color) 76%, transparent);
}

.assistant-dock.is-idle .assistant-ball {
  transform: scale(0.95);
}

.assistant-dock.is-dragging .assistant-ball {
  cursor: grabbing;
  transform: scale(1.08);
}

.assistant-dock.is-open .assistant-ball {
  transform: scale(1.04);
}

.assistant-robot {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: visible;
}

/* ---------- 玩偶动效 ---------- */
/* 呼吸式弹跳：上浮时轻微拉长、落下时压扁，形成“有重量”的弹跳感 */
.robot {
  transform-box: fill-box;
  transform-origin: 50% 92%;
  animation: robot-bounce 2.2s cubic-bezier(0.34, 1.4, 0.5, 1) infinite;
}

@keyframes robot-bounce {
  0%, 100% { transform: translateY(0) scale(1, 1); }
  18% { transform: translateY(-2%) scale(1.03, 0.97); }
  42% { transform: translateY(-9%) scale(0.98, 1.03); }
  58% { transform: translateY(-9%) scale(0.99, 1.02); }
  80% { transform: translateY(-1%) scale(1.03, 0.97); }
}

/* 左右轻摆：与弹跳错开周期，避免机械同步 */
.robot-head {
  transform-box: fill-box;
  transform-origin: 50% 80%;
  animation: robot-sway 3.6s ease-in-out infinite;
}

@keyframes robot-sway {
  0%, 100% { transform: translateX(-0.8%) rotate(-0.9deg); }
  50% { transform: translateX(0.8%) rotate(0.9deg); }
}

.robot-arm--left {
  transform-box: fill-box;
  transform-origin: 92% 50%;
  transform: rotate(-22deg);
  animation: arm-left 2.2s ease-in-out infinite;
}

.robot-arm--right {
  transform-box: fill-box;
  transform-origin: 8% 50%;
  transform: rotate(22deg);
  animation: arm-right 2.2s ease-in-out infinite;
}

@keyframes arm-left {
  0%, 100% { transform: rotate(-22deg); }
  45% { transform: rotate(-12deg); }
}

@keyframes arm-right {
  0%, 100% { transform: rotate(22deg); }
  45% { transform: rotate(12deg); }
}

.robot-leg--left {
  transform-box: fill-box;
  transform-origin: 50% 6%;
  transform: rotate(2deg);
  animation: leg-left 2.2s ease-in-out infinite;
}

.robot-leg--right {
  transform-box: fill-box;
  transform-origin: 50% 6%;
  transform: rotate(-2deg);
  animation: leg-right 2.2s ease-in-out infinite;
}

@keyframes leg-left {
  0%, 100% { transform: rotate(2deg); }
  42% { transform: rotate(-6deg); }
}

@keyframes leg-right {
  0%, 100% { transform: rotate(-2deg); }
  42% { transform: rotate(7deg); }
}

/* 落地投影随弹跳收缩，强调腾空 */
.robot-shadow {
  transform-box: fill-box;
  transform-origin: 50% 50%;
  animation: robot-shadow 2.2s cubic-bezier(0.34, 1.4, 0.5, 1) infinite;
}

@keyframes robot-shadow {
  0%, 100% { transform: scale(1, 1); opacity: 0.16; }
  42%, 58% { transform: scale(0.78, 0.72); opacity: 0.08; }
}

/* 悬停欢呼：整只跳起、手臂上举、双腿蹬开，连跳三下后回到轻摆 */
.assistant-ball:hover .robot {
  animation: robot-cheer 0.9s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
}

@keyframes robot-cheer {
  0%, 100% { transform: translateY(0) scale(1.04, 0.94); }
  22% { transform: translateY(-4%) scale(0.94, 1.08); }
  55% { transform: translateY(-16%) scale(0.97, 1.05) rotate(-2deg); }
  78% { transform: translateY(-9%) scale(0.99, 1.02) rotate(2deg); }
}

.assistant-ball:hover .robot-arm--left {
  animation: cheer-arm-left 0.9s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
}

.assistant-ball:hover .robot-arm--right {
  animation: cheer-arm-right 0.9s cubic-bezier(0.34, 1.56, 0.64, 1) infinite;
}

@keyframes cheer-arm-left {
  0%, 100% { transform: rotate(-24deg); }
  45% { transform: rotate(-58deg) translateY(-3px); }
}

@keyframes cheer-arm-right {
  0%, 100% { transform: rotate(24deg); }
  45% { transform: rotate(58deg) translateY(-3px); }
}

.assistant-ball:hover .robot-leg--left {
  animation: cheer-leg-left 0.9s ease-in-out infinite;
}

.assistant-ball:hover .robot-leg--right {
  animation: cheer-leg-right 0.9s ease-in-out infinite;
}

@keyframes cheer-leg-left {
  0%, 100% { transform: rotate(0deg); }
  45% { transform: rotate(16deg); }
}

@keyframes cheer-leg-right {
  0%, 100% { transform: rotate(0deg); }
  45% { transform: rotate(-16deg); }
}

/* 拖拽时定格：停掉欢跳，摆出“被抓起来”的惊讶姿态 */
.assistant-dock.is-dragging .robot,
.assistant-dock.is-dragging .robot-arm--left,
.assistant-dock.is-dragging .robot-arm--right,
.assistant-dock.is-dragging .robot-leg--left,
.assistant-dock.is-dragging .robot-leg--right,
.assistant-dock.is-dragging .robot-head {
  animation-play-state: paused;
}

/* ---------- 表情 ---------- */
.robot-eyes {
  transform-box: fill-box;
  transform-origin: 50% 50%;
  animation: robot-blink 5.4s steps(1, end) infinite;
}

@keyframes robot-blink {
  0%, 86% { transform: scaleY(1); }
  88% { transform: scaleY(0.08); }
  90%, 92% { transform: scaleY(1); }
  94% { transform: scaleY(0.08); }
  96%, 100% { transform: scaleY(1); }
}

.face {
  opacity: 0;
  transition: opacity 0.18s ease;
}

.pose-idle .face-terminal {
  opacity: 1;
}

.pose-happy .face-happy,
.pose-wide .face-wide {
  opacity: 1;
}

/* 开心态眼睛再眨得勤一些，形成“雀跃”的情绪 */
.pose-happy .robot-eyes {
  animation-duration: 1.6s;
}

.assistant-ball:hover .robot-eyes {
  animation: none;
}

.assistant-dock.is-idle .robot {
  animation-duration: 3.4s;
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
    inset 0 0 0 1px var(--assistant-border),
    0 4px 10px color-mix(in srgb, #0B1020 10%, transparent),
    0 24px 48px -24px color-mix(in srgb, #0B1020 46%, transparent);
}

.assistant-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 2px 4px 8px;
  margin-bottom: 4px;
  border-bottom: 1px solid var(--assistant-border);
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

/* 减少动效：停掉全部关键帧，只保留透明度过渡 */
html.reduce-motion .robot,
html.reduce-motion .robot-head,
html.reduce-motion .robot-arm--left,
html.reduce-motion .robot-arm--right,
html.reduce-motion .robot-leg--left,
html.reduce-motion .robot-leg--right,
html.reduce-motion .robot-shadow,
html.reduce-motion .robot-eyes {
  animation: none !important;
}

html.reduce-motion .assistant-action {
  animation: none;
  opacity: 1;
  transform: none;
}
</style>
