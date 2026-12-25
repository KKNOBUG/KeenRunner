<script setup>
/**
 * 新增/编辑任务 — 三步向导
 * 0 任务与调度信息配置 → 1 脚本与执行次数配置 → 2 环境与数据源信息配置
 */
import { computed, onUnmounted, ref, watch } from 'vue'
import {
  NButton,
  NCard,
  NCollapseTransition,
  NDrawer,
  NDrawerContent,
  NDynamicTags,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NSpace,
  NStep,
  NSteps,
  NTooltip,
} from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import { useUserStore } from '@/store'
import api from '@/api'
import {
  CYCLE_MONTH,
  CYCLE_WEEK,
  PERIODIC_ONLY_ONCE,
  buildSchedulePayload,
  createEmptyScheduleState,
  hasScheduleConfig,
  scheduleStateFromExpr,
} from '@/utils/common/schedule'
import ExecConfigModal from '@/views/api_automation/steps/components/ExecConfigModal.vue'
import { subscribeCaseSaved } from '@/utils/common/caseEditorSync'
import ScheduleConfig from './ScheduleConfig.vue'
import ScriptSelectModal from './ScriptSelectModal.vue'
import SelectedScriptTable from './SelectedScriptTable.vue'

const props = defineProps({
  show: { type: Boolean, default: false },
  /** null=新增；传 task_id 则编辑 */
  taskId: { type: [Number, String], default: null },
  /** 编辑模式的列表行数据：列表接口与详情接口同构序列化，直接初始化免二次查询 */
  taskRow: { type: Object, default: null },
  projectOptions: { type: Array, default: () => [] },
  projectLoading: { type: Boolean, default: false },
})

const emit = defineEmits(['update:show', 'success'])

const userStore = useUserStore()
const modalLoading = ref(false)
const currentStep = ref(0)
const isEdit = computed(() => props.taskId != null && props.taskId !== '')

const STEP_TITLES = ['任务与调度信息配置', '脚本与执行次数配置', '环境与数据源信息配置']
const LAST_STEP = STEP_TITLES.length - 1

const EXEC_MODE_OPTIONS = [
  { label: '并行执行', value: '并行执行' },
  { label: '串行执行', value: '串行执行' },
]
const EXEC_MODE_TIP =
  '并行执行：多个脚本同时执行；串行执行：按照任务中脚本的序号依次执行，前一个脚本完成后才会执行下一个'

const taskForm = ref(createEmptyForm())
const basicCollapsed = ref(false)
const scheduleState = ref(createEmptyScheduleState())
const scheduleOpen = ref(true)

const selectedScripts = ref([]) // row objects
const casesExecuteConfig = ref({})
/** 环境绑定数据缓存（/env/list 原始结构 {应用ID: {节点类型: [{env_id, env_name}]}}）：
 *  “涉及环境”列反显与第三环节环境选项共享，按应用增量补查，避免重复请求 */
const envBindsCache = ref({})
/** 表单会话序号：每次打开抽屉自增，作为第三环节组件 key（会话内增减脚本不重挂载，跨会话重置内存态） */
const formSession = ref(0)
// 任务级数据源开关(AutoTestTaskModel.dataset_enabled 独立字段)：ExecConfigModal 内开关变化时同步
const datasetEnabled = ref(false)
const scriptPickerRef = ref(null)
// 第三环节环境配置实例：提交前调用其暴露的 validateConfigPayload 做行级完整性校验（防静默丢失修改）
const execConfigRef = ref(null)
/** 编辑加载时的原始名称/应用：用于判断唯一性预检是否可跳过 */
let editOriginalName = ''
let editOriginalProject = null

function createEmptyForm() {
  return {
    task_id: null,
    task_code: null,
    task_name: '',
    task_desc: '',
    task_type: '多个用例执行',
    task_project: null,
    task_notify: null,
    task_notifier: [],
    task_kwargs: {},
    task_execute_mode: '并行执行',
    task_case_ids: [],
  }
}

const selectedCaseIds = computed(() =>
  (selectedScripts.value || [])
    .map((r) => Number(r.case_id))
    .filter((id) => Number.isFinite(id) && id > 0),
)

