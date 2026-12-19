<script setup>
import { useI18n } from 'vue-i18n'
/**
 * 测试报告页 = 全部用例的手动/定时执行报告列表（对齐「测试用例 → 历史」）：
 * - 一行 = 一次执行（后端回填 has_multiple_dataset 标识是否多数据源执行）
 * - 不含任务调度（task_code）产生的报告
 * - 多数据源报告 → 左抽屉「执行报告」按批次查同批次列表 → 右抽屉步骤明细
 */
import { computed, h, onMounted, reactive, ref, resolveDirective, withDirectives } from 'vue'
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDrawer,
  NDrawerContent,
  NInput,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpace,
  NSpin,
} from 'naive-ui'
import CommonPage from '@/components/page/CommonPage.vue'
import { numericColumn } from '@/components/table/numericColumn'
import QueryBar from '@/components/query-bar/QueryBar.vue'
import QueryBarItem from '@/components/query-bar/QueryBarItem.vue'
import ReportDetailDrawer from '@/components/autotest/ReportDetailDrawer.vue'
import { apiPermissionKey, formatDateTime, renderIcon } from '@/utils'
import { useUserStore } from '@/store'
import { useApiPermission, useBatchDeleteGuard } from '@/composables'
import api from '@/api'
import { isCaseSuccess } from '@/views/autotest/utils/reportBatchRows'
import { renderToneTag, resultTone } from '@/utils/common/toneTag'

defineOptions({ name: '测试报告' })

/** 界面文案走 i18n：key 见 i18n/messages/{cn,en}.json 的 views.autotest.report / common */
const { t } = useI18n()

const userStore = useUserStore()

const queryItems = ref({})
const vPermission = resolveDirective('permission')
const { hasApiPermission } = useApiPermission()
const { pickDeletableIds } = useBatchDeleteGuard()
const checkedRowKeys = ref([])

/** 批量删除入口按接口权限下发，与行内删除同一归属口径 */
const queryBarProps = computed(() => ({
  addReset: true,
  addSearch: true,
  addCreate: false,
  addDelete: hasApiPermission('post', '/autotest/report/deletes'),
  actionMode: 'split',
}))

/** 批量删除：先剔除无权行，再二次确认后整批硬删(后端同事务级联清理明细) */
async function handleBatchDelete() {
  const ids = [...(checkedRowKeys.value || [])]
  if (!ids.length) {
    window.$message?.warning?.(t('views.autotest.report.select_required'))
    return
  }
  const deletableIds = pickDeletableIds({ ids, rows: reportRows.value || [], keyField: 'report_id', label: '报告' })
  if (!deletableIds.length) {
    window.$message?.warning?.(t('views.autotest.report.none_deletable'))
    return
  }
  await $dialog.confirm({
    title: t('common.text.tip'),
    type: 'warning',
    content: t('views.autotest.report.confirm_delete_batch', { count: deletableIds.length }),
    async confirm() {
      await api.deleteApiReportBatch({ report_ids: deletableIds })
      window.$message?.success?.(t('common.text.delete_success'))
      checkedRowKeys.value = []
      await handleQuery()
    },
  })
}

const getTodayRange = () => {
  const end = new Date()
  end.setHours(23, 59, 59, 999)
  const start = new Date()
  start.setDate(start.getDate() - 2)
  start.setHours(0, 0, 0, 0)
  return [start.getTime(), end.getTime()]
}

const dateRange = ref(getTodayRange())
const formatDateForQuery = (ts) => {
  if (ts == null) return null
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const handleDateRangeChange = (value) => {
  if (value == null) {
    queryItems.value.date_from = null
    queryItems.value.date_to = null
  } else {
    queryItems.value.date_from = formatDateForQuery(value[0])
    queryItems.value.date_to = formatDateForQuery(value[1])
  }
}

const tableLoading = ref(false)
const reportRows = ref([])

const pagination = reactive({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 50, 100],
  itemCount: 0,
  prefix({ itemCount }) {
    return t('common.text.total_items', { count: itemCount })
  },
})

const datasetDrawerVisible = ref(false)
const activeBatchCode = ref(null)
const batchReports = ref([])
const batchLoading = ref(false)
const batchPagination = reactive({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 50, 100],
  itemCount: 0,
  prefix({ itemCount }) {
    return t('common.text.total_items', { count: itemCount })
  },
})
const detailDrawerVisible = ref(false)
const detailReportRow = ref(null)

