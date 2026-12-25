<script setup>
import { useI18n } from 'vue-i18n'
import {h, onMounted, ref, computed, watch, nextTick} from 'vue'
import {NButton, NDropdown, NCard, NForm, NFormItem, NInput, NSelect, NPopover, NList, NListItem, NModal, NUpload, NUploadDragger, NAlert, NSpace, NPopconfirm, NRadio, NRadioGroup, NLayout, NLayoutContent} from 'naive-ui'

import CommonPage from '@/components/page/CommonPage.vue'
import TheIcon from '@/components/icon/TheIcon.vue'
import ExecConfigModal from '@/views/api_automation/steps/components/ExecConfigModal.vue'
import CaseHistoryDrawer from '@/views/api_automation/testcase/components/CaseHistoryDrawer.vue'
import CaseFolderTree from '@/views/api_automation/testcase/components/CaseFolderTree.vue'
import CaseFolderTreeSelect from '@/components/autotest/CaseFolderTreeSelect.vue'
import { useAutotestSavedCaseRun } from '@/composables/useAutotestSavedCaseRun'
import QueryBarItem from '@/components/query-bar/QueryBarItem.vue'
import CrudTable from '@/components/table/CrudTable.vue'

import {formatDateTime, renderIcon} from '@/utils'
import {downloadBlobResponse, handleDownloadError} from '@/utils/common/downloadFile'
import { openCaseEditor } from '@/utils/common/caseEditorOpen'
import {useApiPermission, useBatchDeleteGuard, useCRUD} from '@/composables'
import api from '@/api'
import {useAutotestStore, useTagsStore, useUserStore} from '@/store'
import { renderToneTag, CASE_TYPE_TONE, CASE_ATTR_TONE } from '@/utils/common/toneTag'

defineOptions({name: '测试用例'})

/** 界面文案走 i18n：key 见 i18n/messages/{cn,en}.json 的 views.autotest.testcase / common */
const { t } = useI18n()

/**
 * 与后端 AutoTestApiCaseSelect 对齐的可查询字段（不含仅 UI 态字段）。
 * 后端类型过滤认 case_types；页面下拉仍用 case_type，提交时映射为 case_types。
 */
const CASE_SEARCH_BODY_KEYS = new Set([
  'case_id', 'case_code', 'case_types', 'case_steps', 'case_state', 'case_last_time', 'case_version',
  'case_name', 'case_tags', 'case_attr', 'case_project', 'case_folder_id', 'session_variables',
  'page', 'page_size', 'order',
  'step_type', 'request_args_type', 'created_user', 'owner_user', 'updated_user', 'state',
])

const $table = ref(null)
/** 查询表单：仅保留后端支持的筛选项；case_type 为 UI 单选，请求前转为 case_types */
const queryItems = ref({
  case_name: null,
  case_attr: null,
  case_type: null,
  case_project: null,
  case_folder_id: null,
  case_tags: [],
  created_user: null,
  owner_user: null,
  updated_user: null,
})

/**
 * 将 CrudTable 传入的 params 规范为 AutoTestApiCaseSelect 请求体。
 * - 去掉 schema 外字段
 * - 空串/空数组/null 不传
 * - case_type → case_types: [case_type]
 */
function buildCaseSearchBody(params = {}) {
  const raw = {...params}
  const caseType = raw.case_type
  delete raw.case_type
  if (caseType != null && String(caseType).trim() !== '') {
    raw.case_types = [caseType]
  } else {
    delete raw.case_types
  }

  const body = {state: 0}
  for (const [key, value] of Object.entries(raw)) {
    if (!CASE_SEARCH_BODY_KEYS.has(key)) continue
    if (value === null || value === undefined) continue
    if (typeof value === 'string' && value.trim() === '') continue
    if (Array.isArray(value) && value.length === 0) continue
    body[key] = typeof value === 'string' ? value.trim() : value
  }
  if (body.page == null) body.page = 1
  if (body.page_size == null) body.page_size = 10
  return body
}

function fetchCaseList(params = {}) {
  return api.getApiTestcaseList(buildCaseSearchBody(params))
}

const folderTreeRef = ref(null)
let applyingTreeSelection = false

function handleFolderSelect({ project_id, case_folder_id }) {
  applyingTreeSelection = true
  queryItems.value.case_project = project_id
  queryItems.value.case_folder_id = case_folder_id
  checkedRowKeys.value = []
  nextTick(() => {
    applyingTreeSelection = false
    $table.value?.handleSearch?.()
  })
}

const moveFolderShow = ref(false)
const moveFolderLoading = ref(false)
const moveFolderRow = ref(null)
const moveFolderId = ref(null)
const moveProjectId = computed(() => moveFolderRow.value?.case_project?.project_id || null)

function openMoveFolder(row) {
  moveFolderRow.value = row
  moveFolderId.value = row.case_folder_id ?? null
  moveFolderShow.value = true
}

async function submitMoveFolder() {
  const row = moveFolderRow.value
  if (!row) return
  if ((row.case_folder_id ?? null) === moveFolderId.value) {
    moveFolderShow.value = false
    return
  }
  moveFolderLoading.value = true
  try {
    await api.updateApiTestcaseList({ case_id: row.case_id, case_folder_id: moveFolderId.value })
    window.$message?.success?.('移动目录成功')
    moveFolderShow.value = false
    checkedRowKeys.value = []
    $table.value?.handleSearch?.()
  } catch (error) {
    console.error('移动用例目录失败:', error)
  } finally {
    moveFolderLoading.value = false
  }
}

const userStore = useUserStore()
const {pickDeletableIds} = useBatchDeleteGuard()
const {hasApiPermission: hasCaseApiPermission} = useApiPermission()
/** 与原头部「新增测试用例」按钮一致：无权限则不展示 QueryBar 中的「新增」 */
const canCreateCase = computed(() => hasCaseApiPermission('post', '/autotest/case/create'))
/** 额外动作与后端接口权限一一对应，无权限不下发，避免出现点了 403 的按钮 */
const CASE_EXTRA_ACTIONS = [
  {label: t('views.autotest.testcase.action_transfer'), key: 'transfer', perm: '/autotest/case/transfer/create', placement: 'afterReset', icon: 'material-symbols:swap-horiz'},
  {label: t('views.autotest.testcase.export_datagram'), key: 'exportData', perm: '/autotest/case/export_case_datagram_async'},
  {label: t('views.autotest.testcase.export_public_api'), key: 'exportScript', perm: '/autotest/case/export_case_scripts_async'},
  {label: t('views.autotest.testcase.import_public_api'), key: 'importScript', perm: '/autotest/case/import_case_scripts_async'},
  {label: t('views.autotest.testcase.template_download'), key: 'downloadTemplate', perm: '/autotest/case/import_template_download'},
  {label: t('views.autotest.testcase.generate_script'), key: 'generateScript', perm: '/autotest/case/generate_case_scripts_async'},
]
const caseExtraActions = computed(() =>
    CASE_EXTRA_ACTIONS.filter((item) => hasCaseApiPermission('post', item.perm)).map(
        ({perm, icon, ...item}) => ({
          ...item,
          icon: renderIcon(icon || 'material-symbols:download', {size: 16}),
        })
    )
)
const queryBarProps = computed(() => ({
  addReset: true,
  addSearch: true,
  addCreate: canCreateCase.value,
  addDelete: hasCaseApiPermission('post', '/autotest/case/deletes'),
  actionMode: 'split',
  /** 仅测试用例：导出/导入收纳进右侧更多菜单 */
  extraActions: caseExtraActions.value,
}))

