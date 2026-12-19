<script setup>
import { computed, h, ref } from 'vue'
import {
  NButton,
  NDatePicker,
  NInput,
  NModal,
  NSelect,
  NSpin,
  NTabPane,
  NTabs,
} from 'naive-ui'

import CommonPage from '@/components/page/CommonPage.vue'
import QueryBarItem from '@/components/query-bar/QueryBarItem.vue'
import CrudTable from '@/components/table/CrudTable.vue'
import TextPreviewModal from '@/components/common/TextPreviewModal.vue'
import AuditCodePanel from './components/AuditCodePanel.vue'

import api from '@/api'
import { useApiPermission } from '@/composables'
import { copyTextToClipboard, formatDateTime, renderIcon } from '@/utils'
import { renderToneTag } from '@/utils/common/toneTag'

defineOptions({ name: '审计日志' })

const $table = ref(null)
/** 与 CrudTable 分页同步，用于「序号」列跨页连续编号 */
const listPaginationMeta = ref({ page: 1, page_size: 10 })
function onListPaginationMeta(meta) {
  listPaginationMeta.value = meta
}

const checkedRowKeys = ref([])
const { hasApiPermission } = useApiPermission()

const queryBarProps = {
  addReset: true,
  addSearch: true,
  addCreate: false,
  addDelete: hasApiPermission('post', '/base/audit/deletes'),
  actionMode: 'split',
}

async function handleBatchDelete() {
  const ids = checkedRowKeys.value || []
  if (!ids.length) {
    $message.warning('请先勾选要删除的日志')
    return
  }
  await $dialog.confirm({
    title: '提示',
    type: 'warning',
    content: `确定删除选中的 ${ids.length} 条审计日志吗？删除后不可恢复。`,
    async confirm() {
      await api.deleteAuditLogBatch({ audit_ids: ids })
      $message.success('删除成功')
      checkedRowKeys.value = []
      $table.value?.handleSearch?.()
    },
  })
}

const detailVisible = ref(false)
const detailRow = ref(null)

function formatTimestamp(timestamp) {
  const date = new Date(timestamp)
  const pad = (num) => num.toString().padStart(2, '0')
  const year = date.getFullYear()
  const month = pad(date.getMonth() + 1)
  const day = pad(date.getDate())
  const hours = pad(date.getHours())
  const minutes = pad(date.getMinutes())
  const seconds = pad(date.getSeconds())
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

function getStartOfDayTimestamp() {
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return now.getTime()
}

function getEndOfDayTimestamp() {
  const now = new Date()
  now.setHours(23, 59, 59, 999)
  return now.getTime()
}

function makeDefaultQuery() {
  const s = getStartOfDayTimestamp()
  const e = getEndOfDayTimestamp()
  return {
    username: '',
    request_tags: '',
    request_summary: '',
    request_method: undefined,
    request_router: '',
    response_code: '',
    start_time: formatTimestamp(s),
    end_time: formatTimestamp(e),
  }
}

const queryItems = ref(makeDefaultQuery())

/** 与 queryItems 同步，重置 QueryBar 时日期控件一致 */
const datetimeRangeModel = computed({
  get() {
    const st = queryItems.value.start_time
    const et = queryItems.value.end_time
    if (!st || !et) return null
    const t0 = new Date(String(st).replace(' ', 'T')).getTime()
    const t1 = new Date(String(et).replace(' ', 'T')).getTime()
    if (Number.isNaN(t0) || Number.isNaN(t1)) return null
    return [t0, t1]
  },
  set(value) {
    if (value == null) {
      queryItems.value.start_time = null
      queryItems.value.end_time = null
    } else {
      // 日期范围按整天换算：起始日 00:00:00，结束日 23:59:59，避免结束日当天被排除
      const start = new Date(value[0])
      start.setHours(0, 0, 0, 0)
      const end = new Date(value[1])
      end.setHours(23, 59, 59, 0)
      queryItems.value.start_time = formatTimestamp(start.getTime())
      queryItems.value.end_time = formatTimestamp(end.getTime())
    }
  },
})

const methodOptions = [
  { label: 'GET', value: 'GET' },
  { label: 'POST', value: 'POST' },
  { label: 'PUT', value: 'PUT' },
  { label: 'DELETE', value: 'DELETE' },
]

/** 请求状态：根据响应代码判断成功/失败 */
function getRequestStatus(row) {
  const code = String(row.response_code || '')
  if (code === '000000' || code === '200') return { text: '成功', type: 'success' }
  return { text: '失败', type: 'error' }
}

/** 格式化请求/响应参数：支持 JSON、XML、Text；空内容返回空串交由面板显示「无内容」 */
function formatParams(value) {
  if (value == null || value === '') return ''
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  const str = String(value)
  const trimmed = str.trim()
  if (!trimmed) return ''
  // 尝试 JSON 格式化
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed)
      return JSON.stringify(parsed, null, 2)
    } catch {
      return trimmed
    }
  }
  // 尝试 XML 格式化（简单缩进）
  if (trimmed.startsWith('<?xml') || trimmed.startsWith('<')) {
    try {
      return formatXml(trimmed)
    } catch {
      return trimmed
    }
  }
  return trimmed
}