watch(selectedCaseIds, (ids) => {
  // 编辑加载中（modalLoading）配置回填与脚本列表尚未对齐：此时清理会误删已保存的用例配置，导致“涉及环境”列与第三环节环境全部丢失回显
  if (modalLoading.value) return
  const cfg = { ...casesExecuteConfig.value }
  const idSet = new Set(ids.map(String))
  for (const key of Object.keys(cfg)) {
    // 顶层环境模式(env_mode)不属于用例键，清理时必须跳过
    if (key === 'env_mode') continue
    if (!idSet.has(key)) delete cfg[key]
  }
  casesExecuteConfig.value = cfg
})

watch(currentStep, (step) => {
  if (step !== 1) scriptPickerRef.value?.collapse?.()
})

/** 定时设置校验：周期模式恒有默认值；无任何实质配置允许通过，已配置则各必输项齐全 */
function validateSchedule() {
  const st = scheduleState.value
  const hasDays = (st.monthDays || []).length
  const hasWeeks = (st.weeks || []).length
  const times = st.times || []
  const hasTimes = times.some((t) => t)
  if (!hasDays && !hasWeeks && !hasTimes && !st.cycle) return true
  if (st.periodic === PERIODIC_ONLY_ONCE) {
    if (!hasDays) {
      window.$message?.warning?.('请选择触发日期')
      return false
    }
  } else {
    if (!st.cycle) {
      window.$message?.warning?.('请选择周期类型')
      return false
    }
    if (st.cycle === CYCLE_WEEK && !hasWeeks) {
      window.$message?.warning?.('请选择触发星期')
      return false
    }
    if (st.cycle === CYCLE_MONTH && !hasDays) {
      window.$message?.warning?.('请选择触发日期')
      return false
    }
  }
  if (!times.length || times.some((t) => !t) || !buildSchedulePayload(st)) {
    window.$message?.warning?.('请完善定时设置的触发时间')
    return false
  }
  return true
}

async function checkTaskNameUnique() {
  const name = taskForm.value.task_name?.trim()
  const projectId = taskForm.value.task_project
  if (!name || projectId == null) return true
  // 编辑模式：名称与所属应用均未修改时唯一性状态不变，跳过search预检，避免每进入第二环节都发请求
  if (isEdit.value && name === editOriginalName && Number(projectId) === Number(editOriginalProject)) return true
  try {
    const res = await api.getApiTaskList({
      page: 1,
      page_size: 10,
      state: 0,
      task_name: name,
      task_project: projectId,
    })
    const list = Array.isArray(res?.data) ? res.data : []
    const conflict = list.find(
      (t) =>
        t.task_name === name &&
        Number(t.task_project) === Number(projectId) &&
        (!isEdit.value || Number(t.task_id) !== Number(taskForm.value.task_id)),
    )
    if (conflict) {
      window.$message?.warning?.('同一应用下任务名称已存在，请更换名称')
      return false
    }
  } catch (e) {
    console.error('校验任务名称失败', e)
  }
  return true
}

/** 步骤 0：基础信息 + 调度 */
async function validateStep0() {
  if (!taskForm.value.task_name?.trim()) {
    window.$message?.warning?.('请输入任务名称')
    return false
  }
  if (taskForm.value.task_project == null) {
    window.$message?.warning?.('请选择所属应用')
    return false
  }
  if (!(await checkTaskNameUnique())) return false
  return validateSchedule()
}

function validateStep1() {
  if (!selectedCaseIds.value.length) {
    window.$message?.warning?.('请至少添加一个脚本')
    return false
  }
  return true
}

