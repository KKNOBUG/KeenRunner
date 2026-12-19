<template>
  <div class="rpt-tree step-tree-container">
    <div class="rpt-tree-toolbar">
      <NInput
          v-model:value="inputKeyword"
          size="small"
          clearable
          placeholder="搜索步骤、轮次或分支"
          class="rpt-search"
      >
        <template #prefix>
          <TheIcon icon="gravity-ui:magnifier" :size="14" />
        </template>
      </NInput>
      <div class="rpt-tree-actions">
        <NButton text size="small" title="展开所有步骤" :disabled="!!inputKeyword.trim()" @click="expandAll">
          <template #icon>
            <TheIcon :icon="toggleAllExpandIcon(false)" />
          </template>
        </NButton>
        <NButton text size="small" title="折叠所有步骤" :disabled="!!inputKeyword.trim()" @click="collapseAll">
          <template #icon>
            <TheIcon :icon="toggleAllExpandIcon(true)" />
          </template>
        </NButton>
      </div>
    </div>

    <div ref="scrollEl" class="rpt-tree-scroll">
      <div v-if="loading" class="rpt-tree-state">
        <NSpin size="small" />
        <span>加载执行明细…</span>
      </div>
      <div v-else-if="!rows.length" class="rpt-tree-state">
        <TheIcon icon="gravity-ui:list-check" :size="28" />
        <span>{{ keyword.trim() ? '没有匹配的步骤' : '暂无执行明细' }}</span>
      </div>
      <div v-else class="rpt-tree-rows">
        <div
            v-for="row in rows"
            :key="row.key"
            :data-key="row.key"
            class="rpt-row"
            :class="rowClass(row)"
            :style="rowStyle(row)"
            role="button"
            tabindex="0"
            @click="activate(row)"
            @keydown.enter.prevent="activate(row)"
            @keydown.space.prevent="activate(row)"
        >
          <span
              v-for="(parent, index) in visibleParents(row)"
              :key="index"
              class="rpt-rail"
              :class="`rail-${parent.tone || 'default'}`"
          />

          <button
              v-if="row.hasChildren"
              class="rpt-twist"
              type="button"
              :aria-label="row.expanded ? '折叠' : '展开'"
              :aria-expanded="row.expanded"
              @click.stop="toggle(row)"
              @keydown.enter.stop
              @keydown.space.stop
          >
            <TheIcon
                :icon="row.expanded ? 'gravity-ui:chevron-down' : 'gravity-ui:chevron-right'"
                :size="14"
            />
          </button>
          <span v-else class="rpt-twist is-placeholder" />

          <span class="rpt-icon">
            <TheIcon
                :icon="rowIcon(row)"
                :size="16"
                :class="['step-icon', rowIconClass(row)]"
            />
          </span>

          <div class="rpt-main">
            <div class="rpt-line">
              <span class="rpt-name" :title="rowTitle(row)">{{ rowDisplayName(row) }}</span>

              <template v-if="row.kind !== 'round'">
                <template v-if="isConditionStep(row.node)">
                  <span
                      v-if="row.branch"
                      class="rpt-badge"
                      :class="`tone-${branchTone(row.branch)}`"
                  >{{ branchLabel(row.branch) }}</span>
                  <span v-else class="rpt-badge tone-unknown">未命中</span>
                </template>
                <template v-if="isLoopStep(row.node) && directRoundCount(row)">
                  <span class="rpt-badge tone-loop">{{ directRoundCount(row) }} 轮</span>
                </template>
                <span v-if="row.summary?.failed" class="rpt-badge tone-error">
                  含 {{ row.summary.failed }} 失败
                </span>
                <span
                    v-if="row.node?.dataset_name"
                    class="rpt-badge tone-dataset"
                    :title="`数据集：${row.node.dataset_name}`"
                >数据集</span>
              </template>
            </div>

            <div v-if="row.kind === 'round'" class="rpt-sub is-round-sub">
              <span>{{ row.summary.count }} 步</span>
              <span v-if="row.treeRange && !onlyFailed">· 序号 {{ row.treeRange }}</span>
            </div>
          </div>

          <div class="rpt-meta">
            <span v-if="row.kind === 'round'" class="rpt-elapsed">{{ formatElapsedText(row.summary.elapsed) }}</span>
            <template v-else>
              <span class="rpt-node-no" :title="`步骤序号 ${row.node?.tree_node || '-'}`">{{ row.node?.tree_node || '-' }}</span>
              <span class="rpt-elapsed">{{ formatElapsedText(row.node?.step_elapsed) }}</span>
            </template>
            <span class="rpt-state" :class="stateClass(row)">
              <TheIcon v-if="stateIcon(row)" :icon="stateIcon(row)" :size="15" />
              <span v-else>-</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { NButton, NInput, NSpin } from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import {
  getStepTypeIcon,
  getStepTypeIconClass,
  toggleAllExpandIcon,
} from '@/views/autotest/steps/utils/stepIcons'
import { backendTypeToLocal } from '@/views/autotest/steps/utils/stepTreeMap'
import {
  branchLabel,
  branchTone,
  collectExpandableKeys,
  filterReportTree,
  findNodePath,
  findRowByDetailId,
  flattenVisibleRows,
  formatElapsedText,
  isConditionStep,
  isLoopStep,
} from '@/views/autotest/utils/reportDetailTree'

