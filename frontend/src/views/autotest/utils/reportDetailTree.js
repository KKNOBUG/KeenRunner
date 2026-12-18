/**
 * 执行报告明细树展示模型。
 *
 * 后端 /autotest/detail/search_tree 已按执行时间线还原父子层级；这里只做展示层整理：
 * - 循环结构下按 loop_cycles 把直接子步骤切成「第 N 轮」分组，避免 100+ 行平铺；
 * - 条件分支读取后端返回的 branch_items 命中快照（IF / ELIF / ELSE），并向下继承分支上下文；
 * - 轮次/容器统计优先使用后端裁剪前汇总，前端仅在字段缺失时兜底计算。
 */

const LOOP_STEP_TYPE = '循环结构'
const CONDITION_STEP_TYPE = '条件分支'
const STRUCTURAL_STEP_TYPES = new Set(['循环结构', '条件分支', '引用公共脚本', '引用公共接口'])

const BRANCH_LABELS = { if: 'IF', elif: 'ELIF', else: 'ELSE' }

/** 是否循环结构步骤 */
export function isLoopStep(node) {
  return node?.step_type === LOOP_STEP_TYPE
}

/** 是否条件分支步骤 */
export function isConditionStep(node) {
  return node?.step_type === CONDITION_STEP_TYPE
}

/** 明细状态兼容 true/false、1/0 与字符串快照 */
export function isStepFailed(node) {
  const state = node?.step_state
  return state === false || state === 0 || state === 'false' || state === '0'
}

/** 明细耗时展示为两位小数秒 */
function formatElapsed(value) {
  const seconds = Number.parseFloat(value)
  return Number.isFinite(seconds) ? seconds.toFixed(2) : '-'
}

/** 明细耗时展示文案：带上秒单位，非法值直接展示占位符 */
export function formatElapsedText(value) {
  const text = formatElapsed(value)
  return text === '-' ? '-' : `${text}s`
}

/** 条件分支类型展示文案；类型未识别时退回分支序号 */
export function branchLabel(branch) {
  if (!branch) return ''
  if (BRANCH_LABELS[branch.type]) return BRANCH_LABELS[branch.type]
  if (branch.index != null) return `分支 #${branch.index + 1}`
  if (branch.matched === false) return '未命中'
  return '分支'
}

/** 条件分支色调：if / elif / else / unknown */
export function branchTone(branch) {
  if (branch?.type === 'if' || branch?.type === 'elif' || branch?.type === 'else') return branch.type
  return 'unknown'
}

/** 命中分支的判断条件文案，用于详情页一行展示 */
export function formatBranchCondition(branch) {
  const condition = branch?.conditions
  if (!condition) return ''
  const expr = condition.condition_expr ?? ''
  const compare = condition.condition_compare ?? ''
  const value = condition.condition_value
  if (value == null || value === '') return `${expr} ${compare}`.trim()
  return `${expr} ${compare} ${value}`.trim()
}

/** 解析命中分支快照：明细表 branch_items 只存本次命中的一条 */
function parseBranchItems(raw) {
  let items = raw
  if (typeof items === 'string') {
    try {
      items = JSON.parse(items)
    } catch {
      return null
    }
  }
  if (Array.isArray(items)) return items[0] || null
  if (items && typeof items === 'object') return items
  return null
}

/** 依据明细行 branch_match 与 branch_items 还原本次命中分支 */
function resolveBranch(node) {
  const index = node?.branch_match
  if (index == null) return null
  const item = parseBranchItems(node?.branch_items)
  return {
    index,
    matched: true,
    type: item?.branch_type || null,
    desc: item?.branch_desc || '',
    conditions: item?.branch_conditions || null,
  }
}

/** 循环直接子步骤按 loop_cycles 连续切组；是否分组由调用方按是否存在轮次标记决定 */
function groupChildrenByCycle(children) {
  const groups = []
  for (const child of children || []) {
    const cycle = child?.loop_cycles
    const last = groups[groups.length - 1]
    if (last && last.cycle === cycle) {
      last.nodes.push(child)
    } else {
      groups.push({ cycle, nodes: [child] })
    }
  }
  return groups
}

