<script setup>
import { useI18n } from 'vue-i18n'
import { computed, h, onMounted, ref, watch } from 'vue'
import {
  NButton,
  NDataTable,
  NDatePicker,
  NDropdown,
  NInput,
  NModal,
  NPagination,
  NPopconfirm,
  NSelect,
  NSpin,
  NTooltip,
} from 'naive-ui'

import CommonPage from '@/components/page/CommonPage.vue'
import QueryBarItem from '@/components/query-bar/QueryBarItem.vue'
import CrudTable from '@/components/table/CrudTable.vue'
import { numericColumn } from '@/components/table/numericColumn'
import { renderToneTag, resultTone } from '@/utils/common/toneTag'
import TextPreviewModal from '@/components/common/TextPreviewModal.vue'
import TaskFormModal from '@/views/task/list/components/TaskFormModal.vue'
import TaskHistoryModal from '@/views/task/list/components/TaskHistoryModal.vue'

import {formatDateTime, formatJsonBrief, renderIcon, resultPayloadOf} from '@/utils'
import { buildScheduleTags } from '@/utils/common/schedule'
import { useApiPermission, useBatchDeleteGuard, useCRUD, useTaskRecordLogModal } from '@/composables'
import { useUserStore } from '@/store'
import api from '@/api'

defineOptions({ name: '任务列表' }) // 与菜单名一致，供 KeepAlive include 匹配

/** 界面文案走 i18n：key 见 i18n/messages/{cn,en}.json 的 views.task.list / common */
const { t } = useI18n()

const TASK_STATUS_MAP = {
  等待执行: '等待执行',
  正在执行: '正在执行',
  成功: '成功',
  失败: '失败',
  部分成功: '部分成功',
}

/** 状态展示文案（后端存中文，展示时按语言取值） */
const TASK_STATUS_I18N = {
  等待执行: 'views.task.list.state_pending',
  正在执行: 'views.task.list.state_running',
  成功: 'common.label.success',
  失败: 'common.label.failed',
  部分成功: 'common.label.partial_success',
}
const taskStatusText = (value) => (TASK_STATUS_I18N[value] ? t(TASK_STATUS_I18N[value]) : value)

const $table = ref(null)
const userStore = useUserStore()
const { pickDeletableIds } = useBatchDeleteGuard()
const {hasApiPermission} = useApiPermission()

const queryItems = ref({})

/** 列表分页元数据（用于序号列） */
const listPaginationMeta = ref({ page: 1, page_size: 10 })
const onPaginationMeta = (meta) => {
  listPaginationMeta.value = meta
}

/** 任务表多选 */
const taskTableCheckedRowKeys = ref([])

/** 新增/编辑任务四步向导 */
const taskFormVisible = ref(false)
const taskFormEditId = ref(null)
const taskFormEditRow = ref(null)

const queryBarProps = {
  addReset: true,
  addSearch: true,
  addCreate: hasApiPermission('post', '/autotest/task/create'),
  addDelete: hasApiPermission('delete', '/autotest/task/delete'),
  actionMode: 'split',
}

async function handleBatchDelete() {
  const ids = taskTableCheckedRowKeys.value || []
  if (!ids.length) {
    window.$message?.warning?.(t('views.task.list.select_required'))
    return
  }
  // 先剔除不在可删范围的任务，避免逐条删除时中途失败
  const deletableIds = pickDeletableIds({
    ids,
    rows: $table.value?.tableData || [],
    keyField: 'task_id',
    label: () => t('views.task.list.entity'),
  })
  if (!deletableIds.length) {
    window.$message?.warning?.(t('views.task.list.none_deletable'))
    return
  }
  await $dialog.confirm({
    title: t('common.text.tip'),
    type: 'warning',
    content: t('common.text.confirm_delete_batch', { count: deletableIds.length }),
    async confirm() {
      await Promise.all(deletableIds.map((task_id) => api.deleteApiTaskList({ task_id })))
      window.$message?.success?.(t('common.text.delete_success'))
      taskTableCheckedRowKeys.value = []
      $table.value?.handleSearch?.()
    },
  })
}

const { handleDelete } = useCRUD({
  name: () => t('views.task.list.entity'),
  doDelete: api.deleteApiTaskList,
  refresh: () => $table.value?.handleSearch(),
})