const reportTypeOptions = [
  { label: t('views.autotest.report.type_debug'), value: t('views.autotest.report.type_debug') },
  { label: t('views.autotest.report.type_sync'), value: t('views.autotest.report.type_sync') },
  { label: t('views.autotest.report.type_async'), value: t('views.autotest.report.type_async') },
  { label: t('views.autotest.report.type_scheduled'), value: t('views.autotest.report.type_scheduled') },
]

const caseStateOptions = [
  { label: t('common.label.success'), value: true },
  { label: t('common.label.failed'), value: false },
]

function dashText(val) {
  if (val == null || String(val).trim() === '') {
    return h('span', { style: { color: 'var(--n-text-color-3)' } }, '-')
  }
  return h('span', String(val))
}

/** 执行结果标签：成功绿 / 失败红 / 部分成功黄（文案优先，兼容后端返回字符串） */
function renderResultTag(state) {
  if (typeof state === 'string' && state !== 'true' && state !== 'false') {
    return renderToneTag(h, resultTone(state), state)
  }
  const ok = state === true || state === 'true'
  return renderToneTag(h, ok ? 'success' : 'error', ok ? t('common.label.success') : t('common.label.failed'))
}

function buildQueryParams() {
  // 排序由后端固定按执行时间倒序, 无需传 order
  const queryParams = {
    ...queryItems.value,
  }
  if (queryParams.case_id === '' || queryParams.case_id === undefined) {
    queryParams.case_id = null
  } else if (queryParams.case_id !== null) {
    queryParams.case_id = Number(queryParams.case_id)
  }
  return queryParams
}

/** 行级查询报告列表（每行自带 后端回填的 has_multiple_dataset 标识） */
async function handleQuery() {
  tableLoading.value = true
  datasetDrawerVisible.value = false
  activeBatchCode.value = null
  batchReports.value = []
  batchPagination.itemCount = 0
  try {
    const res = await api.getApiReportList({
      ...buildQueryParams(),
      page: pagination.page,
      page_size: pagination.pageSize,
    })
    reportRows.value = Array.isArray(res?.data) ? res.data : []
    pagination.itemCount = Number(res?.total) || reportRows.value.length
  } catch (e) {
    window.$message?.error?.(e?.message || e?.data?.message || t('views.autotest.report.history_load_failed'))
    reportRows.value = []
    pagination.itemCount = 0
  } finally {
    tableLoading.value = false
  }
}

function handleSearch() {
  pagination.page = 1
  handleQuery()
}

function handleReset() {
  for (const key of Object.keys(queryItems.value)) {
    queryItems.value[key] = null
  }
  dateRange.value = getTodayRange()
  handleDateRangeChange(dateRange.value)
  pagination.page = 1
  handleQuery()
}

function onPageChange(page) {
  pagination.page = page
  handleQuery()
}

function onPageSizeChange(pageSize) {
  pagination.pageSize = pageSize
  pagination.page = 1
  handleQuery()
}

function openDetailDrawer(reportRow) {
  detailReportRow.value = reportRow
  detailDrawerVisible.value = true
}

/** 多数据源报告 → 按批次标识分页查同批次报告列表（「执行报告」抽屉）；单报告 → 直接看步骤明细 */
async function openBatchDetail(row) {
  if (!row?.has_multiple_dataset) {
    openDetailDrawer(row)
    return
  }
  activeBatchCode.value = row.batch_code
  batchPagination.page = 1
  datasetDrawerVisible.value = true
  detailDrawerVisible.value = false
  detailReportRow.value = null
  await loadBatchReports()
}

/** 行级查询批次报告列表（batch_code 精确匹配，服务端按 case_st_time 升序分页返回） */
async function loadBatchReports() {
  if (!activeBatchCode.value) {
    batchReports.value = []
    batchPagination.itemCount = 0
    return
  }
  batchLoading.value = true
  try {
    const res = await api.getApiReportBatchReports({
      batch_code: activeBatchCode.value,
      page: batchPagination.page,
      page_size: batchPagination.pageSize,
    })
    batchReports.value = Array.isArray(res?.data) ? res.data : []
    batchPagination.itemCount = Number(res?.total) || batchReports.value.length
  } catch (e) {
    window.$message?.error?.(e?.message || e?.data?.message || t('views.autotest.report.report_load_failed'))
    batchReports.value = []
    batchPagination.itemCount = 0
  } finally {
    batchLoading.value = false
  }
}