const ACCENT_BY_ICON_CLASS = {
  'icon-user_variables': 'var(--autotest-step-icon-variable)',
  'icon-http': 'var(--autotest-step-icon-request)',
  'icon-tcp': 'var(--autotest-step-icon-request)',
  'icon-code': 'var(--autotest-step-icon-database)',
  'icon-database': 'var(--autotest-step-icon-database)',
  'icon-redis': 'var(--autotest-step-icon-database)',
  'icon-assert': 'var(--autotest-step-icon-result)',
  'icon-extract': 'var(--autotest-step-icon-result)',
  'icon-quote': 'var(--autotest-step-icon-reuse-step)',
  'icon-if': 'var(--autotest-step-icon-control)',
  'icon-loop': 'var(--autotest-step-icon-control)',
  'icon-wait': 'var(--autotest-step-icon-control)',
}

defineOptions({ name: 'ReportStepTree' })

const props = defineProps({
  /** 由 reportDetailTree.buildReportTree 构建的展示树 */
  nodes: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  /** 当前选中步骤的展示节点 key */
  selectedKey: { type: String, default: '' },
  /** 仅看失败：失败分支默认全部展开 */
  onlyFailed: { type: Boolean, default: false },
  /** 报告/筛选变化时递增，用于重置展开状态 */
  treeId: { type: [String, Number], default: '' },
})

const emit = defineEmits(['select'])

const inputKeyword = ref('')
const keyword = ref('')
const expandedKeys = shallowRef(new Set())
const scrollEl = ref(null)
let keywordTimer = null

watch(inputKeyword, (value) => {
  if (keywordTimer) {
    clearTimeout(keywordTimer)
    keywordTimer = null
  }
  const text = String(value || '')
  if (!text.trim()) {
    keyword.value = ''
    return
  }
  keywordTimer = setTimeout(() => {
    keyword.value = text
  }, 150)
})

onBeforeUnmount(() => {
  if (keywordTimer) clearTimeout(keywordTimer)
})

const filteredNodes = computed(() => filterReportTree(props.nodes, keyword.value))
const rows = computed(() => flattenVisibleRows(filteredNodes.value, expandedKeys.value, !!keyword.value.trim()))

/** 默认展开：容器展开、轮次少于等于 3 轮时展开全部轮次，否则只展开含失败轮次 */
function buildDefaultExpanded(nodes) {
  const next = new Set()
  const walk = (list) => {
    for (const node of list || []) {
      if (node.kind === 'round') {
        const shouldExpand = props.onlyFailed || node.failed
        if (shouldExpand && node.children?.length) next.add(node.key)
        walk(node.children)
        continue
      }
      if (node.children?.length) {
        next.add(node.key)
        const rounds = node.children.filter((child) => child.kind === 'round')
        if (rounds.length && rounds.length <= 3) {
          rounds.forEach((round) => {
            if (round.children?.length) next.add(round.key)
          })
        }
        walk(node.children)
      }
    }
  }
  walk(nodes)
  return next
}

watch(
  () => [props.treeId, props.nodes.length],
  () => {
    if (!props.nodes.length) return
    if (keywordTimer) {
      clearTimeout(keywordTimer)
      keywordTimer = null
    }
    inputKeyword.value = ''
    keyword.value = ''
    expandedKeys.value = buildDefaultExpanded(props.nodes)
    if (props.selectedKey) nextTick(() => revealKey(props.selectedKey, false))
  },
  { immediate: true },
)