function formatXml(xml) {
  let formatted = ''
  let indent = 0
  const parts = xml.replace(/>\s*</g, '><').split(/(?=<)|(?<=>)/)
  for (const part of parts) {
    if (part.startsWith('</')) indent = Math.max(0, indent - 1)
    formatted += '  '.repeat(indent) + part + (part.endsWith('>') && !part.startsWith('</') ? '\n' : '')
    if (part.startsWith('<') && !part.startsWith('</') && !part.endsWith('/>')) indent++
  }
  return formatted.trim() || xml
}

/** 渲染对象为格式化 JSON 字符串（如请求头）；兼容后端JSONField反序列化为字符串的场景 */
function formatObject(value) {
  if (value == null || value === '') return ''
  if (typeof value === 'object') return JSON.stringify(value, null, 2)
  const str = String(value).trim()
  if (!str) return ''
  if (str.startsWith('{') || str.startsWith('[')) {
    try {
      return JSON.stringify(JSON.parse(str), null, 2)
    } catch {
      return str
    }
  }
  return str
}

/** 识别报文格式用于着色与「查看全部」的语言选择：JSON → XML → 纯文本 */
function detectLang(text) {
  const s = String(text || '').trim()
  if (!s) return 'text'
  if (s.startsWith('{') || s.startsWith('[')) {
    try {
      JSON.parse(s)
      return 'json'
    } catch {
      return 'text'
    }
  }
  return s.startsWith('<') ? 'xml' : 'text'
}

/** 区块展示模型：标题、格式化文本与语言，供 AuditCodePanel 直接展开 */
function buildCodeBlock(label, value, formatter) {
  const text = value == null || value === '' ? '' : formatter(value)
  const blank = !String(text || '').trim()
  return {
    label,
    text: blank ? '' : String(text),
    lang: blank ? 'text' : detectLang(text),
  }
}

const detailTab = ref('request')
const requestPreview = computed(() => ({
  headers: buildCodeBlock('请求头', detailRow.value?.request_header, formatObject),
  body: buildCodeBlock('请求体', detailRow.value?.request_params, formatParams),
}))
const responsePreview = computed(() => ({
  headers: buildCodeBlock('响应头', detailRow.value?.response_header, formatObject),
  body: buildCodeBlock('响应体', detailRow.value?.response_params, formatParams),
}))

/** 摘要标签：与列表「执行状态」一致的成功口径 */
const summaryStatus = computed(() => getRequestStatus(detailRow.value || {}))

const PREVIEW_FIELD_META = {
  request_header: { label: '请求头', key: 'headers', group: 'request' },
  request_params: { label: '请求体', key: 'body', group: 'request' },
  response_header: { label: '响应头', key: 'headers', group: 'response' },
  response_params: { label: '响应体', key: 'body', group: 'response' },
}

const expandVisible = ref(false)
const expandTitle = ref('')
const expandContent = ref('')
const expandLang = ref('text')
const expandHeight = ref('')

