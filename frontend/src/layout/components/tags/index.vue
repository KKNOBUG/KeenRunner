<template>
  <ScrollX ref="scrollXRef" class="app-tags-bar" :class="`style-${appStore.tagsStyle}`">
    <!-- 关闭图标由 tagsCloseIcon 控制；工作台始终不可关闭，其余页签在多于 1 个时可关闭 -->
    <n-tag
        v-for="(tag, index) in tagsStore.tags"
        :key="tag.path"
        ref="tabRefs"
        class="app-tag mx-5 cursor-pointer rounded-4 px-15"
        :class="{
          'is-active': tagsStore.activeTag === tag.path,
          'is-dragging': dragState.draggingPath === tag.path,
          'is-drop-target': dragState.overPath === tag.path && dragState.draggingPath !== tag.path,
        }"
        :type="appStore.tagsStyle !== 'line' && tagsStore.activeTag === tag.path ? 'primary' : 'default'"
        :bordered="appStore.tagsStyle === 'line' ? false : undefined"
        :closable="appStore.tagsCloseIcon && isTagClosable(tag)"
        :draggable="appStore.tagsDraggable"
        @click="handleTagClick(tag.path)"
        @close.stop="tagsStore.removeTag(tag.path)"
        @contextmenu.prevent="handleContextMenu($event, tag)"
        @dragstart="handleDragStart(tag.path, index)"
        @dragover.prevent="handleDragOver(tag.path)"
        @dragleave="handleDragLeave(tag.path)"
        @drop.prevent="handleDrop(tag.path)"
        @dragend="handleDragEnd"
    >
      <span v-if="isCaseEditorDirty(tag.path)" class="case-editor-dirty-dot">●</span>
      <TheIcon
          v-if="appStore.tagsIcon && tagIcon(tag)"
          class="tag-icon"
          :icon="tagIcon(tag)"
          :size="13"
      />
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
import { useTagsStore, useStepEditorStore, useAppStore } from '@/store'
import TheIcon from '@/components/icon/TheIcon.vue'
import { WORKBENCH_TAG_PATH } from '@/store/modules/tags/helpers'
import ScrollX from '@/components/common/ScrollX.vue'
import { isCaseEditorPath, resolveCaseEditorKey } from '@/utils/common/caseEditorOpen'
import { domainText } from '@/utils/common/domainText'

const workbenchTagPath = WORKBENCH_TAG_PATH
const route = useRoute()
const router = useRouter()
const tagsStore = useTagsStore()
const stepEditorStore = useStepEditorStore()
const appStore = useAppStore()

/** 拖拽调序状态：dragging 为被拖动页签，over 为当前悬停目标，仅用于视觉反馈 */
const dragState = reactive({ draggingPath: '', overPath: '' })

function handleDragStart(path, index) {
  if (!appStore.tagsDraggable) return
  dragState.draggingPath = path
  dragState.overPath = ''
}

function handleDragOver(path) {
  if (!appStore.tagsDraggable || !dragState.draggingPath) return
  dragState.overPath = path
}

function handleDragLeave(path) {
  if (dragState.overPath === path) dragState.overPath = ''
}

function handleDrop(path) {
  if (!appStore.tagsDraggable || !dragState.draggingPath) return
  tagsStore.moveTag(dragState.draggingPath, path)
  handleDragEnd()
}

function handleDragEnd() {
  dragState.draggingPath = ''
  dragState.overPath = ''
}

/** 页签图标：取路由 meta 的 icon/customIcon，没有则留空不占位 */
function tagIcon(tag) {
  const matched = router.resolve(tag.path)
  const meta = matched?.meta || {}
  if (meta.customIcon) return `custom:${meta.customIcon}`
  return meta.icon || ''
}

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

/** 页签标题：用例编辑页签显示注册表回写的用例名，其余显示菜单标题（菜单名走展示层字典翻译） */
function displayTagTitle(tag) {
  if (!isCaseEditorPath(tag.path)) return domainText(tag.title)
  return stepEditorStore.getEditorState(resolveCaseEditorKey(tag.path))?.caseName || domainText(tag.title)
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
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.n-tag__close {
  box-sizing: content-box;
  border-radius: 50%;
  font-size: var(--kc-fs-xs);
  padding: 2px;
  transform: scale(0.9);
  transform: translateX(5px);
  transition: all var(--kc-dur-slow);
}

/* 用例编辑页签脏标记圆点：主题色，与标题文本对齐 */
.case-editor-dirty-dot {
  color: var(--primary-color, #F4511E);
  font-size: var(--kc-fs-2xs);
  margin-right: var(--kc-space-1);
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

.tag-icon {
  margin-right: var(--kc-space-1);
  opacity: 0.75;
  vertical-align: -2px;
}

/* ---------- 线条风格：沿用卡片尺寸与文字样式，只去除容器并保留下划线 ---------- */
.app-tags-bar.style-line .app-tag {
  position: relative;
  border: 0;
  border-radius: 0;
  background-color: transparent;
}

.app-tags-bar.style-line .app-tag:hover,
.app-tags-bar.style-line .app-tag.is-active {
  background-color: transparent;
}

.app-tags-bar.style-line .app-tag.is-active {
  color: var(--primary-color);
}

.app-tags-bar.style-line .app-tag.is-active::after {
  content: '';
  position: absolute;
  left: var(--kc-space-2);
  right: var(--kc-space-2);
  bottom: 0;
  height: 2px;
  border-radius: var(--kc-radius-pill);
  background-color: var(--primary-color);
}

/* ---------- 胶囊风格：完整沿用卡片样式，仅调整圆角 ---------- */
.app-tags-bar.style-pill .app-tag {
  border-radius: var(--kc-radius-pill);
}

/* ---------- 拖拽调序反馈 ---------- */
.app-tag[draggable='true'] {
  cursor: grab;
}

.app-tag.is-dragging {
  opacity: 0.45;
  cursor: grabbing;
}

.app-tag.is-drop-target {
  box-shadow: inset 2px 0 0 var(--primary-color);
}
</style>
