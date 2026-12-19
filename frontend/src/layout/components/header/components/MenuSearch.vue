<template>
  <button type="button" class="menu-search-trigger" :title="triggerTitle" @click="open">
    <TheIcon icon="mdi:magnify" :size="15" />
    <span class="menu-search-trigger__text">{{ t('header.label_search') }}</span>
    <kbd class="menu-search-trigger__kbd">{{ shortcutLabel }}</kbd>
  </button>

  <n-modal
      v-model:show="visible"
      preset="card"
      class="menu-search-modal"
      :bordered="false"
      :closable="false"
      :mask-closable="true"
      transform-origin="center"
      @after-leave="reset"
  >
    <div class="menu-search">
      <div class="menu-search__head">
        <TheIcon icon="mdi:magnify" :size="18" class="menu-search__glass" />
        <n-input
            ref="inputRef"
            v-model:value="keyword"
            :placeholder="placeholder"
            size="large"
            :bordered="false"
            @keydown="handleKeydown"
        />
        <button type="button" class="menu-search__close" :title="t('header.search_nav_close')" @click="visible = false">
          <TheIcon icon="mdi:close" :size="16" />
        </button>
      </div>

      <div v-if="results.length" class="menu-search__list">
        <button
            v-for="(item, index) in results"
            :key="item.path"
            type="button"
            class="menu-search__item"
            :class="{ 'is-active': index === activeIndex }"
            @mouseenter="activeIndex = index"
            @click="handleSelect(item)"
        >
          <TheIcon :icon="item.icon" :size="16" class="menu-search__item-icon" />
          <span class="menu-search__item-body">
            <span class="menu-search__item-title">{{ item.label }}</span>
            <span v-if="item.trail.length" class="menu-search__item-trail">{{ item.trail.join(' / ') }}</span>
          </span>
        </button>
      </div>
      <div v-else class="menu-search__empty">
        {{ keyword ? t('header.search_empty') : t('header.search_hint') }}
      </div>

      <div class="menu-search__foot">
        <span><kbd>↵</kbd> {{ t('header.search_nav_confirm') }}</span>
        <span><kbd>↑</kbd><kbd>↓</kbd> {{ t('header.search_nav_move') }}</span>
        <span><kbd>ESC</kbd> {{ t('header.search_nav_close') }}</span>
      </div>
    </div>
  </n-modal>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import TheIcon from '@/components/icon/TheIcon.vue'
import { usePermissionStore } from '@/store'
import { buildMenuItem } from '@/layout/components/sidebar/useMenuOptions'
import { isExternal } from '@/utils'

defineOptions({ name: 'MenuSearch' })

/** 搜索结果最多展示条数：再多就靠继续输入收窄，而不是无限滚动 */
const MAX_RESULTS = 8

const { t } = useI18n()
const router = useRouter()
const permissionStore = usePermissionStore()

const visible = ref(false)
const keyword = ref('')
const activeIndex = ref(0)
const inputRef = ref(null)

const isMac = computed(() => /mac|iphone|ipad/i.test(navigator.userAgent))
const shortcutLabel = computed(() => (isMac.value ? '⌘ K' : 'Ctrl K'))
const triggerTitle = computed(() => `${t('header.label_search')} (${shortcutLabel.value})`)
const placeholder = computed(() => t('header.search_placeholder'))

/**
 * 可搜索的叶子菜单：复用侧栏同一套菜单构建逻辑（buildMenuItem），
 * 避免搜索与侧栏对「单子路由折叠」「路径拼接」出现两套口径。
 */
const searchableItems = computed(() => {
  const output = []
  const walk = (item, trail) => {
    if (!item) return
    if (item.children && item.children.length) {
      item.children.forEach((child) => walk(child, [...trail, item.label]))
      return
    }
    if (!item.path || isExternal(item.path)) return
    output.push({ label: item.label, path: item.path, icon: item.icon || 'mdi:file-document-outline', trail })
  }
  permissionStore.menus.forEach((route) => walk(buildMenuItem(route), []))
  return output
})

const results = computed(() => {
  const text = keyword.value.trim().toLowerCase()
  const matched = text
    ? searchableItems.value.filter((item) =>
        `${item.label} ${item.trail.join(' ')}`.toLowerCase().includes(text),
      )
    : searchableItems.value
  return matched.slice(0, MAX_RESULTS)
})

watch(results, () => {
  activeIndex.value = 0
})

function open() {
  visible.value = true
  nextTick(() => inputRef.value?.focus())
}

function reset() {
  keyword.value = ''
  activeIndex.value = 0
}

function handleSelect(item) {
  visible.value = false
  if (item.path !== router.currentRoute.value.path) router.push(item.path)
}

function handleKeydown(event) {
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (results.value.length) activeIndex.value = (activeIndex.value + 1) % results.value.length
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (results.value.length) activeIndex.value = (activeIndex.value - 1 + results.value.length) % results.value.length
  } else if (event.key === 'Enter') {
    event.preventDefault()
    const target = results.value[activeIndex.value]
    if (target) handleSelect(target)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    visible.value = false
  }
}