function onQueryBarAction(key) {
  if (key === 'transfer') handleTransfer()
  else if (key === 'downloadTemplate') handleDownloadTemplate()
  else if (key === 'exportData') handleExport()
  else if (key === 'exportScript') handleExportScript()
  else if (key === 'importScript') handleImportScript()
  else if (key === 'generateScript') handleGenerateScript()
}

const checkedRowKeys = ref([])

/** 与 CrudTable 远程分页同步，用于「序号」列跨页连续编号 */
const listPaginationMeta = ref({ page: 1, page_size: 10 })
function onListPaginationMeta(meta) {
  listPaginationMeta.value = meta
}

async function handleBatchDelete() {
  const ids = [...(checkedRowKeys.value || [])]
  if (!ids.length) {
    window.$message?.warning?.(t('views.autotest.testcase.select_required'))
    return
  }
  // 先剔除不在可删范围的用例，避免整批请求被后端删除权限整体拒绝
  const deletableIds = pickDeletableIds({
    ids,
    rows: $table.value?.tableData || [],
    keyField: 'case_id',
    ownerField: 'owner_user',
    label: t('views.autotest.testcase.entity'),
  })
  if (!deletableIds.length) {
    window.$message?.warning?.(t('views.autotest.testcase.none_deletable'))
    return
  }
  await $dialog.confirm({
    title: t('common.text.tip'),
    type: 'warning',
    content: t('views.autotest.testcase.confirm_delete_batch', { count: deletableIds.length }),
    async confirm() {
      // 批量删除走后端批量入口，保持软删语义
      await api.deleteApiTestcaseBatch({ case_ids: deletableIds })
      window.$message?.success?.(t('common.text.delete_success'))
      checkedRowKeys.value = []
      $table.value?.handleSearch?.()
    },
  })
}

/** 转让弹窗状态：一次选择同一转入人，一次性提交勾选用例 */
const transferShow = ref(false)
const transferLoading = ref(false)
const transferForm = ref({next_owner_user: null, transfer_desc: ''})
const transferCaseRows = ref([])
const transferUserOptions = ref([])
const transferUserLoading = ref(false)

const normalizeOwnerUser = (name) => String(name || '').trim().toUpperCase()

async function loadTransferUsers() {
  transferUserLoading.value = true
  try {
    const res = await api.getUserList({page: 1, page_size: 9999, state: 0})
    transferUserOptions.value = (res?.data || [])
        .filter((user) => user?.username)
        .map((user) => ({
          label: user.alias ? `${user.alias}（${user.username}）` : user.username,
          value: user.username,
        }))
  } catch (error) {
    transferUserOptions.value = []
    console.error(t('views.autotest.testcase.transfer_user_load_failed'), error)
  } finally {
    transferUserLoading.value = false
  }
}

/** 普通用户仅可转让自己的用例，管理员/超级用户可转让所有人的用例 */
function handleTransfer() {
  const ids = [...(checkedRowKeys.value || [])]
  if (!ids.length) {
    window.$message?.warning?.(t('views.autotest.testcase.select_required'))
    return
  }
  const rowMap = new Map(($table.value?.tableData || []).map((row) => [row.case_id, row]))
  const currentOwner = normalizeOwnerUser(userStore.username)
  const isAdmin = userStore.isSuperUser || userStore.isAdmin
  const rows = []
  let unknownCount = 0
  let otherOwnerCount = 0
  ids.forEach((id) => {
    const row = rowMap.get(id)
    if (!row) {
      if (isAdmin) rows.push({case_id: id})
      else unknownCount += 1
      return
    }
    if (!isAdmin && normalizeOwnerUser(row.owner_user) !== currentOwner) {
      otherOwnerCount += 1
      return
    }
    rows.push(row)
  })
  if (otherOwnerCount) {
    window.$message?.warning?.(t('views.autotest.testcase.transfer_only_own'))
    return
  }
  if (unknownCount) {
    window.$message?.warning?.(t('views.autotest.testcase.transfer_current_page_only'))
    return
  }
  transferCaseRows.value = rows
  transferForm.value = {next_owner_user: null, transfer_desc: ''}
  transferShow.value = true
  loadTransferUsers()
}

async function submitTransfer() {
  if (transferLoading.value) return
  const nextOwnerUser = String(transferForm.value.next_owner_user || '').trim()
  if (!nextOwnerUser) {
    window.$message?.warning?.(t('views.autotest.testcase.placeholder_transfer_target'))
    return
  }
  const targetOwner = normalizeOwnerUser(nextOwnerUser)
  const targetExists = transferUserOptions.value.some((option) => normalizeOwnerUser(option.value) === targetOwner)
  if (!targetExists) {
    window.$message?.warning?.(t('views.autotest.testcase.transfer_target_invalid'))
    return
  }
  const rows = [...transferCaseRows.value]
  if (!rows.length) return
  const sameOwnerCount = rows.filter((row) => normalizeOwnerUser(row.owner_user) === targetOwner).length
  if (sameOwnerCount) {
    window.$message?.warning?.(t('views.autotest.testcase.transfer_same_owner'))
    return
  }
  const caseIds = rows.map((row) => row.case_id)
  transferLoading.value = true
  try {
    const transferDesc = String(transferForm.value.transfer_desc || '').trim()
    const payload = {case_ids: caseIds, next_owner_user: nextOwnerUser}
    if (transferDesc) payload.transfer_desc = transferDesc
    await api.transferCase(payload)
    window.$message?.success?.(t('views.autotest.testcase.transfer_success', {count: caseIds.length}))
    transferShow.value = false
    checkedRowKeys.value = []
    $table.value?.handleSearch?.()
  } catch (error) {
    console.error(t('views.autotest.testcase.transfer_failed'), error)
  } finally {
    transferLoading.value = false
  }
}

/** 拼装不合规用例明细文本 */
function buildInvalidDetail(invalid) {
  return (Array.isArray(invalid) ? invalid : [])
      .map((it) => `${it.case_name}：${it.reason}`)
      .join('；')
}

/** 任务下发冷却窗口(毫秒)：下发类接口响应极快(仅校验+下发)，loading 随响应复位后双击第二击仍会重复下发，以各入口最后提交时间戳做冷却拦截 */
const SUBMIT_COOLDOWN_MS = 2000
let lastExportDataSubmitAt = 0
let lastExportScriptSubmitAt = 0
let lastImportSubmitAt = 0
let lastGenerateSubmitAt = 0

/** 导出提交中标志：下拉菜单项无 loading 形态，用函数级 guard 拦截快速双击重复下发任务 */
const exportDataSubmitting = ref(false)

/** 导出勾选用例的请求头与请求体为 xlsx：统一异步下发，产物在异步中心下载 */
async function handleExport() {
  if (exportDataSubmitting.value) return
  const ids = [...(checkedRowKeys.value || [])]
  if (!ids.length) {
    window.$message?.warning?.(t('views.autotest.testcase.select_for_export'))
    return
  }
  if (Date.now() - lastExportDataSubmitAt < SUBMIT_COOLDOWN_MS) return
  lastExportDataSubmitAt = Date.now()
  exportDataSubmitting.value = true
  try {
    const res = await api.exportTestcasesAsync({ case_ids: ids })
    window.$message?.success?.(res?.message || t('views.autotest.testcase.export_submitted'))
  } catch (err) {
    // 基础错误信息已由请求拦截器弹出，此处仅补充不合规明细
    const detail = buildInvalidDetail(err?.error?.data?.invalid)
    if (detail) window.$message?.error?.(t('views.autotest.testcase.invalid_rows', { detail }), { keepAliveOnHover: true })
  } finally {
    exportDataSubmitting.value = false
  }
}

