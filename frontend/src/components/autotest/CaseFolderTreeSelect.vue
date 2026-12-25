<template>
  <NTreeSelect
    :value="value"
    :options="options"
    :loading="loading"
    :disabled="disabled || !projectId"
    :placeholder="projectId ? placeholder : '请先选择所属应用'"
    clearable
    key-field="key"
    label-field="label"
    :node-props="nodeProps"
    @update:value="handleSelect"
    @update:show="emit('update:show', $event)"
    @load="handleLoad"
  />
</template>

<script setup>
import { ref, watch } from 'vue'
import { NTreeSelect } from 'naive-ui'
import api from '@/api'

const props = defineProps({
  value: { type: Number, default: null },
  projectId: { type: Number, default: null },
  disabled: { type: Boolean, default: false },
  placeholder: { type: String, default: '请选择所属目录，默认应用根目录' },
})
const emit = defineEmits(['update:value', 'update:show'])

const options = ref([])
const loading = ref(false)
let requestSequence = 0
let rootPage = 0
let rootTotal = 0

function toTreeOption(folder, label = null) {
  return {
    key: folder.folder_id,
    label: label || folder.label || folder.folder_name,
    isLeaf: folder.is_leaf,
  }
}

function handleSelect(key) {
  if (typeof key !== 'number') return
  emit('update:value', key > 0 ? key : null)
}

function moreOption(parentKey, nextPage) {
  return {
    key: `more:${parentKey}`,
    label: '加载更多目录',
    node_type: 'more',
    isLeaf: true,
    parent_key: parentKey,
    next_page: nextPage,
  }
}

function findOption(key) {
  const stack = [...options.value]
  while (stack.length) {
    const node = stack.pop()
    if (node.key === key) return node
    if (node.children?.length) stack.push(...node.children)
  }
  return null
}

function nodeProps({ option: node }) {
  return {
    onClick(event) {
      if (node.node_type !== 'more') return
      event.preventDefault()
      event.stopPropagation()
      loadMore(node)
    },
  }
}

function mergeOptions(current, incoming) {
  const currentMap = new Map(current.map((item) => [item.key, item]))
  return incoming.map((item) => {
    const existing = currentMap.get(item.key)
    if (!existing) return item
    return {
      ...item,
      children: existing.children?.length
        ? mergeOptions(existing.children, item.children || [])
        : existing.children,
    }
  })
}

async function loadChildren(projectId, parentId = 0, page = 1) {
  const res = await api.searchApiTestcaseFolders({
    project_id: projectId,
    parent_id: parentId,
    page,
    page_size: 500,
  })
  return {
    nodes: (res?.data || []).map((item) => toTreeOption(item)),
    total: res?.total || 0,
  }
}

async function loadFolderPage(node, page = 1) {
  try {
    const { nodes, total } = await loadChildren(props.projectId, node.key, page)
    const existing = (node.children || []).filter((item) => item.node_type !== 'more')
    const merged = new Map([...existing, ...nodes].map((item) => [item.key, item]))
    const children = [...merged.values()]
    if (page * 500 < total) children.push(moreOption(node.key, page + 1))
    node.children = children
    node.isLeaf = children.length === 0
  } catch (error) {
    console.error('加载子目录失败:', error)
    node.children = []
  }
}

async function loadMore(node) {
  if (node.parent_key === 0) {
    const page = rootPage + 1
    const { nodes, total } = await loadChildren(props.projectId, 0, page)
    rootPage = page
    rootTotal = total
    options.value = options.value.filter((item) => item.node_type !== 'more')
    options.value.push(...nodes)
    if (rootPage * 500 < rootTotal) options.value.push(moreOption(0, rootPage + 1))
    return
  }
  const parent = findOption(node.parent_key)
  if (parent) await loadFolderPage(parent, node.next_page)
}

async function loadRootOptions() {
  const sequence = ++requestSequence
  if (!props.projectId) {
    options.value = []
    return
  }
  loading.value = true
  try {
    const { nodes: folders, total } = await loadChildren(props.projectId)
    rootPage = 1
    rootTotal = total
    if (sequence !== requestSequence) return
    const root = [{ key: 0, label: '应用根目录', isLeaf: true }]
    if (rootTotal > 500) folders.push(moreOption(0, 2))
    options.value = mergeOptions(options.value, [...root, ...folders])
    if (!options.value.some((item) => item.key === 0)) options.value = [...root, ...options.value]
    await hydrateSelectedFolder()
  } catch (error) {
    console.error('加载用例目录失败:', error)
  } finally {
    if (sequence === requestSequence) loading.value = false
  }
}

async function hydrateSelectedFolder() {
  const folderId = props.value
  const projectId = props.projectId
  if (!folderId || !projectId) return
  try {
    const res = await api.getApiTestcaseFolder({ folder_id: folderId })
    if (folderId !== props.value || projectId !== props.projectId) return
    const breadcrumb = res?.data?.breadcrumb || []
    if (!breadcrumb.length) return
    let children = options.value
    for (let index = 0; index < breadcrumb.length; index += 1) {
      const item = breadcrumb[index]
      const key = item.folder_id
      let node = children.find((option) => option.key === key)
      if (!node) {
        node = toTreeOption(item, index === breadcrumb.length - 1
          ? breadcrumb.map((entry) => entry.folder_name).join(' / ')
          : item.folder_name)
        node.isLeaf = index === breadcrumb.length - 1 && !node.children?.length
        children.push(node)
      } else if (index === breadcrumb.length - 1) {
        node.label = breadcrumb.map((entry) => entry.folder_name).join(' / ')
      }
      if (!node.children) node.children = []
      children = node.children
    }
  } catch (error) {
    console.error('回显用例目录失败:', error)
  }
}

async function handleLoad(node) {
  await loadFolderPage(node, 1)
}

watch(() => props.projectId, () => {
  options.value = []
  loadRootOptions()
}, { immediate: true })

watch(() => props.value, () => hydrateSelectedFolder())
</script>