const projectOptions = ref([])
const projectLoading = ref(false)
const envOptions = ref([])
const envLoading = ref(false)

// 历史：弹窗按批次汇总 → 左侧抽屉脚本报告 → 右侧步骤明细（TaskHistoryModal）
const historyModalVisible = ref(false)
const historyTaskRow = ref(null)

const openHistory = (row) => {
  historyTaskRow.value = row || null
  historyModalVisible.value = true
}

// 日志（执行记录）弹框：数据来源与任务记录页面一致，按 task_id 请求，弹框大小与新增/编辑任务一致
const {
  logModalVisible,
  logTaskName,
  logRecordList,
  logRecordLoading,
  logPage,
  logPageSize,
  logTotal,
  openLog,
  onLogPageChange,
  onLogPageSizeChange,
} = useTaskRecordLogModal()
const logPageSizes = [10, 20, 50, 100]
const logTableScrollX = 2000
const logRecordColumns = [
  { title: t('views.task.list.label_record_id'), key: 'record_id', width: 80, align: 'center', ellipsis: { tooltip: true }, render: (row) => h('span', row.record_id ?? row.id ?? '-') },
  { title: t('views.task.list.label_task_code'), key: 'task_code', width: 150, ellipsis: { tooltip: true } },
  { title: t('views.task.list.label_task_name'), key: 'task_name', width: 150, ellipsis: { tooltip: true } },
  {
    title: t('views.task.list.label_trigger_source'),
    key: 'trigger_type',
    width: 100,
    align: 'center',
    render: (row) => {
      const toneMap = { 手动执行: 'info', 定时执行: 'warning' }
      return renderToneTag(h, toneMap[row.trigger_type] || 'unknown', row.trigger_type || '-')
    },
  },
  { title: t('views.task.list.label_batch_code'), key: 'batch_code', width: 150, ellipsis: { tooltip: true } },
  {
    title: t('views.task.list.label_case_ids'),
    key: 'case_ids',
    width: 150,
    ellipsis: { tooltip: true },
    render: (row) => h('span', { title: Array.isArray(row.case_ids) ? row.case_ids.join(', ') : '' }, Array.isArray(row.case_ids) && row.case_ids.length ? row.case_ids.join(', ') : '-'),
  },
  {
    title: t('views.task.list.label_exec_params'),
    key: 'exec_snapshot',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row) => h('span', { title: row.exec_snapshot ? JSON.stringify(row.exec_snapshot) : '' }, formatJsonBrief(row.exec_snapshot, 40)),
  },
  {
    title: t('views.task.list.label_exec_result'),
    key: 'task_summary',
    width: 200,
    ellipsis: { tooltip: true },
    render: (row) => {
      const payload = resultPayloadOf(row.task_summary)
      return h('span', { title: payload ? JSON.stringify(payload) : '' }, formatJsonBrief(payload, 40))
    },
  },
  {
    title: t('views.task.list.label_exec_state'),
    key: 'celery_status',
    width: 100,
    align: 'center',
    render: (row) => {
      return renderToneTag(h, resultTone(row.celery_status), row.celery_status || '-')
    },
  },
  { title: t('views.task.list.label_error_info'), key: 'task_error', width: 180, ellipsis: { tooltip: true }, render: (row) => (row.task_error ? (row.task_error.length > 50 ? row.task_error.slice(0, 50) + '...' : row.task_error) : '-') },
  { title: t('views.task.list.label_schedule_id'), key: 'celery_id', width: 200, ellipsis: { tooltip: true } },
  { title: t('views.task.list.label_start_time'), key: 'celery_start_time', width: 180, align: 'center', render: (row) => h('span', formatDateTime(row.celery_start_time) || '-') },
  { title: t('views.task.list.label_end_time'), key: 'celery_end_time', width: 180, align: 'center', render: (row) => h('span', formatDateTime(row.celery_end_time) || '-') },
  numericColumn({ title: t('views.task.list.label_cost'), key: 'celery_elapsed', width: 80, ellipsis: { tooltip: true } }),
]

// 历史/日志弹窗样式
const taskModalStyle = {
  width: '80%',
  marginLeft: '10%',
  marginRight: '10%',
  marginTop: '5vh',
  marginBottom: '5vh',
  boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
  borderRadius: '8px'
}

