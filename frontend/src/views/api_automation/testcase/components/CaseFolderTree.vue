<template>
  <NLayoutSider
    bordered
    :width="280"
    :collapsed-width="0"
    show-trigger="arrow-circle"
    class="case-folder-sider"
  >
    <div class="case-folder-panel">
      <NInput
        v-model:value="keyword"
        clearable
        size="small"
        placeholder="搜索应用或目录"
      />
      <div class="case-folder-tree overlay-scroll">
        <NTree
          :data="treeData"
          :selected-keys="selectedKeys"
          :expanded-keys="expandedKeys"
          :node-props="nodeProps"
          :render-prefix="renderPrefix"
          block-line
          @load="handleLoad"
          @update:selected-keys="handleSelect"
          @update:expanded-keys="expandedKeys = $event"
        />
        <div v-if="treeLoading" class="case-folder-hint">加载中...</div>
        <div v-else-if="searching && treeData.length === 1" class="case-folder-hint">无匹配目录</div>
      </div>
      <div v-if="searching && searchTotal > 200" class="case-folder-hint">匹配结果较多，请细化关键字</div>
      <NButton
        v-if="!searching && projectNodes.length < projectTotal"
        quaternary
        block
        size="small"
        :loading="projectLoading"
        @click="loadProjects"
      >
        加载更多应用
      </NButton>
    </div>
  </NLayoutSider>

  <NDropdown
    :show="contextShow"
    :options="contextOptions"
    :x="contextX"
    :y="contextY"
    placement="bottom-start"
    trigger="manual"
    @clickoutside="contextShow = false"
    @select="handleContextSelect"
  />

  <CrudModal
    v-model:visible="formShow"
    :title="formMode === 'create' ? '新建目录' : '重命名目录'"
    :loading="formLoading"
    width="480px"
    @save="submitFolder"
  >
    <NForm :model="folderForm" label-placement="left" :show-require-mark="false">
      <NFormItem label="目录名称" required>
        <NInput
          v-model:value="folderForm.folder_name"
          maxlength="128"
          show-count
          placeholder="请输入目录名称"
          @keypress.enter="submitFolder"
        />
      </NFormItem>
    </NForm>
  </CrudModal>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { NButton, NDropdown, NForm, NFormItem, NInput, NLayoutSider, NTree } from 'naive-ui'
import CrudModal from '@/components/table/CrudModal.vue'
import { useApiPermission } from '@/composables'
import { renderIcon } from '@/utils'
import api from '@/api'

const emit = defineEmits(['select'])
const { hasApiPermission } = useApiPermission()

const allNode = { key: 'all', label: '全部', node_type: 'all', isLeaf: true }
const treeData = ref([allNode])
const normalTreeData = ref([allNode])
const selectedKeys = ref(['all'])
const expandedKeys = ref([])
const keyword = ref('')
const searching = computed(() => Boolean(keyword.value.trim()))
const treeLoading = ref(false)
const projectLoading = ref(false)
const projectPage = ref(0)
const projectTotal = ref(0)
const searchTotal = ref(0)
let searchSequence = 0
let searchTimer = null

const projectNodes = computed(() => normalTreeData.value.filter((node) => node.node_type === 'project'))

function renderPrefix({ option }) {
  const iconMap = {
    all: 'material-symbols:folder-copy-outline',
    project: 'material-symbols:deployed-code-outline',
    more: 'material-symbols:more-horiz',
  }
  if (option.node_type === 'folder') {
    const icon = expandedKeys.value.includes(option.key)
      ? 'material-symbols:folder-open-outline'
      : 'material-symbols:folder-outline'
    return renderIcon(icon, { size: 16 })()
  }
  return renderIcon(iconMap[option.node_type] || 'material-symbols:folder-outline', { size: 16 })()
}

