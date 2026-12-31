/**
 * 调试结果断言表格列统一工厂：消除 HTTP / TCP / Python / Redis 各自内联维护导致的字段名漂移。
 */
import { h } from 'vue'
import { renderToneTag } from './toneTag'

export const DEBUG_ASSERT_SOURCE_LABELS = {
  'Request Json': 'requestJson',
  'Request Text': 'requestText',
  'Request XML': 'requestXml',
  'Request Headers': 'requestHeaders',
  'Request Cookie': 'requestCookie',
  'Request Form-Data': 'requestFormData',
  'Response Json': 'responseJson',
  'Response Text': 'responseText',
  'Response XML': 'responseXml',
  'Response Headers': 'responseHeaders',
  'Response Cookie': 'responseCookie',
  '变量池': '变量池',
}

export const PYTHON_ASSERT_SOURCE_LABELS = {
  '变量池': '变量池',
  session_variables: '变量池',
}

/** 期望值与结果值展示：对象/数组转 JSON 文本，超长由列 ellipsis.tooltip 完整悬浮展示，不硬截断 */
export function formatAssertCellValue(value) {
  if (value === null || value === undefined) return '-'
  return typeof value === 'object' ? JSON.stringify(value) : String(value)
}

/**
 * @param {{ sourceLabels?: Record<string, string>|null }} options sourceLabels 为 null 时直接展示 row.source（Redis 口径）
 */
export function buildDebugAssertResultColumns({ sourceLabels = DEBUG_ASSERT_SOURCE_LABELS } = {}) {
  return [
    { title: '断言名称', key: 'name', width: 120, ellipsis: { tooltip: true } },
    {
      title: '断言对象',
      key: 'source',
      width: 120,
      render: (row) => sourceLabels ? (sourceLabels[row.source] || row.source) : (row.source || '-'),
    },
    { title: '断言路径', key: 'expr', width: 120, ellipsis: { tooltip: true } },
    {
      title: '结果值',
      key: 'actual_value',
      width: 150,
      ellipsis: { tooltip: true },
      render: (row) => formatAssertCellValue(row.actual_value),
    },
    { title: '断言方式', key: 'operation', width: 100 },
    {
      title: '期望值',
      key: 'except_value',
      width: 120,
      ellipsis: { tooltip: true },
      render: (row) => formatAssertCellValue(row.except_value),
    },
    {
      title: '断言结果',
      key: 'success',
      width: 100,
      render: (row) => renderToneTag(h, row.success ? 'success' : 'error', row.success ? 'pass' : 'fail'),
    },
    {
      title: '错误信息',
      key: 'error',
      ellipsis: { tooltip: true },
      render: (row) => row.error || '-',
    },
  ]
}