const openAdd = () => {
  taskFormEditId.value = null
  taskFormEditRow.value = null
  taskFormVisible.value = true
}

const openEdit = (row) => {
  taskFormEditId.value = row?.task_id ?? null
  taskFormEditRow.value = row || null
  taskFormVisible.value = true
}

/** 立即执行任务（下发 Celery，不改变调度启停状态） */
async function handleRunTask(row) {
  const taskId = row?.task_id
  if (taskId == null) {
    window.$message?.warning?.(t('views.task.list.missing_task_id'))
    return
  }
  try {
    const res = await api.runApiTask({ task_id: taskId })
    window.$message?.success?.(res?.message || t('views.task.list.dispatch_ok'))
    $table.value?.handleSearch?.()
  } catch (_) {
    /* 错误由 http 拦截器提示 */
  }
}

/** 启动调度（task_enabled=true） */
async function handleStartTask(row) {
  const taskId = row?.task_id
  if (taskId == null) {
    window.$message?.warning?.(t('views.task.list.missing_task_id'))
    return
  }
  try {
    const res = await api.startApiTask({ task_id: taskId })
    window.$message?.success?.(res?.message || t('views.task.list.started'))
    $table.value?.handleSearch?.()
  } catch (_) {
    /* 错误由 http 拦截器提示 */
  }
}

/** 复制任务（完全复刻配置，重置执行痕迹并停用调度） */
async function handleCopyTask(row) {
  const taskId = row?.task_id
  if (taskId == null) {
    window.$message?.warning?.(t('views.task.list.missing_task_id'))
    return
  }
  try {
    const res = await api.copyApiTask({ task_id: taskId })
    window.$message?.success?.(res?.message || t('views.task.list.copy_ok'))
    $table.value?.handleSearch?.()
  } catch (_) {
    /* 错误由 http 拦截器提示 */
  }
}

/** 停止调度（task_enabled=false） */
async function handleStopTask(row) {
  const taskId = row?.task_id
  if (taskId == null) {
    window.$message?.warning?.(t('views.task.list.missing_task_id'))
    return
  }
  try {
    const res = await api.stopApiTask({ task_id: taskId })
    window.$message?.success?.(res?.message || t('views.task.list.stopped'))
    $table.value?.handleSearch?.()
  } catch (_) {
    /* 错误由 http 拦截器提示 */
  }
}

const onTaskFormSuccess = () => {
  $table.value?.handleSearch?.()
}

const loadProjects = async () => {
  try {
    projectLoading.value = true
    const res = await api.getProjectList({
      page: 1,
      page_size: 1000,
      state: 0
    })
    if (res?.data) {
      projectOptions.value = res.data.map(item => ({
        label: item.project_name,
        value: item.project_id
      }))
    }
  } catch (error) {
    console.error(t('views.task.list.project_load_failed'), error)
  } finally {
    projectLoading.value = false
  }
}

/** 执行环境下拉：与环境配置弹框同源(listEnvNames)，value 为环境绑定ID、label 为环境名称；有应用时仅该应用下已配置的环境 */
const loadEnvOptions = async (projectId = null) => {
  try {
    envLoading.value = true
    // { project_id: { app|file|database|redis: [{ env_id, env_name }] } }：类型键摊平，按环境名称去重（同名取首个绑定ID）
    const res = await api.listEnvNames({ project_id: projectId != null ? [Number(projectId)] : [] })
    const byProject = res?.data || {}
    const seenNames = new Set()
    const options = []
    Object.values(byProject).forEach((byType) => {
      if (!byType || typeof byType !== 'object') return
      Object.values(byType).forEach((arr) => {
        if (!Array.isArray(arr)) return
        arr.forEach((bind) => {
          const envId = Number(bind?.env_id)
          const envName = bind?.env_name == null ? '' : String(bind.env_name).trim()
          if (!Number.isFinite(envId) || envId <= 0 || !envName || seenNames.has(envName)) return
          seenNames.add(envName)
          options.push({ label: envName, value: envId })
        })
      })
    })
    envOptions.value = options.sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'))
    // 当前选中环境不在新选项中时清空
    const cur = queryItems.value.env_id
    if (cur != null && !envOptions.value.some((o) => o.value === cur)) {
      queryItems.value.env_id = null
    }
  } catch (error) {
    console.error('加载环境列表失败:', error)
    envOptions.value = []
  } finally {
    envLoading.value = false
  }
}

