/**
 * 数据表格列宽拖拽：为字段列统一开启 Naive 的 `resizable`。
 *
 * 规则：
 * - 序号、勾选、展开、操作列不参与拖拽；
 * - 已显式声明 `resizable` 的列保持原值，便于个别列单独关闭；
 * - 分组表头不拖拽自身，只递归处理子列；
 * - 没有 key 的列跳过（Naive 依赖 key 记录拖拽后的宽度）。
 */

/** 序号 / 操作列常见 key（这些列不参与拖拽） */
const NON_RESIZABLE_KEYS = new Set([
  '__seq',
  '_index',
  'index',
  'seq',
  'actions',
  'action',
])

/** 序号 / 操作列常见标题（兼容中文与英文界面） */
const NON_RESIZABLE_TITLES = new Set([
  '序号',
  '#',
  '操作',
  'index',
  'no',
  'no.',
  'actions',
  'action',
])

/**
 * @param {Record<string, any>} column Naive 列定义
 * @returns {boolean}
 */
function isNonResizableColumn(column) {
  if (column.type) return true
  if (typeof column.key === 'string' && NON_RESIZABLE_KEYS.has(column.key)) return true
  if (typeof column.title === 'string') {
    const title = column.title.trim().toLowerCase()
    if (NON_RESIZABLE_TITLES.has(title)) return true
  }
  return false
}

/**
 * 给数据表格的字段列补上 `resizable: true`，返回新数组，不修改入参。
 * @param {Array<Record<string, any>>} columns Naive 列定义
 * @returns {Array<Record<string, any>>}
 */
export function withResizableColumns(columns) {
  if (!Array.isArray(columns)) return columns
  return columns.map((column) => {
    if (!column || typeof column !== 'object') return column
    if (Array.isArray(column.children) && column.children.length) {
      return { ...column, children: withResizableColumns(column.children) }
    }
    if (column.resizable !== undefined) return column
    if (isNonResizableColumn(column)) return column
    if (!('key' in column)) return column
    return { ...column, resizable: true }
  })
}
