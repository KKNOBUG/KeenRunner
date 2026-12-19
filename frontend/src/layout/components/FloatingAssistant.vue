<template>
  <div
      ref="dockRef"
      class="assistant-dock"
      :class="[
        `is-${appStore.assistantSide}`,
        { 'is-idle': isIdle, 'is-open': menuOpen, 'is-dragging': dragging, 'is-suspended': appStore.preferencesVisible },
      ]"
      :style="dockStyle"
      @pointerenter="handlePointerEnter"
      @pointerleave="handlePointerLeave"
  >
    <div
        v-if="menuOpen"
        ref="slotRef"
        class="assistant-card-slot"
        :style="cardSlotStyle"
    >
      <transition name="assistant-card">
        <div class="assistant-card" role="menu" @pointerdown.stop>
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
    </div>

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
        @keydown.enter.prevent="toggleMenu"
        @keydown.space.prevent="toggleMenu"
        @keydown.esc="menuOpen = false"
    >
      <span class="assistant-ball__bubble" aria-hidden="true" />

      <svg class="assistant-robot" viewBox="0 0 128 128" aria-hidden="true">
        <defs>
          <!-- 渐变统一 userSpaceOnUse：所有部件共享同一光源，云朵不会出现逐圆接缝 -->
          <radialGradient :id="gradId('head')" gradientUnits="userSpaceOnUse" cx="44" cy="20" r="78">
            <stop offset="0%" stop-color="var(--assistant-brand-glow)" />
            <stop offset="38%" stop-color="var(--assistant-brand-light)" />
            <stop offset="76%" stop-color="var(--assistant-brand-deep)" />
            <stop offset="100%" stop-color="var(--assistant-brand-shade)" />
          </radialGradient>
          <linearGradient :id="gradId('screen')" gradientUnits="userSpaceOnUse" x1="35" y1="30" x2="93" y2="67">
            <stop offset="0%" stop-color="#2B3A5C" />
            <stop offset="42%" stop-color="#16203A" />
            <stop offset="100%" stop-color="#080E1C" />
          </linearGradient>
          <linearGradient :id="gradId('glass')" gradientUnits="userSpaceOnUse" x1="0" y1="30" x2="0" y2="49">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.16" />
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
          </linearGradient>
          <linearGradient :id="gradId('body')" gradientUnits="userSpaceOnUse" x1="44" y1="68" x2="88" y2="110">
            <stop offset="0%" stop-color="var(--assistant-brand-light)" />
            <stop offset="46%" stop-color="var(--assistant-brand-deep)" />
            <stop offset="100%" stop-color="var(--assistant-brand-shade)" />
          </linearGradient>
          <linearGradient :id="gradId('limb')" gradientUnits="userSpaceOnUse" x1="26" y1="76" x2="102" y2="122">
            <stop offset="0%" stop-color="var(--assistant-brand-light)" />
            <stop offset="62%" stop-color="var(--assistant-brand-deep)" />
            <stop offset="100%" stop-color="var(--assistant-brand-shade)" />
          </linearGradient>
          <linearGradient :id="gradId('joint')" gradientUnits="userSpaceOnUse" x1="0" y1="70" x2="0" y2="126">
            <stop offset="0%" stop-color="#2A3856" />
            <stop offset="100%" stop-color="#111A2C" />
          </linearGradient>
          <linearGradient :id="gradId('gem')" gradientUnits="userSpaceOnUse" x1="56" y1="86" x2="72" y2="94">
            <stop offset="0%" stop-color="#FFC7EE" />
            <stop offset="48%" stop-color="#C87BFF" />
            <stop offset="100%" stop-color="#8B4BD8" />
          </linearGradient>
          <radialGradient :id="gradId('shell')" gradientUnits="userSpaceOnUse" cx="44" cy="18" r="46">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.5" />
            <stop offset="52%" stop-color="#FFFFFF" stop-opacity="0.08" />
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
          </radialGradient>
          <radialGradient :id="gradId('softLight')" gradientUnits="userSpaceOnUse" cx="64" cy="92" r="26">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.34" />
            <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0" />
          </radialGradient>

          <filter :id="gradId('soft')" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.6" />
          </filter>

          <clipPath :id="gradId('headClip')">
            <circle cx="64" cy="44" r="30" />
            <circle cx="37" cy="51" r="19" />
            <circle cx="91" cy="51" r="19" />
            <circle cx="46" cy="27" r="18" />
            <circle cx="82" cy="27" r="18" />
            <circle cx="64" cy="23" r="17" />
          </clipPath>
          <clipPath :id="gradId('screenClip')">
            <rect x="35.5" y="30.5" width="57" height="36" rx="13" />
          </clipPath>
          <clipPath :id="gradId('bodyClip')">
            <ellipse cx="64" cy="90" rx="21" ry="20" />
          </clipPath>
        </defs>

        <!-- 落地投影：让玩偶“站”在气泡上而不是漂浮 -->
        <ellipse
            class="robot-shadow"
            cx="64" cy="120" rx="24" ry="4.4"
            fill="#0B1020" opacity="0.18"
            :filter="`url(#${gradId('soft')})`"
        />

        <g class="robot">
          <!-- 腿：髋关节球 + 大腿 + 膝关节球 + 脚掌，双段结构与参考图一致 -->
          <g class="robot-legs">
            <g class="robot-leg robot-leg--left">
              <circle cx="53" cy="101" r="6.4" :fill="`url(#${gradId('joint')})`" />
              <rect x="47.5" y="101" width="11" height="12" rx="5.5" :fill="`url(#${gradId('limb')})`" />
              <circle cx="52" cy="113" r="4.6" :fill="`url(#${gradId('joint')})`" />
              <ellipse cx="50.5" cy="120" rx="8.4" ry="5.4" :fill="`url(#${gradId('limb')})`" />
              <ellipse cx="47.6" cy="118.4" rx="3" ry="1.8" fill="#FFFFFF" opacity="0.45" />
            </g>
            <g class="robot-leg robot-leg--right">
              <circle cx="75" cy="101" r="6.4" :fill="`url(#${gradId('joint')})`" />
              <rect x="69.5" y="101" width="11" height="12" rx="5.5" :fill="`url(#${gradId('limb')})`" />
              <circle cx="76" cy="113" r="4.6" :fill="`url(#${gradId('joint')})`" />
              <ellipse cx="77.5" cy="120" rx="8.4" ry="5.4" :fill="`url(#${gradId('limb')})`" />
              <ellipse cx="74.6" cy="118.4" rx="3" ry="1.8" fill="#FFFFFF" opacity="0.42" />
            </g>
          </g>

          <!-- 手臂：肩球 + 上臂 + 肘球 + 手部胶囊 -->
          <g class="robot-arms">
            <g class="robot-arm robot-arm--left">
              <circle cx="45" cy="83" r="5.6" :fill="`url(#${gradId('joint')})`" />
              <rect x="26" y="79" width="20" height="9" rx="4.5" :fill="`url(#${gradId('limb')})`" />
              <circle cx="27" cy="83.5" r="4.4" :fill="`url(#${gradId('joint')})`" />
              <ellipse cx="17.5" cy="83" rx="9" ry="6.2" :fill="`url(#${gradId('limb')})`" />
              <ellipse cx="14.6" cy="80.8" rx="3.2" ry="1.9" fill="#FFFFFF" opacity="0.5" />
            </g>
            <g class="robot-arm robot-arm--right">
              <circle cx="83" cy="83" r="5.6" :fill="`url(#${gradId('joint')})`" />
              <rect x="82" y="79" width="20" height="9" rx="4.5" :fill="`url(#${gradId('limb')})`" />
              <circle cx="101" cy="83.5" r="4.4" :fill="`url(#${gradId('joint')})`" />
              <ellipse cx="110.5" cy="83" rx="9" ry="6.2" :fill="`url(#${gradId('limb')})`" />
              <ellipse cx="107.6" cy="80.8" rx="3.2" ry="1.9" fill="#FFFFFF" opacity="0.46" />
            </g>
          </g>

          <!-- 颈：加一段柔和过渡，把头和身体连起来（先前留有空隙，看起来像断开） -->
          <g class="robot-neck">
            <rect x="53" y="56" width="22" height="28" rx="11" :fill="`url(#${gradId('limb')})`" />
            <ellipse cx="64" cy="72" rx="13" ry="5" fill="var(--assistant-brand-shade)" opacity="0.3" />
            <ellipse cx="64" cy="69" rx="10" ry="3.4" fill="#FFFFFF" opacity="0.22" />
            <ellipse cx="64" cy="76" rx="15" ry="6" :fill="`url(#${gradId('joint')})`" opacity="0.28" :filter="`url(#${gradId('soft')})`" />
          </g>

          <!-- 身体：蛋形 + 顶部柔光 + 胸口宝石胶囊 -->
          <g class="robot-body">
            <ellipse cx="64" cy="90" rx="21" ry="20" :fill="`url(#${gradId('body')})`" />
            <g :clip-path="`url(#${gradId('bodyClip')})`">
              <ellipse cx="64" cy="86" rx="23" ry="18" :fill="`url(#${gradId('softLight')})`" />
              <ellipse cx="64" cy="112" rx="24" ry="10" fill="#0B1020" opacity="0.16" />
              <ellipse cx="54" cy="78" rx="9" ry="4.4" fill="#FFFFFF" opacity="0.3" transform="rotate(-22 54 78)" />
            </g>
            <rect x="56" y="86" width="16" height="8" rx="4" :fill="`url(#${gradId('gem')})`" />
            <rect x="58" y="87.4" width="7" height="2" rx="1" fill="#FFFFFF" opacity="0.5" />
          </g>

          <!-- 云朵头 -->
          <g class="robot-head">
            <g>
              <circle cx="64" cy="44" r="30" :fill="`url(#${gradId('head')})`" />
              <circle cx="37" cy="51" r="19" :fill="`url(#${gradId('head')})`" />
              <circle cx="91" cy="51" r="19" :fill="`url(#${gradId('head')})`" />
              <circle cx="46" cy="27" r="18" :fill="`url(#${gradId('head')})`" />
              <circle cx="82" cy="27" r="18" :fill="`url(#${gradId('head')})`" />
              <circle cx="64" cy="23" r="17" :fill="`url(#${gradId('head')})`" />
            </g>

            <!-- 云朵受光面 / 底部环境光遮蔽：球面体积感的来源 -->
            <g :clip-path="`url(#${gradId('headClip')})`">
              <ellipse cx="52" cy="18" rx="38" ry="26" :fill="`url(#${gradId('shell')})`" />
              <ellipse cx="72" cy="80" rx="44" ry="20" fill="#0B1020" opacity="0.18" />
              <!-- 高光：一条沿云朵顶部的柔光带 + 一个锐利小点，避免多个白斑被读成“气泡” -->
              <ellipse
                  cx="62" cy="17" rx="27" ry="6.5"
                  fill="#FFFFFF" opacity="0.34" transform="rotate(-8 62 17)"
                  :filter="`url(#${gradId('soft')})`"
              />
              <ellipse cx="47" cy="13" rx="6.5" ry="3" fill="#FFFFFF" opacity="0.62" transform="rotate(-26 47 13)" />
              <ellipse cx="88" cy="30" rx="4.6" ry="2.4" fill="#FFFFFF" opacity="0.3" transform="rotate(28 88 30)" />
            </g>

            <!-- 屏幕脸：深色玻璃 + 顶部反光 + 青色描边 + 屏幕外沿高光 -->
            <rect x="35.5" y="30.5" width="57" height="36" rx="13" :fill="`url(#${gradId('screen')})`" />
            <g :clip-path="`url(#${gradId('screenClip')})`">
              <rect x="38" y="32" width="52" height="15" :fill="`url(#${gradId('glass')})`" />
            </g>
            <rect
                x="38.6" y="32.6" width="50.8" height="31.8" rx="11.4"
                fill="none" stroke="#37E6C6" stroke-opacity="0.26" stroke-width="1.1"
            />

            <g class="robot-eyes">
              <!-- 终端表情：>_ -->
              <g class="face face-terminal" fill="none" stroke="#3BF0CE" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M44.5 42 L54 49.5 L44.5 57" />
                <!-- 右眼两种字形：向右跳时由 "_" 换成 "<"，落地后换回 -->
                <g class="eye-right">
                  <path class="glyph-dash" d="M62 57.5 L78 57.5" />
                  <path class="glyph-lt" d="M76 46 L66 52 L76 58" />
                </g>
              </g>
              <!-- 开心表情：弯月眼 -->
              <g class="face face-happy" fill="none" stroke="#3BF0CE" stroke-width="4.4" stroke-linecap="round">
                <path d="M43 52 Q50 41 57 52" />
                <path d="M71 52 Q78 41 85 52" />
              </g>
              <!-- 惊讶表情：圆眼 -->
              <g class="face face-wide">
                <circle cx="49.5" cy="48.5" r="4.6" fill="#3BF0CE" />
                <circle cx="78.5" cy="48.5" r="4.6" fill="#3BF0CE" />
                <circle cx="48" cy="46.8" r="1.5" fill="#FFFFFF" opacity="0.85" />
                <circle cx="77" cy="46.8" r="1.5" fill="#FFFFFF" opacity="0.85" />
              </g>
            </g>
          </g>
        </g>
      </svg>
    </button>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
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
const slotRef = ref(null)
const menuOpen = ref(false)
const dragging = ref(false)
const pressed = ref(false)
const hovering = ref(false)
const isIdle = ref(false)