// 执行时间范围（按 last_execute_time 筛选）
const dateRange = ref(null)
const formatDateForQuery = (ts) => {
  if (ts == null) return null
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
const handleDateRangeChange = (value) => {
  if (value == null) {
    queryItems.value.execute_time_start = null
    queryItems.value.execute_time_end = null
  } else {
    queryItems.value.execute_time_start = formatDateForQuery(value[0])
    queryItems.value.execute_time_end = formatDateForQuery(value[1])
  }
}

watch(
    () => queryItems.value.task_project,
    (projectId) => {
      loadEnvOptions(projectId ?? null)
    }
)

watch(
    () => [queryItems.value.execute_time_start, queryItems.value.execute_time_end],
    ([start, end]) => {
      if (start == null && end == null) dateRange.value = null
    }
)

/** 定时配置明细查看弹框（共用 TextPreviewModal） */
const previewShow = ref(false)
const previewContent = ref('')

const openScheduleModal = (row) => {
  if (!row.task_periodic_expr && !row.task_schedule_expr) {
    window.$message?.warning?.(t('views.task.list.no_schedule'))
    return
  }
  // 直接将时效与定时表达式两字段组成对象展示 JSON
  previewContent.value = JSON.stringify(
    { task_periodic_expr: row.task_periodic_expr, task_schedule_expr: row.task_schedule_expr },
    null,
    2,
  )
  previewShow.value = true
}

/** 定时配置单元格：标签流展示（周期=信息色/数值=橙色，对齐需求截图），点击弹框查看明细 */
function renderScheduleCell(row) {
  const tags = buildScheduleTags(row.task_periodic_expr, row.task_schedule_expr)
  if (!tags.length) return h('span', '-')
  return h(
    'div',
    {
      class: 'schedule-cell-tags',
      title: t('views.task.list.view_schedule'),
      onClick: () => openScheduleModal(row),
    },
    tags.flatMap((tag) => [
      renderToneTag(h, tag.kind === 'cycle' ? 'info' : tag.kind === 'value' ? 'warning' : 'unknown', tag.label),
      ' ',
    ]),
  )
}

/** 任务级涉及环境紧凑展示：首个环境 + N，悬停展示全部 */
function renderTaskInvolveEnvs(row) {
  const envs = Array.isArray(row.task_involve_envs) ? row.task_involve_envs.filter((e) => e) : []
  if (!envs.length) return h('span', '-')
  const trigger = h(
    'div',
    {
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--kc-space-1)',
        maxWidth: '100%',
        minHeight: '22px',
      },
    },
    [
      renderToneTag(h, 'info', envs[0]),
      envs.length > 1 ? h('span', null, `+${envs.length - 1}`) : null,
    ].filter(Boolean),
  )
  if (envs.length === 1) return trigger
  return h(NTooltip, { placement: 'top', trigger: 'hover', showArrow: true }, {
    trigger: () => trigger,
    default: () =>
      h(
        'div',
        { style: { display: 'flex', flexWrap: 'wrap', gap: '2px' } },
        envs.map((env) =>
          renderToneTag(h, 'info', env),
        ),
      ),
  })
}

