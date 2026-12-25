<script setup>
/**
 * 用例执行历史（仅用例页手动/定时执行产生的报告，不含任务调度 task_code）：
 * 1) 用例列表首层为模态框，用例编辑页首层为左抽屉；一行 = 一次执行
 * 2) 多数据源报告 → 按批次标识再查同批次报告列表（左抽屉「执行报告」）
 * 3) 右抽屉 ReportDetailDrawer：步骤执行明细
 */
import { computed, h, reactive, ref, watch } from 'vue'
import {
  NButton,
  NDrawer,
  NDrawerContent,
  NModal,
  NPagination,
  NRadioButton,
  NRadioGroup,
  NTooltip,
} from 'naive-ui'
import ReportDetailDrawer from '@/components/autotest/ReportDetailDrawer.vue'
import SkeletonDataTable from '@/components/table/SkeletonDataTable.vue'
import { formatDateTime, renderIcon } from '@/utils'
import { downloadBlobResponse, handleDownloadError } from '@/utils/common/downloadFile'
import { numericColumn } from '@/components/table/numericColumn'
import { renderToneTag } from '@/utils/common/toneTag'
import api from '@/api'
import { isCaseSuccess } from '@/views/api_automation/utils/reportBatchRows'

const HISTORY_TIP =
  '- 无数据源：执行一次（一个批次标识对应一个报告标识）可以直接查看步骤执行详情\n- 多数据源：执行多次（一个批次标识对应多个报告标识）通过报告查看步骤执行详情'

const HISTORY_TIP_SINGLE =
  '- 当前用例的执行/调试历史（调试仅支持无/单数据源）\n- 点击「详情」可直接查看步骤执行详情'

const props = defineProps({
  show: { type: Boolean, default: false },
  /** 用例列表使用模态框，用例编辑页保留抽屉 */
  modal: { type: Boolean, default: false },
  /** 用例行：需含 case_id */
  caseRow: { type: Object, default: null },
  /**
   * 用例编辑页：不进入「执行报告」多数据源层，批次内始终直接打开报告详情
   * （调试只允许选一条数据源）
   */
  singleDatasetOnly: { type: Boolean, default: false },
})

const emit = defineEmits(['update:show'])

const drawerVisible = computed({
  get: () => props.show,
  set: (v) => emit('update:show', v),
})

const caseId = computed(() => props.caseRow?.case_id ?? null)

const modalStyle = {
  width: '80%',
  marginLeft: '10%',
  marginRight: '10%',
  marginTop: '5vh',
  marginBottom: '5vh',
  boxShadow: 'var(--kc-shadow-pop)',
  borderRadius: 'var(--kc-radius-sm)',
}

const loading = ref(false)
const reportRows = ref([])
const statusFilter = ref('all')
const historyDownloadLoading = ref(false)

const pagination = reactive({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 50, 100],
  itemCount: 0,
  prefix({ itemCount }) {
    return `共 ${itemCount} 条记录`
  },
})

const datasetDrawerVisible = ref(false)
const activeBatchCode = ref(null)
const batchReports = ref([])
const batchLoading = ref(false)
const batchStatusFilter = ref('all')
const batchDownloadLoading = ref(false)
const batchPagination = reactive({
  page: 1,
  pageSize: 10,
  pageSizes: [10, 20, 50, 100],
  itemCount: 0,
  prefix({ itemCount }) {
    return `共 ${itemCount} 条记录`
  },
})
const detailDrawerVisible = ref(false)
const detailReportRow = ref(null)

function dashText(val) {
  if (val == null || String(val).trim() === '') {
    return h('span', { style: { color: 'var(--n-text-color-3)' } }, '-')
  }
  return h('span', String(val))
}

/** 状态选项卡 → 接口 case_state：全部不传，成功 true，失败 false */
function resolveCaseState(value) {
  if (value === 'success') return true
  if (value === 'failed') return false
  return undefined
}

/** 执行历史状态选项卡切换：回到第一页并按状态重新查询 */
function onStatusFilterChange(value) {
  statusFilter.value = value
  pagination.page = 1
  loadHistory()
}

/** 执行报告状态选项卡切换：回到第一页并按状态重新查询 */
function onBatchStatusFilterChange(value) {
  batchStatusFilter.value = value
  batchPagination.page = 1
  loadBatchReports()
}

