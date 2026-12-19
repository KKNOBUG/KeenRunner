<template>
  <div class="double-sidebar">
    <aside class="double-rail">
      <router-link
          v-if="appStore.sidebarLogo"
          class="double-logo"
          to="/"
          title="返回工作台"
          aria-label="返回工作台"
      >
        <icon-custom-logo-new class="double-logo__icon" />
      </router-link>
      <div class="double-rail__list">
        <n-tooltip
            v-for="item in menuOptions"
            :key="item.key"
            placement="right"
            :delay="260"
        >
          <template #trigger>
            <button
                type="button"
                class="double-rail__item"
                :class="{ 'is-active': item.key === activeRoot.key }"
                :aria-label="item.label"
                @click="handleRootClick(item)"
            >
              <component :is="item.icon" v-if="item.icon" />
              <span v-else class="double-rail__fallback">{{ String(item.label || '').slice(0, 1) }}</span>
            </button>
          </template>
          {{ item.label }}
        </n-tooltip>
      </div>
    </aside>

    <section v-if="!appStore.collapsed" class="double-panel">
      <div v-if="hasSubMenus" class="double-panel__head">{{ activeRoot.label }}</div>
      <n-menu
          class="double-panel__menu overlay-scroll"
          :options="subMenuOptions"
          :value="activeKey"
          :indent="16"
          @update:value="handleMenuSelect"
      />
    </section>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useAppStore } from '@/store'
import { menuItemContainsKey, useMenuOptions } from './useMenuOptions'

defineOptions({ name: 'DoubleSidebar' })

const appStore = useAppStore()
const { menuOptions, activeKey, handleMenuSelect } = useMenuOptions()

/** 当前高亮的一级菜单 key：从路由命中的项向上找一级祖先 */
const activeRootKey = ref('')

function resolveRootKey(key) {
  const hit = menuOptions.value.find((item) => menuItemContainsKey(item, key))
  return hit?.key || menuOptions.value[0]?.key || ''
}

watch(
    [activeKey, menuOptions],
    () => {
      const rootKey = resolveRootKey(activeKey.value)
      if (rootKey) activeRootKey.value = rootKey
    },
    { immediate: true },
)

const activeRoot = computed(
    () => menuOptions.value.find((item) => item.key === activeRootKey.value) || menuOptions.value[0] || {},
)

const hasSubMenus = computed(
    () => Array.isArray(activeRoot.value.children) && activeRoot.value.children.length > 0,
)

/** 一级项若有子菜单，面板展示子菜单；叶子项则展示自身，保证点击可达 */
const subMenuOptions = computed(() => {
  if (Array.isArray(activeRoot.value.children) && activeRoot.value.children.length) {
    return activeRoot.value.children
  }
  return activeRoot.value.key ? [activeRoot.value] : []
})

function handleRootClick(item) {
  if (Array.isArray(item.children) && item.children.length) {
    activeRootKey.value = item.key
    return
  }
  handleMenuSelect(item.key, item)
}
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.double-sidebar {
  display: flex;
  height: 100%;
  min-height: 0;
}

/* 一级图标栏：固定 64px，居中收纳一级菜单；深色下保持最底层表面 */
.double-rail {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--kc-space-2);
  flex: 0 0 64px;
  width: 64px;
  padding: var(--kc-space-2) 0 var(--kc-space-3);
  background: color-mix(in srgb, var(--n-text-color) 4%, var(--n-color));
}

html.dark .double-rail {
  background: var(--n-color);
}

.double-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: var(--kc-radius-md);
}

.double-logo__icon {
  /* 侧栏 Logo 展示字号：语义上属于插画尺寸而非正文，不并入字阶档位 */
  font-size: 30px;
  color: var(--primary-color);
}

.double-rail__list {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--kc-space-1);
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
}

.double-rail__list::-webkit-scrollbar {
  display: none;
}

/* 主栏按钮：选中态用主题色描边 + 淡底，配合左侧 3px 指示条 */
.double-rail__item {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  padding: 0;
  border: 0;
  border-radius: var(--kc-radius-md);
  color: var(--n-text-color-3);
  background: transparent;
  cursor: pointer;
  transition: color var(--kc-dur-fast) ease, background-color var(--kc-dur-fast) ease;
}

.double-rail__item:hover {
  color: var(--n-text-color);
  background: color-mix(in srgb, var(--n-text-color) 7%, transparent);
}

.double-rail__item.is-active {
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
  box-shadow: inset 3px 0 0 var(--primary-color);
}

.double-rail__fallback {
  font-size: var(--kc-fs-md);
  font-weight: 600;
}

/* 二级菜单面板：深色下比主栏更亮，形成“越靠前越亮”的层级 */
.double-panel {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
  background: var(--n-color);
}

html.dark .double-panel {
  background: var(--n-color-embedded);
}

.double-panel__head {
  flex-shrink: 0;
  padding: var(--kc-space-4) var(--kc-space-4) var(--kc-space-2);
  font-size: var(--kc-fs-xs);
  font-weight: 600;
  line-height: 1.4;
  color: var(--n-text-color);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.double-panel__menu {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-top: var(--kc-space-1);
}

.double-panel__head + .double-panel__menu {
  padding-top: 0;
}
</style>
