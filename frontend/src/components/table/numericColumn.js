/**
 * 表格数值列：等宽数字 + 右对齐，避免数值增减时列内文字横向跳动。
 *
 * 用法（把列定义整体交给 helper，仍可覆盖任意字段）：
 *   numericColumn({ title: '执行耗时', key: 'elapsed', width: 100 })
 * 仅用于计数、耗时、速率、比例等“可比较的数值”，ID/编号/日期不适用。
 */
export function numericColumn(options = {}) {
  return {
    align: 'right',
    className: 'table-cell--numeric',
    ...options,
  }
}