/** 单区块全屏查看：复用 TextPreviewModal（monaco 只读 + 复制） */
function expandField(field) {
  const meta = PREVIEW_FIELD_META[field]
  if (!meta) return
  const group = meta.group === 'request' ? requestPreview.value : responsePreview.value
  const block = group[meta.key]
  if (!block?.text) {
    window.$message?.warning?.('暂无内容')
    return
  }
  expandTitle.value = meta.label
  expandContent.value = block.text
  expandLang.value = block.lang === 'text' ? 'plaintext' : block.lang
  // 查看全部弹窗与「详情」窗口保持一致尺寸：取当前详情卡片实际高度
  const detailHeight = document.querySelector('.audit-log-detail-modal')?.getBoundingClientRect?.().height
  expandHeight.value = detailHeight ? `${Math.round(detailHeight)}px` : ''
  expandVisible.value = true
}

const handleCopyBlock = (block) => copyTextToClipboard(block?.text)

const detailLoading = ref(false)

// 列表接口不返回请求/响应头体大字段，打开详情时按需拉取单条完整记录
async function openDetail(row) {
  detailRow.value = row
  detailVisible.value = true
  detailTab.value = 'request'
  detailLoading.value = true
  try {
    const res = await api.getAuditLog({ audit_id: row.audit_id })
    if (res?.data) detailRow.value = res.data
  } catch {
    // 详情拉取失败时保留列表行数据展示
  } finally {
    detailLoading.value = false
  }
}

const columns = computed(() => {
  const { page, page_size } = listPaginationMeta.value
  const seqBase = (page - 1) * page_size
  return [
    { type: 'selection', fixed: 'left', width: 50 },
    {
      title: '序号',
      key: '__seq',
      width: 50,
      align: 'center',
      render(_row, rowIndex) {
        return seqBase + rowIndex + 1
      },
    },
    {
      title: '用户名称',
      key: 'username',
      width: 100,
      align: 'center',
      ellipsis: { tooltip: true },
      render(row) {
        // 用户名称统一蓝色标签
        return renderToneTag(h, 'info', row.username || '-')
      },
    },
    {
      title: '功能模块',
      key: 'request_tags',
      width: 120,
      align: 'center',
      ellipsis: { tooltip: true },
      render(row) {
        // 取消徽章，按普通文本展示
        return h('span', row.request_tags_label || row.request_tags || '-')
      },
    },
    {
      title: '接口概要',
      key: 'request_summary',
      width: 150,
      align: 'center',
      ellipsis: { tooltip: true },
    },
    {
      title: '请求方法',
      key: 'request_method',
      width: 80,
      align: 'center',
      ellipsis: { tooltip: true },
    },
    {
      title: '请求路由',
      key: 'request_router',
      width: 180,
      align: 'center',
      ellipsis: { tooltip: true },
    },
    {
      title: '请求状态',
      key: 'request_status',
      width: 80,
      align: 'center',
      render(row) {
        const { text, type } = getRequestStatus(row)
        return renderToneTag(h, type, text)
      },
    },
    {
      title: '响应代码',
      key: 'response_code',
      width: 80,
      align: 'center',
      ellipsis: { tooltip: true },
    },
    {
      title: '响应信息',
      key: 'response_message',
      width: 150,
      align: 'center',
      ellipsis: { tooltip: true },
    },
    {
      title: '操作',
      key: 'actions',
      width: 80,
      align: 'center',
      fixed: 'right',
      render(row) {
        return h(
            NButton,
            {
              size: 'tiny',
              quaternary: true,
              type: 'info',
              onClick: () => openDetail(row),
            },
            { default: () => '详情', icon: renderIcon('material-symbols:visibility-outline', { size: 16 }) }
        )
      },
    },
  ]
})
</script>