function validateStep2() {
  // 行级完整性校验（环境/配置名/IP端口等缺失时给出具体明细提示）；失败时 handleSubmit 自动跳回第三环节
  if (execConfigRef.value?.validateConfigPayload && !execConfigRef.value.validateConfigPayload({ actionLabel: '保存' })) {
    return false
  }
  // 顶层仅环境模式(env_mode)落库，各用例仅含 execute_count/involve_env_ids/steps_execute_config
  const cfgRoot = casesExecuteConfig.value || {}
  // 全局环境仅前端消费不落库：任一用例已选步骤环境即视为环境配置完备
  const hasCaseEnv = selectedCaseIds.value.some((cid) => {
    const ids = cfgRoot[String(cid)]?.involve_env_ids
    return Array.isArray(ids) && ids.length > 0
  })
  if (!hasCaseEnv) {
    window.$message?.warning?.('请完善环境与数据源配置（步骤环境配置）')
    return false
  }
  for (const cid of selectedCaseIds.value) {
    const cfg = cfgRoot[String(cid)]
    if (!cfg?.steps_execute_config) {
      window.$message?.warning?.('请完善环境与数据源配置（步骤环境配置）')
      return false
    }
  }
  return true
}

async function goNext() {
  if (currentStep.value === 0) {
    if (!(await validateStep0())) return
  } else if (currentStep.value === 1) {
    if (!validateStep1()) return
  }
  if (currentStep.value < LAST_STEP) currentStep.value += 1
}

function goPrev() {
  if (currentStep.value > 0) currentStep.value -= 1
}

function onCasesExecConfigsUpdate(configsMap) {
  if (!configsMap || typeof configsMap !== 'object') return
  
  // configsMap 顶层仅环境模式(env_mode)；全局环境仅前端消费，不回传不落库
  const next = { ...casesExecuteConfig.value }
  
  if (configsMap.env_mode) next.env_mode = configsMap.env_mode
  
  // 处理每个用例的配置
  for (const [key, cfg] of Object.entries(configsMap)) {
    // 跳过顶层字段
    if (key === 'env_mode') continue
    
    const prev = next[key] || {}
    const script = selectedScripts.value.find((r) => Number(r.case_id) === Number(key))
    const executeCount = normalizeExecuteCount(
      script?.execute_count ?? prev.execute_count ?? cfg?.execute_count ?? 1,
    )
    next[key] = {
      ...cfg,
      execute_count: executeCount,
    }
    // 同步用例级涉及环境到已选脚本行，供表格“涉及环境”列展示
    if (script) script.involve_envs = Array.isArray(cfg?.involve_envs) ? cfg.involve_envs : []
  }
  casesExecuteConfig.value = next
}

function normalizeExecuteCount(v) {
  const n = Number(v)
  if (!Number.isFinite(n) || n < 1) return 1
  return Math.min(Math.floor(n), 9999)
}

function onScriptAdd(row) {
  if (!row?.case_id) return
  const id = Number(row.case_id)
  if (selectedScripts.value.some((r) => Number(r.case_id) === id)) return
  selectedScripts.value = [...selectedScripts.value, { ...row, execute_count: 1 }]
}

function onScriptExecuteCountUpdate({ caseId, executeCount }) {
  // 仅更新页面内存中的已选脚本，不调用保存接口；点「确定」才落库
  const next = normalizeExecuteCount(executeCount)
  selectedScripts.value = selectedScripts.value.map((r) =>
    Number(r.case_id) === Number(caseId) ? { ...r, execute_count: next } : r,
  )
}

function removeScript(caseId) {
  selectedScripts.value = selectedScripts.value.filter((r) => Number(r.case_id) !== Number(caseId))
}

function resetState() {
  currentStep.value = 0
  taskForm.value = createEmptyForm()
  basicCollapsed.value = false
  scheduleState.value = createEmptyScheduleState()
  scheduleOpen.value = true
  selectedScripts.value = []
  casesExecuteConfig.value = {}
  envBindsCache.value = {}
  datasetEnabled.value = false
  editOriginalName = ''
  editOriginalProject = null
  scriptPickerRef.value?.collapse?.()
}