function onBatchPageChange(page) {
  batchPagination.page = page
  loadBatchReports()
}

function onBatchPageSizeChange(pageSize) {
  batchPagination.pageSize = pageSize
  batchPagination.page = 1
  loadBatchReports()
}

async function deleteReports(reportIds) {
  const ids = (reportIds || []).filter((id) => id != null && id !== '')
  if (!ids.length) {
    window.$message?.warning?.(t('views.autotest.report.no_deletable'))
    return
  }
  await Promise.all(ids.map((report_id) => api.deleteApiReport({ report_id })))
  window.$message?.success?.(t('common.text.delete_success'))
  detailDrawerVisible.value = false
  detailReportRow.value = null
  // handleQuery 会关闭执行报告抽屉并刷新主列表，与删除后状态保持一致
  await handleQuery()
}

function deleteReportRow(reportRow) {
  return deleteReports([reportRow?.report_id])
}

onMounted(() => {
  if (queryItems.value.date_from == null && dateRange.value) {
    handleDateRangeChange(dateRange.value)
  }
  handleQuery()
})

const batchColumns = computed(() => [
  { type: 'selection', fixed: 'left', width: 50 },
  {
    title: t('views.autotest.report.col_seq'),
    key: '_index',
    width: 50,
    align: 'center',
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1,
  },
  {
    title: t('views.autotest.report.col_case_id'),
    key: 'case_id',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.case_id)
    },
  },
  {
    title: t('views.autotest.report.col_case_name'),
    key: 'case_name',
    width: 300,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.case_name)
    },
  },
  {
    title: t('views.autotest.report.col_type'),
    key: 'report_type',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.report_type)
    },
  },
  {
    title: t('views.autotest.report.col_result'),
    key: 'case_state',
    width: 100,
    align: 'center',
    render(row) {
      if (row.case_state === true || row.case_state === 'true' || row.case_state === false || row.case_state === 'false') {
        return renderResultTag(isCaseSuccess(row.case_state))
      }
      return h('span', '-')
    },
  },
  numericColumn({
    title: t('views.autotest.report.col_pass_rate'),
    key: 'step_pass_ratio',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.step_pass_ratio)
    },
  }),
  {
    title: t('views.autotest.report.col_runner'),
    key: 'created_user',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.created_user)
    },
  },
  {
    title: t('views.autotest.report.col_time'),
    key: 'case_st_time',
    width: 180,
    align: 'center',
    render(row) {
      return h('span', row.case_st_time ? formatDateTime(row.case_st_time) : '-')
    },
  },
  numericColumn({
    title: t('views.autotest.report.col_elapsed'),
    key: 'case_elapsed',
    width: 100,
    ellipsis: { tooltip: true },
  }),
  {
    title: t('views.autotest.report.col_dataset'),
    key: 'dataset_name',
    width: 200,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      // 批次代表行: 展示批内数据场景数而非单一场景名
      if (row.has_multiple_dataset) {
        return renderToneTag(h, 'info', t('views.autotest.report.dataset_scenes', { count: row.dataset_count }))
      }
      if (!row.dataset_name) {
        return h('span', { style: { color: 'var(--n-text-color-3)' } }, t('views.autotest.report.no_dataset'))
      }
      return renderToneTag(h, 'info', row.dataset_name)
    },
  },
  {
    title: t('views.autotest.report.col_batch'),
    key: 'batch_code',
    width: 400,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.batch_code)
    },
  },
  {
    title: t('views.autotest.report.col_code'),
    key: 'report_code',
    width: 400,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.report_code)
    },
  },
  {
    title: t('common.label.actions'),
    key: 'actions',
    width: 80,
    align: 'center',
    fixed: 'right',
    render(row) {
      const multi = !!row.has_multiple_dataset
      // 详情/报告入口全员可看，删除按后端行级 can_delete（含角色删除范围）
      const deletable = userStore.canDeleteData(row.created_user, row.can_delete)
      return h(NSpace, { size: 4, justify: 'center' }, [
        h(
          NButton,
          {
            size: 'tiny',
            type: 'info',
            quaternary: true,
            onClick: () => openBatchDetail(row),
          },
          {
            default: () => (multi ? t('views.autotest.report.entity') : t('views.autotest.report.action_detail')),
            icon: renderIcon(
              multi
                ? 'material-symbols:list-alt-outline'
                : 'material-symbols:visibility-outline',
              { size: 16 },
            ),
          },
        ),
        deletable
          ? h(
              NPopconfirm,
              {
                onPositiveClick: () => deleteReportRow(row),
              },
              {
                trigger: () =>
                  withDirectives(
                    h(
                      NButton,
                      { size: 'tiny', type: 'error', quaternary: true },
                      {
                        default: () => t('common.buttons.delete'),
                        icon: renderIcon('material-symbols:delete-outline', { size: 16 }),
                      },
                    ),
                    [[vPermission, apiPermissionKey('delete', '/autotest/report/delete')]],
                  ),
                default: () => h('div', {}, t('views.autotest.report.confirm_delete_one')),
              },
            )
          : null,
      ].filter(Boolean))
    },
  },
])

