<template>
  <div class="rpt-tree step-tree-container">
    <div class="rpt-tree-toolbar">
      <NInput
          v-model:value="keyword"
          size="small"
          clearable
          placeholder="搜索步骤、轮次或分支"
          class="rpt-search"
      >
        <template #prefix>
          <TheIcon icon="gravity-ui:magnifier" :size="14" />
        </template>
      </NInput>
      <NButtonGroup size="tiny">
        <NButton quaternary title="展开全部" :disabled="!!keyword.trim()" @click="expandAll">展开</NButton>
        <NButton quaternary title="收起全部" :disabled="!!keyword.trim()" @click="collapseAll">收起</NButton>
      </NButtonGroup>
    </div>

    <div class="rpt-tree-summary">
      <span>报告 {{ fullSummary.count }} 步</span>
      <span v-if="!onlyFailed && fullSummary.rounds" class="is-muted"> · {{ fullSummary.rounds }} 轮</span>
      <span v-if="fullSummary.failed" class="is-danger"> · {{ fullSummary.failed }} 步失败</span>
      <span v-if="onlyFailed" class="is-muted"> · 当前展示 {{ visibleStepCount }} 步</span>
      <span v-if="keyword.trim()" class="is-muted"> · 匹配 {{ matchedStepCount }} 步</span>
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

          <span class="rpt-icon" :class="rowIconClass(row)">
            <TheIcon :icon="rowIcon(row)" :size="15" />
          </span>

          <div class="rpt-main">
            <div class="rpt-line">
              <span class="rpt-name" :title="rowTitle(row)">{{ rowDisplayName(row) }}</span>

              <template v-if="row.kind === 'round'">
                <span v-if="row.summary.failed" class="rpt-badge tone-danger">
                  {{ row.summary.failed }} 失败
                </span>
              </template>
              <template v-else>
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
                <span v-if="row.summary?.failed" class="rpt-badge tone-danger">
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
              <span
                  v-for="label in row.summary.branchLabels"
                  :key="label"
                  class="rpt-mini-chip"
                  :class="`tone-${branchLabelTone(label)}`"
              >{{ label }}</span>
              <span v-if="row.treeRange && !onlyFailed">· 序号 {{ row.treeRange }}</span>
            </div>
            <div
                v-else-if="rowSubText(row)"
                class="rpt-sub"
                :class="{ 'is-danger': isFailedRow(row) }"
                :title="rowSubText(row)"
            >{{ rowSubText(row) }}</div>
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
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { NButton, NButtonGroup, NInput, NSpin } from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import { getStepTypeIcon, getStepTypeIconClass } from '@/views/autotest/steps/utils/stepIcons'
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
  isStepFailed,
  summarizeNodes,
} from '@/views/autotest/utils/reportDetailTree'

defineOptions({ name: 'ReportStepTree' })

const props = defineProps({
  /** 由 reportDetailTree.buildReportTree 构建的展示树 */
  nodes: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  /** 当前选中步骤的展示节点 key */
  selectedKey: { type: String, default: '' },
  /** 仅看失败：失败分支默认全部展开 */
  onlyFailed: { type: Boolean, default: false },
  /** 报告全量步骤数（search_tree 的 total，裁剪前口径） */
  reportTotal: { type: Number, default: 0 },
  /** 报告全量失败步骤数（报告行 step_fail_count） */
  reportFailed: { type: Number, default: null },
  /** 报告/筛选变化时递增，用于重置展开状态 */
  treeId: { type: [String, Number], default: '' },
})

const emit = defineEmits(['select'])

const keyword = ref('')
const expandedKeys = shallowRef(new Set())
const scrollEl = ref(null)

const filteredNodes = computed(() => filterReportTree(props.nodes, keyword.value))
const rows = computed(() => flattenVisibleRows(filteredNodes.value, expandedKeys.value, !!keyword.value.trim()))
const matchedStepCount = computed(() => rows.value.filter((row) => row.kind === 'step').length)
const visibleStepCount = computed(() => rows.value.filter((row) => row.kind === 'step').length)

/** 报告全量汇总：优先使用后端裁剪前聚合，字段缺失时回落到前端递归汇总 */
const fullSummary = computed(() => {
  const roots = props.nodes || []
  const fallback = roots.some((node) => node.node?.descendant_count != null)
    ? null
    : summarizeNodes(roots)
  const localCount = fallback
    ? fallback.count
    : roots.reduce((total, node) => total + 1 + (node.node?.descendant_count || 0), 0)
  const localFailed = fallback
    ? fallback.failed
    : roots.reduce(
      (total, node) => total + (isStepFailed(node.node) ? 1 : 0) + (node.node?.descendant_failed_count || 0),
      0,
    )
  return {
    count: props.reportTotal > 0 ? props.reportTotal : localCount,
    failed: props.reportFailed != null ? props.reportFailed : localFailed,
    rounds: fallback ? fallback.rounds : countRounds(roots),
  }
})