function normalizeNodes(nodes) {
  const roots = nodes.map((node) => ({ ...node, isLeaf: node.is_leaf, children: node.children?.length ? [] : undefined }))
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

async function searchFolders(data) {
  const res = await api.searchApiTestcaseFolders({
    page: 1,
    page_size: 500,
    ...data,
  })
  return {
    nodes: normalizeNodes(res?.data || []),
    total: res?.total || 0,
  }
}

async function loadProjects() {
  if (projectLoading.value) return
  projectLoading.value = true
  try {
    const page = projectPage.value + 1
    const res = await api.searchApiTestcaseFolders({ page, page_size: 100 })
    const nodes = normalizeNodes(res?.data || [])
    projectPage.value = page
    projectTotal.value = res?.total || 0
    const merged = page === 1 ? nodes : [...projectNodes.value, ...nodes]
    normalTreeData.value = [allNode, ...merged]
    if (!searching.value) treeData.value = normalTreeData.value
  } catch (error) {
    console.error('加载应用目录树失败:', error)
  } finally {
    projectLoading.value = false
  }
}

async function reloadNormalProjects() {
  projectPage.value = 0
  normalTreeData.value = [allNode]
  await loadProjects()
}

async function loadFolderPage(node, page = 1) {
  try {
    const { nodes, total } = await searchFolders({
      project_id: node.project_id,
      parent_id: node.node_type === 'folder' ? node.folder_id : 0,
      page,
    })
    const existing = (node.children || []).filter((item) => !['more'].includes(item.node_type))
    const merged = new Map([...existing, ...nodes].map((item) => [item.key, item]))
    const children = [...merged.values()]
    if (page * 500 < total) {
      children.push({
        key: `more:${node.key}`,
        label: '加载更多目录',
        node_type: 'more',
        isLeaf: true,
        parent_key: node.key,
        next_page: page + 1,
      })
    }
    node.children = children
    // 已展开节点即使返回空数组也保留展开符号，与 NTree 原生空节点行为一致
    node.isLeaf = false
  } catch (error) {
    console.error('加载子目录失败:', error)
    node.children = []
  }
}

async function handleLoad(node) {
  if (!['project', 'folder'].includes(node.node_type)) return
  await loadFolderPage(node, 1)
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
    emit('select', { project_id: null, case_folder_id: null })
    return
  }
  emit('select', {
    project_id: node.project_id,
    case_folder_id: node.node_type === 'folder' ? node.folder_id : null,
  })
}

function handleSelect(keys) {
  // 重复点击当前节点时 NTree 返回空数组，保持原筛选；仅主动选择其他节点才切换查询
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
    treeData.value = normalTreeData.value
    return
  }
  treeLoading.value = true
  try {
    const res = await api.searchApiTestcaseFolders({ keyword: text, page: 1, page_size: 200 })
    if (sequence !== searchSequence) return
    searchTotal.value = res?.total || 0
    treeData.value = [allNode, ...normalizeNodes(res?.data || [])]
    expandedKeys.value = expandSearchTree(treeData.value)
  } catch (error) {
    console.error('搜索用例目录失败:', error)
  } finally {
    if (sequence === searchSequence) treeLoading.value = false
  }
}

watch(keyword, () => {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(runSearch, 300)
})

const contextShow = ref(false)
const contextX = ref(0)
const contextY = ref(0)
const contextNode = ref(null)
const contextOptions = computed(() => {
  const node = contextNode.value
  if (!node || node.node_type === 'all') return []
  const options = []
  if (node.can_update && hasApiPermission('post', '/autotest/case_folder/create')) {
    options.push({ label: '新建子目录', key: 'create' })
  }
  if (node.node_type === 'folder' && node.can_update && hasApiPermission('post', '/autotest/case_folder/update')) {
    options.push({ label: '重命名', key: 'rename' })
  }
  if (node.node_type === 'folder' && node.can_delete && hasApiPermission('delete', '/autotest/case_folder/delete')) {
    options.push({ label: '删除目录', key: 'delete' })
  }
  return options
})

