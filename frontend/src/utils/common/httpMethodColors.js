/**
 * HTTP 方法标识色：请求步骤、压测接口、调试面板共用同一套，换主题或深浅色时不失配。
 * 以 CSS 变量形式返回，可直接用于 NTag color 与内联 style。
 */
export const HTTP_METHOD_COLORS = {
  GET: 'var(--autotest-tone-info)',
  POST: 'var(--autotest-tone-success)',
  PUT: 'var(--autotest-tone-warning)',
  DELETE: 'var(--autotest-tone-danger)',
  PATCH: 'var(--autotest-tone-unknown)',
}

/** 方法 → 语义色调：与 HTTP_METHOD_COLORS 逐项对应，供 .tone-tag 系徽章取色 */
export const HTTP_METHOD_TONES = {
  GET: 'info',
  POST: 'success',
  PUT: 'warning',
  DELETE: 'danger',
  PATCH: 'unknown',
}