/** 编辑回显：按用例级 involve_env_ids 反查环境名称，填充脚本行“涉及环境”列（仅展示，不提交） */
async function fillScriptInvolveEnvs() {
  const idSet = new Set()
  Object.values(casesExecuteConfig.value || {}).forEach((cfg) => {
    if (!cfg || typeof cfg !== 'object') return
    ;(Array.isArray(cfg.involve_env_ids) ? cfg.involve_env_ids : []).forEach((id) => {
      const n = Number(id)
      if (Number.isFinite(n) && n > 0) idSet.add(n)
    })
  })
  if (!idSet.size || !selectedScripts.value.length) return
  const projectIds = [...new Set(selectedScripts.value
    .map((row) => Number(row.case_project?.project_id ?? row.project_id))
    .filter((n) => Number.isFinite(n) && n > 0))]
  try {
    const missing = projectIds.filter((pid) => envBindsCache.value[String(pid)] == null)
    if (missing.length) {
      const res = await api.listEnvNames({ project_id: missing })
      const data = res?.data && typeof res.data === 'object' ? res.data : {}
      envBindsCache.value = { ...envBindsCache.value, ...data }
    }
    const nameById = new Map()
    Object.values(envBindsCache.value).forEach((byType) => {
      Object.values(byType || {}).forEach((binds) => {
        if (!Array.isArray(binds)) return
        binds.forEach((bind) => {
          const id = Number(bind?.env_id)
          if (Number.isFinite(id) && id > 0) nameById.set(id, bind?.env_name || '')
        })
      })
    })
    selectedScripts.value = selectedScripts.value.map((row) => {
      const cfg = casesExecuteConfig.value[String(row.case_id)] || {}
      const names = (Array.isArray(cfg.involve_env_ids) ? cfg.involve_env_ids : [])
        .map((id) => nameById.get(Number(id)))
        .filter(Boolean)
      return names.length ? { ...row, involve_envs: [...new Set(names)] } : row
    })
  } catch (e) {
    console.error('加载脚本涉及环境失败', e)
  }
}

async function loadTaskDetail() {
  const d = props.taskRow || {}
  if (!d.task_id) {
    window.$message?.error?.('任务行数据缺失，请刷新列表后重试')
    emit('update:show', false)
    return
  }
  modalLoading.value = true
  try {
    const taskKwargs = d.task_kwargs && typeof d.task_kwargs === 'object' ? d.task_kwargs : {}
    const caseIds = Array.isArray(d.task_case_ids) ? d.task_case_ids : []

    const rawCfg = d.cases_execute_config && typeof d.cases_execute_config === 'object' ? d.cases_execute_config : {}
    // 剥离存量残留的顶层全局环境键（env_id/env_name等）：顶层仅 env_mode 与数字用例键合法，避免透传后端被校验拒绝
    const loadedCfg = { ...rawCfg }
    Object.keys(loadedCfg).forEach((key) => {
      if (key !== 'env_mode' && !/^\d+$/.test(key)) delete loadedCfg[key]
    })
    casesExecuteConfig.value = loadedCfg
    // 任务级数据源开关回显
    datasetEnabled.value = !!d.dataset_enabled

    taskForm.value = {
      task_id: d.task_id,
      task_code: d.task_code || null,
      task_name: d.task_name || '',
      task_desc: d.task_desc || '',
      task_type: d.task_type || '多个用例执行',
      task_project: d.task_project ?? null,
      task_notify: Array.isArray(d.task_notify) ? d.task_notify : null,
      task_notifier: Array.isArray(d.task_notifier) ? d.task_notifier : [],
      task_kwargs: {
        ...(Array.isArray(taskKwargs.initial_variables)
          ? { initial_variables: taskKwargs.initial_variables }
          : {}),
      },
      task_execute_mode: d.task_execute_mode === '串行执行' ? '串行执行' : '并行执行',
      task_case_ids: caseIds,
    }
    // 记录编辑加载时的原始名称/应用，供唯一性预检判断是否可跳过
    editOriginalName = d.task_name || ''
    editOriginalProject = d.task_project ?? null

    // 定时设置回显：已有定时信息默认展开，否则收起
    scheduleState.value = scheduleStateFromExpr(d.task_periodic_expr, d.task_schedule_expr)
    scheduleOpen.value = hasScheduleConfig(scheduleState.value)

    if (caseIds.length) {
      try {
        // 编辑模式：按 task_case_ids 精确查询用例信息回显，避免全量拉取后前端遍历过滤
        const listRes = await api.getApiTestcaseList({
          page: 1,
          page_size: Math.max(caseIds.length, 10),
          state: 0,
          case_ids: caseIds,
        })
        const map = {}
        ;(Array.isArray(listRes?.data) ? listRes.data : []).forEach((r) => {
          map[String(r.case_id)] = r
        })
        selectedScripts.value = caseIds.map((id) => {
          const row = map[String(id)] || { case_id: id, case_name: `用例 ${id}` }
          const cfg = casesExecuteConfig.value[String(id)] || {}
          return {
            ...row,
            execute_count: normalizeExecuteCount(cfg.execute_count ?? row.execute_count ?? 1),
            involve_envs: Array.isArray(cfg.involve_envs) ? cfg.involve_envs : [],
          }
        })
      } catch (e) {
        console.error('加载已选脚本失败', e)
        selectedScripts.value = caseIds.map((id) => {
          const cfg = casesExecuteConfig.value[String(id)] || {}
          return {
            case_id: id,
            case_name: `用例 ${id}`,
            execute_count: normalizeExecuteCount(cfg.execute_count ?? 1),
            involve_envs: Array.isArray(cfg.involve_envs) ? cfg.involve_envs : [],
          }
        })
      }
      // 按用例级 involve_env_ids 反查环境名称，回显“涉及环境”列（环境改名后展示新名）
      await fillScriptInvolveEnvs()
    } else {
      // 新增模式或无绑定脚本：初始化为空数组
      selectedScripts.value = []
    }
  } catch (error) {
    console.error('加载任务详情失败:', error)
    window.$message?.error?.('加载任务详情失败')
    emit('update:show', false)
  } finally {
    modalLoading.value = false
  }
}