/** 行级查询报告列表（后端固定排除任务调度报告，每行自带 has_multiple_dataset 标识） */
async function loadHistory() {
  const id = caseId.value
  if (id == null || id === '') {
    reportRows.value = []
    pagination.itemCount = 0
    return
  }
  loading.value = true
  try {
    const res = await api.getApiReportList({
      case_id: Number(id),
      case_state: resolveCaseState(statusFilter.value),
      page: pagination.page,
      page_size: pagination.pageSize,
    })
    reportRows.value = Array.isArray(res?.data) ? res.data : []
    pagination.itemCount = Number(res?.total) || reportRows.value.length
  } catch (e) {
    window.$message?.error?.(e?.message || e?.data?.message || '加载执行历史失败')
    reportRows.value = []
    pagination.itemCount = 0
  } finally {
    loading.value = false
  }
}

watch(
  () => props.show,
  (v) => {
    if (v) {
      datasetDrawerVisible.value = false
      activeBatchCode.value = null
      batchReports.value = []
      batchPagination.page = 1
      batchPagination.itemCount = 0
      detailDrawerVisible.value = false
      detailReportRow.value = null
      pagination.page = 1
      statusFilter.value = 'all'
      batchStatusFilter.value = 'all'
      loadHistory()
    } else {
      datasetDrawerVisible.value = false
      activeBatchCode.value = null
      batchReports.value = []
      batchPagination.page = 1
      batchPagination.itemCount = 0
      detailDrawerVisible.value = false
      detailReportRow.value = null
      reportRows.value = []
      statusFilter.value = 'all'
      batchStatusFilter.value = 'all'
    }
  },
)

function onPageChange(page) {
  pagination.page = page
  loadHistory()
}

function onPageSizeChange(pageSize) {
  pagination.pageSize = pageSize
  pagination.page = 1
  loadHistory()
}

function openDetailDrawer(reportRow) {
  detailReportRow.value = reportRow
  detailDrawerVisible.value = true
}

