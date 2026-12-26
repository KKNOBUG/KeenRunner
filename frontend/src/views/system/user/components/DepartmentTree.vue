<template>
  <NLayoutSider
    bordered
    :width="280"
    :collapsed-width="0"
    show-trigger="arrow-circle"
    class="department-tree-sider"
  >
    <div class="department-tree-panel">
      <NInput
        v-model:value="keyword"
        clearable
        size="small"
        :placeholder="t('views.system.user.tree_search_placeholder')"
      />
      <div class="department-tree overlay-scroll">
        <!-- 搜索同时替换节点与展开键，关闭动画避免 NTree 保留旧扁平节点 -->
        <NTree
          :data="treeData"
          :selected-keys="selectedKeys"
          :expanded-keys="expandedKeys"
          :node-props="nodeProps"
          :render-prefix="renderPrefix"
          :animated="!searching"
          block-line
          @load="handleLoad"
          @update:selected-keys="handleSelect"
          @update:expanded-keys="expandedKeys = $event"
        />
        <div v-if="treeLoading" class="department-tree-hint">
          {{ t('views.system.user.tree_loading') }}
        </div>
        <div v-else-if="searching && treeData.length === 1" class="department-tree-hint">
          {{ t('views.system.user.tree_empty') }}
        </div>
      </div>
      <div v-if="searching && searchTotal > 200" class="department-tree-hint">
        {{ t('views.system.user.tree_too_many') }}
      </div>
      <NButton
        v-if="!searching && departmentNodes.length < departmentTotal"
        quaternary
        block
        size="small"
        :loading="departmentLoading"
        @click="loadDepartments"
      >
        {{ t('views.system.user.tree_load_more') }}
      </NButton>
    </div>
  </NLayoutSider>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton, NInput, NLayoutSider, NTree } from 'naive-ui'
import { renderIcon } from '@/utils'
import api from '@/api'

const emit = defineEmits(['select'])
const { t } = useI18n()

const allNode = {
  key: 'all',
  label: t('views.system.user.tree_all'),
  node_type: 'all',
  isLeaf: true,
}
const treeData = ref([allNode])
const normalTreeData = ref([allNode])
const selectedKeys = ref(['all'])
const expandedKeys = ref([])
const keyword = ref('')
const searching = computed(() => Boolean(keyword.value.trim()))
const treeLoading = ref(false)
const departmentLoading = ref(false)
const departmentPage = ref(0)
const departmentTotal = ref(0)
const searchTotal = ref(0)
let searchSequence = 0
let searchTimer = null

const departmentNodes = computed(() => normalTreeData.value.filter((node) => node.node_type === 'dept'))

function renderPrefix({ option }) {
  if (option.node_type === 'dept') {
    const icon = expandedKeys.value.includes(option.key)
      ? 'material-symbols:folder-open-outline'
      : 'material-symbols:folder-outline'
    return renderIcon(icon, { size: 16 })()
  }
  const iconMap = {
    all: 'material-symbols:folder-copy-outline',
    more: 'material-symbols:more-horiz',
  }
  return renderIcon(iconMap[option.node_type] || 'material-symbols:folder-outline', { size: 16 })()
}

function normalizeNodes(nodes) {
  const roots = nodes.map((node) => ({
    ...node,
    isLeaf: node.is_leaf,
    children: node.children?.length ? [] : undefined,
  }))
  const stack = nodes.map((source, index) => ({ source, target: roots[index] }))
  while (stack.length) {
    const { source, target } = stack.pop()
    if (!source.children?.length) continue
    target.children = source.children.map((node) => ({
      ...node,
      isLeaf: node.is_leaf,
      children: node.children?.length ? [] : undefined,
    }))
    source.children.forEach((node, index) => stack.push({ source: node, target: target.children[index] }))
  }
  return roots
}

async function searchDepartments(data) {
  const res = await api.searchDeptTree({
    page: 1,
    page_size: 500,
    ...data,
  })
  return {
    nodes: normalizeNodes(res?.data || []),
    total: res?.total || 0,
  }
}