/** 其他页签保存了已选脚本：刷新脚本行展示字段（执行次数/涉及环境为任务本地态，保留不覆盖），
 *  并让第三环节按最新步骤树重建环境行（步骤增删/改选配置后需重新保存任务才会刷新执行配置快照） */
async function onCaseSavedInOtherTab({ case_id: caseId }) {
  const id = Number(caseId)
  const row = selectedScripts.value.find((r) => Number(r.case_id) === id)
  if (!row) return
  let freshName = row.case_name
  try {
    const res = await api.getApiTestcaseList({ page: 1, page_size: 10, state: 0, case_ids: [id] })
    const fresh = (Array.isArray(res?.data) ? res.data : []).find((r) => Number(r.case_id) === id)
    if (fresh) {
      freshName = fresh.case_name
      selectedScripts.value = selectedScripts.value.map((r) =>
        Number(r.case_id) === id
          ? { ...fresh, execute_count: r.execute_count, involve_envs: r.involve_envs }
          : r,
      )
    }
  } catch (e) {
    console.error('同步脚本最新信息失败', e)
  }
  execConfigRef.value?.refreshEmbeddedCases?.()
  window.$message?.info?.(`脚本「${freshName}」已在其他页签保存，任务内信息已同步`)
}

let unsubscribeCaseSaved = null

watch(
  () => props.show,
  async (visible) => {
    if (!visible) {
      unsubscribeCaseSaved?.()
      unsubscribeCaseSaved = null
      resetState()
      return
    }
    resetState()
    formSession.value += 1
    unsubscribeCaseSaved = subscribeCaseSaved(onCaseSavedInOtherTab)
    // 编辑模式：加载任务详情并回显已选脚本
    // 新增模式：初始化状态，暂未绑定脚本，无须回显已选脚本
    if (props.taskId != null && props.taskId !== '') {
      await loadTaskDetail()
    }
  },
)

onUnmounted(() => {
  unsubscribeCaseSaved?.()
  unsubscribeCaseSaved = null
})