const datasetColumns = [
  {
    title: t('views.autotest.report.col_seq'),
    key: '_index',
    width: 50,
    align: 'center',
    render: (_, index) => index + 1,
  },
  {
    title: t('views.autotest.report.col_dataset'),
    key: 'dataset_name',
    width: 200,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      if (!row.dataset_name) {
        return h('span', { style: { color: 'var(--n-text-color-3)' } }, t('views.autotest.report.no_dataset'))
      }
      return renderToneTag(h, 'info', row.dataset_name)
    },
  },
  {
    title: t('views.autotest.report.col_result'),
    key: 'case_state',
    width: 100,
    align: 'center',
    render(row) {
      if (
        row.case_state === true ||
        row.case_state === 'true' ||
        row.case_state === false ||
        row.case_state === 'false'
      ) {
        return renderResultTag(isCaseSuccess(row.case_state))
      }
      return h('span', '-')
    },
  },
  numericColumn({
    title: t('views.autotest.report.col_pass_rate'),
    key: 'step_pass_ratio',
    width: 100,
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.step_pass_ratio)
    },
  }),
  {
    title: t('views.autotest.report.col_runner'),
    key: 'created_user',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.created_user)
    },
  },
  {
    title: t('views.autotest.report.col_time'),
    key: 'case_st_time',
    width: 180,
    align: 'center',
    render(row) {
      return h('span', row.case_st_time ? formatDateTime(row.case_st_time) : '-')
    },
  },
  numericColumn({
    title: t('views.autotest.report.col_elapsed'),
    key: 'case_elapsed',
    width: 100,
    ellipsis: { tooltip: true },
  }),
  {
    title: t('views.autotest.report.col_batch'),
    key: 'batch_code',
    width: 400,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.batch_code)
    },
  },
  {
    title: t('views.autotest.report.col_code'),
    key: 'report_code',
    width: 400,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.report_code)
    },
  },
  {
    title: t('common.label.actions'),
    key: 'actions',
    width: 80,
    align: 'center',
    fixed: 'right',
    render(row) {
      // 详情全员可看，删除按后端行级 can_delete（含角色删除范围）
      const deletable = userStore.canDeleteData(row.created_user, row.can_delete)
      return h(NSpace, { size: 4, justify: 'center' }, [
        h(
          NButton,
          {
            size: 'tiny',
            type: 'info',
            quaternary: true,
            onClick: () => openDetailDrawer(row),
          },
          {
            default: () => t('views.autotest.report.action_detail'),
            icon: renderIcon('material-symbols:visibility-outline', { size: 16 }),
          },
        ),
        deletable
          ? h(
              NPopconfirm,
              {
                onPositiveClick: () => deleteReportRow(row),
              },
              {
                trigger: () =>
                  withDirectives(
                    h(
                      NButton,
                      { size: 'tiny', type: 'error', quaternary: true },
                      {
                        default: () => t('common.buttons.delete'),
                        icon: renderIcon('material-symbols:delete-outline', { size: 16 }),
                      },
                    ),
                    [[vPermission, apiPermissionKey('delete', '/autotest/report/delete')]],
                  ),
                default: () => h('div', {}, t('views.autotest.report.confirm_delete_one')),
              },
            )
          : null,
      ].filter(Boolean))
    },
  },
]
</script>