<template>
  <CommonPage>
    <CrudTable
        ref="$table"
        v-model:query-items="queryItems"
        v-model:checked-row-keys="checkedRowKeys"
        :query-bar-props="queryBarProps"
        :is-pagination="true"
        :remote="true"
        :columns="columns"
        :get-data="api.getAuditLogList"
        :single-line="true"
        :scroll-x="1320"
        row-key="audit_id"
        @query-bar-delete="handleBatchDelete"
        @pagination-meta="onListPaginationMeta"
    >
      <template #queryBar>
        <QueryBarItem label="用户名称：">
          <NInput
              v-model:value="queryItems.username"
              clearable
              type="text"
              placeholder="请输入用户名称"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem label="功能模块：">
          <NInput
              v-model:value="queryItems.request_tags"
              clearable
              type="text"
              placeholder="请输入功能模块"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem label="接口概要：">
          <NInput
              v-model:value="queryItems.request_summary"
              clearable
              type="text"
              placeholder="请输入接口概要"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem label="请求方法：">
          <NSelect
              v-model:value="queryItems.request_method"
              :options="methodOptions"
              clearable
              placeholder="请选择请求方法"
          />
        </QueryBarItem>
        <QueryBarItem label="请求路由：">
          <NInput
              v-model:value="queryItems.request_router"
              clearable
              type="text"
              placeholder="请输入请求路由"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem label="响应代码：">
          <NInput
              v-model:value="queryItems.response_code"
              clearable
              type="text"
              placeholder="请输入响应代码"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem label="创建时间：">
          <NDatePicker
              v-model:value="datetimeRangeModel"
              type="daterange"
              clearable
              format="yyyy-MM-dd"
              start-placeholder="起始日期"
              end-placeholder="结束日期"
          />
        </QueryBarItem>
      </template>
    </CrudTable>

    <!-- 详情弹窗：固定尺寸（不随页签内容变化），圆角由全局 .kc-modal-squircle 提供 -->
    <NModal
        v-model:show="detailVisible"
        preset="card"
        title="详情"
        class="audit-log-detail-modal kc-modal-squircle"
        :mask-closable="true"
        transform-origin="center"
        :bordered="false"
        size="medium"
        content-class="overlay-scroll"
    >
      <template v-if="detailRow">
        <NSpin :show="detailLoading">
          <!-- 摘要区固定位置：先看「谁、调了什么、结果如何」，再下钻报文 -->
          <div class="audit-summary">
            <div class="audit-summary-identity">
              <span class="audit-summary-user">{{ detailRow.username || '-' }}</span>
              <span class="tone-tag" :class="`tone-${summaryStatus.type}`">{{ summaryStatus.text }}</span>
              <span
                  v-if="detailRow.request_tags_label || detailRow.request_tags"
                  class="tone-tag tone-info"
              >{{ detailRow.request_tags_label || detailRow.request_tags }}</span>
            </div>
            <dl class="audit-summary-facts">
              <div class="audit-fact">
                <dt>请求方法：</dt>
                <dd>{{ detailRow.request_method || '-' }}</dd>
              </div>
            <div class="audit-fact">
                <dt>响应代码：</dt>
                <dd :class="['audit-fact-code', `is-${summaryStatus.type}`]">{{ detailRow.response_code || '-' }}</dd>
              </div>
              <div class="audit-fact">
                <dt>请求路由：</dt>
                <dd class="audit-fact-path">{{ detailRow.request_router || detailRow.request_summary || '-' }}</dd>
              </div>
              <div class="audit-fact">
                <dt>响应信息：</dt>
                <dd class="audit-fact-message">{{ detailRow.response_message || '-' }}</dd>
              </div>
              <div class="audit-fact">
                <dt>请求时间：</dt>
                <dd>{{ formatDateTime(detailRow.request_time) }}</dd>
              </div>
              <div class="audit-fact">
                <dt>响应时间：</dt>
                <dd>{{ detailRow.response_time || '-' }}</dd>
              </div>
              <div class="audit-fact">
                <dt>请求来源：</dt>
                <dd>{{ detailRow.request_client || '-' }}</dd>
              </div>
              <div class="audit-fact">
                <dt>响应耗时：</dt>
                <dd>{{ detailRow.response_elapsed || '-' }}</dd>
              </div>
            </dl>
          </div>

          <NTabs v-model:value="detailTab" type="line" animated class="audit-detail-tabs">
            <NTabPane name="request" tab="请求信息">
              <div class="audit-params-pair">
                <AuditCodePanel v-bind="requestPreview.headers" @copy="handleCopyBlock(requestPreview.headers)" @expand="expandField('request_header')" />
                <AuditCodePanel v-bind="requestPreview.body" @copy="handleCopyBlock(requestPreview.body)" @expand="expandField('request_params')" />
              </div>
            </NTabPane>
            <NTabPane name="response" tab="响应信息">
              <div class="audit-params-pair">
                <AuditCodePanel v-bind="responsePreview.headers" @copy="handleCopyBlock(responsePreview.headers)" @expand="expandField('response_header')" />
                <AuditCodePanel v-bind="responsePreview.body" @copy="handleCopyBlock(responsePreview.body)" @expand="expandField('response_params')" />
              </div>
            </NTabPane>
          </NTabs>
        </NSpin>
      </template>
    </NModal>

    <!-- 单区块全屏查看：长报文在真实编辑器里看，保留语法高亮与折叠 -->
    <TextPreviewModal
        v-model:show="expandVisible"
        :title="expandTitle"
        :content="expandContent"
        :lang="expandLang"
        width="80%"
        :height="expandHeight"
        fill-height
    />
  </CommonPage>
