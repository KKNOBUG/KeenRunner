<template>
  <n-popover
      v-if="appStore.floatingAssistant"
      v-model:show="visible"
      trigger="click"
      placement="left-end"
      :show-arrow="false"
      :style="{ padding: '6px' }"
  >
    <template #trigger>
      <button
          type="button"
          class="assistant-trigger"
          :class="{ 'has-footer': appStore.showFooter }"
          title="悬浮助手"
          aria-label="打开悬浮助手"
      >
        <TheIcon icon="mdi:lightning-bolt-outline" :size="20" />
      </button>
    </template>

    <div class="assistant-menu" role="menu">
      <button
          v-for="action in actions"
          :key="action.key"
          type="button"
          class="assistant-action"
          role="menuitem"
          @click="runAction(action)"
      >
        <TheIcon :icon="action.icon" :size="15" />
        <span>{{ action.label }}</span>
      </button>
    </div>
  </n-popover>
</template>

<script setup>
import { computed, ref } from 'vue'
import TheIcon from '@/components/icon/TheIcon.vue'
import { useAppStore } from '@/store'

defineOptions({ name: 'FloatingAssistant' })

const appStore = useAppStore()
const visible = ref(false)

const actions = computed(() => {
  const list = [
    {
      key: 'preferences',
      label: '偏好设置',
      icon: 'mdi:cog-outline',
      run: () => appStore.openPreferences(),
    },
    {
      key: 'theme',
      label: appStore.isDark ? '切换为浅色' : '切换为深色',
      icon: 'mdi:theme-light-dark',
      run: () => appStore.toggleDark(),
    },
    {
      key: 'reload',
      label: '刷新当前页',
      icon: 'mdi:refresh',
      run: () => appStore.reloadPage(),
    },
  ]
  if (appStore.layoutMode !== 'horizontal') {
    list.push({
      key: 'collapse',
      label: appStore.collapsed ? '展开侧边栏' : '折叠侧边栏',
      icon: 'mdi:arrow-collapse-left',
      run: () => appStore.switchCollapsed(),
    })
  }
  return list
})

function runAction(action) {
  visible.value = false
  action.run()
}
</script>

<style scoped>
.assistant-trigger {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 18;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  padding: 0;
  border: 0;
  border-radius: 14px;
  color: var(--primary-color);
  background: var(--n-color);
  box-shadow:
    0 1px 2px color-mix(in srgb, var(--n-text-color) 10%, transparent),
    0 14px 30px -18px color-mix(in srgb, var(--n-text-color) 55%, transparent);
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.assistant-trigger:hover {
  transform: translateY(-2px);
  box-shadow:
    0 2px 4px color-mix(in srgb, var(--n-text-color) 12%, transparent),
    0 18px 34px -18px color-mix(in srgb, var(--primary-color) 55%, transparent);
}

/* 底栏出现时抬高，避免与版权信息重叠 */
.assistant-trigger.has-footer {
  bottom: 46px;
}

.assistant-menu {
  display: flex;
  flex-direction: column;
  min-width: 158px;
  padding: 2px;
}

.assistant-action {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 32px;
  padding: 0 10px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: var(--n-text-color-2);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.assistant-action:hover {
  color: var(--n-text-color);
  background: color-mix(in srgb, var(--n-text-color) 7%, transparent);
}
</style>