/** 多数据源报告 → 按批次标识分页查同批次报告列表（左抽屉「执行报告」）；单报告（含步骤页调试场景）→ 直接看步骤明细 */
async function openBatchDetail(row) {
  if (!row?.has_multiple_dataset || props.singleDatasetOnly) {
    openDetailDrawer(row)
    return
  }
  activeBatchCode.value = row.batch_code
  batchPagination.page = 1
  batchStatusFilter.value = 'all'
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
      case_state: resolveCaseState(batchStatusFilter.value),
      page: batchPagination.page,
      page_size: batchPagination.pageSize,
    })
    batchReports.value = Array.isArray(res?.data) ? res.data : []
    batchPagination.itemCount = Number(res?.total) || batchReports.value.length
  } catch (e) {
    window.$message?.error?.(e?.message || e?.data?.message || '加载执行报告失败')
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

/** 下载执行历史：忽略状态选项卡与分页，由后端全量导出 */
async function downloadHistoryReports() {
  const id = caseId.value
  if (id == null || id === '') return
  if (historyDownloadLoading.value) return
  historyDownloadLoading.value = true
  try {
    const res = await api.downloadApiReportList({ case_id: Number(id) })
    await downloadBlobResponse(res, '执行历史.xlsx')
    window.$message?.success?.('下载成功')
  } catch (e) {
    await handleDownloadError(e, '下载报告失败')
  } finally {
    historyDownloadLoading.value = false
  }
}

/** 下载执行报告：忽略状态选项卡与分页，由后端全量导出 */
async function downloadBatchReportFile() {
  if (!activeBatchCode.value || batchDownloadLoading.value) return
  batchDownloadLoading.value = true
  try {
    const res = await api.downloadApiReportBatchReports({ batch_code: activeBatchCode.value })
    await downloadBlobResponse(res, '执行报告.xlsx')
    window.$message?.success?.('下载成功')
  } catch (e) {
    await handleDownloadError(e, '下载报告失败')
  } finally {
    batchDownloadLoading.value = false
  }
}

/** 脚本涉及环境：名称去空白后以顿号连接，无环境展示占位符 */
function renderInvolveEnvs(row) {
  const envs = Array.isArray(row.involve_envs)
    ? row.involve_envs.map((env) => String(env ?? '').trim()).filter(Boolean)
    : []
  if (!envs.length) {
    return h('span', { style: { color: 'var(--n-text-color-3)' } }, '-')
  }
  const text = envs.join('、')
  return h('span', { title: text }, text)
}

/** 执行结果标签：成功绿 / 失败红（与本列表格同一套 tone-tag） */
function renderResultTag(ok) {
  return renderToneTag(h, ok ? 'success' : 'error', ok ? '成功' : '失败')
}

const batchColumns = computed(() => [
  {
    title: '序号',
    key: '_index',
    width: 50,
    align: 'center',
    render: (_, index) => (pagination.page - 1) * pagination.pageSize + index + 1,
  },
  {
    title: '脚本名称',
    key: 'case_name',
    width: 300,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.case_name)
    },
  },
  {
    title: '数据源',
    key: 'dataset_name',
    width: 150,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      // 批次代表行: 展示批内数据场景数而非单一场景名
      if (row.has_multiple_dataset) {
        return renderToneTag(h, 'info', `${row.dataset_count} 个数据场景`)
      }
      if (!row.dataset_name) {
        return h('span', { style: { color: 'var(--n-text-color-3)' } }, '未使用数据源')
      }
      return renderToneTag(h, 'info', row.dataset_name)
    },
  },
  numericColumn({
    title: '通过率',
    key: 'step_pass_ratio',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.step_pass_ratio)
    },
  }),
  {
    title: '执行结果',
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
  {
    title: '执行环境',
    key: 'involve_envs',
    width: 150,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return renderInvolveEnvs(row)
    },
  },
  {
    title: '执行人员',
    key: 'created_user',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.created_user)
    },
  },
  numericColumn({
    title: '执行耗时',
    key: 'case_elapsed',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
  }),
  {
    title: '执行时间',
    key: 'case_st_time',
    width: 180,
    align: 'center',
    render(row) {
      return h('span', row.case_st_time ? formatDateTime(row.case_st_time) : '-')
    },
  },
  {
    title: '批次标识',
    key: 'batch_code',
    width: 400,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.batch_code)
    },
  },
  {
    title: '报告标识',
    key: 'report_code',
    width: 400,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.report_code)
    },
  },
  {
    title: '操作',
    key: 'actions',
    width: 80,
    align: 'center',
    fixed: 'right',
    render(row) {
      const multi = !props.singleDatasetOnly && row.has_multiple_dataset
      return h(
        NButton,
        {
          size: 'tiny',
          type: 'info',
          quaternary: true,
          onClick: () => openBatchDetail(row),
        },
        {
          default: () => (multi ? '报告' : '详情'),
          icon: renderIcon(
            multi
              ? 'material-symbols:list-alt-outline'
              : 'material-symbols:visibility-outline',
            { size: 16 },
          ),
        },
      )
    },
  },
])

const datasetColumns = [
  {
    title: '序号',
    key: '_index',
    width: 50,
    align: 'center',
    render: (_, index) => index + 1,
  },
    {
    title: '脚本名称',
    key: 'case_name',
    width: 300,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.case_name)
    },
  },
  {
    title: '数据源',
    key: 'dataset_name',
    width: 150,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      if (!row.dataset_name) {
        return h('span', { style: { color: 'var(--n-text-color-3)' } }, '未使用数据源')
      }
      return renderToneTag(h, 'info', row.dataset_name)
    },
  },
  numericColumn({
    title: '通过率',
    key: 'step_pass_ratio',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.step_pass_ratio)
    },
  }),
  {
    title: '执行结果',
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
  {
    title: '执行环境',
    key: 'involve_envs',
    width: 150,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return renderInvolveEnvs(row)
    },
  },
  {
    title: '执行人员',
    key: 'created_user',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.created_user)
    },
  },
  numericColumn({
    title: '执行耗时',
    key: 'case_elapsed',
    width: 100,
    align: 'center',
    ellipsis: { tooltip: true },
  }),
  {
    title: '执行时间',
    key: 'case_st_time',
    width: 180,
    align: 'center',
    render(row) {
      return h('span', row.case_st_time ? formatDateTime(row.case_st_time) : '-')
    },
  },
  {
    title: '批次标识',
    key: 'batch_code',
    width: 400,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.batch_code)
    },
  },
  {
    title: '报告标识',
    key: 'report_code',
    width: 400,
    align: 'center',
    ellipsis: { tooltip: true },
    render(row) {
      return dashText(row.report_code)
    },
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
          type: 'info',
          quaternary: true,
          onClick: () => openDetailDrawer(row),
        },
        {
          default: () => '详情',
          icon: renderIcon('material-symbols:visibility-outline', { size: 16 }),
        },
      )
    },
  },
]
</script>