/** 汇总一组展示节点的步骤数、失败数、叶子耗时与命中分支 */
export function summarizeNodes(nodes) {
  let count = 0
  let failed = 0
  let elapsed = 0
  let hasElapsed = false
  const branchLabels = new Set()

  const walk = (list) => {
    for (const item of list || []) {
      if (!item) continue
      if (item.kind === 'round') {
        walk(item.children)
        continue
      }
      count += 1
      if (isStepFailed(item.node)) failed += 1
      if (item.branch?.matched) branchLabels.add(branchLabel(item.branch))
      // 容器耗时已包含子步骤，只累计叶子步骤避免重复计时；全部缺失时保持 null 而非 0
      if (!item.children?.length) {
        const seconds = Number.parseFloat(item.node?.step_elapsed)
        if (Number.isFinite(seconds)) {
          elapsed += seconds
          hasElapsed = true
        }
      }
      walk(item.children)
    }
  }

  walk(nodes)
  return {
    count,
    failed,
    elapsed: hasElapsed ? elapsed : null,
    branchLabels: [...branchLabels].filter(Boolean),
  }
}

/** 由后端原始树构建展示树；parents 同时用于缩进导轨与面包屑 */
function buildStepNodes(rawNodes, context) {
  const result = []

  rawNodes.forEach((raw, index) => {
    if (!raw) return
    const key = raw.detail_id != null ? `step-${raw.detail_id}` : `step-${raw.step_id ?? index}-${index}`
    const conditionBranch = isConditionStep(raw) ? resolveBranch(raw) : null
    const branch = isConditionStep(raw) ? conditionBranch : context.branch || null
    const ownTone = isLoopStep(raw) ? 'loop' : isConditionStep(raw) ? branchTone(branch) : 'default'

    const self = {
      kind: 'step',
      key,
      node: raw,
      label: raw.step_name || raw.step_type || '步骤',
      branch,
      failed: isStepFailed(raw),
      isContainer: (raw.children?.length || 0) > 0 || STRUCTURAL_STEP_TYPES.has(raw.step_type),
      parents: context.parents,
      children: [],
      hasChildren: false,
    }

    const childParents = [
      ...context.parents,
      {
        kind: 'step',
        key,
        label: self.label,
        detailId: raw.detail_id,
        stepType: raw.step_type,
        tone: ownTone,
        branch,
      },
    ]

    if (raw.children?.length) {
      if (isLoopStep(raw)) {
        const groups = groupChildrenByCycle(raw.children)
        const hasCycle = groups.some((group) => group.cycle != null)
        const backendRounds = new Map((raw.rounds || []).map((round) => [round.cycle, round]))
        self.children = hasCycle
          ? groups.map((group, groupIndex) => buildRoundNode(group, raw, groupIndex, {
            ...context,
            parents: childParents,
            backendRounds,
          }))
          : buildStepNodes(raw.children, { ...context, parents: childParents })
      } else if (isConditionStep(raw)) {
        self.children = buildStepNodes(raw.children, { ...context, parents: childParents, branch })
      } else {
        self.children = buildStepNodes(raw.children, { ...context, parents: childParents })
      }
    }

    self.hasChildren = self.children.length > 0
    // 后端已在裁剪前算好全量汇总时不再递归；只有历史/旧服务端缺字段才走前端兜底
    self.summary = raw.descendant_count != null
      ? {
        count: raw.descendant_count ?? 0,
        failed: raw.descendant_failed_count ?? 0,
        branchLabels: [],
      }
      : summarizeNodes(self.children)
    result.push(self)
  })

  return result
}

/** 构造一轮循环的展示节点：轮次头 + 该轮子步骤 + 轮次汇总 */
function buildRoundNode(group, loopNode, index, context) {
  const loopIdentity = loopNode.detail_id ?? loopNode.step_id ?? 'loop'
  const key = `round-${loopIdentity}-${group.cycle ?? 'none'}-${index}`
  const label = group.cycle == null ? '未标注轮次' : `第 ${group.cycle} 轮`
  const roundParents = context.parents
  const childParents = [
    ...roundParents,
    { kind: 'round', key, label, cycle: group.cycle, tone: 'round' },
  ]
  const children = buildStepNodes(group.nodes, { ...context, parents: childParents })
  const backendRound = context.backendRounds?.get(group.cycle)
  // 后端轮次摘要按裁剪前全量计算；缺失时回落到前端对当前子树汇总
  const summary = backendRound
    ? {
      count: backendRound.count ?? 0,
      failed: backendRound.failed ?? 0,
      elapsed: backendRound.elapsed ?? null,
      branchLabels: (backendRound.branch_types || [])
        .map((type) => branchLabel({ type }))
        .filter(Boolean),
    }
    : summarizeNodes(children)
  const stepRows = flattenAllStepRows(children)
  const firstNo = stepRows[0]?.node?.tree_node
  const lastNo = stepRows[stepRows.length - 1]?.node?.tree_node
  const treeRange = firstNo && lastNo ? (firstNo === lastNo ? firstNo : `${firstNo}–${lastNo}`) : ''

  return {
    kind: 'round',
    key,
    node: null,
    label,
    branch: null,
    failed: summary.failed > 0,
    isContainer: false,
    parents: roundParents,
    children,
    hasChildren: children.length > 0,
    summary,
    treeRange,
  }
}