/** 递归累计全量轮次数（嵌套循环各自 round_count 均为裁剪前口径） */
function countRounds(nodes) {
  return (nodes || []).reduce(
    (total, node) => total + (node.node?.round_count || 0) + countRounds(node.children),
    0,
  )
}

/** 默认展开：容器展开、轮次少于等于 3 轮时展开全部轮次，否则只展开含失败轮次 */
function buildDefaultExpanded(nodes) {
  const next = new Set()
  const walk = (list) => {
    for (const node of list || []) {
      if (node.kind === 'round') {
        const shouldExpand = props.onlyFailed || node.summary?.failed > 0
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
    keyword.value = ''
    expandedKeys.value = buildDefaultExpanded(props.nodes)
    if (props.selectedKey) nextTick(() => revealKey(props.selectedKey, false))
  },
  { immediate: true },
)

function visibleParents(row) {
  return (row.parents || []).slice(0, 10)
}

function isFailedRow(row) {
  if (row.kind === 'round') return row.summary?.failed > 0
  return isStepFailed(row.node)
}

function rowClass(row) {
  return {
    'is-round': row.kind === 'round',
    'is-selected': row.key === props.selectedKey,
    'is-failed': isFailedRow(row),
    'is-loop': row.kind === 'step' && isLoopStep(row.node),
    'is-condition': row.kind === 'step' && isConditionStep(row.node),
    'is-in-round': (row.parents || []).some((parent) => parent.kind === 'round'),
    ...(isConditionStep(row.node) ? { [`tone-${branchTone(row.branch)}`]: true } : {}),
  }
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

function rowSubText(row) {
  if (row.kind !== 'step') return ''
  if (isFailedRow(row) && row.node?.step_exec_except) return row.node.step_exec_except
  if (isConditionStep(row.node)) {
    if (!row.branch) return '所有分支条件均未命中，本步跳过执行'
    return row.branch.desc || ''
  }
  return ''
}

function rowIcon(row) {
  if (row.kind === 'round') return 'gravity-ui:arrows-rotate-right'
  return getStepTypeIcon(backendTypeToLocal(row.node?.step_type))
}

function rowIconClass(row) {
  if (row.kind === 'round') return 'rpt-icon-round'
  return `step-icon ${getStepTypeIconClass(backendTypeToLocal(row.node?.step_type))}`.trim()
}

function branchLabelTone(label) {
  if (label === 'IF') return 'if'
  if (label === 'ELIF') return 'elif'
  if (label === 'ELSE') return 'else'
  return 'unknown'
}

function directRoundCount(row) {
  if (row.node?.round_count != null) return row.node.round_count
  return (row.children || []).filter((child) => child.kind === 'round').length
}

function stateClass(row) {
  if (isFailedRow(row)) return 'is-failed'
  if (row.kind === 'round') return 'is-success'
  const state = row.node?.step_state
  return state === true || state === 1 || state === 'true' || state === '1' ? 'is-success' : 'is-muted'
}

function stateIcon(row) {
  if (isFailedRow(row)) return 'material-symbols:error'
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
.rpt-tree {
  --rpt-tone-if: #18a058;
  --rpt-tone-elif: #b45309;
  --rpt-tone-else: #2080f0;
  --rpt-tone-loop: #5b8def;
  --rpt-tone-round: #7c5cff;
  --rpt-tone-danger: #d03050;
  --rpt-accent: var(--n-color-primary, var(--primary-color, #f4511e));
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  font-size: 13px;
}

:global(html.dark) .rpt-tree {
  --rpt-tone-if: #63e2b7;
  --rpt-tone-elif: #f2c97d;
  --rpt-tone-else: #70c0ff;
  --rpt-tone-loop: #8ab4ff;
  --rpt-tone-round: #b49bff;
  --rpt-tone-danger: #ff8a9b;
}

.rpt-tree-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px 6px;
  flex-shrink: 0;
}

.rpt-search {
  flex: 1;
  min-width: 0;
}

.rpt-tree-summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
  padding: 0 14px 8px;
  font-size: 12px;
  color: var(--n-text-color-2);
  flex-shrink: 0;
}

.rpt-tree-summary .is-muted,
.rpt-tree-summary .is-danger {
  color: var(--n-text-color-3);
}

.rpt-tree-summary .is-danger {
  color: var(--rpt-tone-danger);
}

.rpt-tree-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  padding-bottom: 12px;
}

.rpt-tree-scroll::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.rpt-tree-scroll::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--n-text-color-3) 30%, transparent);
  border-radius: 4px;
}

