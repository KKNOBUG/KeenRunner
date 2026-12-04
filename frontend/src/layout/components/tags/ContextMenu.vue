<template>
  <n-dropdown
      :show="show"
      :options="options"
      :x="x"
      :y="y"
      placement="bottom-start"
      @clickoutside="handleHideDropdown"
      @select="handleSelect"
  />
</template>

<script setup>
import { useTagsStore, useAppStore, useAutotestStore } from '@/store'
import { WORKBENCH_TAG_PATH } from '@/store/modules/tags/helpers'
import { renderIcon } from '@/utils'
import { generateEditorTid, isCaseEditorPath, parseCaseEditorPath } from '@/utils/common/caseEditorOpen'

const props = defineProps({
  show: {
    type: Boolean,
    default: false,
  },
  currentPath: {
    type: String,
    default: '',
  },
  x: {
    type: Number,
    default: 0,
  },
  y: {
    type: Number,
    default: 0,
  },
})

const emit = defineEmits(['update:show'])

const tagsStore = useTagsStore()
const appStore = useAppStore()

const options = computed(() => [
  {
    label: '重新加载',
    key: 'reload',
    disabled: props.currentPath !== tagsStore.activeTag,
    icon: renderIcon('mdi:refresh', { size: '14px' }),
  },
  {
    label: '关闭',
    key: 'close',
    disabled: tagsStore.tags.length <= 1 || props.currentPath === WORKBENCH_TAG_PATH,
    icon: renderIcon('mdi:close', { size: '14px' }),
  },
  {
    label: '关闭其他',
    key: 'close-other',
    disabled: tagsStore.tags.length <= 1,
    icon: renderIcon('mdi:arrow-expand-horizontal', { size: '14px' }),
  },
  {
    label: '关闭左侧',
    key: 'close-left',
    disabled:
        tagsStore.tags.length <= 1 ||
        props.currentPath === tagsStore.tags[0]?.path ||
        props.currentPath === WORKBENCH_TAG_PATH,
    icon: renderIcon('mdi:arrow-expand-left', { size: '14px' }),
  },
  {
    label: '关闭右侧',
    key: 'close-right',
    disabled:
        tagsStore.tags.length <= 1 ||
        props.currentPath === tagsStore.tags[tagsStore.tags.length - 1]?.path ||
        props.currentPath === WORKBENCH_TAG_PATH,
    icon: renderIcon('mdi:arrow-expand-right', { size: '14px' }),
  },
])

const route = useRoute()
const router = useRouter()
const autotestStore = useAutotestStore()
const actionMap = new Map([
  [
    'reload',
    async () => {
      if (isCaseEditorPath(props.currentPath)) {
        // 用例编辑页多实例：轮换 _tid 换键重载（同 key 直接重建会让新旧实例争抢同一脏注册表桶）。
        // 先清缓存并标记强制走接口再 replace——新实例挂载时消费标记，保证拿到最新数据；
        // 页签 path 同步迁移，旧实例在页签 watch 中识别自身页签已被替换后自清注销
        const { caseId, caseCode } = parseCaseEditorPath(props.currentPath)
        autotestStore.clearStepTreeCache(caseId, caseCode)
        autotestStore.markStepEditorFreshLoad(caseId, caseCode)
        const oldFullPath = route.fullPath
        await router.replace({ path: route.path, query: { ...route.query, _tid: generateEditorTid() } })
        tagsStore.updateTagPath(oldFullPath, route.fullPath)
        return
      }
      if (route.meta?.keepAlive) {
        // 重置keepAlive：键与 AppMain 保持一致用 route.path（路由名由菜单全路径+ID 派生，不再等于菜单名）
        appStore.setAliveKeys(route.path, +new Date())
      }
      appStore.reloadPage()
    },
  ],
  [
    'close',
    () => {
      tagsStore.removeTag(props.currentPath)
    },
  ],
  [
    'close-other',
    () => {
      tagsStore.removeOther(props.currentPath)
    },
  ],
  [
    'close-left',
    () => {
      tagsStore.removeLeft(props.currentPath)
    },
  ],
  [
    'close-right',
    () => {
      tagsStore.removeRight(props.currentPath)
    },
  ],
])

function handleHideDropdown() {
  emit('update:show', false)
}

function handleSelect(key) {
  const actionFn = actionMap.get(key)
  actionFn && actionFn()
  handleHideDropdown()
}
</script>