function visibleParents(row) {
  return (row.parents || []).slice(0, 10)
}

function rowClass(row) {
  return {
    'is-round': row.kind === 'round',
    'is-selected': row.key === props.selectedKey,
    'is-failed': row.failed,
    'is-container': row.isContainer,
    'is-loop': row.kind === 'step' && isLoopStep(row.node),
    'is-condition': row.kind === 'step' && isConditionStep(row.node),
    'is-in-round': (row.parents || []).some((parent) => parent.kind === 'round'),
    ...(isConditionStep(row.node) ? { [`tone-${branchTone(row.branch)}`]: true } : {}),
  }
}

/** 结构行背景色与步骤图标同色：复用全局步骤图标色板变量 */
function rowAccentVar(row) {
  if (row.kind === 'round') return 'var(--rpt-tone-round)'
  return ACCENT_BY_ICON_CLASS[rowIconClass(row)] || 'var(--n-color-embedded)'
}

function rowStyle(row) {
  if (row.kind !== 'round' && !row.isContainer) return undefined
  return { '--rpt-step-accent': rowAccentVar(row) }
}

function rowDisplayName(row) {
  if (row.kind === 'round') return row.label
  return row.node?.step_name || row.node?.step_type || '未命名步骤'
}

function rowTitle(row) {
  if (row.kind === 'round') {
    return `${row.label}：${row.summary?.count || 0} 步，${row.summary?.failed || 0} 步失败`
  }
  const type = row.node?.step_type || ''
  return type && type !== rowDisplayName(row) ? `${rowDisplayName(row)}（${type}）` : rowDisplayName(row)
}

function rowIcon(row) {
  if (row.kind === 'round') return 'gravity-ui:arrows-rotate-right'
  return getStepTypeIcon(backendTypeToLocal(row.node?.step_type))
}

function rowIconClass(row) {
  if (row.kind === 'round') return 'rpt-round-icon'
  return getStepTypeIconClass(backendTypeToLocal(row.node?.step_type))
}

function directRoundCount(row) {
  if (row.node?.round_count != null) return row.node.round_count
  return (row.children || []).filter((child) => child.kind === 'round').length
}

function stateClass(row) {
  if (row.failed) return 'is-failed'
  if (row.kind === 'round') return 'is-success'
  const state = row.node?.step_state
  return state === true || state === 1 || state === 'true' || state === '1' ? 'is-success' : 'is-muted'
}

function stateIcon(row) {
  if (row.failed) return 'material-symbols:error'
  if (row.kind === 'round') return 'material-symbols:check-circle'
  const state = row.node?.step_state
  return state === true || state === 1 || state === 'true' || state === '1'
    ? 'material-symbols:check-circle'
    : ''
}

function toggle(row) {
  if (!row.hasChildren) return
  const next = new Set(expandedKeys.value)
  if (next.has(row.key)) next.delete(row.key)
  else next.add(row.key)
  expandedKeys.value = next
}

function activate(row) {
  if (row.kind === 'round') {
    toggle(row)
    return
  }
  emit('select', row)
}

function expandAll() {
  expandedKeys.value = new Set(collectExpandableKeys(filteredNodes.value))
}

function collapseAll() {
  expandedKeys.value = new Set()
}

function scrollToKey(key) {
  nextTick(() => {
    const target = scrollEl.value?.querySelector(`[data-key="${key}"]`)
    target?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  })
}

/** 展开目标节点的祖先链并滚动到目标；expandSelf=false 时只展开祖先（选中步骤不自动展开子步骤） */
function revealKey(key, expandSelf = true) {
  const path = findNodePath(props.nodes, key)
  if (!path.length) return
  const next = new Set(expandedKeys.value)
  path.forEach((node) => {
    const isTarget = node.key === key
    if (node.children?.length && (!isTarget || expandSelf)) next.add(node.key)
  })
  expandedKeys.value = next
  scrollToKey(key)
}

function revealDetail(detailId) {
  const row = findRowByDetailId(props.nodes, detailId)
  if (!row) return
  revealKey(row.key, false)
}

