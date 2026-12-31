<template>
  <n-icon
      v-if="hasManualMenu"
      class="header-action"
      :size="18"
      title="使用手册"
      role="button"
      aria-label="打开使用手册"
      @click="openManual"
  >
    <icon-mdi:book-open-outline />
  </n-icon>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePermissionStore } from '@/store'

defineOptions({ name: 'ManualHelpButton' })

const route = useRoute()
const router = useRouter()
const permissionStore = usePermissionStore()

const hasManualMenu = computed(() => permissionStore.menus.some(item => item.path === '/user-manual'))

function openManual() {
  if (route.path === '/user-manual') return
  router.push({ path: '/user-manual', query: { from: route.fullPath } })
}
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
