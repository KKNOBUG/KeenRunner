<template>
  <n-icon
      class="header-action"
      :size="18"
      title="偏好设置"
      role="button"
      aria-label="打开偏好设置"
      @click="appStore.openPreferences()"
  >
    <icon-mdi:cog-outline />
  </n-icon>
</template>

<script setup>
import { useAppStore } from '@/store'

defineOptions({ name: 'PreferencesButton' })

const appStore = useAppStore()
</script>

<style scoped>
.header-action {
  margin-right: var(--kc-space-4);
  cursor: pointer;
  color: var(--n-text-color-2);
  transition: color var(--kc-dur-fast) ease;
}

.header-action:hover {
  color: var(--primary-color);
}
</style>