async function handleSubmit() {
  if (!(await validateStep0())) {
    currentStep.value = 0
    return
  }
  if (!validateStep1()) {
    currentStep.value = 1
    return
  }
  if (!validateStep2()) {
    currentStep.value = 2
    return
  }

  const caseIds = selectedCaseIds.value
  const casesCfgPayload = {}
  
  // 顶层仅环境模式(env_mode)落库；全局环境仅前端消费不提交，数据源开关为任务表独立字段 dataset_enabled
  const cfgRoot = casesExecuteConfig.value || {}
  casesCfgPayload.env_mode = cfgRoot.env_mode || 'single'
  
  // 每个用例的配置：只提交引用键（involve_env_ids + steps_execute_config），involve_envs 仅前端展示用
  for (const cid of caseIds) {
    const key = String(cid)
    const base = casesExecuteConfig.value[key]
    const script = selectedScripts.value.find((r) => Number(r.case_id) === Number(cid))
    const stepsConfig = base?.steps_execute_config || {}
    const involveIds = [...new Set(
      Object.values(stepsConfig)
        .map((stepCfg) => Number(stepCfg?.env_id))
        .filter((n) => Number.isFinite(n) && n > 0),
    )].sort((a, b) => a - b)
    casesCfgPayload[key] = {
      execute_count: normalizeExecuteCount(script?.execute_count ?? base?.execute_count ?? 1),
      involve_env_ids: involveIds,
      steps_execute_config: stepsConfig,
    }
  }

  modalLoading.value = true
  try {
    const prevKwargs =
      taskForm.value.task_kwargs && typeof taskForm.value.task_kwargs === 'object'
        ? taskForm.value.task_kwargs
        : {}
    const taskKwargsPayload = {}
    if (Array.isArray(prevKwargs.initial_variables)) {
      taskKwargsPayload.initial_variables = prevKwargs.initial_variables
    }

    const schedulePayload = buildSchedulePayload(scheduleState.value)
    const payload = {
      task_name: taskForm.value.task_name.trim(),
      task_desc: taskForm.value.task_desc || null,
      task_type: taskForm.value.task_type || '多个用例执行',
      task_project: taskForm.value.task_project,
      task_notify: Array.isArray(taskForm.value.task_notify) ? taskForm.value.task_notify : null,
      task_notifier: Array.isArray(taskForm.value.task_notifier) ? taskForm.value.task_notifier : null,
      task_execute_mode: taskForm.value.task_execute_mode || '并行执行',
      task_case_ids: caseIds,
      task_kwargs: taskKwargsPayload,
      dataset_enabled: datasetEnabled.value,
      cases_execute_config: casesCfgPayload,
      task_periodic_expr: schedulePayload?.periodic ?? null,
      task_schedule_expr: schedulePayload?.schedule ?? null,
    }

    const currentUser = userStore.username || ''
    if (isEdit.value) {
      payload.task_id = taskForm.value.task_id
      if (currentUser) payload.updated_user = currentUser
      await api.updateApiTaskList(payload)
      window.$message?.success?.('更新成功')
    } else {
      if (currentUser) payload.created_user = currentUser
      await api.createApiTaskList(payload)
      window.$message?.success?.('新增成功')
    }
    emit('update:show', false)
    emit('success')
  } catch (error) {
    window.$message?.error?.(error?.message || '操作失败')
  } finally {
    modalLoading.value = false
  }
}

function handleClose() {
  emit('update:show', false)
}

const modalTitle = computed(() => (isEdit.value ? '编辑任务' : '新增任务'))
</script>