<template>
  <!-- ① 执行历史：一次「执行」一行 -->
  <NModal
    v-if="modal"
    v-model:show="drawerVisible"
    :title="'执行历史'"
    preset="card"
    class="case-history-modal"
    :style="modalStyle"
    @close="drawerVisible = false"
  >
    <template #header-extra>
      <div class="history-header-extra">
        <NTooltip placement="bottom" trigger="hover">
          <template #trigger>
            <span class="history-tip-icon">
              <component :is="renderIcon('material-symbols:help-outline', { size: 18 })" />
            </span>
          </template>
          <div class="history-tip-content">{{ singleDatasetOnly ? HISTORY_TIP_SINGLE : HISTORY_TIP }}</div>
        </NTooltip>
        <NRadioGroup
          :value="statusFilter"
          size="small"
          @update:value="onStatusFilterChange"
        >
          <NRadioButton value="all">全部</NRadioButton>
          <NRadioButton value="success">成功</NRadioButton>
          <NRadioButton value="failed">失败</NRadioButton>
        </NRadioGroup>
        <NButton
          size="small"
          secondary
          type="primary"
          :loading="historyDownloadLoading"
          @click="downloadHistoryReports"
        >
          <template #icon>
            <component :is="renderIcon('material-symbols:download', { size: 16 })" />
          </template>
          下载报告
        </NButton>
      </div>
    </template>
    <div v-if="reportRows.length || loading" class="case-history-table-wrap case-history-modal-table-wrap">
      <SkeletonDataTable
        :loading="loading"
        :columns="batchColumns"
        :data="reportRows"
        :row-key="(r) => r.report_code || r.report_id"
        :scroll-x="2300"
        :single-line="true"
        size="small"
      />
    </div>
    <div v-else class="case-history-empty case-history-modal-empty">暂无执行历史</div>
    <div v-if="pagination.itemCount > 0" class="case-history-pagination case-history-modal-pagination">
      <NPagination
        v-model:page="pagination.page"
        :item-count="pagination.itemCount"
        :page-size="pagination.pageSize"
        :page-sizes="pagination.pageSizes"
        show-size-picker
        :prefix="pagination.prefix"
        @update:page="onPageChange"
        @update:page-size="onPageSizeChange"
      />
    </div>
  </NModal>
  <NDrawer
    v-else
    v-model:show="drawerVisible"
    placement="left"
    width="min(1560px, 96vw)"
    :trap-focus="false"
  >
    <NDrawerContent closable :native-scrollbar="false">
      <template #header>
        <div class="drawer-header-row">
          <div class="drawer-title-row">
            <span class="drawer-title">执行历史</span>
            <NTooltip placement="bottom" trigger="hover">
              <template #trigger>
                <span class="history-tip-icon">
                  <component :is="renderIcon('material-symbols:help-outline', { size: 18 })" />
                </span>
              </template>
              <div class="history-tip-content">{{ singleDatasetOnly ? HISTORY_TIP_SINGLE : HISTORY_TIP }}</div>
            </NTooltip>
          </div>
          <div class="history-header-extra">
            <NRadioGroup
              :value="statusFilter"
              size="small"
              @update:value="onStatusFilterChange"
            >
              <NRadioButton value="all">全部</NRadioButton>
              <NRadioButton value="success">成功</NRadioButton>
              <NRadioButton value="failed">失败</NRadioButton>
            </NRadioGroup>
            <NButton
              size="small"
              secondary
              type="primary"
              :loading="historyDownloadLoading"
              @click="downloadHistoryReports"
            >
              <template #icon>
                <component :is="renderIcon('material-symbols:download', { size: 16 })" />
              </template>
              下载报告
            </NButton>
          </div>
        </div>
      </template>

      <div v-if="reportRows.length || loading" class="case-history-table-wrap">
        <SkeletonDataTable
          :loading="loading"
          :columns="batchColumns"
          :data="reportRows"
          :row-key="(r) => r.report_code || r.report_id"
          :scroll-x="2300"
          :single-line="true"
          size="small"
        />
      </div>
      <div v-else class="case-history-empty">暂无执行历史</div>
      <div v-if="pagination.itemCount > 0" class="case-history-pagination">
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
    </NDrawerContent>
  </NDrawer>

  <!-- ② 执行报告：多数据源报告按批次标识查出的同批次报告列表（步骤页 singleDatasetOnly 时不使用） -->
  <NDrawer
    v-if="!singleDatasetOnly"
    v-model:show="datasetDrawerVisible"
    placement="left"
    width="min(1560px, 96vw)"
    :trap-focus="false"
  >
    <NDrawerContent closable :native-scrollbar="false">
      <template #header>
        <div class="drawer-header-row">
          <span class="drawer-title">执行报告</span>
          <div class="history-header-extra">
            <NRadioGroup
              :value="batchStatusFilter"
              size="small"
              @update:value="onBatchStatusFilterChange"
            >
              <NRadioButton value="all">全部</NRadioButton>
              <NRadioButton value="success">成功</NRadioButton>
              <NRadioButton value="failed">失败</NRadioButton>
            </NRadioGroup>
            <NButton
              size="small"
              secondary
              type="primary"
              :loading="batchDownloadLoading"
              @click="downloadBatchReportFile"
            >
              <template #icon>
                <component :is="renderIcon('material-symbols:download', { size: 16 })" />
              </template>
              下载报告
            </NButton>
          </div>
        </div>
      </template>
      <SkeletonDataTable
        v-if="batchReports.length || batchLoading"
        :loading="batchLoading"
        :columns="datasetColumns"
        :data="batchReports"
        :row-key="(r) => r.report_code || r.report_id"
        :scroll-x="2300"
        :single-line="true"
        size="small"
      />
      <div v-else class="case-history-empty">该次执行暂无报告</div>
      <div v-if="batchPagination.itemCount > 0" class="case-history-pagination">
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
    </NDrawerContent>
  </NDrawer>

  <ReportDetailDrawer
    v-model:show="detailDrawerVisible"
    :report-row="detailReportRow"
  />