/** ⌘K / Ctrl+K 唤起；输入框聚焦时按 Esc 直接收起 */
function handleGlobalKeydown(event) {
  const isShortcut = (isMac.value ? event.metaKey : event.ctrlKey) && event.key.toLowerCase() === 'k'
  if (isShortcut) {
    event.preventDefault()
    visible.value ? (visible.value = false) : open()
  }
}

onMounted(() => window.addEventListener('keydown', handleGlobalKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', handleGlobalKeydown))
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 触发器：胶囊底 + 快捷键提示。颜色一律由 currentColor 派生（不改写元素自身 color，
   否则 color: color-mix(... currentColor ...) 会形成自引用而失效），深浅主题与自定义顶栏色都能自适应。 */
.menu-search-trigger {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-1);
  height: 28px;
  padding: 0 var(--kc-space-1) 0 var(--kc-space-2);
  margin-right: var(--kc-space-2);
  border: 0;
  border-radius: var(--kc-radius-pill);
  color: inherit;
  font-family: inherit;
  background: color-mix(in srgb, currentColor 8%, transparent);
  font-size: var(--kc-fs-xs);
  cursor: pointer;
  transition: background-color var(--kc-dur-fast) ease;
}

.menu-search-trigger:hover {
  background: color-mix(in srgb, currentColor 14%, transparent);
}

.menu-search-trigger__text {
  opacity: 0.62;
}

.menu-search-trigger__kbd {
  padding: 1px var(--kc-space-1);
  border-radius: var(--kc-radius-pill);
  background: color-mix(in srgb, currentColor 10%, transparent);
  font-family: inherit;
  font-size: var(--kc-fs-2xs);
  line-height: 16px;
  opacity: 0.72;
}

.menu-search__head {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  padding-bottom: var(--kc-space-2);
  border-bottom: 1px solid color-mix(in srgb, currentColor 10%, transparent);
}

.menu-search__glass {
  flex-shrink: 0;
  opacity: 0.45;
}

.menu-search__close {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: var(--kc-radius-sm);
  background: transparent;
  color: inherit;
  opacity: 0.45;
  cursor: pointer;
}

.menu-search__close:hover {
  background: color-mix(in srgb, currentColor 8%, transparent);
  opacity: 0.85;
}

.menu-search__list {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-1);
  max-height: 320px;
  overflow-y: auto;
  padding: var(--kc-space-2) 0;
}

.menu-search__item {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  width: 100%;
  padding: var(--kc-space-2) var(--kc-space-3);
  border: 0;
  border-radius: var(--kc-radius-sm);
  background: transparent;
  /* button 不会继承父级文字色，UA 默认 buttontext 在深色下是黑色，必须显式继承 */
  color: inherit;
  font-family: inherit;
  text-align: left;
  cursor: pointer;
}

.menu-search__item.is-active {
  background: var(--primary-color);
  color: #fff;
}

.menu-search__item-icon {
  flex-shrink: 0;
  opacity: 0.72;
}

.menu-search__item-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}

.menu-search__item-title {
  font-size: var(--kc-fs-sm);
  line-height: 1.4;
}

.menu-search__item-trail {
  font-size: var(--kc-fs-2xs);
  line-height: 1.3;
  opacity: 0.55;
}

.menu-search__empty {
  padding: 28px var(--kc-space-3);
  text-align: center;
  font-size: var(--kc-fs-xs);
  opacity: 0.45;
}

.menu-search__foot {
  display: flex;
  align-items: center;
  gap: var(--kc-space-3);
  padding-top: var(--kc-space-2);
  border-top: 1px solid color-mix(in srgb, currentColor 10%, transparent);
  font-size: var(--kc-fs-2xs);
  opacity: 0.55;
}

.menu-search__foot kbd {
  margin-right: var(--kc-space-1);
  padding: 1px var(--kc-space-1);
  border-radius: var(--kc-radius-xs);
  background: color-mix(in srgb, currentColor 10%, transparent);
  font-family: inherit;
  font-size: var(--kc-fs-2xs);
}
</style>

<style scoped>
/* 窄屏收缩：只留图标与快捷键，避免和头像、工具图标挤在一起 */
@media (max-width: 900px) {
  .menu-search-trigger__text {
    display: none;
  }
}

@media (max-width: 640px) {
  .menu-search-trigger__kbd {
    display: none;
  }

  .menu-search-trigger {
    padding: 0 var(--kc-space-2);
  }
}
</style>

<style>
/* 弹窗宽度与圆角在这里设置：preset 卡片的样式挂在 teleport 出去的节点上，scoped 命中不到 */
/* 圆角由全局 .n-card.n-modal（26px squircle）统一，这里只定宽度 */
.menu-search-modal {
  width: min(560px, 92vw);
}

.menu-search-modal .n-card__content {
  padding: var(--kc-space-3) var(--kc-space-4) var(--kc-space-3);
}
</style>