<template>
  <NDrawer
    :show="show"
    placement="right"
    :width="'60%'"
    :trap-focus="false"
    class="task-form-wizard-drawer"
    @update:show="(v) => emit('update:show', v)">
    <NDrawerContent :title="modalTitle" closable :native-scrollbar="false" class="task-form-drawer-content">
      <div class="task-wizard">
        <div class="task-wizard-header">
          <NSteps :current="currentStep + 1" size="small" class="task-wizard-steps">
            <NStep
              v-for="(title, idx) in STEP_TITLES"
              :key="idx"
              :title="title"
              :status="idx < currentStep ? 'finish' : idx === currentStep ? 'process' : 'wait'"
            />
          </NSteps>
        </div>

        <div class="task-wizard-main">
          <!-- Step 0: 任务与调度信息配置 -->
          <div v-show="currentStep === 0" class="task-wizard-pane task-wizard-merged">
            <NCard :bordered="false" class="step-editor-card basic-card" :class="{ 'is-collapsed': basicCollapsed }">
              <template #header>
                <div class="card-header-row">
                  <div
                    class="panel-title panel-title-wrap"
                    role="button"
                    tabindex="0"
                    @click="basicCollapsed = !basicCollapsed"
                    @keydown.enter.prevent="basicCollapsed = !basicCollapsed">
                    <TheIcon
                      class="panel-collapse-icon"
                      :icon="basicCollapsed ? 'material-symbols:chevron-right' : 'material-symbols:expand-more'"
                      :size="20"
                    />
                    基本信息
                  </div>
                  <div class="card-header-actions">
                    <NButton text size="tiny" class="collapse-tiny-btn" @click="basicCollapsed = !basicCollapsed">
                      <template #icon>
                        <TheIcon
                          :icon="basicCollapsed ? 'material-symbols:expand-more' : 'material-symbols:expand-less'"
                          :size="18"
                        />
                      </template>
                      {{ basicCollapsed ? '展开' : '收起' }}
                    </NButton>
                  </div>
                </div>
              </template>
              <NCollapseTransition :show="!basicCollapsed">
                <NForm class="step-editor-form basic-form" label-placement="top"
                  require-mark-placement="right-hanging" size="small">
                  <div class="basic-field-rows">
                    <div class="basic-field-row basic-field-row--cols3">
                      <NFormItem label="任务名称" required class="basic-fi-fill">
                        <NInput v-model:value="taskForm.task_name" placeholder="请输入任务名称" clearable />
                      </NFormItem>
                      <NFormItem label="所属应用" required class="basic-fi-fill">
                        <NSelect
                          v-model:value="taskForm.task_project"
                          :options="projectOptions"
                          :loading="projectLoading"
                          clearable
                          filterable
                          placeholder="请选择所属应用"
                        />
                      </NFormItem>
                      <NFormItem label="执行方式" required class="basic-fi-fill">
                        <NTooltip trigger="hover" :delay="300">
                          <template #trigger>
                            <NSelect
                              v-model:value="taskForm.task_execute_mode"
                              :options="EXEC_MODE_OPTIONS"
                              placeholder="请选择执行方式"
                            />
                          </template>
                          {{ EXEC_MODE_TIP }}
                        </NTooltip>
                      </NFormItem>
                    </div>
                    <div class="basic-field-row basic-field-row--cols1">
                      <NFormItem label="任务描述" class="basic-fi-fill">
                        <NInput
                          v-model:value="taskForm.task_desc"
                          type="textarea"
                          :autosize="{ minRows: 1, maxRows: 4 }"
                          placeholder="请输入任务描述（可选）"
                        />
                      </NFormItem>
                    </div>
                    <div class="basic-field-row basic-field-row--cols1">
                      <NFormItem label="任务通知" class="basic-fi-fill">
                        <NDynamicTags v-model:value="taskForm.task_notifier" />
                      </NFormItem>
                    </div>
                  </div>
                </NForm>
              </NCollapseTransition>
            </NCard>

            <ScheduleConfig v-model="scheduleState" v-model:open="scheduleOpen" />
          </div>

          <!-- Step 1: 添加脚本 -->
          <div v-show="currentStep === 1" class="task-wizard-pane task-wizard-script">
            <ScriptSelectModal
              ref="scriptPickerRef"
              :default-project-id="taskForm.task_project"
              :project-options="projectOptions"
              :already-selected-ids="selectedCaseIds"
              @add="onScriptAdd"
              @remove="removeScript"
            />
            <SelectedScriptTable
              :scripts="selectedScripts"
              @remove="removeScript"
              @update:execute-count="onScriptExecuteCountUpdate"
            />
          </div>

          <!-- Step 2: 环境与数据源信息配置（跨脚本聚合，统一全局环境与数据源） -->
          <div v-show="currentStep === 2" class="task-wizard-pane task-wizard-exec">
            <div v-if="!selectedCaseIds.length" class="exec-empty">请先在「脚本与执行次数配置」步骤选择至少一个脚本</div>
            <div v-else class="exec-config-wrap">
              <ExecConfigModal
                ref="execConfigRef"
                :key="formSession"
                embedded
                :case-ids="selectedCaseIds"
                :project-options="projectOptions"
                :saved-configs="casesExecuteConfig"
                :current-step="currentStep"
                :dataset-enabled="datasetEnabled"
                :env-binds="envBindsCache"
                @update:configs="onCasesExecConfigsUpdate"
                @update:dataset-enabled="(v) => (datasetEnabled = v)"
              />
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <div class="task-wizard-footer">
          <NButton @click="handleClose">取消</NButton>
          <NSpace>
            <NButton v-if="currentStep > 0" @click="goPrev">上一步</NButton>
            <NButton v-if="currentStep < LAST_STEP" type="primary" @click="goNext">下一步</NButton>
            <NButton
              v-if="currentStep === LAST_STEP"
              type="primary"
              :loading="modalLoading"
              @click="handleSubmit">
              确定
            </NButton>
          </NSpace>
        </div>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped>