const columns = computed(() => {
  const { page, page_size } = listPaginationMeta.value
  const seqBase = (page - 1) * page_size
  return [
  { type: 'selection', fixed: 'left', width: 50 },
  {
    title: t('common.label.seq'),
    key: '__seq',
    width: 50,
    align: 'center',
    fixed: 'left',
    render(_row, rowIndex) {
      return seqBase + rowIndex + 1
    },
  },
  {
    title: t('views.task.list.label_task_name'),
    key: 'task_name',
    width: 200,
    align: 'center',
    ellipsis: {tooltip: true},
    // 任务名称超链接：点击直接进入编辑（对齐测试用例页面样式）
    render(row) {
      const name = row.task_name || ''
      return h(
          'a',
          {
            href: 'javascript:void(0)',
            title: name,
            style: {
              display: 'inline-block',
              maxWidth: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: 'var(--primary-color)',
              textDecoration: 'underline',
              cursor: 'pointer',
            },
            onClick: (e) => {
              e.preventDefault()
              openEdit(row)
            },
          },
          name
      )
    },
  },
  {
    title: t('views.task.list.label_desc'),
    key: 'task_desc',
    width: 300,
    align: 'center',
    ellipsis: {tooltip: true},
    render(row) {
      return h('span', row.task_desc || '-')
    },
  },
  {
    title: t('views.task.list.label_project'),
    key: 'task_project',
    width: 150,
    align: 'center',
    ellipsis: {tooltip: true},
    render(row) {
      const opt = projectOptions.value.find(p => p.value === row.task_project)
      return h('span', opt?.label ?? row.task_project ?? '')
    },
  },
  {
    title: t('views.task.list.label_start_state'),
    key: 'task_enabled',
    width: 100,
    align: 'center',
    render(row) {
      return h('span', {class: row.task_enabled ? 'text-success' : 'text-secondary'}, row.task_enabled ? '已启动' : '未启动')
    },
  },
  {
    title: t('views.task.list.label_schedule'),
    key: 'task_schedule_expr',
    width: 400,
    align: 'center',
    render(row) {
      return renderScheduleCell(row)
    },
  },
  {
    title: t('views.task.list.label_case_count'),
    key: 'task_case_ids',
    width: 100,
    align: 'center',
    render(row) {
      const ids = row.task_case_ids
      const count = Array.isArray(ids) ? ids.length : 0
      return h('span', `${count}`)
    },
  },
  {
    title: t('views.task.list.label_last_exec_result'),
    key: 'last_execute_state',
    width: 100,
    align: 'center',
    render(row) {
      const v = row.last_execute_state
      if (v == null || v === '') return h('span', '-')
      const raw = TASK_STATUS_MAP[v] || v
      // 色调按原始值判定（颜色不随语言变），文案随语言切换
      return renderToneTag(h, resultTone(raw), taskStatusText(raw))
    },
  },
   {
    title: t('views.task.list.label_env'),
    key: 'task_involve_envs',
    width: 120,
    align: 'center',
    render(row) {
      return renderTaskInvolveEnvs(row)
    },
  },
    {
      title: t('views.task.list.label_last_exec_time'),
      key: 'last_execute_time',
      width: 180,
      align: 'center',
      render(row) {
        const val = row.last_execute_time
        if (val == null || val === '') return h('span', '-')
        const formatted = formatDateTime(val)
        return h('span', formatted || '-')
      },
    },
  {
    title: t('views.task.list.label_last_exec_user'),
    key: 'last_execute_user',
    width: 150,
    align: 'center',
    ellipsis: {tooltip: true},
    render(row) {
      return h('span', row.last_execute_user || '-')
    },
  },
  {
    title: t('common.label.updated_by'),
    key: 'updated_user',
    width: 150,
    align: 'center',
    ellipsis: {tooltip: true},
    render(row) {
      return h('span', row.updated_user || '-')
    },
  },
  {
    title: t('common.label.updated_time'),
    key: 'updated_time',
    width: 180,
    align: 'center',
    render(row) {
      return h('span', formatDateTime(row.updated_time) || '-')
    },
  },
  {
    title: t('common.label.created_by'),
    key: 'created_user',
    width: 150,
    align: 'center',
    ellipsis: {tooltip: true},
    render(row) {
      return h('span', row.created_user || '-')
    },
  },
  {
    title: t('common.label.created_time'),
    key: 'created_time',
    width: 180,
    align: 'center',
    render(row) {
      return h('span', formatDateTime(row.created_time) || '-')
    },
  },
  {
    title: t('common.label.actions'),
    key: 'actions',
    width: 120,
    align: 'center',
    fixed: 'right',
    render(row) {
      // autotest 全员可查看/编辑/执行，删除按后端行级 can_delete（含角色删除范围），各动作另需接口权限
      const canStart = hasApiPermission('post', '/autotest/task/start')
      const canStop = hasApiPermission('post', '/autotest/task/stop')
      const canUpdate = hasApiPermission('post', '/autotest/task/update')
      const canDelete = hasApiPermission('delete', '/autotest/task/delete')
      const canRun = hasApiPermission('post', '/autotest/task/run')
      const canCopy = hasApiPermission('post', '/autotest/task/copy')
      const deletable = canDelete && userStore.canDeleteData(row.created_user, row.can_delete)
      const dropdownOptions = [
        row.task_enabled
          ? canStop && {
              label: '停止',
              key: 'stop',
              icon: renderIcon('material-symbols:stop-circle-outline', {size: 16}),
              onClick: () => handleStopTask(row),
            }
          : canStart && {
              label: '启动',
              key: 'start',
              icon: renderIcon('material-symbols:play-circle-outline', {size: 16}),
              onClick: () => handleStartTask(row),
            },
        canUpdate && {
          label: '编辑',
          key: 'edit',
          icon: renderIcon('material-symbols:edit-outline', {size: 16}),
          onClick: () => openEdit(row),
        },
        canCopy && {
          label: '复制',
          key: 'copy',
          icon: renderIcon('material-symbols:content-copy-outline', {size: 16}),
          onClick: () => handleCopyTask(row),
        },
        {
          label: '日志',
          key: 'log',
          icon: renderIcon('material-symbols:description-outline', {size: 16}),
          onClick: () => openLog(row),
        },
        {
          label: '历史',
          key: 'history',
          icon: renderIcon('material-symbols:history', {size: 16}),
          onClick: () => openHistory(row),
        },
      ].filter(Boolean)
      // 删除：NPopconfirm（对齐用户管理 / 测试用例），独立按钮触发，不放在「更多」内
      const actions = [
        canRun
          ? h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: 'primary',
                onClick: () => handleRunTask(row),
              },
              {
                default: () => '执行',
                icon: renderIcon('material-symbols:play-arrow', {size: 16}),
              },
          )
          : null,
        deletable
          ? h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete({task_id: row.task_id}),
                onNegativeClick: () => {},
              },
              {
                trigger: () =>
                    h(
                        NButton,
                        {
                          size: 'tiny',
                          quaternary: true,
                          type: 'error',
                        },
                        {
                          default: () => '删除',
                          icon: renderIcon('material-symbols:delete-outline', {size: 16}),
                        },
                    ),
                default: () => h('div', {}, '确定删除该任务吗?'),
              },
          )
          : null,
        h(
            NDropdown,
            {
              trigger: 'click',
              options: dropdownOptions.map((opt) => ({label: opt.label, key: opt.key, icon: opt.icon})),
              onSelect: (key) => dropdownOptions.find((o) => o.key === key)?.onClick?.(),
            },
            {
              default: () =>
                  h(
                      NButton,
                      {
                        size: 'tiny',
                        quaternary: true,
                        type: 'default',
                      },
                      {
                        default: () => '更多',
                        icon: renderIcon('material-symbols:more-horiz', {size: 16}),
                      },
                  ),
            },
        ),
      ].filter(Boolean)
      return actions
    },
  },
]
})