defineExpose({ revealKey, revealDetail })
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.rpt-tree {
  /* 分支 / 状态色调统一取自动化测试语义色板（见 styles/autotest-theme.scss） */
  --rpt-tone-if: var(--autotest-tone-success);
  --rpt-tone-elif: var(--autotest-tone-warning);
  --rpt-tone-else: var(--autotest-tone-info);
  --rpt-tone-unknown: var(--autotest-tone-unknown);
  /* 与用例编辑器步骤树同源：循环=数据类青、轮次=变量类紫（见 autotest-theme.scss 步骤图标色板） */
  --rpt-tone-loop: var(--autotest-step-icon-database);
  --rpt-tone-round: var(--autotest-step-icon-variable);
  --rpt-tone-error: var(--autotest-tone-error);
  --rpt-accent: var(--n-color-primary, var(--primary-color, #f4511e));
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  font-size: var(--kc-fs-sm);
}

:global(html.dark) .rpt-tree {
  /* 状态色由语义色板的深色基色自动跟随，这里只保留非状态语义的循环/轮次色 */

}

.rpt-tree-toolbar {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  padding: var(--kc-space-2) var(--kc-space-3) var(--kc-space-1);
  flex-shrink: 0;
}

.rpt-search {
  flex: 1;
  min-width: 0;
}

.rpt-tree-actions {
  display: flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
}

.rpt-tree-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding-bottom: var(--kc-space-3);
}

.rpt-tree-scroll::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.rpt-tree-scroll::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--n-text-color-3) 30%, transparent);
  border-radius: var(--kc-radius-xs);
}

.rpt-tree-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--kc-space-2);
  padding: 48px var(--kc-space-4);
  color: var(--n-text-color-3);
  font-size: var(--kc-fs-xs);
  text-align: center;
}

.rpt-row {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
  min-height: 34px;
  padding: var(--kc-space-1) var(--kc-space-2) var(--kc-space-1) var(--kc-space-1);
  border-left: 3px solid transparent;
  cursor: pointer;
  outline: none;
  position: relative;
}

.rpt-row:hover {
  background: var(--n-color-embedded);
}

.rpt-row:focus-visible {
  box-shadow: inset 0 0 0 1px var(--rpt-accent);
}

.rpt-row.is-selected {
  background: color-mix(in srgb, var(--rpt-accent) 12%, transparent);
  border-left-color: var(--rpt-accent);
}

.rpt-row.is-loop {
  border-left-color: color-mix(in srgb, var(--rpt-tone-loop) 55%, transparent);
}

.rpt-row.is-condition {
  border-left-color: color-mix(in srgb, var(--rpt-tone-if) 55%, transparent);
}

.rpt-row.is-condition.tone-elif {
  border-left-color: color-mix(in srgb, var(--rpt-tone-elif) 55%, transparent);
}

.rpt-row.is-condition.tone-else {
  border-left-color: color-mix(in srgb, var(--rpt-tone-else) 55%, transparent);
}

.rpt-row.is-condition.tone-unknown {
  border-left-color: color-mix(in srgb, var(--rpt-tone-unknown) 45%, transparent);
}

.rpt-row.is-round {
  min-height: 38px;
  margin-top: 2px;
  background: color-mix(in srgb, var(--rpt-tone-round) 7%, var(--n-color));
  border-left-color: color-mix(in srgb, var(--rpt-tone-round) 60%, transparent);
  font-weight: 600;
}

.rpt-row.is-round:hover {
  background: color-mix(in srgb, var(--rpt-tone-round) 12%, var(--n-color));
}

.rpt-row.is-in-round {
  background: color-mix(in srgb, var(--rpt-tone-round) 3%, transparent);
}

.rpt-row.is-in-round:hover {
  background: var(--n-color-embedded);
}

.rpt-row.is-container {
  background: color-mix(in srgb, var(--rpt-step-accent, var(--n-color-embedded)) 14%, var(--n-color));
  font-weight: 600;
}

.rpt-row.is-container:hover {
  background: color-mix(in srgb, var(--rpt-step-accent, var(--n-color-embedded)) 20%, var(--n-color));
}

.rpt-row.is-container.is-selected {
  background: color-mix(in srgb, var(--rpt-accent) 14%, var(--n-color));
  border-left-color: var(--rpt-accent);
}

.rpt-row.is-failed {
  background: color-mix(in srgb, var(--rpt-tone-error) 8%, transparent);
  border-left-color: color-mix(in srgb, var(--rpt-tone-error) 65%, transparent);
}

.rpt-row.is-failed.is-selected {
  background: color-mix(in srgb, var(--rpt-tone-error) 14%, transparent);
  border-left-color: var(--rpt-accent);
}

.rpt-rail {
  align-self: stretch;
  flex: 0 0 16px;
  position: relative;
}

