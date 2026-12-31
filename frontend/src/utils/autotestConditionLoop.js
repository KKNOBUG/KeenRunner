/**
 * 条件分支 / 循环条件的纯编解码工具：供表单控制器、步骤树映射与序列化器共用，保证字段兜底口径一致。
 */
import { DEFAULT_ASSERTION_OPERATION } from '@/constants/autotestAssertionOperation'

export const ELSE_FIXED_DESC = '上述IF/ELIF条件均未命中时执行'
export const MAX_CONDITION_LOOP_TIMEOUT = 300

const isPlainDict = (value) => value != null && typeof value === 'object' && !Array.isArray(value)

/** 规范化 condition_expr / condition_compare / condition_value 三字段，非对象输入回落空条件默认值 */
export function normalizeConditionFields(source) {
  const c = isPlainDict(source) ? source : {}
  return {
    condition_expr: c.condition_expr != null ? String(c.condition_expr) : '',
    condition_compare: c.condition_compare || DEFAULT_ASSERTION_OPERATION,
    condition_value: c.condition_value != null ? String(c.condition_value) : '',
  }
}

/** 按 config.loop_conditions → 扁平 config.condition_* → original.loop_conditions 顺序取原始条件源（无则 null） */
export function resolveLoopConditionSource(config = {}, original = {}) {
  if (isPlainDict(config.loop_conditions)) return config.loop_conditions
  if (config.condition_expr !== undefined || config.condition_compare !== undefined || config.condition_value !== undefined) {
    return {
      condition_expr: config.condition_expr,
      condition_compare: config.condition_compare,
      condition_value: config.condition_value,
    }
  }
  if (isPlainDict(original.loop_conditions)) return original.loop_conditions
  return null
}

/** 序列化提交用：无来源时返回 null，有来源时规范化三字段 */
export function buildLoopConditionsPayload(config = {}, original = {}) {
  const source = resolveLoopConditionSource(config, original)
  return source ? normalizeConditionFields(source) : null
}

/** 条件分支编辑器 hydrate：非 else 分支始终持有条件对象，_key 缺失时由 createKey 补齐 */
export function parseBranchItemsForForm(rawBranches, createKey) {
  return rawBranches.map((b) => {
    const branchType = b.branch_type || 'if'
    return {
      _key: b._key || createKey(),
      branch_type: branchType,
      branch_conditions: branchType !== 'else' ? normalizeConditionFields(b.branch_conditions) : normalizeConditionFields(null),
      branch_desc: branchType === 'else' ? ELSE_FIXED_DESC : (b.branch_desc || ''),
    }
  })
}

/** 条件分支编辑器 emit：非 else 输出规范化条件三字段，else 固定文案且条件置 null */
export function serializeBranchItemsForForm(branchItems) {
  return branchItems.map((b) => ({
    _key: b._key,
    branch_type: b.branch_type,
    branch_desc: b.branch_type === 'else' ? ELSE_FIXED_DESC : (b.branch_desc || ''),
    branch_conditions: b.branch_type !== 'else' ? normalizeConditionFields(b.branch_conditions) : null,
  }))
}

/** 后端分支树 → 前端 config.branch_items（branch_conditions 原值非对象时保持 null，与原树映射口径一致） */
export function mapBackendBranchItems(rawBranches, createKey) {
  return rawBranches.map((b) => ({
    _key: createKey(),
    branch_type: b.branch_type || 'if',
    branch_conditions: b.branch_conditions && typeof b.branch_conditions === 'object'
      ? normalizeConditionFields(b.branch_conditions)
      : null,
    branch_desc: b.branch_desc || '',
  }))
}

/** 单条分支 → 后端序列化对象（不含 branch_children，由序列化器按子步骤挂载） */
export function buildBranchItemForSerialization(branch) {
  return {
    branch_type: branch.branch_type || 'if',
    branch_desc: branch.branch_desc || '',
    branch_conditions: branch.branch_type !== 'else' && branch.branch_conditions
      ? normalizeConditionFields(branch.branch_conditions)
      : null,
  }
}