/** 导出提交中标志：下拉菜单项无 loading 形态，用函数级 guard 拦截快速双击重复下发任务 */
const exportScriptSubmitting = ref(false)

/** 导出勾选公共接口为模板脚本 xlsx：统一异步下发，产物在异步中心下载；产出文件可直接用于导入脚本 */
async function handleExportScript() {
  if (exportScriptSubmitting.value) return
  const ids = [...(checkedRowKeys.value || [])]
  if (!ids.length) {
    window.$message?.warning?.(t('views.autotest.testcase.select_for_export_script'))
    return
  }
  if (Date.now() - lastExportScriptSubmitAt < SUBMIT_COOLDOWN_MS) return
  lastExportScriptSubmitAt = Date.now()
  exportScriptSubmitting.value = true
  try {
    const res = await api.exportCaseScriptsAsync({ case_ids: ids })
    window.$message?.success?.(res?.message || t('views.autotest.testcase.export_submitted'))
  } catch (err) {
    // 基础错误信息已由请求拦截器弹出，此处仅补充不合规明细
    const detail = buildInvalidDetail(err?.error?.data?.invalid)
    if (detail) window.$message?.error?.(t('views.autotest.testcase.invalid_rows', { detail }), { keepAliveOnHover: true })
  } finally {
    exportScriptSubmitting.value = false
  }
}

/** 导入脚本对话框状态；importErrors 为后端同步返回的模板解析不合规行明细([{row, reason}])，展示在对话框内便于修稿后重试；落库结果在异步中心查看 */
const importScriptShow = ref(false)
const importFileList = ref([])
const importLoading = ref(false)
const importErrors = ref([])

function handleImportScript() {
  importFileList.value = []
  importErrors.value = []
  importScriptShow.value = true
}

async function submitImportScript() {
  // 提交中拦截：函数级 guard 拦截请求在途的重复点击，冷却窗拦截响应返回后的双击第二击
  if (importLoading.value) return
  const rawFile = importFileList.value?.[0]?.file
  if (!rawFile) {
    window.$message?.warning?.(t('views.autotest.testcase.select_template_first'))
    return
  }
  const formData = new FormData()
  formData.append('file', rawFile)
  if (Date.now() - lastImportSubmitAt < SUBMIT_COOLDOWN_MS) return
  lastImportSubmitAt = Date.now()
  importLoading.value = true
  importErrors.value = []
  try {
    const res = await api.importCaseScriptsAsync(formData)
    window.$message?.success?.(res?.message || t('views.autotest.testcase.import_submitted'))
    // 导入为后台任务：清步骤树缓存并为仍打开的用例编辑页签标记强制重载（KeepAlive 内存态不会仅靠清缓存失效），任务完成后重进页面可见最新数据
    const autotestStore = useAutotestStore()
    autotestStore.clearAllStepTreeCache()
    for (const tag of tagsStore.tags || []) {
      if (!String(tag.path || '').startsWith('/autotest/steps')) continue
      const { caseId, caseCode } = parseCaseFromPath(tag.path)
      if (caseId || caseCode) autotestStore.markStepEditorFreshLoad(caseId, caseCode)
    }
    importScriptShow.value = false
    $table.value?.handleSearch?.()
  } catch (err) {
    // 基础错误信息已由请求拦截器弹出，此处仅补充不合规行明细
    const invalid = err?.error?.data?.invalid
    if (Array.isArray(invalid) && invalid.length) {
      importErrors.value = invalid
    }
  } finally {
    importLoading.value = false
  }
}

/** 接口模板下载：同步下载部署目录内的导入模板xlsx，不走异步中心(无任务产物) */
const templateDownloading = ref(false)

async function handleDownloadTemplate() {
  if (templateDownloading.value) return
  templateDownloading.value = true
  try {
    const res = await api.downloadCaseImportTemplate()
    await downloadBlobResponse(res, t('views.autotest.testcase.template_name'))
    window.$message?.success?.(t('views.autotest.testcase.template_ok'))
  } catch (err) {
    // 后端异常时为JSON错误体，已由 downloadBlobResponse 解析message；网络/鉴权错误在此兜底
    await handleDownloadError(err, t('views.autotest.testcase.template_failed'))
  } finally {
    templateDownloading.value = false
  }
}

/** 脚本生成：将勾选的公共接口逐个按复制/引用模式生成为独立脚本(异步任务，每个脚本仅含当前接口，不修改源接口) */
const generateScriptShow = ref(false)
const generateLoading = ref(false)
// 表单默认值与新增脚本口径一致：生成模式默认复制模式、脚本类型默认用户脚本、属性默认正案例；
// 标签用户脚本必选、公共脚本可选
const generateForm = ref({
  generate_mode: 'copy',
  case_project: null,
  case_type: t('views.autotest.testcase.type_user_script'),
  case_attr: t('views.autotest.testcase.attr_positive'),
  case_tags: [],
})
// 生成模式选项：复制模式保持原语义；引用模式生成引用公共接口壳，目标类型仅允许用户脚本
const generateModeOptions = [
  { label: t('views.autotest.testcase.gen_mode_copy'), value: 'copy' },
  { label: t('views.autotest.testcase.gen_mode_quote'), value: 'quote' },
]
// 脚本类型选项(不含公共接口：公共接口是生成源而非目标类型)；
// 引用模式仅用户脚本：公共脚本/公共接口不允许引用其他脚本，故引用模式下“公共脚本”置灰不可选
const generateTypeOptions = computed(() => [
  { label: t('views.autotest.testcase.type_user_script'), value: '用户脚本' },
  { label: t('views.autotest.testcase.type_public_script'), value: '公共脚本', disabled: generateForm.value.generate_mode === 'quote' },
])
const generateTagRequired = computed(() => generateForm.value.case_type === '用户脚本')
// 弹窗内已选公共接口数量(入口已保证非空，此处仅作只读展示)
const generateSelectedCount = computed(() => (checkedRowKeys.value || []).length)
// 弹窗内标签二级面板状态(与查询区/用例编辑面板同构，选中态独立于查询区)
const generateTagPopoverShow = ref(false)
const generateSelectedTagMode = ref(null)
const generateCurrentTagNames = computed(() => {
  if (!generateSelectedTagMode.value) return []
  return tagModeGroups.value[generateSelectedTagMode.value] || []
})

const isGenerateTagSelected = (tagId) => {
  const tags = generateForm.value.case_tags
  return Array.isArray(tags) && tags.includes(tagId)
}

// 弹窗内勾选/取消标签(支持多选)
const handleGenerateTagSelect = (tagId) => {
  if (!Array.isArray(generateForm.value.case_tags)) {
    generateForm.value.case_tags = []
  }
  const index = generateForm.value.case_tags.indexOf(tagId)
  if (index > -1) {
    generateForm.value.case_tags.splice(index, 1)
  } else {
    generateForm.value.case_tags.push(tagId)
  }
}

// 已选标签名称回显(切换应用会清空已选，用当前过滤后的标签清单解析即可)
const getGenerateSelectedTagNames = () => {
  const tags = generateForm.value.case_tags
  if (!Array.isArray(tags) || tags.length === 0) {
    return ''
  }
  const names = tags
      .map((tagId) => tagOptions.value.find((t) => t.tag_id === tagId)?.tag_name)
      .filter((name) => name)
  return names.join(', ')
}

