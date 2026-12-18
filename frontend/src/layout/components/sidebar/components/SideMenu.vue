<template>
  <n-menu
    ref="menu"
    class="side-menu"
    :accordion="appStore.sidebarAccordion"
    :indent="18"
    :collapsed-icon-size="22"
    :collapsed-width="64"
    :options="menuOptions"
    :value="activeKey"
    @update:value="handleMenuSelect"
  />
</template>

<script setup>
import { useMenuOptions } from '../useMenuOptions'
import { useAppStore } from '@/store'

const appStore = useAppStore()
const curRoute = useRoute()
const { activeKey, menuOptions, handleMenuSelect } = useMenuOptions()

const menu = ref(null)
watch(curRoute, async () => {
  await nextTick()
  menu.value?.showOption()
})
</script>

<style lang="scss">
.side-menu:not(.n-menu--collapsed) {
  .n-menu-item-content {
    &::before {
      left: 5px;
      right: 5px;
    }
    &.n-menu-item-content--selected,
    &:hover {
      &::before {
        border-left: 4px solid var(--primary-color);
      }
    }
  }
}
</style>