/**
 * 构建展示树。
 * @param {Array} rawNodes 后端 search_tree 返回的嵌套树
 * @returns {Array}
 */
export function buildReportTree(rawNodes) {
  const list = Array.isArray(rawNodes) ? rawNodes : []
  return buildStepNodes(list, { parents: [], branch: null })
}

/** 关键词过滤：命中节点保留完整子树，未命中但后代命中的节点作为路径保留 */
export function filterReportTree(nodes, keyword) {
  const keywordText = String(keyword || '').trim().toLowerCase()
  if (!keywordText) return nodes

  const visit = (list) => {
    const kept = []
    for (const item of list || []) {
      const children = item.children?.length ? visit(item.children) : []
      const text = [
        item.node?.step_name,
        item.node?.step_type,
        item.node?.tree_node,
        item.label,
        item.branch ? branchLabel(item.branch) : '',
        item.branch?.desc,
        item.kind === 'round' ? item.summary?.branchLabels?.join(' ') : '',
      ].filter(Boolean).join(' ').toLowerCase()
      const selfMatched = text.includes(keywordText)
      if (!selfMatched && !children.length) continue
      const nextChildren = selfMatched ? item.children : children
      kept.push({
        ...item,
        children: nextChildren,
        hasChildren: (nextChildren?.length || 0) > 0,
      })
    }
    return kept
  }

  return visit(nodes)
}

/** 预序展开为当前可见行；forceExpand 用于搜索时自动展开命中路径 */
export function flattenVisibleRows(nodes, expandedKeys, forceExpand = false) {
  const rows = []
  const walk = (list) => {
    for (const item of list || []) {
      const expandable = (item.children?.length || 0) > 0
      const expanded = expandable && (forceExpand || expandedKeys.has(item.key))
      rows.push({ ...item, expanded })
      if (expanded) walk(item.children)
    }
  }
  walk(nodes)
  return rows
}

/** 收集所有可展开节点 key（展开全部用） */
export function collectExpandableKeys(nodes) {
  const keys = []
  const walk = (list) => {
    for (const item of list || []) {
      if (item.children?.length) {
        keys.push(item.key)
        walk(item.children)
      }
    }
  }
  walk(nodes)
  return keys
}

/** 预序展开全部步骤行（忽略折叠状态），用于上一步/下一步与面包屑定位 */
export function flattenAllStepRows(nodes) {
  const rows = []
  const walk = (list) => {
    for (const item of list || []) {
      if (item.kind === 'step') rows.push(item)
      if (item.children?.length) walk(item.children)
    }
  }
  walk(nodes)
  return rows
}

/** 查找指定 key 的节点及其祖先路径 */
export function findNodePath(nodes, key) {
  const path = []
  const walk = (list) => {
    for (const item of list || []) {
      path.push(item)
      if (item.key === key) return true
      if (item.children?.length && walk(item.children)) return true
      path.pop()
    }
    return false
  }
  return walk(nodes) ? path : []
}

/** 按 detail_id 查找步骤展示节点 */
export function findRowByDetailId(nodes, detailId) {
  if (detailId == null) return null
  const walk = (list) => {
    for (const item of list || []) {
      if (item.kind === 'step' && item.node?.detail_id === detailId) return item
      const found = item.children?.length ? walk(item.children) : null
      if (found) return found
    }
    return null
  }
  return walk(nodes)
}

/** 查找第一个失败步骤（按执行顺序） */
export function findFirstFailedRow(nodes) {
  return flattenAllStepRows(nodes).find((row) => isStepFailed(row.node)) || null
}