function handleGenerateScript() {
  const ids = [...(checkedRowKeys.value || [])]
  if (!ids.length) {
    window.$message?.warning?.(t('views.autotest.testcase.select_for_generate'))
    return
  }
  generateForm.value = { generate_mode: 'copy', case_project: null, case_type: t('views.autotest.testcase.type_user_script'), case_attr: t('views.autotest.testcase.attr_positive'), case_tags: [] }
  generateSelectedTagMode.value = null
  generateScriptShow.value = true
  loadTags(null)
}

// 引用模式仅允许用户脚本：切换模式时归一目标类型，避免提交被后端 schema 拒绝
watch(() => generateForm.value.generate_mode, (mode) => {
  if (mode === 'quote' && generateForm.value.case_type !== '用户脚本') {
    generateForm.value.case_type = '用户脚本'
  }
})

// 弹窗内切换所属应用时按应用过滤标签并清空已选；关闭弹窗后的表单重置不重复拉取(打开时已统一全量加载)
watch(() => generateForm.value.case_project, (projectId) => {
  if (!generateScriptShow.value) return
  generateForm.value.case_tags = []
  generateSelectedTagMode.value = null
  loadTags(projectId)
})

async function submitGenerateScript() {
  // 提交中拦截：函数级 guard 拦截请求在途的重复点击，冷却窗拦截响应返回后的双击第二击
  if (generateLoading.value) return
  if (!generateForm.value.case_project) {
    window.$message?.warning?.(t('views.autotest.testcase.placeholder_project'))
    return
  }
  if (!generateForm.value.case_type) {
    window.$message?.warning?.(t('common.validate.required'))
    return
  }
  if (!generateForm.value.generate_mode) {
    window.$message?.warning?.(t('common.validate.required'))
    return
  }
  if (!generateForm.value.case_attr) {
    window.$message?.warning?.(t('views.autotest.testcase.placeholder_attr'))
    return
  }
  if (generateTagRequired.value && !(generateForm.value.case_tags || []).length) {
    window.$message?.warning?.(t('views.autotest.testcase.placeholder_tags'))
    return
  }
  if (Date.now() - lastGenerateSubmitAt < SUBMIT_COOLDOWN_MS) return
  lastGenerateSubmitAt = Date.now()
  generateLoading.value = true
  try {
    const res = await api.generateCaseScriptsAsync({
      case_ids: [...(checkedRowKeys.value || [])],
      case_project: generateForm.value.case_project,
      case_type: generateForm.value.case_type,
      case_attr: generateForm.value.case_attr,
      case_tags: generateForm.value.case_tags || [],
      generate_mode: generateForm.value.generate_mode,
    })
    window.$message?.success?.(res?.message || t('views.autotest.testcase.generate_submitted'))
    generateScriptShow.value = false
    // 生成结果为新增用例记录，刷新列表可见
    $table.value?.handleSearch?.()
  } catch (err) {
    // 基础错误信息已由请求拦截器弹出，此处仅补充不合规明细
    const detail = buildInvalidDetail(err?.error?.data?.invalid)
    if (detail) window.$message?.error?.(t('views.autotest.testcase.invalid_rows', { detail }), { keepAliveOnHover: true })
  } finally {
    generateLoading.value = false
  }
}

const {
  handleDelete,
} = useCRUD({
  name: () => t('views.autotest.testcase.entity'),
  doCreate: api.createApiTestcaseList,
  doDelete: api.deleteApiTestcaseList,
  doUpdate: api.updateApiTestcaseList,
  refresh: () => $table.value?.handleSearch(),
})

const tagsStore = useTagsStore()

/** 从页签 path 解析 case_id / case_code */
function parseCaseFromPath(path) {
  try {
    const idx = String(path).indexOf('?')
    if (idx === -1) return { caseId: null, caseCode: null }
    const q = new URLSearchParams(String(path).slice(idx + 1))
    return { caseId: q.get('case_id'), caseCode: q.get('case_code') }
  } catch {
    return { caseId: null, caseCode: null }
  }
}

// 执行用例：与用量编辑页一致，拉取已保存步骤树并打开「脚本执行配置」弹窗
const execConfigModalRef = ref(null)
const runLoading = ref(false)
const runningCaseId = ref(null)
const { runSavedCase } = useAutotestSavedCaseRun(execConfigModalRef, runLoading)

const openRunModal = async (row) => {
  if (!row?.case_id && !row?.case_code) {
    window.$message?.warning?.(t('views.autotest.testcase.missing_case_id'))
    return
  }
  runningCaseId.value = row.case_id ?? null
  try {
    await runSavedCase({
      caseId: row.case_id,
      caseCode: row.case_code,
      projectOptions: projectOptions.value,
      executeType: '定时执行',
    })
  } finally {
    runningCaseId.value = null
  }
}

// 执行历史：模态框按 case_id 查报告列表 → 多数据源抽屉 → 步骤明细
const historyModalVisible = ref(false)
const historyCaseRow = ref(null)
function openHistoryModal(row) {
  historyCaseRow.value = row || null
  historyModalVisible.value = true
}

// 统一入口：同用例已开页签激活复用，未开注入 _tid 新开独立编辑实例（含上限检查）
/**
 * 打开用例编辑页签（编辑语义，不是复制）。
 *
 * 不再把整行 JSON 塞进 `case_info`：那个 query 会被序列化成上千字符，
 * 行内含 `&`/`#` 时 URL 解析会把 case_id 一起截断，导致「同一条用例」识别失败、
 * 每次点击都新开页签，攒到 10 个上限后点击就只剩一个阻断弹窗（表现为“有时点不动”）。
 * 用例信息由编辑页按 case_id 拉步骤树后 `hydrateFromStepTree` 回填，不需要预填参数。
 */
function openCaseEdit(row) {
  openCaseEditor({
    caseId: row.case_id,
    caseCode: row.case_code || null,
  })
}

/**
 * 【用例管理「复制」】整用例复制：获取步骤树副本并进入编辑页（数据未保存）
 *
 * 与「复制指定脚本」的区别：
 *   - 本功能：复制用例 + 步骤，创建新用例编辑页，用户保存后生成新用例
 *   - 复制指定脚本：仅复制步骤，插入当前正在编辑的用例步骤树中
 *
 * 实现原理：
 * 1. 调用 copyCaseStepTree(case_id) 获取后端返回的 { case, steps }（单用例副本接口）
 * 2. 使用 case + steps：case 填充用例表单，steps 作为步骤树
 * 3. 拼接 case_info：合并 case、steps，追加 is_copy: true，case_name 加「(副本)」
 * 4. router.push 将 case_info 以 query 传入编辑页，编辑页据此加载（不请求 DB）
 * 5. 用户编辑后保存时，按「新增」逻辑处理（无 case_id/case_code）
 */