onMounted(() => {
  loadProjects()
  loadEnvOptions(null)
})
</script>

<template>
  <CommonPage show-footer :title="t('views.task.list.title')">
    <CrudTable
        ref="$table"
        v-model:query-items="queryItems"
        v-model:checked-row-keys="taskTableCheckedRowKeys"
        :query-bar-props="queryBarProps"
        :remote="true"
        :is-pagination="true"
        :columns="columns"
        :get-data="api.getApiTaskList"
        row-key="task_id"
        :scroll-x="2360"
        :single-line="true"
        @query-bar-create="openAdd"
        @query-bar-delete="handleBatchDelete"
        @pagination-meta="onPaginationMeta"
    >
      <template #queryBar>
        <QueryBarItem :label="t('views.task.list.label_task_name') + '：'">
          <NInput
              v-model:value="queryItems.task_name"
              clearable
              :placeholder="t('views.task.list.placeholder_task_name')"
              class="query-input"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.task.list.label_project') + '：'">
          <NSelect
              v-model:value="queryItems.task_project"
              :options="projectOptions"
              :loading="projectLoading"
              clearable
              filterable
              :placeholder="t('views.task.list.placeholder_project')"
              class="query-input"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.task.list.label_maintainer') + '：'">
          <NInput
              v-model:value="queryItems.updated_user"
              clearable
              :placeholder="t('views.task.list.placeholder_maintainer')"
              class="query-input"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.task.list.label_exec_time') + '：'" wide>
          <NDatePicker
              v-model:value="dateRange"
              type="daterange"
              clearable
              class="query-input query-date-range"
              :start-placeholder="t('common.label.start_time')"
              :end-placeholder="t('common.label.end_time')"
              @update:value="handleDateRangeChange"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.task.list.label_env') + '：'">
          <NSelect
              v-model:value="queryItems.env_id"
              :options="envOptions"
              :loading="envLoading"
              clearable
              filterable
              :placeholder="t('views.task.list.placeholder_env')"
              class="query-input"
          />
        </QueryBarItem>
      </template>
    </CrudTable>

    <TaskFormModal
        v-model:show="taskFormVisible"
        :task-id="taskFormEditId"
        :task-row="taskFormEditRow"
        :project-options="projectOptions"
        :project-loading="projectLoading"
        @success="onTaskFormSuccess"
    />

    <TaskHistoryModal
        v-model:show="historyModalVisible"
        :task-row="historyTaskRow"
    />

    <NModal
        v-model:show="logModalVisible"
        :title="logTaskName ? `执行日志（${logTaskName}）` : '执行日志'"
        preset="card"
        class="task-modal log-modal"
        :style="taskModalStyle"
        @close="logModalVisible = false"
    >
      <NSpin :show="logRecordLoading">
        <div v-if="logRecordList.length" class="log-modal-table-wrap">
          <NDataTable
              :columns="logRecordColumns"
              :data="logRecordList"
              :row-key="r => r.id || r.record_id"
              size="small"
              :bordered="false"
              :scroll-x="logTableScrollX"
          />
        </div>
        <div v-else class="log-modal-empty">暂无执行记录</div>
        <div v-if="logTotal > 0" class="log-modal-pagination">
          <NPagination
              v-model:page="logPage"
              v-model:page-size="logPageSize"
              :page-sizes="logPageSizes"
              :item-count="logTotal"
              show-size-picker
              :prefix="() => `共 ${logTotal} 条`"
              @update:page="onLogPageChange"
              @update:page-size="onLogPageSizeChange"
          />
        </div>
      </NSpin>
    </NModal>

    <!-- 定时配置明细弹框：时效+定时表达式两字段对象 JSON，共用 TextPreviewModal（monaco 只读 + 复制） -->
    <TextPreviewModal
        v-model:show="previewShow"
        title="定时配置明细"
        :content="previewContent"
        lang="json"
        width="min(560px, 92vw)"
    />
  </CommonPage>