.rpt-tree-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 48px 16px;
  color: var(--n-text-color-3);
  font-size: 12px;
  text-align: center;
}

.rpt-row {
  display: flex;
  align-items: center;
  gap: 5px;
  min-height: 34px;
  padding: 3px 10px 3px 6px;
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

.rpt-row.is-container {
  background: color-mix(in srgb, var(--n-color-embedded) 70%, transparent);
  font-weight: 600;
}

.rpt-row.is-container:hover {
  background: var(--n-color-embedded);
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
  border-left-color: color-mix(in srgb, var(--n-text-color-3) 45%, transparent);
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

.rpt-row.is-failed {
  background: color-mix(in srgb, var(--rpt-tone-danger) 8%, transparent);
  border-left-color: color-mix(in srgb, var(--rpt-tone-danger) 65%, transparent);
}

.rpt-row.is-failed.is-selected {
  background: color-mix(in srgb, var(--rpt-tone-danger) 14%, transparent);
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
  background: color-mix(in srgb, var(--n-text-color-3) 35%, transparent);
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
  border-radius: 4px;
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
  width: 18px;
  height: 18px;
  flex: 0 0 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.rpt-icon-round {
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
  gap: 6px;
  min-width: 0;
}

.rpt-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  line-height: 1.5;
}

.rpt-row.is-round .rpt-name {
  color: var(--n-text-color);
}

.rpt-sub {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  line-height: 1.45;
  color: var(--n-text-color-3);
  font-weight: 400;
}

.rpt-sub.is-danger {
  color: var(--rpt-tone-danger);
}

.rpt-sub.is-round-sub {
  display: flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}

.rpt-mini-chip {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  height: 16px;
  padding: 0 5px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
  color: var(--n-text-color-3);
  background: color-mix(in srgb, var(--n-text-color-3) 12%, transparent);
}

.rpt-mini-chip.tone-if {
  color: var(--rpt-tone-if);
  background: color-mix(in srgb, var(--rpt-tone-if) 13%, transparent);
}

.rpt-mini-chip.tone-elif {
  color: var(--rpt-tone-elif);
  background: color-mix(in srgb, var(--rpt-tone-elif) 13%, transparent);
}

.rpt-mini-chip.tone-else {
  color: var(--rpt-tone-else);
  background: color-mix(in srgb, var(--rpt-tone-else) 13%, transparent);
}

.rpt-badge {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: 0 6px;
  height: 18px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-size: 10px;
  font-weight: 600;
  line-height: 1;
  letter-spacing: 0.2px;
  white-space: nowrap;
}

.rpt-badge.tone-if {
  color: var(--rpt-tone-if);
  background: color-mix(in srgb, var(--rpt-tone-if) 12%, transparent);
  border-color: color-mix(in srgb, var(--rpt-tone-if) 32%, transparent);
}

.rpt-badge.tone-elif {
  color: var(--rpt-tone-elif);
  background: color-mix(in srgb, var(--rpt-tone-elif) 12%, transparent);
  border-color: color-mix(in srgb, var(--rpt-tone-elif) 32%, transparent);
}

.rpt-badge.tone-else {
  color: var(--rpt-tone-else);
  background: color-mix(in srgb, var(--rpt-tone-else) 12%, transparent);
  border-color: color-mix(in srgb, var(--rpt-tone-else) 32%, transparent);
}

.rpt-badge.tone-unknown,
.rpt-badge.tone-dataset {
  color: var(--n-text-color-3);
  background: color-mix(in srgb, var(--n-text-color-3) 10%, transparent);
  border-color: color-mix(in srgb, var(--n-text-color-3) 24%, transparent);
}

.rpt-badge.tone-danger {
  color: var(--rpt-tone-danger);
  background: color-mix(in srgb, var(--rpt-tone-danger) 12%, transparent);
  border-color: color-mix(in srgb, var(--rpt-tone-danger) 30%, transparent);
}

.rpt-badge.tone-loop {
  color: var(--rpt-tone-loop);
  background: color-mix(in srgb, var(--rpt-tone-loop) 12%, transparent);
  border-color: color-mix(in srgb, var(--rpt-tone-loop) 28%, transparent);
}

.rpt-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  color: var(--n-text-color-3);
  font-size: 12px;
}

.rpt-node-no {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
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
  color: var(--rpt-tone-if);
}

.rpt-state.is-failed {
  color: var(--rpt-tone-danger);
}

.rpt-state.is-muted {
  color: var(--n-text-color-3);
}
</style>
