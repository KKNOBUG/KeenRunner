<template>
  <NLayout has-sider wh-full>
      <n-layout-sider
        bordered
        :width="280"
        :collapsed-width="0"
        show-trigger="arrow-circle"
        class="category-tree-sider"
      >
        <div class="category-tree-panel">
          <n-input
            v-model:value="categoryKeyword"
            clearable
            size="small"
            placeholder="搜索知识分类"
          />
          <div class="category-tree overlay-scroll">
            <n-tree
              :data="treeData"
              :selected-keys="selectedKeys"
              :expanded-keys="expandedKeys"
              :render-prefix="renderPrefix"
              :animated="!searching"
              block-line
              @update:selected-keys="handleCategorySelect"
              @update:expanded-keys="expandedKeys = $event"
            />
            <div v-if="treeLoading" class="category-tree-hint">加载中...</div>
            <div v-else-if="searching && treeData.length === 1" class="category-tree-hint">无匹配分类</div>
          </div>
        </div>
      </n-layout-sider>

      <NLayoutContent>
        <CommonPage>
          <div class="mobile-category">
            <NSelect
              v-model:value="selectedKey"
              :options="mobileOptions"
              filterable
              placeholder="搜索并选择知识分类"
            />
          </div>
          <CrudTable
            ref="$table"
            v-model:query-items="queryItems"
            :query-bar-props="queryBarProps"
            :remote="false"
            :is-pagination="true"
            :scroll-x="scrollX"
            :columns="columns"
            :get-data="getKnowledgeData"
            :skeleton="false"
            row-key="id"
          >
            <template #queryBar>
              <QueryBarItem label="关键词：">
                <NInput
                  v-model:value="queryItems.keyword"
                  clearable
                  maxlength="100"
                  placeholder="请输入关键词"
                  @keypress.enter="$table?.handleSearch()"
                />
              </QueryBarItem>
              <QueryBarItem label="内容范围：">
                <NSelect
                  v-model:value="queryItems.commonOnly"
                  :options="commonOptions"
                  placeholder="全部内容"
                />
              </QueryBarItem>
            </template>
          </CrudTable>
        </CommonPage>
      </NLayoutContent>
    </NLayout>
</template>

<script setup>
import { computed, h, ref, watch } from 'vue'
import { NAlert, NButton, NTag } from 'naive-ui'
import CommonPage from '@/components/page/CommonPage.vue'
import CrudTable from '@/components/table/CrudTable.vue'
import QueryBarItem from '@/components/query-bar/QueryBarItem.vue'
import { renderIcon } from '@/utils'
import { copyTextToClipboard } from '@/utils/common/common'
import { KNOWLEDGE_DATA } from './knowledgeData'
import { KNOWLEDGE_CATEGORIES, KNOWLEDGE_TOPICS } from './knowledgeMeta'

defineOptions({ name: '知识手册' })

const categoryLabels = Object.fromEntries(KNOWLEDGE_CATEGORIES.map(category => [category.key, category.label]))
const allRows = Object.entries(KNOWLEDGE_DATA).flatMap(([topic, rows]) => {
  const meta = KNOWLEDGE_TOPICS[topic]
  return rows.map((fields, index) => ({
    ...fields,
    id: `${topic}-${index + 1}`,
    topic,
    category: meta.category,
    common: Boolean(fields.common),
    dangerNote: fields.dangerNote || '',
    searchText: [meta.label, categoryLabels[meta.category], ...Object.values(fields)]
      .join(' ')
      .toLocaleLowerCase(),
  }))
})

const allNode = { key: 'all', label: '全部', node_type: 'all', isLeaf: true }
const selectedKeys = ref(['all'])
const selectedKey = computed({
  get: () => selectedKeys.value[0] || 'all',
  set: value => { selectedKeys.value = [value || 'all'] },
})
const $table = ref(null)
const queryItems = ref({ keyword: '', commonOnly: false })
const commonOptions = [
  { label: '全部内容', value: false },
  { label: '只看常用', value: true },
]
const queryBarProps = {
  addReset: true,
  addSearch: true,
  addCreate: false,
  addDelete: false,
  actionMode: 'inline',
}
const categoryKeyword = ref('')
const expandedKeys = ref([])
const searching = computed(() => Boolean(categoryKeyword.value.trim()))
const treeLoading = ref(false)
let searchTimer = null

const activeGroup = computed(() => {
  if (!selectedKey.value.startsWith('group:')) return null
  const payload = selectedKey.value.slice(6)
  const separator = payload.indexOf(':')
  return separator > 0 ? { topic: payload.slice(0, separator), name: payload.slice(separator + 1) } : null
})
const activeTopicKey = computed(() => activeGroup.value?.topic
  || (selectedKey.value.startsWith('topic:') ? selectedKey.value.slice(6) : ''))
const activeCategoryKey = computed(() => selectedKey.value.startsWith('category:') ? selectedKey.value.slice(9) : '')
const activeTopic = computed(() => KNOWLEDGE_TOPICS[activeTopicKey.value] || null)