</template>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 详情窗口宽度/高度统一在此调整 */
:global(.audit-log-detail-modal) {
  /* 窗口宽度：当前 80% 视口宽 */
  width: 75%;
  max-width: calc(100vw - 32px);
  /* 窗口高度：越大窗口越高  */
  --audit-detail-panel-height: 480px;
  /* 内容区最大高度：超出后内容区内部滚动 */
  --audit-detail-content-max-height: calc(100vh - 120px);
}

/* 内容区限高滚动，与「编辑DB配置」一致：超长报文不撑高弹窗，squircle 圆角保持可见 */
.audit-log-detail-modal > :deep(.n-card__content) {
  max-height: var(--audit-detail-content-max-height);
  overflow-y: auto;
}

/* 摘要区：身份行 + 字段网格（宽屏两列四行，窄屏单列），弱化背景，让报文区成为视觉主体 */
.audit-summary {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-2);
  padding: var(--kc-space-3) var(--kc-space-4);
  border: 1px solid var(--n-border-color);
  border-radius: var(--kc-modal-card-radius);
  corner-shape: squircle;
  background: color-mix(in srgb, var(--n-border-color) 14%, transparent);
}

.audit-summary-identity {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  min-width: 0;
}

.audit-summary-user {
  font-size: var(--kc-fs-md);
  font-weight: 600;
  white-space: nowrap;
}

.audit-summary-facts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-2) var(--kc-space-5);
  margin: 0;
}

.audit-fact {
  display: flex;
  align-items: flex-start;
  gap: var(--kc-space-2);
  min-width: 0;
  font-size: var(--kc-fs-xs);
  line-height: 1.6;
}

.audit-fact dt {
  flex: none;
  width: 56px;
  color: var(--n-text-color-3);
  white-space: nowrap;
}

.audit-fact dd {
  margin: 0;
  min-width: 0;
  color: var(--n-text-color-1);
  font-variant-numeric: tabular-nums;
  word-break: break-word;
}

.audit-fact-message {
  color: var(--n-text-color-2);
}

.audit-fact-path {
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  word-break: break-all;
}

.audit-fact-code.is-success {
  color: var(--success-color);
  font-weight: 600;
}

.audit-fact-code.is-error {
  color: var(--error-color);
  font-weight: 600;
}

/* 两页签内容区等高等宽：固定高度 + 双列网格，内容多少不再改变弹窗尺寸 */
.audit-detail-tabs {
  margin-top: var(--kc-space-3);
}

.audit-params-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-3);
  height: var(--audit-detail-panel-height);
}

@media (max-width: 720px) {
  .audit-summary-facts {
    grid-template-columns: minmax(0, 1fr);
  }

  .audit-params-pair {
    grid-template-columns: minmax(0, 1fr);
    height: auto;
  }
}
</style>