const copyLoading = ref(false)
const handleCopyCase = async (row) => {
  if (!row?.case_id) {
    window.$message?.warning?.(t('views.autotest.testcase.select_case'))
    return
  }
  copyLoading.value = true
  try {
    const res = await api.copyCaseStepTree({ case_id: row.case_id })
    if (res?.code === 200 || res?.code === 0 || res?.code === '000000') {
      const { case: caseData, steps } = res?.data || {}
      const caseInfo = {
        ...caseData,
        case_id: null,
        case_code: null,
        case_name: (caseData?.case_name || row.case_name || '') + t('views.autotest.testcase.copy_suffix'),
        steps: steps || [],
        is_copy: true
      }
      // 复制产生未保存的新用例草稿：统一入口注入 _tid 新开独立编辑实例；
      // 被上限阻断时不提示复制成功（副本接口不落库，无残留数据）
      if (!openCaseEditor({ caseInfo: JSON.stringify(caseInfo) })) return
      window.$message?.success?.(t('views.autotest.testcase.copy_ok'))
    } else {
      window.$message?.error?.(res?.message || t('views.autotest.testcase.copy_failed'))
    }
  } catch (error) {
    console.error(t('views.autotest.testcase.copy_failed'), error)
    window.$message?.error?.(error?.message || error?.data?.message || t('views.autotest.testcase.copy_failed'))
  } finally {
    copyLoading.value = false
  }
}

// 项目列表
const projectOptions = ref([])
const projectLoading = ref(false)
// 用例属性选项
const caseAttrOptions = [
  { label: t('views.autotest.testcase.attr_positive'), value: '正案例' },
  { label: t('views.autotest.testcase.attr_negative'), value: '反案例' }
]
// 用例类型选项（与后端 AutoTestCaseType 一致）
const caseTypeOptions = [
  { label: t('views.autotest.testcase.type_public_script'), value: '公共脚本' },
  { label: t('views.autotest.testcase.type_public_api'), value: '公共接口' },
  { label: t('views.autotest.testcase.type_user_script'), value: '用户脚本' }
]
// 标签相关
const tagOptions = ref([])
const tagLoading = ref(false)
const selectedTagMode = ref(null)
const tagPopoverShow = ref(false)

const tagModeGroups = computed(() => {
  const groups = {}
  tagOptions.value.forEach(tag => {
    const mode = tag.tag_mode || '未分类'
    if (!groups[mode]) {
      groups[mode] = []
    }
    groups[mode].push(tag)
  })
  return groups
})
const currentTagNames = computed(() => {
  if (!selectedTagMode.value) return []
  return tagModeGroups.value[selectedTagMode.value] || []
})

// 选择标签（支持多选）
const handleTagSelect = (tagId) => {
  if (!Array.isArray(queryItems.value.case_tags)) {
    queryItems.value.case_tags = []
  }
  const index = queryItems.value.case_tags.indexOf(tagId)
  if (index > -1) {
    // 如果已选中，则取消选择
    queryItems.value.case_tags.splice(index, 1)
  } else {
    // 如果未选中，则添加
    queryItems.value.case_tags.push(tagId)
  }
}

// 加载项目列表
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
    console.error(t('views.autotest.testcase.project_load_failed'), error)
  } finally {
    projectLoading.value = false
  }
}

// 加载标签列表
const loadTags = async (projectId = null) => {
  try {
    tagLoading.value = true
    const res = await api.getTagList({
      page: 1,
      page_size: 1000,
      state: 0
    })
    if (res?.data) {
      // 如果选择了项目，则过滤该项目的标签；否则显示所有标签
      if (projectId) {
        tagOptions.value = res.data.filter(tag => tag.tag_project === projectId)
      } else {
        tagOptions.value = res.data
      }
      selectedTagMode.value = null
    }
  } catch (error) {
    console.error(t('views.autotest.testcase.tag_load_failed'), error)
    tagOptions.value = []
  } finally {
    tagLoading.value = false
  }
}

// 获取选中的标签名称（用于显示）
const getSelectedTagNames = () => {
  const tags = queryItems.value.case_tags
  if (!Array.isArray(tags) || tags.length === 0) {
    return ''
  }
  const names = tags
      .map(tagId => tagOptions.value.find(t => t.tag_id === tagId)?.tag_name)
      .filter(name => name)
  return names.join(', ')
}

// 判断标签是否被选中
const isTagSelected = (tagId) => {
  const tags = queryItems.value.case_tags
  return Array.isArray(tags) && tags.includes(tagId)
}

// 确保 case_tags 始终是数组
watch(() => queryItems.value.case_tags, (newVal) => {
  if (newVal !== null && newVal !== undefined && !Array.isArray(newVal)) {
    queryItems.value.case_tags = []
  }
}, { immediate: true })

// 应用筛选变化时清理旧目录并同步树选中态；目录树主动选择时保留本次目录值
watch(() => queryItems.value.case_project, (newVal, oldVal) => {
  loadTags(newVal)
  if (!applyingTreeSelection && newVal !== oldVal) queryItems.value.case_folder_id = null
  nextTick(() => folderTreeRef.value?.syncSelection(newVal, queryItems.value.case_folder_id))
})
watch(() => queryItems.value.case_folder_id, () => {
  nextTick(() => folderTreeRef.value?.syncSelection(queryItems.value.case_project, queryItems.value.case_folder_id))
})

onMounted(() => {
  // 所属应用、所属标签：进入页面时默认加载，供搜索条件使用
  loadProjects()
  loadTags()
  // 用例列表由 CrudTable 首次挂载自动查询
})


// 新建用例继承当前树选中的应用和目录，编辑器内仍可调整
const customHandleAdd = () => {
  const caseInfo = queryItems.value.case_project
      ? { case_project: queryItems.value.case_project, case_folder_id: queryItems.value.case_folder_id }
      : null
  openCaseEditor(caseInfo ? { caseInfo: JSON.stringify(caseInfo) } : {})
}