async function loadDepartments() {
  if (departmentLoading.value) return
  departmentLoading.value = true
  try {
    const page = departmentPage.value + 1
    const res = await api.searchDeptTree({ page, page_size: 100 })
    const nodes = normalizeNodes(res?.data || [])
    departmentPage.value = page
    departmentTotal.value = res?.total || 0
    const merged = page === 1 ? nodes : [...departmentNodes.value, ...nodes]
    normalTreeData.value = [allNode, ...merged]
    if (!searching.value) treeData.value = normalTreeData.value
  } catch (error) {
    console.error('加载部门树失败:', error)
  } finally {
    departmentLoading.value = false
  }
}

async function loadDepartmentPage(node, page = 1) {
  try {
    const { nodes, total } = await searchDepartments({ parent_id: node.dept_id, page })
    const existing = (node.children || []).filter((item) => item.node_type !== 'more')
    const merged = new Map([...existing, ...nodes].map((item) => [item.key, item]))
    const children = [...merged.values()]
    if (page * 500 < total) {
      children.push({
        key: `more:${node.key}`,
        label: t('views.system.user.tree_load_more_children'),
        node_type: 'more',
        isLeaf: true,
        parent_key: node.key,
        next_page: page + 1,
      })
    }
    node.children = children
    node.isLeaf = false
  } catch (error) {
    console.error('加载子部门失败:', error)
    node.children = []
  }
}

async function handleLoad(node) {
  if (node.node_type !== 'dept') return
  await loadDepartmentPage(node, 1)
}

function findNode(key, nodes = treeData.value) {
  const stack = nodes.map((node) => ({ node, parent: null, children: nodes }))
  while (stack.length) {
    const current = stack.pop()
    if (current.node.key === key) return current
    const children = current.node.children || []
    children.forEach((node) => stack.push({ node, parent: current.node, children }))
  }
  return null
}

function selectNode(node) {
  if (!node || node.node_type === 'all') {
    emit('select', { dept_id: null })
    return
  }
  emit('select', { dept_id: node.dept_id })
}

function handleSelect(keys) {
  if (!keys.length) return
  const node = findNode(keys[0])?.node
  if (node?.node_type === 'more') return
  selectedKeys.value = keys
  selectNode(node || allNode)
}

function expandSearchTree(nodes) {
  const output = []
  const stack = [...nodes]
  while (stack.length) {
    const node = stack.pop()
    if (!node.children?.length) continue
    output.push(node.key)
    stack.push(...node.children)
  }
  return output
}

async function runSearch() {
  const sequence = ++searchSequence
  const text = keyword.value.trim()
  if (!text) {
    searchTotal.value = 0
    treeLoading.value = false
    treeData.value = normalTreeData.value
    return
  }
  treeLoading.value = true
  try {
    const res = await api.searchDeptTree({ keyword: text, page: 1, page_size: 200 })
    if (sequence !== searchSequence) return
    searchTotal.value = res?.total || 0
    treeData.value = [allNode, ...normalizeNodes(res?.data || [])]
    expandedKeys.value = expandSearchTree(treeData.value)
  } catch (error) {
    console.error('搜索部门失败:', error)
  } finally {
    if (sequence === searchSequence) treeLoading.value = false
  }
}

watch(keyword, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(runSearch, 300)
})

function nodeProps({ option: node }) {
  return {
    onClick(event) {
      if (node.node_type !== 'more') return
      event.preventDefault()
      event.stopPropagation()
      const parent = findNode(node.parent_key)?.node
      if (parent) loadDepartmentPage(parent, node.next_page)
    },
  }
}

function syncSelection(deptId) {
  const key = deptId ? `dept:${deptId}` : 'all'
  selectedKeys.value = [findNode(key) ? key : 'all']
}

function reset() {
  selectedKeys.value = ['all']
  keyword.value = ''
  treeData.value = normalTreeData.value
}

onMounted(loadDepartments)

defineExpose({ reset, syncSelection })
</script>

<style scoped>
.department-tree-sider {
  background: var(--n-color-modal);
}

.department-tree-panel {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
  height: 100%;
  min-height: 0;
  padding: var(--kc-space-4);
}

.department-tree {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.department-tree-hint {
  padding: var(--kc-space-4);
  color: var(--n-text-color-3);
  text-align: center;
  font-size: var(--kc-fs-sm);
}
</style>
