<template>
  <n-breadcrumb :separator="separator">
    <n-breadcrumb-item
      v-for="item in items"
      :key="item.path"
      @click="handleBreadClick(item.path)"
    >
      <component :is="item.icon" v-if="showIcon && item.icon" />
      {{ dt(item.meta.title) }}
    </n-breadcrumb-item>
  </n-breadcrumb>
</template>

<script setup>
import { useDomainText } from '@/utils/common/domainText'

const { dt } = useDomainText()

import { computed } from 'vue'
import { renderCustomIcon, renderIcon } from '@/utils'
import { useAppStore } from '@/store'

const router = useRouter()
const route = useRoute()
const appStore = useAppStore()

/** 图标与分隔符均由偏好控制：图省空间可只留文字，分隔符限定在等宽短字符内 */
const showIcon = computed(() => appStore.breadcrumbIcon)
const separator = computed(() => appStore.breadcrumbSeparator || '/')

const items = computed(() =>
  route.matched
    .filter((item) => !!item.meta?.title)
    .map((item) => ({ ...item, icon: getIcon(item.meta) })),
)

function handleBreadClick(path) {
  if (path === route.path) return
  router.push(path)
}

function getIcon(meta) {
  if (meta?.customIcon) return renderCustomIcon(meta.customIcon, { size: 18 })
  if (meta?.icon) return renderIcon(meta.icon, { size: 18 })
  return null
}
</script>