// 使用 computed 使 columns 依赖 runLoading / 分页元数据，点击运行或翻页后表格会重新渲染
const columns = computed(() => {
  const { page, page_size } = listPaginationMeta.value
  const seqBase = (page - 1) * page_size
  return [
    { type: 'selection', fixed: 'left', width: 50 },
    {
      title: t('views.autotest.testcase.col_seq'),
      key: '__seq',
      width: 50,
      align: 'center',
      fixed: 'left',
      render(_row, rowIndex) {
        return seqBase + rowIndex + 1
      },
    },
    {
      title: t('views.autotest.testcase.col_type'),
      key: 'case_type',
      width: 100,
      align: 'center',
      ellipsis: {tooltip: true},
      render(row) {
        return renderToneTag(h, CASE_TYPE_TONE[row.case_type] || 'unknown', row.case_type)
      },
    },
    {
      title: t('views.autotest.testcase.col_name'),
      key: 'case_name',
      width: 300,
      align: 'center',
      ellipsis: {tooltip: true},
      render(row) {
        const name = row.case_name || ''
        // 名称链接是编辑入口，无编辑接口权限时降级为纯文本
        if (!hasCaseApiPermission('post', '/autotest/case/update')) {
          return name
        }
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
                openCaseEdit(row)
              },
            },
            name
        )
      },
    },
    {
      title: t('views.autotest.testcase.col_desc'),
      key: 'case_desc',
      width: 300,
      align: 'center',
      ellipsis: {tooltip: true},
    },
    {
      title: t('views.autotest.testcase.col_attr'),
      key: 'case_attr',
      width: 100,
      align: 'center',
      ellipsis: {tooltip: true},
      render(row) {
        return renderToneTag(h, CASE_ATTR_TONE[row.case_attr] || 'unknown', row.case_attr)
      },
    },
    {
      title: t('views.autotest.testcase.col_project'),
      key: 'case_project',
      width: 150,
      align: 'center',
      ellipsis: {tooltip: true},
      render(row) {
        return h('span', row.case_project?.project_name || '')
      },
    },
    {
      title: t('views.autotest.testcase.col_tags'),
      key: 'case_tags',
      width: 150,
      align: 'center',
      render(row) {
        // 标签列统一为纯文本（不再用徽章），多标签以「、」连接，超长由列的 ellipsis 处理
        const tags = row.case_tags ?? []
        if (!tags.length) return h('span', '-')
        return h('span', { title: tags.map((tag) => tag.tag_name).join('、') }, tags.map((tag) => tag.tag_name).join('、'))
      },
    },
    {
      title: t('views.autotest.testcase.col_result'),
      key: 'case_state',
      width: 100,
      align: 'center',
      render(row) {
        // case_state: null=未执行过, true=成功, false=失败
        if (row.case_state == null) return h('span', '-')
        return renderToneTag(h, row.case_state ? 'success' : 'error', row.case_state ? t('common.label.success') : t('common.label.failed'))
      },
    },
    {
      title: t('views.autotest.testcase.col_steps'),
      key: 'case_steps',
      width: 100,
      align: 'center',
      ellipsis: {tooltip: true},
    },
    {
      title: t('views.autotest.testcase.col_version'),
      key: 'case_version',
      width: 100,
      align: 'center',
      ellipsis: {tooltip: true},
    },
    {
      title: t('views.autotest.testcase.col_owner'),
      key: 'owner_user',
      width: 150,
      align: 'center',
      ellipsis: {tooltip: true},
    },
    {
      title: t('views.autotest.testcase.col_updated_by'),
      key: 'updated_user',
      width: 150,
      align: 'center',
      ellipsis: {tooltip: true},
    },
    {
      title: t('views.autotest.testcase.col_updated_time'),
      key: 'updated_time',
      width: 180,
      align: 'center',
      render(row) {
        return h('span', formatDateTime(row.updated_time))
      },
    },
    {
      title: t('views.autotest.testcase.col_created_by'),
      key: 'created_user',
      width: 150,
      align: 'center',
      ellipsis: {tooltip: true},
    },
    {
      title: t('views.autotest.testcase.col_created_time'),
      key: 'created_time',
      width: 180,
      align: 'center',
      render(row) {
        return h('span', formatDateTime(row.created_time))
      },
    },
    {
      title: t('common.label.actions'),
      key: 'actions',
      width: 80,
      align: 'center',
      fixed: 'right',
      render(row) {
        const dropdownOptions = []
        // 复制会产生新用例（保存走新增），因此受新增接口权限约束
        if (canCreateCase.value) {
          dropdownOptions.push({
            label: t('views.autotest.testcase.action_copy'),
            key: 'copy',
            icon: renderIcon('material-symbols:content-copy-outline', {size: 16}),
            disabled: copyLoading.value,
            onClick: () => handleCopyCase(row),
          })
        }
        // autotest 全员可编辑，按钮仅受接口权限约束；删除另需归属人
        if (hasCaseApiPermission('post', '/autotest/case/update')) {
          dropdownOptions.push({
            label: t('views.autotest.testcase.action_edit'),
            key: 'edit',
            icon: renderIcon('material-symbols:edit-outline', {size: 16}),
            onClick: () => openCaseEdit(row),
          })
          dropdownOptions.push({
            label: '移动目录',
            key: 'move-folder',
            icon: renderIcon('material-symbols:drive-file-move-outline', {size: 16}),
            onClick: () => openMoveFolder(row),
          })
        }
        // 历史模态框的数据来自报告查询接口
        if (hasCaseApiPermission('post', '/autotest/report/search')) {
          dropdownOptions.push({
            label: t('views.autotest.testcase.action_history'),
            key: 'history',
            icon: renderIcon('material-symbols:history', {size: 16}),
            onClick: () => openHistoryModal(row),
          })
        }
        // 删除使用 NPopconfirm（对齐用户管理）；需独立按钮作触发器，故不放在「更多」内
        const actions = []
        if (hasCaseApiPermission('post', '/autotest/step/execute_or_debugging')) {
          actions.push(
              h(
                  NButton,
                  {
                    size: 'tiny',
                    quaternary: true,
                    type: 'primary',
                    loading: runLoading.value && runningCaseId.value === (row.case_id ?? null),
                    disabled: runLoading.value,
                    onClick: () => openRunModal(row),
                  },
                  {
                    default: () => t('views.autotest.testcase.action_run'),
                    icon: renderIcon('material-symbols:play-arrow', {size: 16}),
                  }
              )
          )
        }
        if (hasCaseApiPermission('delete', '/autotest/case/delete') && userStore.canDeleteData(row.owner_user, row.can_delete)) {
          actions.push(
              h(
                  NPopconfirm,
                  {
                    onPositiveClick: () => handleDelete({case_id: row.case_id}),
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
                              default: () => t('common.buttons.delete'),
                              icon: renderIcon('material-symbols:delete-outline', {size: 16}),
                            }
                        ),
                    default: () => h('div', {}, t('views.autotest.testcase.confirm_delete_one')),
                  }
              )
          )
        }
        actions.push(
            h(
                NDropdown,
                {
                  trigger: 'click',
                  options: dropdownOptions.map((opt) => ({
                    label: opt.label,
                    key: opt.key,
                    icon: opt.icon,
                    disabled: opt.disabled,
                  })),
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
                            default: () => t('views.autotest.testcase.more'),
                            icon: renderIcon('material-symbols:more-horiz', {size: 16}),
                          }
                      ),
                }
            )
        )
        return actions
      },
    },
  ]
})


</script>