const GROUPED_TOPICS = ['ports', 'linux_cmd', 'git_cmd', 'regex']

function buildTopicNode(topic, meta) {
  return { key: `topic:${topic}`, label: meta.label, node_type: 'topic', isLeaf: true }
}

function buildGroupNodes(topic) {
  const groups = [...new Set(KNOWLEDGE_DATA[topic].map(row => row.group).filter(Boolean))]
  return groups.map(group => ({
    key: `group:${topic}:${group}`,
    label: group.replace(/\s*[-—(（].*$/, ''),
    node_type: 'group',
    isLeaf: true,
  }))
}

const normalTreeData = KNOWLEDGE_CATEGORIES.reduce((options, category) => {
  const topics = Object.entries(KNOWLEDGE_TOPICS).filter(([, meta]) => meta.category === category.key)
  const hasGroups = topics.length === 1 && GROUPED_TOPICS.includes(topics[0][0])
  if (topics.length === 1 && !hasGroups) {
    options.push(buildTopicNode(...topics[0]))
    return options
  }
  options.push({
    key: `category:${category.key}`,
    label: category.label,
    node_type: 'category',
    children: topics.flatMap(([topic, meta]) => GROUPED_TOPICS.includes(topic)
      ? buildGroupNodes(topic)
      : [buildTopicNode(topic, meta)]),
  })
  return options
}, [allNode])
const treeData = ref(normalTreeData)
const mobileOptions = normalTreeData.map(option => option.children ? { ...option, type: 'group' } : option)

function handleCategorySelect(keys) {
  if (!keys.length) return
  selectedKey.value = keys[0]
}

function renderPrefix({ option }) {
  if (option.node_type === 'category') {
    const icon = expandedKeys.value.includes(option.key)
      ? 'material-symbols:folder-open-outline'
      : 'material-symbols:folder-outline'
    return renderIcon(icon, { size: 16 })()
  }
  const icon = option.node_type === 'all'
    ? 'material-symbols:folder-copy-outline'
    : 'material-symbols:folder-outline'
  return renderIcon(icon, { size: 16 })()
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

function runSearch() {
  const text = categoryKeyword.value.trim().toLocaleLowerCase()
  if (!text) {
    treeLoading.value = false
    treeData.value = normalTreeData
    return
  }
  const categories = normalTreeData.slice(1).map(category => {
    const categoryMatched = category.label.toLocaleLowerCase().includes(text)
    if (!category.children) return categoryMatched ? category : null
    const children = categoryMatched
      ? category.children
      : category.children.filter(topic => topic.label.toLocaleLowerCase().includes(text))
    return children.length ? { ...category, children } : null
  }).filter(Boolean)
  treeData.value = [allNode, ...categories]
  expandedKeys.value = expandSearchTree(treeData.value)
  treeLoading.value = false
}

watch(categoryKeyword, () => {
  if (searchTimer) clearTimeout(searchTimer)
  treeLoading.value = searching.value
  searchTimer = setTimeout(runSearch, 300)
})

const filteredRows = computed(() => {
  const terms = (queryItems.value.keyword || '').trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  return allRows.filter(row => {
    if (activeTopicKey.value && row.topic !== activeTopicKey.value) return false
    if (activeCategoryKey.value && row.category !== activeCategoryKey.value) return false
    if (activeGroup.value && row.group !== activeGroup.value.name) return false
    if (queryItems.value.commonOnly && !row.common) return false
    return terms.every(term => row.searchText.includes(term))
  })
})

function getKnowledgeData() {
  return { data: filteredRows.value, total: filteredRows.value.length }
}

watch(selectedKey, () => {
  $table.value?.handleSearch()
})

function formatValue(value) {
  return value === undefined || value === null || value === '' ? '-' : String(value)
}

function renderField(row, field) {
  const rawValue = row[field.key]
  const value = field.options?.find(option => option.value === rawValue)?.label ?? formatValue(rawValue)
  if (!field.code) return h('span', value)
  return h('code', {
    class: ['field-code', { 'is-danger': field.key === 'command' && row.dangerNote }],
  }, value)
}

function renderMarkers(row) {
  const markers = []
  if (row.common) markers.push(h(NTag, { size: 'small', type: 'success', bordered: false }, { default: () => '常用' }))
  if (row.dangerNote) markers.push(h(NTag, { size: 'small', type: 'warning', bordered: false }, { default: () => '危险' }))
  return markers.length ? h('div', { class: 'row-tags' }, markers) : '-'
}

function handleCopy(row) {
  const meta = KNOWLEDGE_TOPICS[row.topic]
  copyTextToClipboard(formatValue(row[meta.copyKey]), '复制成功')
}

function handleCopyAll(row) {
  const meta = KNOWLEDGE_TOPICS[row.topic]
  const lines = [
    `主题：${meta.label}`,
    ...meta.fields.map(field => `${field.label}：${formatValue(row[field.key])}`),
    `常用标记：${row.common ? '是' : '否'}`,
  ]
  if (row.dangerNote) lines.push(`危险提示：${row.dangerNote}`)
  copyTextToClipboard(lines.join('\n'), '已复制全部字段')
}

function renderActions(row) {
  return h(NButton, {
    size: 'small',
    secondary: true,
    type: 'primary',
    onClick: () => handleCopy(row),
  }, { default: () => '复制' })
}

function renderExpand(row) {
  const meta = KNOWLEDGE_TOPICS[row.topic]
  return h('div', { class: 'row-detail' }, [
    row.dangerNote
      ? h(NAlert, { type: 'warning', title: '危险操作提示', class: 'danger-alert' }, { default: () => row.dangerNote })
      : null,
    h('div', { class: 'detail-list' }, meta.fields.map(field =>
      h('div', { class: 'detail-item' }, [
        h('span', { class: 'detail-label' }, field.label),
        h('div', { class: 'detail-value' }, [renderField(row, field)]),
      ])
    )),
    h('div', { class: 'detail-actions' }, [
      h(NButton, {
        size: 'small',
        secondary: true,
        type: 'primary',
        onClick: () => handleCopyAll(row),
      }, { default: () => '复制全部字段' }),
    ]),
  ])
}

const expandColumn = {
  type: 'expand',
  width: 48,
  renderExpand,
}
const markerColumn = {
  title: '标记',
  key: '__markers',
  width: 110,
  align: 'center',
  render: renderMarkers,
}
const actionColumn = {
  title: '操作',
  key: '__actions',
  width: 80,
  align: 'center',
  fixed: 'right',
  render: renderActions,
}

const activeFields = computed(() => activeTopic.value?.fields.filter(field => !activeGroup.value || field.key !== 'group') || [])

const columns = computed(() => {
  if (activeTopic.value) {
    const fields = activeFields.value.map(field => ({
      title: field.label,
      key: field.key,
      width: field.width,
      ellipsis: { tooltip: true },
      filterOptions: field.options?.map(({ label, value }) => ({ label, value })),
      filterMultiple: false,
      filter: field.options ? (value, row) => row[field.key] === value : undefined,
      render: row => renderField(row, field),
    }))
    return [expandColumn, ...fields, markerColumn, actionColumn]
  }
  return [
    expandColumn,
    {
      title: '主题',
      key: 'topic',
      width: 170,
      render: row => h(NTag, { size: 'small', type: 'info', bordered: false }, { default: () => KNOWLEDGE_TOPICS[row.topic].label }),
    },
    {
      title: '知识项',
      key: '__title',
      width: 280,
      ellipsis: { tooltip: true },
      render(row) {
        const meta = KNOWLEDGE_TOPICS[row.topic]
        const field = meta.fields.find(item => item.key === meta.titleKey)
        return renderField(row, field)
      },
    },
    {
      title: '内容摘要',
      key: '__summary',
      width: 480,
      ellipsis: { tooltip: true },
      render(row) {
        const meta = KNOWLEDGE_TOPICS[row.topic]
        const field = meta.fields.find(item => item.key === meta.summaryKey)
        return renderField(row, field)
      },
    },
    markerColumn,
    actionColumn,
  ]
})

const scrollX = computed(() => activeTopic.value
  ? 238 + activeFields.value.reduce((total, field) => total + field.width, 0)
  : 1168)
</script>

<style lang="scss" scoped>
.category-tree-sider {
  background: var(--n-color-modal);
}

.category-tree-panel {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
  height: 100%;
  min-height: 0;
  padding: var(--kc-space-4);
}

.category-tree {
  flex: 1;
  min-height: 0;
  overflow: auto;
}

.category-tree-hint {
  padding: var(--kc-space-4);
  color: var(--n-text-color-3);
  text-align: center;
  font-size: var(--kc-fs-sm);
}

.detail-actions {
  display: flex;
  align-items: center;
}

.mobile-category {
  display: none;
}

.row-tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: var(--kc-space-1);
}

.field-code {
  color: var(--kc-text-2);
  font-family: var(--kc-font-mono, monospace);
  font-size: var(--kc-fs-xs);
  overflow-wrap: anywhere;
}

.field-code.is-danger {
  color: var(--autotest-tone-danger);
}

.row-detail {
  padding: var(--kc-space-4);
  background: var(--kc-surface-subtle);
  border-radius: var(--kc-radius-sm);
}

.danger-alert {
  margin-bottom: var(--kc-space-4);
}

.detail-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-4);
}

.detail-item {
  min-width: 0;
}

.detail-label {
  display: block;
  margin-bottom: var(--kc-space-1);
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.detail-value {
  color: var(--kc-text-2);
  font-size: var(--kc-fs-sm);
  line-height: 1.7;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.detail-actions {
  flex-wrap: wrap;
  gap: var(--kc-space-3);
  margin-top: var(--kc-space-4);
}

@media (max-width: 666px) {
  .category-tree-sider {
    display: none;
  }

  .mobile-category {
    display: flex;
    flex-direction: column;
    gap: var(--kc-space-2);
    margin-bottom: var(--kc-space-3);
  }

  .detail-list {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