</template>

<style scoped>
/* 本文件 !important：Naive 弹窗卡片与表格带内联宽度，需强压才能撑满 70% 宽 */
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.query-input {
  width: 200px;
}

.query-date-range {
  width: 280px;
}

/* 弹窗卡片：居中，左右各 15% 留白（70% 宽度） */
.task-modal :deep(.n-card),
.task-modal :deep(.n-modal-body-wrapper) {
  /* !important：覆盖 Naive/第三方组件的内联样式，普通特异性压不住 */
  /* !important：Naive 的 .n-card/.n-modal-body-wrapper 带内联 width，普通选择器压不下去 */
  width: 80% !important;
  margin-left: 10% !important;
  margin-right: 10% !important;
  margin-top: 5vh !important;
  margin-bottom: 5vh !important;
  max-width: none;
  box-shadow: var(--kc-shadow-pop);
  border-radius: var(--kc-radius-sm);
}

.task-modal :deep(.n-card__content) {
  padding: var(--kc-space-4);
}

/* 执行日志弹框：表格横向滚动 + 分页 */
.log-modal-table-wrap {
  overflow-x: auto;
  max-height: calc(100vh - 280px);
  margin-bottom: var(--kc-space-4);
}
.log-modal-empty {
  color: var(--n-text-color-3);
  text-align: center;
  padding: var(--kc-space-5);
}
.log-modal-pagination {
  display: flex;
  justify-content: flex-end;
}

/* 定时配置单元格：标签流布局(标签间以一个空格分隔)，整格可点击查看明细 */
.schedule-cell-tags {
  text-align: center;
  cursor: pointer;
  line-height: 2;
}
</style>