<template>
  <NLayout has-sider wh-full>
    <CaseFolderTree ref="folderTreeRef" @select="handleFolderSelect" />
    <NLayoutContent>
      <CommonPage show-footer :title="t('views.autotest.testcase.title')">

    <!--  搜索&表格  -->
    <CrudTable
        ref="$table"
        v-model:query-items="queryItems"
        v-model:checked-row-keys="checkedRowKeys"
        :query-bar-props="queryBarProps"
        :is-pagination="true"
        :columns="columns"
        :get-data="fetchCaseList"
        :row-key="'case_id'"
        :scroll-x="2500"
        :single-line="true"
        @pagination-meta="onListPaginationMeta"
        @query-bar-create="customHandleAdd"
        @query-bar-delete="handleBatchDelete"
        @query-bar-action="onQueryBarAction">

      <!--  搜索  -->
      <template #queryBar>
        <QueryBarItem :label="t('views.autotest.testcase.label_name')">
          <NInput
              v-model:value="queryItems.case_name"
              clearable
              type="text"
              :placeholder="t('views.autotest.testcase.placeholder_name')"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.testcase.label_attr')">
          <NSelect
              v-model:value="queryItems.case_attr"
              :options="caseAttrOptions"
              clearable
              :placeholder="t('views.autotest.testcase.placeholder_attr')"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.testcase.label_type')">
          <NSelect
              v-model:value="queryItems.case_type"
              :options="caseTypeOptions"
              clearable
              :placeholder="t('views.autotest.testcase.placeholder_type')"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.testcase.label_project')">
          <NSelect
              v-model:value="queryItems.case_project"
              :options="projectOptions"
              :loading="projectLoading"
              clearable
              filterable
              :placeholder="t('views.autotest.testcase.placeholder_project')"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.testcase.label_tags')">
          <NPopover
              v-model:show="tagPopoverShow"
              trigger="click"
              placement="bottom-start"
              :style="{ width: '400px' }">
            <template #trigger>
              <NInput
                  :value="getSelectedTagNames()"
                  clearable
                  readonly
                  :placeholder="t('views.autotest.testcase.placeholder_tags')"
                  @clear="queryItems.case_tags = []"
                  @click="tagPopoverShow = !tagPopoverShow"
              />
            </template>
            <template #default>
              <div class="tag-picker-panel">
                <div class="tag-picker-col overlay-scroll">
                  <NList v-if="Object.keys(tagModeGroups).length > 0">
                    <NListItem
                        v-for="(tags, mode) in tagModeGroups"
                        :key="mode"
                        :class="{ 'tag-mode-selected': selectedTagMode === mode, 'tag-mode-item': true }"
                        @click="selectedTagMode = mode">
                      <span class="tag-mode-text" :title="mode">{{ mode }}</span>
                    </NListItem>
                  </NList>
                  <div v-else class="autotest-empty-hint">
                    {{ tagLoading ? t('views.autotest.testcase.tag_loading') : t('views.autotest.testcase.tag_empty') }}
                  </div>
                </div>
                <div class="tag-picker-col tag-picker-col--names overlay-scroll">
                  <NList v-if="selectedTagMode && currentTagNames.length > 0">
                    <NListItem
                        v-for="tag in currentTagNames"
                        :key="tag.tag_id"
                        :class="{ 'tag-name-selected': isTagSelected(tag.tag_id) }"
                        class="tag-list-item"
                        @click="handleTagSelect(tag.tag_id)">
                      <span class="tag-checkbox">{{ isTagSelected(tag.tag_id) ? '✓ ' : '' }}</span>
                      <span class="tag-name-text" :title="tag.tag_name">{{ tag.tag_name }}</span>
                    </NListItem>
                  </NList>
                  <div v-else class="autotest-empty-hint">
                    {{ selectedTagMode ? t('views.autotest.testcase.tag_empty_category') : t('views.autotest.testcase.tag_pick_category') }}
                  </div>
                </div>
              </div>
            </template>
          </NPopover>
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.testcase.label_owner')">
          <NInput
              v-model:value="queryItems.owner_user"
              clearable
              type="text"
              :placeholder="t('views.autotest.testcase.placeholder_owner')"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.testcase.label_created_by')">
          <NInput
              v-model:value="queryItems.created_user"
              clearable
              type="text"
              :placeholder="t('views.autotest.testcase.placeholder_created_by')"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem :label="t('views.autotest.testcase.label_updated_by')">
          <NInput
              v-model:value="queryItems.updated_user"
              clearable
              type="text"
              :placeholder="t('views.autotest.testcase.placeholder_updated_by')"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
      </template>

    </CrudTable>

    <!-- 转让对话框：普通用户仅可转让本人用例，管理员/超级用户可转让所有人的用例；转入人从真实用户中选择 -->
    <NModal
        v-model:show="transferShow"
        preset="card"
        class="transfer-case-modal kc-modal--w-sm"
        :title="t('views.autotest.testcase.transfer_title')">
      <NForm :model="transferForm" label-placement="top" require-mark-placement="right-hanging" size="small">
        <NFormItem :label="t('views.autotest.testcase.label_transfer_target')" required>
          <NSelect
              v-model:value="transferForm.next_owner_user"
              :options="transferUserOptions"
              :loading="transferUserLoading"
              clearable
              filterable
              :placeholder="t('views.autotest.testcase.placeholder_transfer_target')" />
        </NFormItem>
        <NFormItem :label="t('views.autotest.testcase.label_transfer_desc')">
          <NInput
              v-model:value="transferForm.transfer_desc"
              type="textarea"
              :maxlength="2048"
              :placeholder="t('views.autotest.testcase.placeholder_transfer_desc')" />
        </NFormItem>
      </NForm>
      <template #footer>
        <div class="transfer-footer">
          <span class="transfer-selected-hint">
            {{ t('views.autotest.testcase.selected_prefix') }} <span class="transfer-selected-count">{{ transferCaseRows.length }}</span>{{ t('views.autotest.testcase.transfer_selected_suffix') }}
          </span>
          <NSpace justify="end">
            <NButton @click="transferShow = false">{{ t('common.buttons.cancel') }}</NButton>
            <NButton type="primary" :loading="transferLoading" @click="submitTransfer">{{ t('common.buttons.confirm') }}</NButton>
          </NSpace>
        </div>
      </template>
    </NModal>

    <!-- 导入公共接口对话框：点击或拖拽上传模板xlsx；解析不合规行明细在框内展示便于修稿后重试，落库结果在异步中心查看 -->
    <NModal
        v-model:show="importScriptShow"
        preset="card"
        class="import-script-modal kc-modal--w-lg"
        :title="t('views.autotest.testcase.import_public_api')">
      <NCard tag="section" size="small" bordered class="kc-section">
        <template #header>
          <NAlert type="info" :bordered="false" :show-icon="false" class="section-hint">
            <div class="section-hint-content">
              <span class="section-hint-title">{{ t('views.autotest.testcase.template_hint_title') }}</span>
              <span class="section-hint-desc">{{ t('views.autotest.testcase.template_hint_desc') }}</span>
            </div>
          </NAlert>
        </template>
        <NUpload
            v-model:file-list="importFileList"
            :max="1"
            accept=".xlsx"
            :default-upload="false"
            directory-dnd>
          <NUploadDragger>
            <TheIcon icon="material-symbols:upload" :size="40" class="import-drag-icon" />
            <div class="import-drag-text">{{ t('views.autotest.testcase.template_drag') }}</div>
          </NUploadDragger>
        </NUpload>
        <NAlert
            v-if="importErrors.length"
            type="error"
            :title="t('views.autotest.testcase.import_cancelled')"
            style="margin-top: var(--kc-space-3)">
          <div class="import-error-list">
            <div v-for="(item, index) in importErrors" :key="index">{{ t('views.autotest.testcase.invalid_row_prefix') }}{{ item.row }}行：{{ item.reason }}</div>
          </div>
        </NAlert>
      </NCard>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="importScriptShow = false">{{ t('common.buttons.cancel') }}</NButton>
          <NButton type="primary" :loading="importLoading" @click="submitImportScript">{{ t('common.buttons.confirm') }}</NButton>
        </NSpace>
      </template>
    </NModal>

    <!-- 公共接口转脚本对话框：为勾选的公共接口逐个按复制/引用模式生成独立脚本(异步任务，结果在异步中心查看) -->
    <NModal
        v-model:show="generateScriptShow"
        preset="card"
        class="generate-script-modal kc-modal--w-md"
        :title="t('views.autotest.testcase.generate_script')">
      <NCard tag="section" size="small" bordered class="kc-section">
        <template #header>
          <NAlert type="info" :bordered="false" :show-icon="false" class="section-hint">
            <div class="section-hint-content">
              <span class="section-hint-title">
                {{ generateForm.generate_mode === 'quote' ? t('views.autotest.testcase.gen_mode_quote') : t('views.autotest.testcase.gen_mode_copy') }}
              </span>
              <span class="section-hint-desc">
                {{ generateForm.generate_mode === 'quote'
                    ? t('views.autotest.testcase.gen_hint_quote')
                    : t('views.autotest.testcase.gen_hint_copy') }}
              </span>
            </div>
          </NAlert>
        </template>
        <NForm :model="generateForm" label-placement="top"
          require-mark-placement="right-hanging" size="small">
          <NFormItem :label="t('views.autotest.testcase.label_gen_mode')" required>
            <NRadioGroup v-model:value="generateForm.generate_mode">
              <NRadio v-for="option in generateModeOptions" :key="option.value" :value="option.value">
                {{ option.label }}
              </NRadio>
            </NRadioGroup>
          </NFormItem>
          <NFormItem :label="t('views.autotest.testcase.label_script_type')" required>
            <NRadioGroup v-model:value="generateForm.case_type">
              <NRadio
                  v-for="option in generateTypeOptions"
                  :key="option.value"
                  :value="option.value"
                  :disabled="option.disabled">
                {{ option.label }}
              </NRadio>
            </NRadioGroup>
          </NFormItem>
          <NFormItem :label="t('views.autotest.testcase.col_project')" required>
            <NSelect
                v-model:value="generateForm.case_project"
                :options="projectOptions"
                :loading="projectLoading"
                clearable
                filterable
                :placeholder="t('views.autotest.testcase.placeholder_project')"
            />
          </NFormItem>
          <NFormItem :label="t('views.autotest.testcase.col_tags')" :required="generateTagRequired">
            <NPopover
                v-model:show="generateTagPopoverShow"
                trigger="click"
                placement="bottom-start"
                :style="{ width: '400px' }">
              <template #trigger>
                <NInput
                    :value="getGenerateSelectedTagNames()"
                    clearable
                    readonly
                    :placeholder="t('views.autotest.testcase.placeholder_tags')"
                    @clear="generateForm.case_tags = []"
                    @click="generateTagPopoverShow = !generateTagPopoverShow"
                />
              </template>
              <template #default>
                <div class="tag-picker-panel">
                  <div class="tag-picker-col overlay-scroll">
                    <NList v-if="Object.keys(tagModeGroups).length > 0">
                      <NListItem
                          v-for="(tags, mode) in tagModeGroups"
                          :key="mode"
                          :class="{ 'tag-mode-selected': generateSelectedTagMode === mode, 'tag-mode-item': true }"
                          @click="generateSelectedTagMode = mode">
                        <span class="tag-mode-text" :title="mode">{{ mode }}</span>
                      </NListItem>
                    </NList>
                    <div v-else class="autotest-empty-hint">
                      {{ tagLoading ? t('views.autotest.testcase.tag_loading') : t('views.autotest.testcase.tag_empty') }}
                    </div>
                  </div>
                  <div class="tag-picker-col tag-picker-col--names overlay-scroll">
                    <NList v-if="generateSelectedTagMode && generateCurrentTagNames.length > 0">
                      <NListItem
                          v-for="tag in generateCurrentTagNames"
                          :key="tag.tag_id"
                          :class="{ 'tag-name-selected': isGenerateTagSelected(tag.tag_id) }"
                          class="tag-list-item"
                          @click="handleGenerateTagSelect(tag.tag_id)">
                        <span class="tag-checkbox">{{ isGenerateTagSelected(tag.tag_id) ? '✓ ' : '' }}</span>
                        <span class="tag-name-text" :title="tag.tag_name">{{ tag.tag_name }}</span>
                      </NListItem>
                    </NList>
                    <div v-else class="autotest-empty-hint">
                      {{ generateSelectedTagMode ? t('views.autotest.testcase.tag_empty_category') : t('views.autotest.testcase.tag_pick_category') }}
                    </div>
                  </div>
                </div>
              </template>
            </NPopover>
          </NFormItem>
          <NFormItem :label="t('views.autotest.testcase.col_attr')" required>
            <NSelect
                v-model:value="generateForm.case_attr"
                :options="caseAttrOptions"
                clearable
                :placeholder="t('views.autotest.testcase.placeholder_attr')"
            />
          </NFormItem>
        </NForm>
      </NCard>
      <template #footer>
        <div class="generate-footer">
          <span class="generate-selected-hint">
            {{ t('views.autotest.testcase.selected_prefix') }} <span class="generate-selected-count">{{ generateSelectedCount }}</span> 条
          </span>
          <NSpace justify="end">
            <NButton @click="generateScriptShow = false">{{ t('common.buttons.cancel') }}</NButton>
            <NButton type="primary" :loading="generateLoading" @click="submitGenerateScript">{{ t('common.buttons.confirm') }}</NButton>
          </NSpace>
        </div>
      </template>
    </NModal>

    <NModal
        v-model:show="moveFolderShow"
        preset="card"
        class="kc-modal--w-sm"
        title="移动目录">
      <NForm label-placement="top" require-mark-placement="right-hanging" size="small">
        <NFormItem label="目标目录">
          <CaseFolderTreeSelect
              v-model:value="moveFolderId"
              :project-id="moveProjectId"
              placeholder="请选择目标目录，应用根目录可清空原目录"
          />
        </NFormItem>
      </NForm>
      <template #footer>
        <NSpace justify="end">
          <NButton @click="moveFolderShow = false">取消</NButton>
          <NButton type="primary" :loading="moveFolderLoading" @click="submitMoveFolder">确认</NButton>
        </NSpace>
      </template>
    </NModal>

    <ExecConfigModal ref="execConfigModalRef" v-model:run-loading="runLoading" />
    <CaseHistoryDrawer
        v-model:show="historyModalVisible"
        :case-row="historyCaseRow"
        modal
    />
      </CommonPage>
    </NLayoutContent>
  </NLayout>
