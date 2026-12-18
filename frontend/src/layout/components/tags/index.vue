<template>
  <ScrollX ref="scrollXRef" class="app-tags-bar">
    <!-- 工作台页签不展示右侧 X 关闭按钮（closable=false），其余页签在多于 1 个时可关闭 -->
    <n-tag
        v-for="tag in tagsStore.tags"
        ref="tabRefs"
        :key="tag.path"
        class="mx-5 cursor-pointer rounded-4 px-15 hover:color-primary"
        :type="tagsStore.activeTag === tag.path ? 'primary' : 'default'"
        :closable="isTagClosable(tag)"
        @click="handleTagClick(tag.path)"
        @close.stop="tagsStore.removeTag(tag.path)"
        @contextmenu.prevent="handleContextMenu($event, tag)"
    >
      <span v-if="isCaseEditorDirty(tag.path)" class="case-editor-dirty-dot">●</span>
      <span class="tag-title-text" :title="displayTagTitle(tag)">{{ displayTagTitle(tag) }}</span>
    </n-tag>
    <ContextMenu
        v-if="contextMenuOption.show"
        v-model:show="contextMenuOption.show"
        :current-path="contextMenuOption.currentPath"
        :x="contextMenuOption.x"
        :y="contextMenuOption.y"
    />
  </ScrollX>
</template>

<script setup>
import ContextMenu from './ContextMenu.vue'
import { useTagsStore, useStepEditorStore } from '@/store'
import { WORKBENCH_TAG_PATH } from '@/store/modules/tags/helpers'
import ScrollX from '@/components/common/ScrollX.vue'
import { isCaseEditorPath, resolveCaseEditorKey } from '@/utils/common/caseEditorOpen'

const workbenchTagPath = WORKBENCH_TAG_PATH
const route = useRoute()
const router = useRouter()
const tagsStore = useTagsStore()
const stepEditorStore = useStepEditorStore()

/** 工作台页签不展示关闭按钮，其余页签在多于 1 个时可关闭 */
function isTagClosable(tag) {
  if (tag.path === workbenchTagPath) return false
  return tagsStore.tags.length > 1
}
const tabRefs = ref([])
const scrollXRef = ref(null)

const contextMenuOption = reactive({
  show: false,
  x: 0,
  y: 0,
  currentPath: '',
})

// 用例编辑页签以 fullPath（含 _tid query）区分实例：同 path 的 query 变化也需入签/激活；
// 其余页签沿用原口径：仅 path 变化才入签，避免 query 变体重复开签
watch(
    [() => route.path, () => route.fullPath],
    ([path], [prevPath]) => {
      if (!isCaseEditorPath(path) && path === prevPath) return
      const { name, fullPath: tagPath } = route
      const title = route.meta?.title
      tagsStore.addTag({ name, path: tagPath, title })
    },
    { immediate: true },
)

watch(
    () => tagsStore.activeIndex,
    async (activeIndex) => {
      await nextTick()
      const activeTabElement = tabRefs.value[activeIndex]?.$el
      if (!activeTabElement) return
      const { offsetLeft: x, offsetWidth: width } = activeTabElement
      scrollXRef.value?.handleScroll(x + width, width)
    },
    { immediate: true },
)

/** 用例编辑页签脏标记：查实例注册表（含 KeepAlive 休眠实例），非编辑页签不展示 */
function isCaseEditorDirty(path) {
  if (!isCaseEditorPath(path)) return false
  return !!stepEditorStore.getEditorState(resolveCaseEditorKey(path))?.dirty
}

/** 页签标题：用例编辑页签显示注册表回写的用例名，其余显示菜单标题 */
function displayTagTitle(tag) {
  if (!isCaseEditorPath(tag.path)) return tag.title
  return stepEditorStore.getEditorState(resolveCaseEditorKey(tag.path))?.caseName || tag.title
}

const handleTagClick = async (path) => {
  // 先导航（可能被权限等路由守卫拦截）；成功后再激活页签，避免「页面未切换但激活页签已变更」
  const failure = await router.push(path)
  if (failure) return
  tagsStore.setActiveTag(path)
}

function showContextMenu() {
  contextMenuOption.show = true
}
function hideContextMenu() {
  contextMenuOption.show = false
}
function setContextMenu(x, y, currentPath) {
  Object.assign(contextMenuOption, { x, y, currentPath })
}

// 右击菜单
async function handleContextMenu(e, tagItem) {
  const { clientX, clientY } = e
  hideContextMenu()
  setContextMenu(clientX, clientY, tagItem.path)
  await nextTick()
  showContextMenu()
}
</script>

<style>
.n-tag__close {
  box-sizing: content-box;
  border-radius: 50%;
  font-size: 12px;
  padding: 2px;
  transform: scale(0.9);
  transform: translateX(5px);
  transition: all 0.3s;
}

/* 用例编辑页签脏标记圆点：主题色，与标题文本对齐 */
.case-editor-dirty-dot {
  color: var(--primary-color, #F4511E);
  font-size: 10px;
  margin-right: 4px;
  line-height: 1;
}

/* 页签标题超长尾部省略（约 10 个汉字），悬停 title 展示完整名称 */
.tag-title-text {
  display: inline-block;
  max-width: 160px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}

/* 页签栏高度由布局变量驱动，底色跟随主题令牌（换肤时不再残留固定深色底） */
.app-tags-bar {
  height: var(--app-tags-height, 50px);
  background-color: var(--n-color);
}
</style>