function nodeProps({ option: node }) {
  return {
    onClick(event) {
      if (node.node_type !== 'more') return
      event.preventDefault()
      event.stopPropagation()
      const parent = findNode(node.parent_key)?.node
      if (parent) loadFolderPage(parent, node.next_page)
    },
    onContextmenu(event) {
      if (['all', 'more'].includes(node.node_type)) return
      event.preventDefault()
      contextNode.value = node
      contextX.value = event.clientX
      contextY.value = event.clientY
      nextTick(() => {
        contextShow.value = contextOptions.value.length > 0
      })
    },
  }
}

const formShow = ref(false)
const formLoading = ref(false)
const formMode = ref('create')
const folderForm = ref({ folder_name: '' })

function handleContextSelect(key) {
  contextShow.value = false
  if (key === 'delete') {
    confirmDelete()
    return
  }
  formMode.value = key
  folderForm.value = { folder_name: key === 'rename' ? contextNode.value.label : '' }
  formShow.value = true
}

async function submitFolder() {
  const folderName = folderForm.value.folder_name.trim()
  if (!folderName) {
    window.$message?.warning?.('请输入目录名称')
    return
  }
  const target = contextNode.value
  formLoading.value = true
  try {
    if (formMode.value === 'create') {
      await api.createApiTestcaseFolder({
        project_id: target.project_id,
        parent_id: target.node_type === 'folder' ? target.folder_id : 0,
        folder_name: folderName,
      })
      window.$message?.success?.('新建目录成功')
      if (searching.value) {
        await reloadNormalProjects()
        await runSearch()
      } else {
        target.isLeaf = false
        if (target.children) await handleLoad(target)
        if (!expandedKeys.value.includes(target.key)) expandedKeys.value.push(target.key)
      }
    } else {
      await api.updateApiTestcaseFolder({ folder_id: target.folder_id, folder_name: folderName })
      window.$message?.success?.('重命名目录成功')
      if (searching.value) {
        await reloadNormalProjects()
        await runSearch()
      } else target.label = folderName
    }
    formShow.value = false
  } catch (error) {
    console.error('保存用例目录失败:', error)
  } finally {
    formLoading.value = false
  }
}

function confirmDelete() {
  const target = contextNode.value
  window.$dialog.confirm({
    title: '删除目录',
    type: 'warning',
    content: `仅空目录可删除，确认删除“${target.label}”吗？`,
    async confirm() {
      try {
        await api.deleteApiTestcaseFolder({ folder_id: target.folder_id })
        window.$message?.success?.('删除目录成功')
        if (searching.value) {
          await reloadNormalProjects()
          await runSearch()
        } else {
          const matched = findNode(target.key)
          if (matched) {
            matched.children.splice(matched.children.indexOf(target), 1)
            if (matched.parent) matched.parent.isLeaf = matched.parent.children.length === 0
          }
        }
        if (selectedKeys.value.includes(target.key)) {
          selectedKeys.value = ['all']
          selectNode(allNode)
        }
      } catch (error) {
        console.error('删除用例目录失败:', error)
      }
    },
  })
}

function syncSelection(projectId, folderId) {
  const key = folderId ? `folder:${folderId}` : projectId ? `project:${projectId}` : 'all'
  selectedKeys.value = [findNode(key) ? key : 'all']
}

function reset() {
  selectedKeys.value = ['all']
  keyword.value = ''
  treeData.value = normalTreeData.value
}

onMounted(loadProjects)

defineExpose({ reset, syncSelection })
</script>

<style scoped>
.case-folder-sider {
  background: var(--n-color-modal);
}

.case-folder-panel {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
  height: 100%;
  min-height: 0;
  padding: var(--kc-space-4);
}

.case-folder-tree {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.case-folder-hint {
  padding: var(--kc-space-4);
  color: var(--n-text-color-3);
  text-align: center;
  font-size: var(--kc-fs-sm);
}
</style>