<template>
  <CommonPage show-footer :title="t('views.autotest.report.title')">
    <div flex flex-col gap-30>
      <QueryBar
        v-bind="queryBarProps"
        @search="handleSearch"
        @reset="handleReset"
        @delete="handleBatchDelete"
      >
        <QueryBarItem :label="t('views.autotest.report.label_case_id')">
          <NInput
            v-model:value="queryItems.case_id"
            clearable
            type="text"
            :placeholder="t('views.autotest.report.placeholder_case_id')"
            class="query-input"
            @keypress.enter="handleSearch"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.report.label_case_name')">
          <NInput
            v-model:value="queryItems.case_name"
            clearable
            type="text"
            :placeholder="t('views.autotest.report.placeholder_case_name')"
            class="query-input"
            @keypress.enter="handleSearch"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.report.label_type')">
          <NSelect
            v-model:value="queryItems.report_type"
            :options="reportTypeOptions"
            clearable
            :placeholder="t('views.autotest.report.placeholder_type')"
            class="query-input"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.report.label_result')">
          <NSelect
            v-model:value="queryItems.case_state"
            :options="caseStateOptions"
            clearable
            :placeholder="t('views.autotest.report.placeholder_result')"
            class="query-input"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.report.label_date')" wide>
          <NDatePicker
            v-model:value="dateRange"
            type="daterange"
            clearable
            class="query-input"
            :placeholder="t('views.autotest.report.placeholder_date')"
            @update:value="handleDateRangeChange"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.report.label_runner')">
          <NInput
            v-model:value="queryItems.created_user"
            clearable
            type="text"
            :placeholder="t('views.autotest.report.placeholder_runner')"
            class="query-input"
            @keypress.enter="handleSearch"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.report.label_batch')">
          <NInput
            v-model:value="queryItems.batch_code"
            clearable
            type="text"
            :placeholder="t('views.autotest.report.placeholder_batch')"
            class="query-input"
            @keypress.enter="handleSearch"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.report.label_code')">
          <NInput
            v-model:value="queryItems.report_code"
            clearable
            type="text"
            :placeholder="t('views.autotest.report.placeholder_code')"
            class="query-input"
            @keypress.enter="handleSearch"
          />
        </QueryBarItem>
      </QueryBar>

      <div min-w-0>
        <NDataTable
          v-model:checked-row-keys="checkedRowKeys"
          :loading="tableLoading"
          :columns="batchColumns"
          :data="reportRows"
          :row-key="(r) => r.report_id"
          :scroll-x="2200"
          :single-line="true"
        />
      </div>
    </div>

    <div v-if="pagination.itemCount > 0" class="report-pagination mt-4 flex justify-end">
      <NPagination
        v-model:page="pagination.page"
        v-model:page-size="pagination.pageSize"
        :item-count="pagination.itemCount"
        :page-sizes="pagination.pageSizes"
        show-size-picker
        :prefix="pagination.prefix"
        @update:page="onPageChange"
        @update:page-size="onPageSizeChange"
      />
    </div>

    <NDrawer
      v-model:show="datasetDrawerVisible"
      placement="left"
      :width="'60%'"
      :trap-focus="false"
    >
      <NDrawerContent :title="t('views.autotest.report.drawer_title')" closable :native-scrollbar="false">
        <NSpin :show="batchLoading">
          <NDataTable
            v-if="batchReports.length"
            :columns="datasetColumns"
            :data="batchReports"
            :row-key="(r) => r.report_code || r.report_id"
            :scroll-x="1800"
            :single-line="true"
            size="small"
          />
          <div v-else class="report-empty">{{ t('views.autotest.report.empty_batch') }}</div>
          <div v-if="batchPagination.itemCount > 0" class="report-pagination mt-4 flex justify-end">
            <NPagination
              v-model:page="batchPagination.page"
              v-model:page-size="batchPagination.pageSize"
              :item-count="batchPagination.itemCount"
              :page-sizes="batchPagination.pageSizes"
              show-size-picker
              :prefix="batchPagination.prefix"
              @update:page="onBatchPageChange"
              @update:page-size="onBatchPageSizeChange"
            />
          </div>
        </NSpin>
      </NDrawerContent>
    </NDrawer>

    <ReportDetailDrawer
      v-model:show="detailDrawerVisible"
      :report-row="detailReportRow"
    />
  </CommonPage>
</template>

<style scoped>
.query-input {
  width: 200px;
}

.report-empty {
  padding: 48px var(--kc-space-4);
  text-align: center;
  color: var(--n-text-color-3);
}
</style>