</template>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.drawer-title-row {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
}
.drawer-header-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-2);
  width: 100%;
  /* 预留右上角关闭按钮宽度，避免操作区与关闭按钮重叠 */
  padding-right: 28px;
}
:deep(.n-drawer-header__main) {
  flex: 1;
  min-width: 0;
  width: 100%;
}
.drawer-title {
  font-size: var(--kc-fs-lg);
  font-weight: 600;
  line-height: 1.4;
}
.history-tip-icon {
  display: inline-flex;
  align-items: center;
  color: var(--n-text-color-3);
  cursor: help;
}
.history-tip-content {
  white-space: pre;
  line-height: 1.7;
}
.history-header-extra {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
}
.case-history-table-wrap {
  overflow-x: auto;
}
.case-history-modal-table-wrap {
  max-height: calc(100vh - 280px);
  margin-bottom: var(--kc-space-4);
}
.case-history-empty {
  padding: 48px var(--kc-space-4);
  text-align: center;
  color: var(--n-text-color-3);
}
.case-history-modal-empty {
  padding: var(--kc-space-5);
}
.case-history-pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: var(--kc-space-3);
}
.case-history-modal-pagination {
  margin-top: 0;
}
</style>

<style>
.case-history-modal .n-card,
.case-history-modal .n-modal-body-wrapper {
  /* !important：覆盖 Naive 模态框的内联宽高与边距 */
  width: 80% !important;
  margin-left: 10% !important;
  margin-right: 10% !important;
  margin-top: 5vh !important;
  margin-bottom: 5vh !important;
  max-width: none;
  box-shadow: var(--kc-shadow-pop);
  border-radius: var(--kc-radius-sm);
}
.case-history-modal .n-card__content {
  padding: var(--kc-space-4);
}
</style>