/* 本文件 !important：Steps 根节点自带 width/display，需强压占满抽屉 */
.task-wizard {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
  min-height: calc(100vh - 160px);
}

.task-wizard-header {
  flex-shrink: 0;
  width: 100%;
  padding-bottom: var(--kc-space-3);
  border-bottom: 1px solid var(--n-border-color);
}

/* Steps 根节点即 .n-steps，占满抽屉内容区宽度 */
.task-wizard-steps {
  /* !important：覆盖 Naive/第三方组件的内联样式，普通特异性压不住 */
  /* !important：.n-steps 自带 display 与宽度，需强压才能占满抽屉 */
  width: 100% !important;
  display: flex !important;
  box-sizing: border-box;
}

/* 前两步拉伸，连接线吃掉中间空白 */
.task-wizard-steps :deep(.n-step) {
  /* !important：覆盖 Naive/第三方组件的内联样式，普通特异性压不住 */
  flex: 1 1 0 !important;
  min-width: 0;
}

/* 最后一步按内容宽度贴右，消除标题后的空白 */
.task-wizard-steps :deep(.n-step:last-child) {
  /* !important：覆盖 Naive/第三方组件的内联样式，普通特异性压不住 */
  flex: 0 0 auto !important;
  justify-content: flex-end;
}

.task-wizard-steps :deep(.n-step-content-header__title) {
  white-space: normal;
  line-height: 1.35;
}

.task-wizard-main {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow: auto;
}

.task-wizard-pane {
  min-height: 320px;
}

.task-wizard-merged {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
}

/* 基本信息折叠卡片：行高/间距对齐「数据库请求」步骤页配置项（.db-op-* 同款） */
.basic-card :deep(.n-card__content) {
  padding: var(--kc-space-3) var(--kc-space-4);
}

.basic-form :deep(.n-form-item) {
  margin-bottom: 0;
}

.basic-form :deep(.n-form-item-label) {
  padding-bottom: 0;
  white-space: nowrap;
}

.basic-field-rows {
  display: flex;
  flex-direction: column;
}

.basic-field-row {
  width: 100%;
}

.basic-field-row--cols3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--kc-space-3);
  align-items: start;
}

.basic-field-row--cols1 {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--kc-space-3);
  align-items: start;
}

.basic-field-rows .basic-field-row + .basic-field-row {
  margin-top: var(--kc-space-3);
}

.basic-field-row :deep(.n-form-item) {
  min-width: 0;
}

.basic-fi-fill :deep(.n-input),
.basic-fi-fill :deep(.n-select) {
  width: 100%;
}

.task-wizard-script {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.task-wizard-script :deep(.task-script-collapse + .task-script-collapse) {
  margin-top: var(--kc-space-2);
}

.task-wizard-exec {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
}

.exec-config-wrap {
  min-height: 280px;
}

.exec-empty {
  padding: 40px;
  text-align: center;
  color: var(--n-text-color-3);
}

.task-wizard-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

@media (max-width: 860px) {
  .basic-field-row--cols3 {
    grid-template-columns: 1fr;
  }
}
</style>

<style>
.task-form-drawer-content .n-drawer-body-content-wrapper {
  padding-bottom: var(--kc-space-2);
}
</style>