.rpt-rail::before {
  content: '';
  position: absolute;
  left: 50%;
  top: 0;
  bottom: 0;
  width: 1px;
  background: var(--n-border-color);
}

.rpt-rail.rail-loop::before {
  background: color-mix(in srgb, var(--rpt-tone-loop) 45%, transparent);
}

.rpt-rail.rail-round::before {
  background: color-mix(in srgb, var(--rpt-tone-round) 45%, transparent);
}

.rpt-rail.rail-if::before {
  background: color-mix(in srgb, var(--rpt-tone-if) 55%, transparent);
}

.rpt-rail.rail-elif::before {
  background: color-mix(in srgb, var(--rpt-tone-elif) 55%, transparent);
}

.rpt-rail.rail-else::before {
  background: color-mix(in srgb, var(--rpt-tone-else) 55%, transparent);
}

.rpt-rail.rail-unknown::before {
  background: color-mix(in srgb, var(--rpt-tone-unknown) 35%, transparent);
}

.rpt-twist {
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: var(--n-text-color-3);
  cursor: pointer;
  border-radius: var(--kc-radius-xs);
  padding: 0;
}

.rpt-twist:hover {
  background: color-mix(in srgb, var(--n-text-color-3) 16%, transparent);
  color: var(--n-text-color);
}

.rpt-twist.is-placeholder {
  cursor: default;
}

.rpt-icon {
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.rpt-round-icon {
  color: var(--rpt-tone-round);
}

.rpt-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.rpt-line {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
  min-width: 0;
}

.rpt-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--kc-fs-sm);
  line-height: 1.5;
}

.rpt-row.is-round .rpt-name {
  color: var(--n-text-color);
}

.rpt-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--kc-fs-xs);
  line-height: 1.45;
  color: var(--n-text-color-3);
  font-weight: 400;
}

.rpt-sub.is-round-sub {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
  white-space: nowrap;
}

.rpt-badge {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: 0 var(--kc-space-1);
  height: 18px;
  border-radius: var(--kc-radius-pill);
  border: 1px solid transparent;
  font-size: var(--kc-fs-2xs);
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.2px;
  white-space: nowrap;
}

.rpt-badge.tone-if {
  color: var(--rpt-tone-if);
  background: color-mix(in srgb, var(--rpt-tone-if) 12%, transparent);
  border-color: var(--autotest-tone-success-border);
}

.rpt-badge.tone-elif {
  color: var(--rpt-tone-elif);
  background: color-mix(in srgb, var(--rpt-tone-elif) 12%, transparent);
  border-color: var(--autotest-tone-warning-border);
}

.rpt-badge.tone-else {
  color: var(--rpt-tone-else);
  background: color-mix(in srgb, var(--rpt-tone-else) 12%, transparent);
  border-color: var(--autotest-tone-info-border);
}

.rpt-badge.tone-unknown {
  color: var(--rpt-tone-unknown);
  background: color-mix(in srgb, var(--rpt-tone-unknown) 10%, transparent);
  border-color: var(--autotest-tone-unknown-border);
}

.rpt-badge.tone-dataset {
  color: var(--n-text-color-3);
  background: color-mix(in srgb, var(--n-text-color-3) 10%, transparent);
  border-color: color-mix(in srgb, var(--n-text-color-3) 24%, transparent);
}

.rpt-badge.tone-error {
  color: var(--rpt-tone-error);
  background: color-mix(in srgb, var(--rpt-tone-error) 12%, transparent);
  border-color: var(--autotest-tone-error-border);
}

.rpt-badge.tone-loop {
  color: var(--rpt-tone-loop);
  background: color-mix(in srgb, var(--rpt-tone-loop) 12%, transparent);
  border-color: color-mix(in srgb, var(--rpt-tone-loop) 28%, transparent);
}

.rpt-meta {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  flex-shrink: 0;
  color: var(--n-text-color-3);
  font-size: var(--kc-fs-xs);
}

.rpt-node-no {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: var(--kc-fs-2xs);
  color: var(--n-text-color-3);
  opacity: 0.85;
}

.rpt-elapsed {
  min-width: 44px;
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.rpt-state {
  width: 16px;
  height: 16px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.rpt-state.is-success {
  color: var(--autotest-tone-success);
}

.rpt-state.is-failed {
  color: var(--autotest-tone-error);
}

.rpt-state.is-muted {
  color: var(--n-text-color-3);
}
</style>