</template>


<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 导入公共接口弹窗：拖拽上传区提示 */
.import-drag-icon {
  color: var(--n-text-color-3);
  margin-bottom: var(--kc-space-2);
}

.import-drag-text {
  font-size: var(--kc-fs-md);
}

.import-error-list {
  max-height: 240px;
  overflow-y: auto;
  line-height: 1.8;
}

:deep(.n-collapse-item__header) {
  padding: var(--kc-space-3);
}

.tag-mode-selected {
  background-color: var(--n-color-primary-hover);
  font-weight: 500;
}

/* 用例列表查询：标签二级选择面板 */
.tag-picker-panel {
  display: flex;
  height: 300px;
  width: 400px;
}

.tag-picker-col {
  width: 45%;
  overflow-x: hidden;
  overflow-y: auto;
}

.tag-picker-col--names {
  width: 50%;
}

.tag-name-selected {
  background-color: var(--n-color-primary-hover);
  font-weight: 500;
}

:deep(.n-list-item) {
  transition: background-color var(--kc-dur-base);
}

:deep(.n-list-item:hover) {
  background-color: var(--n-color-hover);
}


/* 标签列表项样式 */
.tag-list-item {
  cursor: pointer;
  padding: var(--kc-space-2) var(--kc-space-3);
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
}

.tag-checkbox {
  flex-shrink: 0;
  width: 16px;
  text-align: center;
  color: var(--autotest-tone-success);
  font-weight: bold;
}

.tag-name-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 标签分类列表项样式 */
.tag-mode-item {
  cursor: pointer;
  padding: var(--kc-space-2) var(--kc-space-3);
}

.tag-mode-text {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  width: 100%;
}

.generate-script-modal > :deep(.n-card__content),
.import-script-modal > :deep(.n-card__content) {
  max-height: calc(100vh - 180px);
  overflow-y: auto;
}

.transfer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-3);
}

.transfer-selected-hint {
  color: var(--n-text-color-3);
  font-size: var(--kc-fs-sm);
}

.transfer-selected-count {
  color: var(--primary-color, #F4511E);
}

/* 脚本生成弹窗：已选接口数量提示，数量用主题色强调 */
.generate-selected-hint {
  color: var(--n-text-color-3);
  font-size: var(--kc-fs-sm);
}

.generate-selected-count {
  color: var(--primary-color, #F4511E);
}

</style>