/** 拖拽过程中的临时坐标（px），松手后回落到「左右贴边 + 纵向百分比」的偏好 */
const dragPos = ref(null)
/** 卡片槽位相对 dock 顶部的偏移（px）：展开时测量卡片高度后计算，保证不被视口裁切 */
const cardOffset = ref(0)

const CARD_MARGIN = 12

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
  // 垂直位置按「可用轨道」线性映射：球心在 [边距+半径, 视口-边距-半径] 之间移动，
  // 0% 贴顶、100% 贴底，两端都完整可见；展开卡片由 cardOffset 单独避让
  const half = size.value / 2
  const top = EDGE_GAP + half
  const track = `100vh - ${size.value + EDGE_GAP * 2}px`
  return {
    top: `calc(${top}px + (${track}) * ${(offsetPercent.value / 100).toFixed(3)})`,
    transform: 'translateY(-50%)',
  }
})

const cardSlotStyle = computed(() => ({
  top: `${cardOffset.value}px`,
}))

const ballStyle = computed(() => ({
  '--assistant-size': `${size.value}px`,
  // 空闲渐隐到 50% 透明度（低于基础值时以基础值为准，避免“越调越亮”）
  '--assistant-opacity': String(isIdle.value ? Math.min(baseOpacity.value, 0.5) : baseOpacity.value),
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

/** 展开后按卡片实际高度把它挪进视口：球贴到最底时卡片自动上移，而不是被截断 */
async function updateCardOffset() {
  if (!menuOpen.value) {
    cardOffset.value = 0
    return
  }
  await nextTick()
  const ball = ballRef.value?.getBoundingClientRect()
  const card = slotRef.value?.firstElementChild?.getBoundingClientRect()
  if (!ball || !card) return
  // 卡片默认与球心对齐，靠近视口上下边界时向内收，避免被截断
  const centerY = ball.top + ball.height / 2
  const desiredCenter = Math.min(
    Math.max(centerY, CARD_MARGIN + card.height / 2),
    window.innerHeight - CARD_MARGIN - card.height / 2,
  )
  // 槽位是 dock 的绝对定位子元素，其中心 = dock 顶部 + 偏移，故偏移 = 目标中心 - dock 顶部
  cardOffset.value = Math.round(desiredCenter - ball.top)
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
  // 阻止默认行为：否则按住拖动会先选中页面文字，接着浏览器发起原生 drag，
  // 以 pointercancel 打断拖拽（表现为“拖一下就不动了”）
  event.preventDefault()
  pressed.value = true
  didDrag = false
  pressedLong = false
  pressOrigin = { x: event.clientX, y: event.clientY }

  const rect = dockRef.value?.getBoundingClientRect()
  if (rect) pointerOffset = { x: event.clientX - rect.left, y: event.clientY - rect.top }

  // 用 window 监听而不是 setPointerCapture：捕获在元素随拖动改位时会被浏览器
  // 以 pointercancel 撤销，导致拖一下就断。
  // 捕获阶段监听：拖动途中可能有组件在冒泡阶段 stopPropagation，会导致拖拽卡住
  window.addEventListener('pointermove', handlePointerMove, { passive: true, capture: true })
  window.addEventListener('pointerup', handlePointerUp, { capture: true })
  window.addEventListener('pointercancel', handlePointerCancel, { capture: true })

  longPressTimer = setTimeout(() => {
    pressedLong = true
    if (!didDrag) menuOpen.value = true
  }, LONG_PRESS_MS)

  resetIdle()
}

function handlePointerMove(event) {
  if (!pressed.value || !pressOrigin) return
  // 鼠标已抬起（例如抬起发生在窗口外、没收到 pointerup）时自愈，避免一直卡在拖拽态
  if (event.buttons === 0) {
    const wasDragging = didDrag
    releasePointer()
    if (wasDragging) snapToEdge()
    return
  }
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

function handlePointerUp() {
  const wasDragging = didDrag
  const wasLong = pressedLong
  releasePointer()

  if (wasDragging) {
    snapToEdge()
    return
  }
  // 长按已经展开菜单，松手不再重复切换
  if (!wasLong) toggleMenu()
}

function handlePointerCancel() {
  // 被系统取消（如手势冲突）时也按松手处理，避免停在半途
  const wasDragging = didDrag
  releasePointer()
  if (wasDragging) snapToEdge()
}

function releasePointer() {
  pressed.value = false
  clearLongPress()
  dragging.value = false
  pressOrigin = null
  window.removeEventListener('pointermove', handlePointerMove, { capture: true })
  window.removeEventListener('pointerup', handlePointerUp, { capture: true })
  window.removeEventListener('pointercancel', handlePointerCancel, { capture: true })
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
  appStore.setPreferences({
    assistantSide: side,
    assistantOffset: resolveOffsetFromY(position.y),
  })
  nextTick(refreshBallRect)
  resetIdle()
}

/**
 * 把拖拽落点（球心 y）换算回「垂直位置」百分比。
 *
 * 必须与渲染时的轨道映射互逆：球心在 [边距 + 半径, 视口 - 边距 - 半径] 之间移动，
 * 早前直接用 y / 视口高，导致拖到最底也只能得到约 94%，永远回不到 100%。
 */
function resolveOffsetFromY(centerY) {
  const half = size.value / 2
  const trackStart = EDGE_GAP + half
  const trackLength = window.innerHeight - size.value - EDGE_GAP * 2
  if (trackLength <= 0) return 0
  return clamp(Math.round(((centerY - trackStart) / trackLength) * 100), ASSISTANT_OFFSET_RANGE)
}

function resetIdle() {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = null
  isIdle.value = false
  scheduleIdle(IDLE_FADE_MS)
}

/**
 * 排一次淡出检查。若到点时正在展开菜单/拖拽/悬停，不直接放弃，
 * 而是隔一小段再检查一次——否则这几秒内交互结束后会永远停在“不淡出”的状态。
 */
function scheduleIdle(delay) {
  if (!appStore.assistantIdleFade) return
  idleTimer = setTimeout(() => {
    idleTimer = null
    if (menuOpen.value || dragging.value || hovering.value) {
      scheduleIdle(1200)
      return
    }
    isIdle.value = true
  }, delay)
}

/**
 * 感应圈用的球坐标缓存。
 *
 * 这里原本每次 pointermove 都调 `ballRef.getBoundingClientRect()`：那是强制同步布局，
 * 全站任何一次鼠标移动（菜单悬浮、表格划行）都要为它重排一次，
 * 表现为「划过菜单/表格时一卡一卡」。改为：位置变化后（挂载、尺寸/侧别/偏移变化、
 * 拖拽结束、窗口尺寸变化）刷新缓存，移动过程中只读缓存。
 */
let cachedBallRect = null

function refreshBallRect() {
  cachedBallRect = ballRef.value ? ballRef.value.getBoundingClientRect() : null
}

/** 光标靠近时唤醒；离开感应圈后复位悬停态（pointerleave 在滚动/失焦等场景可能不触发） */
function handleWindowPointerMove(event) {
  if (!ballRef.value) return
  const rect = cachedBallRect || (refreshBallRect(), cachedBallRect)
  if (!rect) return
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

/** 窗口失焦（切标签页、点到其它应用）时强制结束拖拽，防止动画停在暂停态 */
function handleWindowBlur() {
  if (!pressed.value) return
  const wasDragging = didDrag
  releasePointer()
  if (wasDragging) snapToEdge()
}

function handleWindowPointerDown(event) {
  if (!menuOpen.value) return
  if (dockRef.value?.contains(event.target)) return
  menuOpen.value = false
  resetIdle()
}

function handleKeydown(event) {
  if (event.key === 'Escape' && menuOpen.value) menuOpen.value = false
}

watch(
  () => appStore.assistantIdleFade,
  () => resetIdle(),
)

// 抽屉关闭后恢复计时，避免暂停期间把空闲态算进去
watch(
  () => appStore.preferencesVisible,
  (visible) => {
    if (!visible) resetIdle()
  },
)

// 视口变化时重算卡片位置：球已经贴底/贴顶时最容易碰到边界
function handleWindowResize() {
  refreshBallRect()
  if (menuOpen.value) updateCardOffset()
}

// 侧别、尺寸、纵向偏移任一变化都会移动球体：缓存随之失效
watch(
  () => [appStore.assistantSide, appStore.assistantSize, appStore.assistantOffset, appStore.layoutMode],
  () => nextTick(refreshBallRect),
)

watch(menuOpen, () => updateCardOffset())

onMounted(() => {
  nextTick(refreshBallRect)
  resetIdle()
  document.addEventListener('pointerdown', handleWindowPointerDown, true)
  window.addEventListener('pointermove', handleWindowPointerMove, { passive: true })
  window.addEventListener('resize', handleWindowResize)
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('blur', handleWindowBlur)
})

onBeforeUnmount(() => {
  clearLongPress()
  if (idleTimer) clearTimeout(idleTimer)
  document.removeEventListener('pointerdown', handleWindowPointerDown, true)
  window.removeEventListener('pointermove', handleWindowPointerMove)
  window.removeEventListener('resize', handleWindowResize)
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('blur', handleWindowBlur)
})
</script>

<style scoped>
/* 本文件 !important：机器人关键帧要能被「减少动效」全局关闭 */
/*
 * 悬浮球的环境动画（跳跃/摆臂/摆腿）只在交互时播放。
 * 这些关键帧作用在 SVG 子元素上，长期无限播放会让浏览器持续重排整页
 * （实测：整体隐藏悬浮球时，40 次菜单悬浮的重排次数从 223 降到 106），
 * 表现就是「划过菜单、划过表格时一卡一卡」。悬停或展开菜单时再播放，观感不变。
 */
.assistant-dock:not(:hover):not(.is-open) .robot,
.assistant-dock:not(:hover):not(.is-open) .robot * {
  animation-play-state: paused;
}

/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.assistant-dock {
  --assistant-brand-glow: color-mix(in srgb, var(--primary-color) 42%, #FFFFFF);
  --assistant-brand-light: color-mix(in srgb, var(--primary-color) 78%, #FFFFFF);
  --assistant-brand-deep: var(--primary-color);
  --assistant-brand-dark: color-mix(in srgb, var(--primary-color) 62%, #0B1020);
  --assistant-brand-shade: color-mix(in srgb, var(--primary-color) 82%, #05070E);
  /* 悬浮球自带表面/文字令牌：layout 作用域没有 Naive 组件的 --n-color/--n-text-color */
  --assistant-surface: rgba(255, 255, 255, 0.78);
  --assistant-surface-strong: rgba(255, 255, 255, 0.92);
  --assistant-text: #1F2733;
  --assistant-border: rgba(15, 23, 42, 0.08);
  --assistant-bubble-core: color-mix(in srgb, var(--primary-color) 26%, #FFFFFF);
  --assistant-bubble-mid: color-mix(in srgb, var(--primary-color) 16%, #FFFFFF);
  --assistant-bubble-edge: color-mix(in srgb, var(--primary-color) 9%, transparent);
  position: fixed;
  z-index: var(--kc-z-floating);
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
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
  user-select: none;
  -webkit-user-select: none;
  -webkit-user-drag: none;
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
  transition: box-shadow var(--kc-dur-slow) ease, transform 0.34s cubic-bezier(0.34, 1.56, 0.64, 1);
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
/* 自由蹦跳：一圈里朝左下、右上、左上、右下各跳一次，落地压扁、腾空拉长，
   位移用 userSpaceOnUse 的 viewBox 单位（128 画布），缩放随球体尺寸自动等比 */
.robot {
  transform-box: fill-box;
  transform-origin: 50% 94%;
  animation: robot-hop 7.6s cubic-bezier(0.37, 1.3, 0.5, 1) infinite;
}

@keyframes robot-hop {
  0%                      { transform: translate(0, 0) scale(1, 1); }
  4%                      { transform: translate(0, 1.5px) scale(1.05, 0.94); }
  11%                     { transform: translate(-6px, -13px) scale(0.96, 1.05) rotate(-3.5deg); }
  17%                     { transform: translate(-8px, 0.5px) scale(1.06, 0.93) rotate(-1deg); }
  23%                     { transform: translate(-8px, 0) scale(1, 1) rotate(0deg); }
  28%                     { transform: translate(-7px, 1.5px) scale(1.05, 0.94); }
  35%                     { transform: translate(5px, -16px) scale(0.95, 1.06) rotate(4deg); }
  42%                     { transform: translate(9px, 0.5px) scale(1.06, 0.93) rotate(1.5deg); }
  47%                     { transform: translate(9px, 0) scale(1, 1) rotate(0deg); }
  52%                     { transform: translate(8px, 1.5px) scale(1.04, 0.95); }
  59%                     { transform: translate(-4px, -18px) scale(0.94, 1.07) rotate(-4.5deg); }
  66%                     { transform: translate(-9px, 0.5px) scale(1.06, 0.93) rotate(-1.5deg); }
  71%                     { transform: translate(-9px, 0) scale(1, 1) rotate(0deg); }
  76%                     { transform: translate(-8px, 1.5px) scale(1.05, 0.94); }
  83%                     { transform: translate(4px, -11px) scale(0.97, 1.04) rotate(3deg); }
  89%                     { transform: translate(6px, 0.5px) scale(1.05, 0.94) rotate(1deg); }
  94%                     { transform: translate(6px, 0.5px) scale(1.02, 0.98) rotate(0deg); }
  100%                    { transform: translate(0, 0) scale(1, 1); }
}

/* 左右轻摆：与蹦跳错开周期，避免机械同步 */
.robot-head {
  transform-box: fill-box;
  transform-origin: 50% 82%;
  animation: robot-sway 3.9s ease-in-out infinite;
}

@keyframes robot-sway {
  0%, 100% { transform: translateX(-0.6%) rotate(-1.1deg); }
  50% { transform: translateX(0.6%) rotate(1.1deg); }
}

.robot-arm--left {
  transform-box: fill-box;
  transform-origin: 74% 52%;
  transform: rotate(26deg);
  animation: arm-left 1.9s ease-in-out infinite;
}

.robot-arm--right {
  transform-box: fill-box;
  transform-origin: 26% 52%;
  transform: rotate(-26deg);
  animation: arm-right 1.9s ease-in-out infinite;
}

@keyframes arm-left {
  0%, 100% { transform: rotate(26deg); }
  45% { transform: rotate(14deg); }
}

@keyframes arm-right {
  0%, 100% { transform: rotate(-26deg); }
  45% { transform: rotate(-14deg); }
}

.robot-leg--left {
  transform-box: fill-box;
  transform-origin: 46% 8%;
  transform: rotate(2deg);
  animation: leg-left 1.9s ease-in-out infinite;
}

.robot-leg--right {
  transform-box: fill-box;
  transform-origin: 54% 8%;
  transform: rotate(-2deg);
  animation: leg-right 1.9s ease-in-out infinite;
}

@keyframes leg-left {
  0%, 100% { transform: rotate(2deg); }
  42% { transform: rotate(-7deg); }
}

@keyframes leg-right {
  0%, 100% { transform: rotate(-2deg); }
  42% { transform: rotate(8deg); }
}

/* 落地投影随腾空收缩，强调离地高度 */
.robot-shadow {
  transform-box: fill-box;
  transform-origin: 50% 50%;
  animation: robot-shadow 7.6s cubic-bezier(0.37, 1.3, 0.5, 1) infinite;
}

@keyframes robot-shadow {
  0%, 23%, 47%, 71%, 100% { transform: scale(1, 1); opacity: 0.18; }
  11%, 35%, 59%, 83% { transform: scale(0.74, 0.64); opacity: 0.08; }
}

/* 悬停欢呼：节奏放缓、幅度收敛，活泼但不躁 */
.assistant-ball:hover .robot {
  animation: robot-cheer 1.15s cubic-bezier(0.36, 1.35, 0.5, 1) infinite;
}

@keyframes robot-cheer {
  0%, 100% { transform: translate(0, 0) scale(1.05, 0.93); }
  26% { transform: translate(0, -3px) scale(0.96, 1.06); }
  52% { transform: translate(0, -13px) scale(0.99, 1.02) rotate(-2deg); }
  74% { transform: translate(0, -5px) scale(1.02, 0.98) rotate(1.5deg); }
}

.assistant-ball:hover .robot-arm--left {
  animation: cheer-arm-left 1.15s cubic-bezier(0.36, 1.35, 0.5, 1) infinite;
}

.assistant-ball:hover .robot-arm--right {
  animation: cheer-arm-right 1.15s cubic-bezier(0.36, 1.35, 0.5, 1) infinite;
}

@keyframes cheer-arm-left {
  0%, 100% { transform: rotate(24deg); }
  52% { transform: rotate(-42deg) translateY(-2px); }
}

@keyframes cheer-arm-right {
  0%, 100% { transform: rotate(-24deg); }
  52% { transform: rotate(42deg) translateY(-2px); }
}

.assistant-ball:hover .robot-leg--left {
  animation: cheer-leg-left 1.15s ease-in-out infinite;
}

.assistant-ball:hover .robot-leg--right {
  animation: cheer-leg-right 1.15s ease-in-out infinite;
}

@keyframes cheer-leg-left {
  0%, 100% { transform: rotate(0deg); }
  52% { transform: rotate(14deg); }
}

@keyframes cheer-leg-right {
  0%, 100% { transform: rotate(0deg); }
  52% { transform: rotate(-14deg); }
}

/* 偏好抽屉打开时暂停：球在抽屉下方，继续跑动画只会让合成层持续重算模糊，
   连带拖慢抽屉里的开关操作 */
.assistant-dock.is-suspended .robot,
.assistant-dock.is-suspended .robot-head,
.assistant-dock.is-suspended .robot-arm--left,
.assistant-dock.is-suspended .robot-arm--right,
.assistant-dock.is-suspended .robot-leg--left,
.assistant-dock.is-suspended .robot-leg--right,
.assistant-dock.is-suspended .robot-shadow,
.assistant-dock.is-suspended .robot-eyes,
.assistant-dock.is-suspended .glyph-lt,
.assistant-dock.is-suspended .glyph-dash {
  animation-play-state: paused;
}

/* 拖拽时定格：停掉欢跳，摆出“被抓起来”的惊讶姿态 */
.assistant-dock.is-dragging .robot,
.assistant-dock.is-dragging .robot-arm--left,
.assistant-dock.is-dragging .robot-arm--right,
.assistant-dock.is-dragging .robot-leg--left,
.assistant-dock.is-dragging .robot-leg--right,
.assistant-dock.is-dragging .robot-head,
.assistant-dock.is-dragging .robot-shadow {
  animation-play-state: paused;
}

/* ---------- 表情 ---------- */
/* 眨眼与蹦跳同周期（7.6s），并落在“落地”的瞬间：17% / 42% / 66% / 89%。
   落地时眨眼比随机眨更贴合动作节奏，看起来像跳一下顺便眨个眼。 */
.robot-eyes {
  transform-box: fill-box;
  transform-origin: 50% 50%;
  animation: robot-blink 7.6s steps(1, end) infinite;
}

@keyframes robot-blink {
  0%, 16% { transform: scaleY(1); }
  17% { transform: scaleY(0.08); }
  18% { transform: scaleY(1); }
  /* 第二跳落地连眨两下，制造一点随机感 */
  41% { transform: scaleY(1); }
  42% { transform: scaleY(0.08); }
  43% { transform: scaleY(1); }
  44.5% { transform: scaleY(0.08); }
  45.5%, 65% { transform: scaleY(1); }
  66% { transform: scaleY(0.08); }
  67%, 88% { transform: scaleY(1); }
  89% { transform: scaleY(0.08); }
  90%, 100% { transform: scaleY(1); }
}

.face {
  opacity: 0;
  transition: opacity var(--kc-dur-base) ease;
}

/* 右眼朝跳向变化：与蹦跳同为 7.6s 周期，在两次向右腾空时显示 "<"，其余时间回到 "_" */
.glyph-lt {
  opacity: 0;
  animation: eye-glyph-lt 7.6s linear infinite;
}

.glyph-dash {
  opacity: 1;
  animation: eye-glyph-dash 7.6s linear infinite;
}

@keyframes eye-glyph-lt {
  0%, 28% { opacity: 0; }
  29%, 42% { opacity: 1; }
  43%, 76% { opacity: 0; }
  77%, 89% { opacity: 1; }
  90%, 100% { opacity: 0; }
}

@keyframes eye-glyph-dash {
  0%, 28% { opacity: 1; }
  29%, 42% { opacity: 0; }
  43%, 76% { opacity: 1; }
  77%, 89% { opacity: 0; }
  90%, 100% { opacity: 1; }
}

.pose-idle .face-terminal {
  opacity: 1;
}

.pose-happy .face-happy,
.pose-wide .face-wide {
  opacity: 1;
}

.assistant-ball:hover .robot-eyes {
  animation: none;
}


/* ---------- 展开卡片 ---------- */
/* 槽位负责定位（含视口避让），卡片只负责入场动画，二者互不干扰 */
.assistant-card-slot {
  position: absolute;
  right: calc(100% + 10px);
  top: 50%;
  transform: translateY(-50%);
}

.assistant-dock.is-left .assistant-card-slot {
  right: auto;
  left: calc(100% + 10px);
}

.assistant-card {
  width: 184px;
  padding: var(--kc-space-2);
  border-radius: var(--kc-radius-lg);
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
  gap: var(--kc-space-2);
  padding: 2px var(--kc-space-1) var(--kc-space-2);
  margin-bottom: var(--kc-space-1);
  border-bottom: 1px solid var(--assistant-border);
}

.assistant-card__avatar {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border-radius: var(--kc-radius-sm);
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
  font-size: var(--kc-fs-xs);
  font-weight: 600;
  color: var(--assistant-text);
}

.assistant-card__hint {
  font-size: var(--kc-fs-2xs);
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
  gap: var(--kc-space-2);
  width: 100%;
  height: 32px;
  padding: 0 var(--kc-space-1);
  border: 0;
  border-radius: var(--kc-radius-sm);
  background: transparent;
  color: var(--assistant-text);
  font-size: var(--kc-fs-xs);
  text-align: left;
  cursor: pointer;
  opacity: 0;
  transform: translateY(4px);
  animation: assistant-item-in var(--kc-dur-slow) cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  animation-delay: var(--enter-delay, 0ms);
  transition: background-color var(--kc-dur-fast) ease;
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
  border-radius: var(--kc-radius-sm);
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
  padding: 1px var(--kc-space-1);
  border-radius: var(--kc-radius-xs);
  background: color-mix(in srgb, currentColor 10%, transparent);
  font-family: inherit;
  font-size: var(--kc-fs-2xs);
  opacity: 0.6;
}

/* 卡片入场：从贴边一侧弹性展开 */
.assistant-card-enter-active {
  transition:
    opacity var(--kc-dur-base) ease,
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
  transition: opacity var(--kc-dur-fast) ease, transform var(--kc-dur-fast) ease;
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
html.reduce-motion .robot-eyes,
html.reduce-motion .glyph-lt,
html.reduce-motion .glyph-dash {
  /* !important：覆盖 Naive/第三方组件的内联样式，普通特异性压不住 */
  /* !important：要压过组件内所有局部 animation 声明（减少动效是全局开关） */
  animation: none !important;
}

html.reduce-motion .assistant-action {
  animation: none;
  opacity: 1;
  transform: none;
}
</style>
