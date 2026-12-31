<template>
  <AppPage>
    <div>
      <CaseInfoPanel
          ref="caseInfoPanelRef"
          :debug-loading="debugLoading"
          :save-loading="saveLoading"
          :tree-mode="treeMode"
          @case-type-change="onCaseTypeChange"
          @debug="handleDebug"
          @save="handleSaveAll"
          @history="openCaseHistory"
          @request-tree-mode-change="handleTreeModeChange"
      />
    </div>
    <div class="page-container">
      <StepSourceJsonPanel
          v-if="!treeMode"
          v-model="sourceJsonText"
          :apply-loading="sourceJsonApplyLoading"
          @reset="resetSourceJson"
          @apply="applySourceJsonFromEditor"
      />
      <div v-else class="steps-split-layout">
        <div
            v-show="!leftPanelCollapsed"
            class="left-column"
            :style="{ width: `${leftPanelWidth}px` }"
        >
          <n-card size="small" class="step-card kc-hover-border">
            <template #header>
              <div class="step-header">
                <span class="step-count">{{ totalStepsCount }}个步骤</span>
                <n-button
                    text
                    size="small"
                    @click="toggleAllExpand"
                    :title="isAllExpanded ? '折叠所有步骤' : '展开所有步骤'"
                >
                  <template #icon>
                    <TheIcon
                        :icon="toggleAllExpandIcon(isAllExpanded)"/>
                  </template>
                </n-button>
              </div>
            </template>
            <div
                class="step-tree-container overlay-scroll"
                @dragover="handleDragOverOnRootSpace"
                @dragleave="handleDragLeaveOnRootSpace"
                @drop="handleDropOnRootSpace"
            >
              <template v-for="(step, index) in steps" :key="step.id">
                <div class="step-insert-indicator" :style="rootInsertIndicatorStyle(step.id, 'before')"></div>
                <div
                    class="step-item"
                    :class="{
                    'is-selected': selectedKeys.includes(step.id),
                    'is-skipped': !!step.step_is_skipped,
                    'is-skip-inherited': isStepSkipInherited(step.id),
                    'is-container': isStepNodeExpandable(step),
                    'is-drag-target': dragState.draggingId && stepDefinitions[step.type]?.allowChildren, // 所有 loop/if 步骤的普通高亮
                    'is-drag-over': dragState.dragOverId === step.id && stepDefinitions[step.type]?.allowChildren // 焦点高亮
                  }"
                    :draggable="true"
                    @dragstart="handleDragStart($event, step.id, null, index)"
                    @dragover.prevent="handleDragOver($event, step.id, null)"
                    @dragleave="handleDragLeave($event, step.id)"
                    @drop="handleDrop($event, step.id, null, index)"
                    @click="handleSelect([step.id])"
                >
                  <div class="step-item-distance">
                    <!-- 父级步骤名称-->
                    <span class="step-name" :title="step.name">
                      <span
                          v-if="isStepNodeExpandable(step)"
                          class="step-twist"
                          role="button"
                          :title="isStepNodeExpanded(step) ? '折叠' : '展开'"
                          :aria-expanded="isStepNodeExpanded(step)"
                          @click.stop="toggleStepNodeExpand(step, $event)"
                      >
                        <TheIcon :icon="stepTwistIcon(isStepNodeExpanded(step))" :size="13"/>
                      </span>
                      <span v-else class="step-twist is-placeholder" aria-hidden="true"></span>
                      <TheIcon
                          :icon="getStepIcon(step.type)"
                          :size="16"
                          class="step-icon"
                          :class="getStepIconClass(step.type)"
                      />
                      <StepMethodText :step="step"/>
                      <span class="step-name-text">{{ getStepDisplayName(step.name, step.id) }}</span>
                      <span v-if="getCollapsedChildCount(step)" class="step-collapsed-count">{{ getCollapsedChildCount(step) }} 步</span>
                      <span class="step-number">#{{ getStepNumber(step.id) }}</span>
                      <span class="step-actions">
                        <n-button
                            text
                            size="tiny"
                            @click.stop="toggleSkipStep(step.id, $event)"
                            class="action-btn"
                            :title="step.step_is_skipped ? '取消注释(恢复执行)' : '注释(跳过执行)'"
                        >
                          <template #icon>
                            <TheIcon
                                :icon="stepSkipIcon(step.step_is_skipped)"
                                :size="14"
                            />
                          </template>
                        </n-button>
                        <n-button
                            text
                            size="tiny"
                            @click.stop="handleCopyStep(step.id)"
                            class="action-btn"
                            title="复制当前步骤"
                        >
                          <template #icon>
                            <TheIcon :icon="STEP_TREE_ACTION_ICONS.copy" :size="14"/>
                          </template>
                        </n-button>
                        <n-popconfirm @positive-click="handleDeleteStep(step.id)" @click.stop>
                          <template #trigger>
                            <n-button text size="tiny" type="error" class="action-btn" title="删除当前步骤">
                              <template #icon>
                                <TheIcon :icon="STEP_TREE_ACTION_ICONS.remove" :size="14"/>
                              </template>
                            </n-button>
                          </template>
                          确认删除该步骤?
                        </n-popconfirm>
                      </span>
                    </span>
                    <RecursiveStepChildren
                        v-if="stepDefinitions[step.type]?.allowChildren"
                        :step="step"
                        :depth="1"
                    />
                    <!-- 引用步骤：展示公共脚本内的步骤（只读、递归子级，不参与保存；默认展开） -->
                    <div v-if="(step.type === 'quote_public_script' || step.type === 'quote_public_api') && isQuoteExpanded(step.id)" class="quote-inner-steps">
                      <div class="quote-inner-list">
                        <div
                            v-for="(item, idx) in getQuoteStepsFlattened(quoteStepsMap[step.id] || [])"
                            :key="'quote-' + step.id + '-' + idx + '-' + (item.step.id || '')"
                            class="step-item quote-inner-item"
                            :class="{
                              'is-selected': selectedKeys.includes(getQuoteInnerKey(step.id, idx)),
                              'is-skipped': !!item.step.step_is_skipped || !!step.step_is_skipped,
                            }"
                            :style="{ marginLeft: (item.depth * 20) + 'px' }"
                            @click.stop="handleSelect([getQuoteInnerKey(step.id, idx)])"
                        >
                          <span class="step-name" :title="item.step.name || '步骤'">
                            <span class="step-twist is-placeholder" aria-hidden="true"></span>
                            <TheIcon
                                :icon="getStepIcon(item.step.type)"
                                :size="16"
                                class="step-icon"
                                :class="getStepIconClass(item.step.type)"
                            />
                            <StepMethodText :step="item.step"/>
                            <span class="step-name-text">{{ item.step.name || '步骤' }}</span>
                            <span class="step-number">#{{ idx + 1 }}</span>
                          </span>
                        </div>
                        <div v-if="!getQuoteStepsFlattened(quoteStepsMap[step.id] || []).length" class="quote-inner-empty">暂无步骤</div>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="step-insert-indicator" :style="rootInsertIndicatorStyle(step.id, 'after')"></div>
              </template>
              <AddStepPopover
                  v-if="!isPublicApiCase || steps.length === 0"
                  :is-public-family-case="isPublicFamilyCase"
                  :is-public-api-case="isPublicApiCase"
                  @select="(key) => handleAddStep(key, null)"
              />
              <!-- 批量上传数据源：隐藏文件选择框，由「添加步骤-数据驱动」触发 -->
              <input
                  ref="batchUploadFileRef"
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  style="display: none"
                  @change="onBatchUploadFileChange"
              />
            </div>
          </n-card>
        </div>
        <div
            v-show="!leftPanelCollapsed"
            class="steps-split-resizer"
            :class="{ 'is-resizing': leftPanelResizing }"
            role="separator"
            aria-orientation="vertical"
            aria-label="调整步骤树宽度"
            title="拖动调整宽度 · 双击折叠"
            @mousedown="startResizeLeftPanel"
            @dblclick.prevent="collapseLeftPanel"
        >
          <span class="steps-split-resizer__line" aria-hidden="true" />
          <span class="steps-split-resizer__handle" aria-hidden="true">
            <TheIcon icon="gravity-ui:arrows-expand" :size="14" />
          </span>
        </div>
        <div class="right-column steps-split-main">
          <div class="config-panel overlay-scroll">
            <component
                v-if="currentStep"
                ref="activeStepEditorRef"
                :key="selectedKeys[0] || currentStep.id"
                :is="editorComponent"
                v-bind="editorComponentProps"
                @update:config="(val) => { if (!currentStep?.isQuoteInner) updateStepConfig(currentStep.id, val) }"
                @update:quote-overlay="updateQuoteOverlayConfig"
            />
            <n-empty v-else description="请选择左侧步骤或添加新步骤"/>
          </div>
        </div>
        <button
            v-if="leftPanelCollapsed"
            type="button"
            class="steps-split-expand"
            title="展开步骤树"
            @click="expandLeftPanel"
        >
          <TheIcon icon="gravity-ui:chevron-right" :size="16" />
        </button>
      </div>
    </div>

    <ScriptSelectDrawer
        ref="scriptSelectDrawerRef"
        v-model:show="quotePublicScriptDrawerVisible"
        v-model:query-items="quotePublicScriptQueryItems"
        :script-drawer-mode="scriptDrawerMode"
        :columns="quotePublicScriptColumns"
        :get-data="getScriptListForDrawer"
        :case-type-options-for-copy="caseTypeOptionsForCopy"
        :selected-for-copy="selectedForCopy"
        :selected-for-quote="selectedForQuote"
        :quote-multi-select="isQuoteMultiSelect"
        :confirm-loading="scriptConfirmLoading"
        @confirm-copy="confirmCopySteps"
        @confirm-quote="confirmQuoteSelection"
    />

    <ExecConfigModal
        ref="execConfigModalRef"
        v-model:debug-loading="debugLoading"
    />

    <CaseHistoryDrawer
        v-model:show="historyDrawerVisible"
        :case-row="historyCaseRow"
        :single-dataset-only="true"
    />
  </AppPage>
</template>

<script setup>
/**
 * index.vue — API 自动化「用例编辑」页编排层
 *
 * 本文件：左侧步骤树、右侧动态编辑器、步骤树 CRUD、前后端映射、保存/加载。
 * CaseInfoPanel：用例信息；ExecConfigModal：调试配置；ScriptSelectDrawer：选脚本；AddStepPopover：添加步骤菜单。
 */
defineOptions({ name: '用例编辑' })
import {computed, h, nextTick, onActivated, onMounted, provide, ref, watch} from 'vue'
import {useRoute, useRouter} from 'vue-router'
import {
  NButton,
  NCard,
  NEmpty,
  NPopconfirm,
  useMessage
} from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import {formatDateTime, getToken} from '@/utils'
import {CASE_ATTR_TONE, CASE_TYPE_TONE, renderToneTag} from '@/utils/common/toneTag'
import AppPage from "@/components/page/AppPage.vue";
import CaseInfoPanel from './components/CaseInfoPanel.vue'
import StepSourceJsonPanel from './components/StepSourceJsonPanel.vue'
import CaseHistoryDrawer from '@/views/api_automation/testcase/components/CaseHistoryDrawer.vue'
import ScriptSelectDrawer from './components/ScriptSelectDrawer.vue'
import ExecConfigModal from './components/ExecConfigModal.vue'
import AddStepPopover from './components/AddStepPopover.vue'
import RecursiveStepChildren from './components/RecursiveStepChildren.vue'
import StepMethodText from './components/StepMethodText.vue'
import ApiLoopEditor from "@/views/api_automation/loop_controller/index.vue";
import ApiCodeEditor from "@/views/api_automation/run_code_controller/index.vue";
import ApiHttpEditor from "@/views/api_automation/http_controller/index.vue";
import ApiTcpEditor from "@/views/api_automation/tcp_controller/index.vue";
import ApiDatabaseEditor from "@/views/api_automation/database_controller/index.vue";
import ApiRedisEditor from "@/views/api_automation/redis_controller/index.vue";
import ApiFileTransferEditor from "@/views/api_automation/file_transfer_controller/index.vue";
import ApiIfEditor from "@/views/api_automation/condition_controller/index.vue";
import ApiWaitEditor from "@/views/api_automation/wait_controller/index.vue";
import ApiUserVariablesEditor from "@/views/api_automation/user_variables_controller/index.vue";
import ApiQuoteEditor from "@/views/api_automation/quote_controller/index.vue";
import ApiAssertEditor from "@/views/api_automation/assert_controller/index.vue";
import ApiExtractEditor from "@/views/api_automation/extract_controller/index.vue";
import api from "@/api";
import { awaitPendingDataSourceSaves } from '@/composables/step-editor/pendingDataSourceSaves'
import { broadcastCaseSaved } from '@/utils/common/caseEditorSync'
import { mapBackendStep, forEachStep, genLocalStepId } from './utils/stepTreeMap'
import { resolveCaseIdFromSteps, toPositiveCaseId } from './utils/prepareCaseExecute'
import {
  stringifyStepTreePayload,
  stripIdentityFieldsForNewCase,
} from './utils/stepSourceJson'
import {useUserStore, useAutotestStore, useStepEditorStore, useTagsStore, useAppStore} from '@/store'
import { CASE_EDITOR_PATH, resolveCaseEditorKey } from '@/utils/common/caseEditorOpen'
import { useDirtyCheck, useLeftPanelResize, useStepTreeValidation, getFixedBranchStepDisplayName, useStepTreeSerialization, assignStepNumbers, mergeStepTreeWithSuccessDetail, useStepDragDrop, useQuoteSteps, getQuoteInnerKey, getQuoteStepsFlattened, parseQuoteInnerKey, isQuoteStepType, useSourceJsonMode, useDataSourceBatch } from '@/composables/step-editor'
import { STEP_TYPE_ICONS, getStepTypeIcon, getStepTypeIconClass, STEP_TREE_ACTION_ICONS, stepTwistIcon, stepSkipIcon, toggleAllExpandIcon } from './utils/stepIcons'

const message = useMessage()
/** 统一错误提示：优先全局 $message，否则 naive useMessage */
const notifyError = (msg) => {
  if (typeof window !== 'undefined' && typeof window.$message?.error === 'function') {
    window.$message.error(msg)
  } else {
    message.error(msg)
  }
}

// 顺序与 backend/enums/autotest_enum.py AutoTestStepType 一致（图标集中在 utils/stepIcons.js 维护）
const stepDefinitions = {
  user_variables: {label: '用户变量', allowChildren: false, icon: STEP_TYPE_ICONS.user_variables},
  if: {label: '条件分支', allowChildren: true, icon: STEP_TYPE_ICONS.if},
  wait: {label: '等待控制', allowChildren: false, icon: STEP_TYPE_ICONS.wait},
  loop: {label: '循环结构', allowChildren: true, icon: STEP_TYPE_ICONS.loop},
  tcp: {label: 'TCP请求', allowChildren: false, icon: STEP_TYPE_ICONS.tcp},
  http: {label: 'HTTP请求', allowChildren: false, icon: STEP_TYPE_ICONS.http},
  code: {label: '代码请求(Python)', allowChildren: false, icon: STEP_TYPE_ICONS.code},
  database: {label: '数据库请求', allowChildren: false, icon: STEP_TYPE_ICONS.database},
  redis: {label: 'Redis请求', allowChildren: false, icon: STEP_TYPE_ICONS.redis},
  file_transfer: {label: '文件传输', allowChildren: false, icon: STEP_TYPE_ICONS.file_transfer},
  quote_public_script: {label: '引用公共脚本', allowChildren: false, icon: STEP_TYPE_ICONS.quote_public_script},
  quote_public_api: {label: '引用公共接口', allowChildren: false, icon: STEP_TYPE_ICONS.quote_public_api},
  assert: {label: '断言', allowChildren: false, icon: STEP_TYPE_ICONS.assert},
  extract: {label: '提取', allowChildren: false, icon: STEP_TYPE_ICONS.extract},
}

const {
  validateStepNames: validateStepNamesInSteps,
  validateHttpTcpStepsRequired,
  validateJsonBodyInSteps,
  validateXmlBodyInSteps,
  validateDatabaseSteps,
  validateRedisSteps,
  validateFileTransferSteps,
  validateBranchAndLoopSteps,
  validateEmptyKeyInSteps,
  validateExtractAssertInSteps,
} = useStepTreeValidation({ stepDefinitions })

const editorMap = {
  loop: ApiLoopEditor,
  code: ApiCodeEditor,
  tcp: ApiTcpEditor,
  http: ApiHttpEditor,
  database: ApiDatabaseEditor,
  redis: ApiRedisEditor,
  file_transfer: ApiFileTransferEditor,
  if: ApiIfEditor,
  wait: ApiWaitEditor,
  user_variables: ApiUserVariablesEditor,
  quote_public_script: ApiQuoteEditor,
  quote_public_api: ApiQuoteEditor,
  assert: ApiAssertEditor,
  extract: ApiExtractEditor,
}

const steps = ref([])
const selectedKeys = ref([])
const route = useRoute()
const router = useRouter()
const autotestStore = useAutotestStore()
const tagsStore = useTagsStore()
const appStore = useAppStore()
const stepEditorStore = useStepEditorStore()
/**
 * 本实例路由上下文快照：KeepAlive 多实例共存时，休眠实例看到的全局 route 属于别的页签，
 * 只允许在「自己就是当前路由」时同步自有快照，休眠期间冻结——杜绝跨实例串扰
 * （脏标记被清、数据被他页 query 重载、页签被误改名）。
 */
const ownQuery = ref({ ...route.query })
const ownFullPath = ref(route.fullPath)

/** 编辑实例标识：创建即冻结（_tid 终身制；存量无 _tid 页签退化为 case 标识/draft） */
const editorKey = ref(resolveCaseEditorKey(ownFullPath.value))

/** 当前全局路由是否属于本实例（休眠实例一律 false，借此屏蔽全局 route 变化） */
const isCurrentRoute = () =>
  route.path === CASE_EDITOR_PATH && resolveCaseEditorKey(route.fullPath) === editorKey.value

// 仅本实例成为当前路由时跟随全局 route 同步自有快照
watch(
    () => route.fullPath,
    () => {
      if (!isCurrentRoute()) return
      ownFullPath.value = route.fullPath
      ownQuery.value = { ...route.query }
    },
)

const caseId = computed(() => ownQuery.value.case_id || null)
const caseCode = computed(() => ownQuery.value.case_code || null)

/** 从页签 fullPath 解析 case_id / case_code */
function parseCaseFromTagPath(path) {
  try {
    const idx = String(path).indexOf('?')
    if (idx === -1) return { caseId: null, caseCode: null }
    const q = new URLSearchParams(String(path).slice(idx + 1))
    return { caseId: q.get('case_id'), caseCode: q.get('case_code') }
  } catch {
    return { caseId: null, caseCode: null }
  }
}

/** 关闭页签后：清内存缓存并标记下次进入强制拉接口 */
function markCaseNeedsFreshLoad(cid, ccode) {
  autotestStore.clearStepTreeCache(cid, ccode)
  autotestStore.markStepEditorFreshLoad(cid, ccode)
}

/**
 * 源数据「应用」带入的用例标识（路由可能尚无 case_id/case_code）。
 * 序列化 / 保存时优先路由，其次本字段，再次步骤树 original。
 */
const appliedCaseMeta = ref({ case_id: null, case_code: null })
/** 已加载内容对应的路由 case_info 快照：与 appliedCaseMeta 共同判断 keep-alive 重新激活时路由是否变化 */
const loadedCaseInfo = ref(undefined)
/** 加载时的用例级初始变量池快照：零步骤用例/新插入步骤无树节点用例信息时兜底 */
const loadedCaseSessionVariables = ref(null)

/** 用例信息子组件 ref：表单、校验、项目列表 */
const caseInfoPanelRef = ref(null)
/** 当前用例编辑器 ref：用于保存步骤树前先保存数据源 */
const activeStepEditorRef = ref(null)
/** 执行/调试环境配置弹窗 ref */
const execConfigModalRef = ref(null)
/** 引用/复制脚本抽屉 ref */
const scriptSelectDrawerRef = ref(null)

const {
  leftPanelWidth,
  leftPanelCollapsed,
  leftPanelResizing,
  loadLeftPanelWidth,
  startResizeLeftPanel,
  collapseLeftPanel,
  expandLeftPanel,
} = useLeftPanelResize()

/** 布局变化计数器：步骤树折叠/展开/拖拽调宽时递增，通知右侧编辑器内表格重算尺寸 */
const layoutVersion = ref(0)
watch([leftPanelCollapsed, leftPanelWidth], () => {
  layoutVersion.value++
  // 名称可见字数取决于当前树宽，面板变化后需按新宽度重算，避免沿用旧宽度下的截断结果
  if (!leftPanelCollapsed.value) scheduleStepDisplayNameUpdate()
})

const {
  resolveCaseMetaForPayload,
  convertStepToBackend,
  buildUpdateOrCreateTreePayload,
} = useStepTreeSerialization({ steps, caseId, caseCode, appliedCaseMeta, caseInfoPanelRef })

/** 右侧用例编辑器使用的「所属应用」选项（来自 CaseInfoPanel） */
const editorProjectOptions = computed(() => {
  const p = caseInfoPanelRef.value?.projectOptions
  return p?.value ?? p ?? []
})
const editorProjectLoading = computed(() => {
  const p = caseInfoPanelRef.value?.projectLoading
  return p?.value ?? p ?? false
})

/** 当前用例是否属于「公共家族」（公共脚本/公共接口：禁用树内「引用公共脚本/公共接口」入口、不支持数据源） */
const isPublicFamilyCase = computed(() => ['公共脚本', '公共接口'].includes(caseInfoPanelRef.value?.caseForm?.case_type))

/** 当前用例是否为「公共接口」（仅允许 1 个 HTTP/TCP 请求步骤） */
const isPublicApiCase = computed(() => caseInfoPanelRef.value?.caseForm?.case_type === '公共接口')


const scriptDrawerMode = ref('quote_public_script')
const quotePublicScriptDrawerVisible = ref(false)
const quotePublicScriptParentId = ref(null)
const quotePublicScriptReplaceStepId = ref(null)
/** 引用/复制抽屉的目标条件分支下标（null=非分支插入） */
const quotePublicScriptBranchIndex = ref(null)
// 复制模式：已选待复制的用例列表
const selectedForCopy = ref([])
// 引用模式（新增）：已选待引用的公共用例列表
const selectedForQuote = ref([])
// 引用抽屉是否多选：仅新增模式多选，「重新选择」替换保持单选
const isQuoteMultiSelect = computed(() =>
    scriptDrawerMode.value !== 'copy' && !quotePublicScriptReplaceStepId.value
)
const quotePublicScriptQueryItems = ref({
  case_name: '',
  case_type: '',
  created_user: ''
})

// 复制模式用例类型选项（支持全部、公共脚本、公共接口、用户脚本）
const caseTypeOptionsForCopy = [
  { label: '全部', value: '' },
  { label: '公共脚本', value: '公共脚本' },
  { label: '公共接口', value: '公共接口' },
  { label: '用户脚本', value: '用户脚本' }
]

// 请求前规范化入参：引用模式按类型查公共脚本/公共接口；copy 模式支持 case_type（全部/公共/用户），并排除当前用例（不可复制自己）
const getScriptListForDrawer = (params) => {
  const body = {...params}
  if (scriptDrawerMode.value === 'quote_public_script') {
    delete body.case_type
    body.case_types = ['公共脚本']
  }
  if (scriptDrawerMode.value === 'quote_public_api') {
    delete body.case_type
    body.case_types = ['公共接口']
  }
  if (scriptDrawerMode.value === 'copy' && caseId.value) {
    body.exclude_case_id = Number(caseId.value)
  }
  if (body.case_name === '') delete body.case_name
  if (body.created_user === '') delete body.created_user
  if (body.case_type === '') delete body.case_type
  return api.getApiTestcaseList(body)
}
/** 从脚本选择抽屉行构造引用脚本用例快照，供右侧「用例信息」只读展示（与步骤树接口 quote_case 字段对齐） */
const snapshotQuoteCaseFromScriptRow = (row) => {
  if (!row || row.case_id == null) return null
  return {
    case_id: row.case_id,
    case_code: row.case_code,
    case_name: row.case_name || '',
    case_project: row.case_project,
    case_tags: row.case_tags,
    case_desc: row.case_desc || '',
    case_attr: row.case_attr || '',
    case_type: row.case_type || ''
  }
}

/** 引用步骤「重新选择」：替换已选引用壳的目标公共用例（单选） */
const onSelectPublicScript = (row) => {
  const replaceId = quotePublicScriptReplaceStepId.value
  if (!replaceId) return
  const quoteCaseSnapshot = snapshotQuoteCaseFromScriptRow(row)
  const config = { quote_case_id: row.case_id, step_name: row.case_name || (scriptDrawerMode.value === 'quote_public_api' ? '引用公共接口' : '引用公共脚本') }
  updateStepConfig(replaceId, config)
  const updated = findStep(replaceId)
  if (updated) {
    updated.original = { ...(updated.original || {}), quote_case: quoteCaseSnapshot }
    // 先清空旧内层步骤，避免新引用加载完成前仍显示上一个公共用例的步骤
    quoteStepsMap.value = { ...quoteStepsMap.value, [replaceId]: [] }
    loadQuoteStepsViaBatchTree([updated])
  }
  quotePublicScriptReplaceStepId.value = null
  quotePublicScriptDrawerVisible.value = false
}

/**
 * 【引用公共脚本/公共接口】确认引用：按已选列表批量插入引用壳，再一次拼接接口拉取全部引用内部步骤
 * 壳仅存 quote_case_id 引用，内部步骤展示数据由 splice 批量返回，避免逐壳请求
 */
const scriptConfirmLoading = ref(false)

const confirmQuoteSelection = async () => {
  if (scriptConfirmLoading.value) return
  const rows = selectedForQuote.value
  if (!rows.length) {
    window.$message?.warning?.('请至少选择一个公共用例')
    return
  }
  scriptConfirmLoading.value = true
  try {
    const parentId = quotePublicScriptParentId.value
    const branchIndex = quotePublicScriptBranchIndex.value
    const defaultName = scriptDrawerMode.value === 'quote_public_api' ? '引用公共接口' : '引用公共脚本'
    const createdShells = []
    for (const row of rows) {
      const created = insertStep(parentId, scriptDrawerMode.value, null, { quote_case_id: row.case_id, step_name: row.case_name || defaultName })
      if (created) {
        placeStepInBranch(parentId, created, branchIndex)
        created.original = { ...(created.original || {}), quote_case: snapshotQuoteCaseFromScriptRow(row) }
        createdShells.push(created)
      }
    }
    if (createdShells.length) {
      selectedKeys.value = [createdShells[createdShells.length - 1].id]
      await loadQuoteStepsViaBatchTree(createdShells)
    } else {
      window.$message?.warning?.('引用失败：目标父步骤已不存在，请刷新后重试')
    }
    quotePublicScriptDrawerVisible.value = false
    quotePublicScriptParentId.value = null
    quotePublicScriptBranchIndex.value = null
    selectedForQuote.value = []
  } finally {
    scriptConfirmLoading.value = false
  }
}

// 复制模式：将用例加入待复制列表
const addToCopySelection = (row) => {
  if (selectedForCopy.value.some((r) => r.case_id === row.case_id)) return
  selectedForCopy.value = [...selectedForCopy.value, row]
}

// 复制模式：从待复制列表移除
const removeFromCopySelection = (row) => {
  selectedForCopy.value = selectedForCopy.value.filter((r) => r.case_id !== row.case_id)
}

// 引用模式：将公共用例加入待引用列表
const addToQuoteSelection = (row) => {
  if (selectedForQuote.value.some((r) => r.case_id === row.case_id)) return
  selectedForQuote.value = [...selectedForQuote.value, row]
}

// 引用模式：从待引用列表移除
const removeFromQuoteSelection = (row) => {
  selectedForQuote.value = selectedForQuote.value.filter((r) => r.case_id !== row.case_id)
}

/**
 * 【步骤明细「复制指定脚本」】确认复制：一次批量接口获取全部副本并插入当前用例步骤树
 *
 * 与用例管理「复制」的区别：
 *   - 本功能：仅使用 steps，将步骤插入当前正在编辑的用例步骤树中（多选可插入多个脚本的步骤）
 *   - 用例管理「复制」：使用 case + steps，创建新用例编辑页（路由跳转）
 *
 * 实现原理：
 * 1. batchCopyCaseStepTree(case_ids) 一次请求返回 [{case, steps}] 副本列表（后端已 strip 标识字段）
 * 2. 仅使用返回的 steps，忽略 case（用例信息来自当前编辑页）
 * 3. mapBackendStep 将后端步骤转为前端树节点格式后 insertStepFromMapped 插入
 * 4. 副本响应内嵌引用链，零请求填充 quoteStepsMap
 */
const confirmCopySteps = async () => {
  if (scriptConfirmLoading.value) return
  const rows = selectedForCopy.value
  if (!rows.length) {
    window.$message?.warning?.('请至少选择一个脚本')
    return
  }
  const parentId = quotePublicScriptParentId.value
  const branchIndex = quotePublicScriptBranchIndex.value
  scriptConfirmLoading.value = true
  try {
    const res = await api.batchCopyCaseStepTree({ case_ids: rows.map((r) => r.case_id) })
    const groups = Array.isArray(res?.data) ? res.data : []
    const mappedGroups = groups.map((g) => (g?.steps || []).map(mapBackendStep).filter(Boolean))
    let insertedCount = 0
    let lastInsertedId = null
    for (const mapped of mappedGroups) {
      for (const step of mapped) {
        if (!insertStepFromMapped(parentId, step)) continue
        placeStepInBranch(parentId, step, branchIndex)
        lastInsertedId = step.id
        insertedCount++
      }
    }
    if (insertedCount > 0) {
      fillQuoteStepsMapFromSteps(mappedGroups.flat())
      updateStepDisplayNames()
      if (lastInsertedId) selectedKeys.value = [lastInsertedId]
      window.$message?.success?.(`已复制${insertedCount}个步骤`)
    } else {
      window.$message?.warning?.('复制失败：目标父步骤已不存在，请刷新后重试')
    }
    quotePublicScriptDrawerVisible.value = false
    quotePublicScriptParentId.value = null
    quotePublicScriptBranchIndex.value = null
    selectedForCopy.value = []
  } catch (error) {
    console.error('复制步骤失败', error)
    window.$message?.error?.(error?.message || error?.data?.message || '复制失败')
  } finally {
    scriptConfirmLoading.value = false
  }
}

/**
 * 将 mapBackendStep 后的步骤插入当前用例的步骤树（含子步骤、展开状态）
 * 用于「复制指定脚本」：将后端 strip 后的步骤转为前端格式后插入
 */
const insertStepFromMapped = (parentId, mappedStep) => {
  if (stepDefinitions[mappedStep.type]?.allowChildren) {
    stepExpandStates.value.set(mappedStep.id, true)
  }
  if (parentId) {
    const parent = findStep(parentId)
    if (parent && stepDefinitions[parent.type]?.allowChildren) {
      parent.children = parent.children || []
      parent.children.push(mappedStep)
      return true
    }
    return false
  } else {
    steps.value.push(mappedStep)
    return true
  }
}

/** 引用步骤「重新选择」：打开公共脚本抽屉并记录待替换步骤 id */
const handleQuoteReselect = () => {
  if (!currentStep.value?.id) return
  // 重新选择：抽屉模式跟随当前步骤的引用类型，仅可重选同类型公共用例
  scriptDrawerMode.value = currentStep.value.type
  quotePublicScriptReplaceStepId.value = currentStep.value.id
  quotePublicScriptParentId.value = null
  quotePublicScriptBranchIndex.value = null
  quotePublicScriptQueryItems.value.case_type = ''
  quotePublicScriptDrawerVisible.value = true
}

watch(quotePublicScriptDrawerVisible, (visible) => {
  if (visible) {
    nextTick(() => {
      scriptSelectDrawerRef.value?.handleSearch?.()
    })
  }
})

/** 选择公共脚本 / 复制脚本 抽屉表格「所属标签」：单行展示，悬停看全部 */
const quotePublicScriptColumns = [
  {
    title: '所属应用',
    key: 'case_project',
    width: 150,
    align: 'center',
    ellipsis: {tooltip: true},
    render(row) {
      // case_project 现在是对象，显示 project_name
      return h('span', row.case_project?.project_name || '')
    },
  },
  {
    title: '所属标签',
    key: 'case_tags',
    width: 150,
    align: 'center',
    render(row) {
      // 与「测试用例」列表保持一致：标签列用纯文本，不再用徽章
      const tags = Array.isArray(row.case_tags) ? row.case_tags.filter((t) => t && t.tag_name) : []
      if (!tags.length) return h('span', '-')
      const text = tags.map((tag) => tag.tag_name).join('、')
      return h('span', { title: text }, text)
    },
  },
  {
    title: '用例名称',
    key: 'case_name',
    width: 300,
    align: 'center',
    ellipsis: {tooltip: true},
  },
  {
    title: '用例属性',
    key: 'case_attr',
    width: 100,
    align: 'center',
    ellipsis: {tooltip: true},
    render(row) {
      // 与「测试用例」列表同一套映射：正案例绿、反案例红
      if (!row.case_attr) return h('span', '-')
      return renderToneTag(h, CASE_ATTR_TONE[row.case_attr] || 'unknown', row.case_attr)
    },
  },
  {
    title: '用例类型',
    key: 'case_type',
    width: 100,
    align: 'center',
    ellipsis: {tooltip: true},
    render(row) {
      // 与「测试用例」列表同一套映射：用户脚本蓝、公共接口绿、公共脚本黄
      if (!row.case_type) return h('span', '-')
      return renderToneTag(h, CASE_TYPE_TONE[row.case_type] || 'unknown', row.case_type)
    },
  },
  {
    title: '用例步骤',
    key: 'case_steps',
    width: 100,
    align: 'center',
    ellipsis: {tooltip: true},
  },
  {
    title: '用例版本',
    key: 'case_version',
    width: 100,
    align: 'center',
    ellipsis: {tooltip: true},
  },
  {
    title: '创建人员',
    key: 'created_user',
    width: 150,
    align: 'center',
    ellipsis: {tooltip: true},
  },
  {
    title: '更新人员',
    key: 'updated_user',
    width: 150,
    align: 'center',
    ellipsis: {tooltip: true},
  },
  {
    title: '创建时间',
    key: 'created_time',
    width: 180,
    align: 'center',
    render(row) {
      return h('span', formatDateTime(row.created_time))
    },
  },
  {
    title: '更新时间',
    key: 'updated_time',
    width: 180,
    align: 'center',
    render(row) {
      return h('span', formatDateTime(row.updated_time))
    },
  },
  {
    title: '操作',
    key: 'actions',
    width: 100,
    fixed: 'right',
      render: (row) => {
      if (scriptDrawerMode.value === 'copy') {
        const isSelected = selectedForCopy.value.some((r) => r.case_id === row.case_id)
        return h(NButton, {
          size: 'tiny',
          type: isSelected ? 'default' : 'primary',
          onClick: () => isSelected ? removeFromCopySelection(row) : addToCopySelection(row)
        }, {default: () => isSelected ? '移除' : '加入'})
      }
      if (isQuoteMultiSelect.value) {
        const isSelected = selectedForQuote.value.some((r) => r.case_id === row.case_id)
        return h(NButton, {
          size: 'tiny',
          type: isSelected ? 'default' : 'primary',
          onClick: () => isSelected ? removeFromQuoteSelection(row) : addToQuoteSelection(row)
        }, {default: () => isSelected ? '移除' : '加入'})
      }
      return h(NButton, {
        size: 'tiny',
        type: 'primary',
        onClick: () => onSelectPublicScript(row)
      }, {default: () => '选择'})
    }
  }
]


/** 用例类型切换（仅用户下拉触发）：公共家族时移除/暂存引用步骤与数据源，用户脚本时恢复；公共接口还需步骤树合规，不合规则阻断并回退选择 */
const onCaseTypeChange = ({ newType, oldType }) => {
  if (newType === '公共脚本') {
    const fromUserScript = oldType === '用户脚本'
    const toStash = fromUserScript ? collectQuoteStepsWithPosition() : []
    const removedCount = removeAllQuoteSteps()
    // 公共脚本不允许使用数据源：清空各 HTTP/TCP 步骤的数据源指针并暂存（保存时才真正解绑后端记录）
    stashedDataSourceWhenPublic.value = stashAndClearDataSourceBindings()
    if (removedCount > 0) {
      if (fromUserScript) {
        stashedQuoteStepsWhenPublic.value = toStash
        window.$message?.warning?.(`切换为公共脚本，已临时移除${removedCount}个引用公共脚本/公共接口步骤，若误操作可切回用户脚本恢复`)
      } else {
        window.$message?.warning?.(`切换为公共脚本，已自动移除${removedCount}个引用公共脚本/公共接口步骤，公共脚本不允许引用其他脚本`)
      }
    } else {
      window.$message?.info?.('已切换为公共脚本')
    }
  } else if (newType === '公共接口') {
    // 合规校验：至多 1 个根步骤且必须为 HTTP/TCP（容器/引用/变量等其他类型一律不合规），不合规则阻断切换并回退下拉选择
    const nonCompliant = steps.value.length > 1
        || (steps.value.length === 1 && !['http', 'tcp'].includes(steps.value[0].type))
    if (nonCompliant) {
      if (caseInfoPanelRef.value?.caseForm) {
        caseInfoPanelRef.value.caseForm.case_type = oldType
      }
      window.$message?.error?.('不允许切换为公共接口：公共接口有且仅允许 1 个 HTTP/TCP 请求步骤')
      return
    }
    // 与公共脚本一致：暂存并清空数据源绑定（引用步骤已被合规校验拦截，无需移除）
    stashedDataSourceWhenPublic.value = stashAndClearDataSourceBindings()
    window.$message?.info?.('已切换为公共接口')
  } else if (newType === '用户脚本') {
    const restoredCount = stashedQuoteStepsWhenPublic.value.length > 0 ? restoreStashedQuoteSteps() : 0
    restoreStashedDataSourceBindings()
    window.$message?.info?.(restoredCount > 0
        ? `已切换为用户脚本，并恢复${restoredCount}个引用公共脚本/公共接口步骤`
        : '已切换为用户脚本')
  }
}

const debugLoading = ref(false)
const saveLoading = ref(false)

const historyDrawerVisible = ref(false)
const historyCaseRow = ref(null)

function openCaseHistory() {
  const id = caseId.value
  if (id == null || id === '') {
    window.$message?.warning?.('请先保存用例后再查看历史')
    return
  }
  historyCaseRow.value = { case_id: Number(id) }
  historyDrawerVisible.value = true
}

/** 与后端 AutoTestStepTreeExecute.case_id 一致：优先路由 case_id，否则已应用源数据，再从步骤树 original 递归解析 */
const resolveNumericCaseIdForExecuteApi = () => {
  const fromRoute = toPositiveCaseId(caseId.value)
  if (fromRoute != null) return fromRoute
  const fromApplied = toPositiveCaseId(appliedCaseMeta.value?.case_id)
  if (fromApplied != null) return fromApplied
  return resolveCaseIdFromSteps(steps.value, null)
}

// 计算总步骤数（包括子步骤）
const totalStepsCount = computed(() => {
  const countSteps = (list) => {
    let count = 0
    for (const step of list) {
      count++
      if (step.children && step.children.length) {
        count += countSteps(step.children)
      }
    }
    return count
  }
  return countSteps(steps.value)
})

// 判断是否全部展开（简化处理，这里假设总是展开的）
const isAllExpanded = ref(true)

/** 展开/折叠全部可展开步骤 */
const toggleAllExpand = () => {
  // 切换全局展开/折叠状态
  isAllExpanded.value = !isAllExpanded.value

  // 批量设置所有步骤的展开状态为全局状态
  const setAllStepsExpandState = (list, state) => {
    for (const step of list) {
      if (isQuoteStepType(step.type)) {
        quoteExpandStates.value.set(step.id, state)
      }
      if (stepDefinitions[step.type]?.allowChildren) {
        stepExpandStates.value.set(step.id, state)
        if (step.children && step.children.length) {
          setAllStepsExpandState(step.children, state)
        }
      }
    }
  }

  setAllStepsExpandState(steps.value, isAllExpanded.value)
}

// 存储每个步骤的展开/折叠状态
const stepExpandStates = ref(new Map())

// 获取步骤的展开状态（默认为true，即展开）
const isStepExpanded = (stepId) => {
  if (!stepExpandStates.value.has(stepId)) {
    // 如果还没有设置过，默认展开
    stepExpandStates.value.set(stepId, true)
  }
  return stepExpandStates.value.get(stepId)
}

// 切换单个步骤的展开/折叠状态
const toggleStepExpand = (stepId, event) => {
  event?.stopPropagation()
  const currentState = stepExpandStates.value.get(stepId) ?? true
  stepExpandStates.value.set(stepId, !currentState)
}

// 条件分支单个分支(IF/ELIF/ELSE)的折叠状态，key = `${stepId}:${branchIndex}`，默认展开
const branchCollapseStates = ref(new Map())

const isBranchCollapsed = (stepId, branchIndex) => {
  return branchCollapseStates.value.get(`${stepId}:${branchIndex}`) ?? false
}

const toggleBranchCollapse = (stepId, branchIndex, event) => {
  event?.stopPropagation()
  const key = `${stepId}:${branchIndex}`
  branchCollapseStates.value.set(key, !isBranchCollapsed(stepId, branchIndex))
}

// 引用步骤（引用公共脚本/引用公共接口）的展开状态，默认展开（未设置即视为展开）
const quoteExpandStates = ref(new Map())

const isQuoteExpanded = (stepId) => quoteExpandStates.value.get(stepId) !== false

const toggleQuoteExpand = (stepId, event) => {
  event?.stopPropagation()
  quoteExpandStates.value.set(stepId, !isQuoteExpanded(stepId))
}

// 初始化所有允许子步骤的步骤的展开状态（默认为展开）
const initializeStepExpandStates = () => {
  const initializeStates = (list) => {
    for (const step of list) {
      if (stepDefinitions[step.type]?.allowChildren) {
        if (!stepExpandStates.value.has(step.id)) {
          stepExpandStates.value.set(step.id, true)
        }
        if (step.children && step.children.length) {
          initializeStates(step.children)
        }
      }
    }
  }
  initializeStates(steps.value)
}

/** 在步骤树中按 id 查找步骤（含 children 递归） */
const findStep = (id, list = steps.value) => {
  for (const step of list) {
    if (step.id === id) return step
    if (step.children && step.children.length) {
      const found = findStep(id, step.children)
      if (found) return found
    }
  }
  return null
}

const {
  dragState,
  handleDragStart,
  handleDragOver,
  handleDragLeave,
  handleDragOverInChildrenArea,
  handleDragLeaveInChildrenArea,
  handleDragOverOnChild,
  handleDragLeaveOnChild,
  handleDragOverOnRootSpace,
  handleDragLeaveOnRootSpace,
  handleDropOnRootSpace,
  handleDrop,
} = useStepDragDrop({ steps, stepDefinitions, findStep })

const rootInsertIndicatorStyle = (targetId, position) => {
  const ds = dragState.value
  const show = ds.draggingId
      && ds.insertTargetId === targetId
      && ds.insertPosition === position
      && !ds.dragOverParent
  return { display: show ? 'block' : 'none' }
}

/** 查找步骤的父节点；根级步骤返回 null */
const findStepParent = (id, list = steps.value, parent = null) => {
  for (const step of list) {
    if (step.id === id) return parent
    if (step.children && step.children.length) {
      const found = findStepParent(id, step.children, step)
      if (found !== null) return found
    }
  }
  return null
}

const {
  quoteStepsMap,
  stashedQuoteStepsWhenPublic,
  stashedDataSourceWhenPublic,
  forEachStepWithQuote,
  loadQuoteStepsViaBatchTree,
  refreshAllQuoteSteps,
  fillQuoteStepsMapFromSteps,
  getQuoteInnerStep,
  removeAllQuoteSteps,
  collectQuoteStepsWithPosition,
  restoreStashedQuoteSteps,
  stashAndClearDataSourceBindings,
  restoreStashedDataSourceBindings,
} = useQuoteSteps({
  steps,
  findStep,
  findStepParent,
  removeStep: (id) => removeStep(id),
  stepExpandStates,
  selectedKeys,
  updateStepDisplayNames: () => updateStepDisplayNames(),
})

/** 祖先是否被跳过（继承灰显；子开关可保留但不生效） */
const isStepSkipInherited = (id) => {
  let parent = findStepParent(id)
  while (parent) {
    if (parent.step_is_skipped) return true
    parent = findStepParent(parent.id)
  }
  return false
}

/** 节点是否含可展开内容：容器步骤（循环/条件分支）的子步骤，或引用步骤的公共用例内容 */
const isStepNodeExpandable = (step) => !!stepDefinitions[step.type]?.allowChildren || isQuoteStepType(step.type)

/** 节点展开态：引用步骤看引用展开表，容器步骤看步骤展开表 */
const isStepNodeExpanded = (step) => (isQuoteStepType(step.type) ? isQuoteExpanded(step.id) : isStepExpanded(step.id))

/** 切换节点展开态：引用步骤与容器步骤共用行首折叠箭头 */
const toggleStepNodeExpand = (step, event) => (
    isQuoteStepType(step.type) ? toggleQuoteExpand(step.id, event) : toggleStepExpand(step.id, event)
)

/** 折叠态下被隐藏的步骤数（引用步骤取公共用例展平后的步骤数），用于提示折叠内容规模 */
const getCollapsedChildCount = (step) => {
  if (!isStepNodeExpandable(step) || isStepNodeExpanded(step)) return 0
  if (isQuoteStepType(step.type)) return getQuoteStepsFlattened(quoteStepsMap.value[step.id] || []).length
  return (step.children || []).length
}

/** 切换步骤跳过/注释标记 */
const toggleSkipStep = (id, event) => {
  event?.stopPropagation?.()
  const step = findStep(id)
  if (!step) return
  step.step_is_skipped = !step.step_is_skipped
  if (step.original) step.original.step_is_skipped = step.step_is_skipped
}


/** 前序遍历步骤树，得到扁平列表（用于计算当前步骤之前的可用变量） */
const flattenStepsPreOrder = (list, out = []) => {
  if (!list || !list.length) return out
  for (const step of list) {
    out.push(step)
    if (step.children && step.children.length) {
      flattenStepsPreOrder(step.children, out)
    }
  }
  return out
}

/** 从单个步骤中收集变量名：session_variables.key、defined_variables.key、extract_variables.name */
const collectVariableNamesFromStep = (step) => {
  const names = []
  if (!step) return names
  const cfg = step.config || {}
  const orig = step.original || {}
  const sv = cfg.session_variables ?? orig.session_variables
  const dv = cfg.defined_variables ?? orig.defined_variables
  const ev = cfg.extract_variables ?? orig.extract_variables
  if (Array.isArray(sv)) {
    sv.forEach((x) => {
      if (x && x.key) names.push(String(x.key).trim())
    })
  }
  if (Array.isArray(dv)) {
    dv.forEach((x) => {
      if (x && x.key) names.push(String(x.key).trim())
    })
  }
  if (Array.isArray(ev)) {
    ev.forEach((x) => {
      if (x && x.name) names.push(String(x.name).trim())
    })
  } else if (ev && typeof ev === 'object') {
    Object.values(ev).forEach((x) => {
      if (x && x.name) names.push(String(x.name).trim())
    })
  }
  const dbOps = cfg.database_operates ?? orig.database_operates
  if (Array.isArray(dbOps)) {
    dbOps.forEach((x) => {
      if (x && x.variable_name) names.push(String(x.variable_name).trim())
    })
  }
  const redisOps = cfg.redis_operates ?? orig.redis_operates
  const redisList = !redisOps ? [] : Array.isArray(redisOps) ? redisOps : Object.values(redisOps)
  redisList.forEach((x) => {
    if (x && x.variable_name) names.push(String(x.variable_name).trim())
  })
  return names
}

const flattenedSteps = computed(() => flattenStepsPreOrder(steps.value))

const currentStepIndex = computed(() => {
  const step = currentStep.value
  if (!step) return -1
  const list = flattenedSteps.value
  const idx = list.findIndex((s) => s.id === step.id)
  return idx
})

/** 当前步骤之前所有步骤中的可用变量名（去重，保持顺序） */
const availableVariableList = computed(() => {
  const list = flattenedSteps.value
  const idx = currentStepIndex.value
  if (idx <= 0) return []
  const seen = new Set()
  const result = []
  for (let i = 0; i < idx; i++) {
    collectVariableNamesFromStep(list[i]).forEach((name) => {
      if (name && !seen.has(name)) {
        seen.add(name)
        result.push(name)
      }
    })
  }
  return result
})

const assistFunctionsList = ref([])
// 内置环境变量提示列表（SERVER_*、TARGET_*），后端接口为唯一数据源
const builtinVariableList = ref([])

const buildSourceJsonFromMemoryTree = () => stringifyStepTreePayload(buildUpdateOrCreateTreePayload())

const {
  treeMode,
  sourceJsonText,
  sourceJsonApplyLoading,
  isSourceJsonDirty,
  resetSourceJson,
  applySourceJsonFromEditor,
  handleTreeModeChange,
} = useSourceJsonMode({
  steps,
  caseId,
  caseCode,
  appliedCaseMeta,
  stepExpandStates,
  selectedKeys,
  caseInfoPanelRef,
  stepDefinitions,
  buildSourceJsonFromMemoryTree,
  updateStepDisplayNames: () => updateStepDisplayNames(),
  refreshAllQuoteSteps,
  notifyError,
})

// 基准快照为实例内私有状态（多实例互不干扰）；脏状态同步注册表供页签关闭确认与脏标记查询
const { isDirty, markSaved: markDirtySaved, markLoaded: markDirtyLoaded, reset: resetDirty } = useDirtyCheck(buildSourceJsonFromMemoryTree, { editorKey })

/** 回写编辑实例身份：页签标题（用例名）与注册表用例名，供关闭确认文案与页签渲染；一律按本实例自有页签 path，禁用全局 route（休眠实例看到的是别的页签） */
const syncEditorIdentity = () => {
  const caseName = String(caseInfoPanelRef.value?.caseForm?.case_name || '').trim() || '新建用例'
  stepEditorStore.setEditorName(editorKey.value, caseName)
  tagsStore.updateTagTitle(ownFullPath.value, caseName)
}

/**
 * 关闭「用例编辑」导航页签：清该用例缓存并标记强制刷新。
 * 若已无任何用例编辑页签，重置 KeepAlive（重置键为路由 path「/autotest/steps」），避免共用 path key 的缓存实例残留。
 * 仅切换页签（页签仍在列表中）不会触发，保持保活。
 */
watch(
    () => tagsStore.tags.map((t) => t.path),
    (tagPaths, prevTagPaths) => {
      if (!Array.isArray(prevTagPaths)) return
      // 本实例页签已被关闭（含登出清空）：KeepAlive 不卸载休眠实例，需实例自清——
      // 先复位脏基准（避免清空步骤树瞬间被误判为脏），释放步骤树等重状态，下一拍再注销脏注册表
      // （isDirty 的 pre 队列同步先落 dirty=false，随后注销删桶，注册表不留残留）
      if (!tagPaths.includes(ownFullPath.value)) {
        resetDirty()
        steps.value = []
        selectedKeys.value = []
        quoteStepsMap.value = {}
        nextTick(() => stepEditorStore.unregisterEditor(editorKey.value))
      }
      // 登出清空页签（token已移除）不做关签重置，避免无token重挂载引发请求风暴
      if (!getToken()) return
      const removed = prevTagPaths.filter(
          (path) => !tagPaths.includes(path) && String(path).startsWith('/autotest/steps'),
      )
      if (!removed.length) return
      for (const path of removed) {
        const { caseId: cid, caseCode: ccode } = parseCaseFromTagPath(path)
        markCaseNeedsFreshLoad(cid, ccode)
      }
      const stepsTagLeft = tagPaths.some((p) => String(p).startsWith('/autotest/steps'))
      if (!stepsTagLeft) {
        // 页签存的是 fullPath（带 case query），取 ? 前的 path 作为与 AppMain 一致的 KeepAlive 重置键
        const aliveKey = String(removed[0] || '/autotest/steps').split('?')[0]
        appStore.setAliveKeys(aliveKey, String(Date.now()))
      }
    },
)



/** 校验用例与步骤树后调用 updateOrCreateStepTree 保存 */
const handleSaveAll = async () => {
  if (!treeMode.value) {
    window.$message?.warning?.('源数据模式下不可直接保存，请先应用 JSON 并切回步骤树模式后再点击保存')
    return
  }
  if (saveLoading.value) return
  if (!steps.value?.length) {
    window.$message?.warning?.('请至少添加一个步骤后再点击保存')
    return
  }
  saveLoading.value = true
  try {
    // 等待用例编辑器将表单防抖同步到 step.config（约 300ms），避免校验/落库读到过期提取断言配置
    await new Promise((resolve) => setTimeout(resolve, 320))

    // 用例信息必填项校验
    const caseValidation = caseInfoPanelRef.value?.validateCaseForm?.() ?? { valid: false, message: '用例信息未就绪' }
    if (!caseValidation.valid) {
      window.$message?.error?.(caseValidation.message)
      return
    }

    const stepNameValidation = validateStepNamesInSteps(steps.value)
    if (!stepNameValidation.valid) {
      notifyError(stepNameValidation.message)
      return
    }

    // 公共接口：所属应用/步骤描述/步骤名称兜底同步（用户可能从未点开步骤子页面，watch未覆盖时在此强制对齐）；
    // 必须在 required 校验之前执行：应用变化需同步清空配置逻辑标识，由校验拦截强制用户重新选择
    if (isPublicApiCase.value && steps.value.length === 1 && ['http', 'tcp'].includes(steps.value[0]?.type)) {
      const casePid = caseInfoPanelRef.value?.caseForm?.case_project
      const caseDesc = caseInfoPanelRef.value?.caseForm?.case_desc ?? ''
      const caseName = caseInfoPanelRef.value?.caseForm?.case_name ?? ''
      const onlyStep = steps.value[0]
      const syncConfig = {}
      if (casePid != null && casePid !== '' && Number(onlyStep.config?.request_project_id) !== Number(casePid)) {
        syncConfig.request_project_id = Number(casePid)
        syncConfig.request_config_mode = null
      }
      if ((onlyStep.config?.step_desc ?? '') !== caseDesc) {
        syncConfig.step_desc = caseDesc
      }
      if ((onlyStep.config?.step_name ?? '') !== caseName) {
        syncConfig.step_name = caseName
      }
      if (Object.keys(syncConfig).length) {
        updateStepConfig(onlyStep.id, syncConfig)
      }
    }

    const httpTcpRequired = validateHttpTcpStepsRequired(steps.value)
    if (!httpTcpRequired.valid) {
      notifyError(httpTcpRequired.message)
      return
    }

    // 请求体为 json/xml 时校验语法，有错误则按实际格式提示并阻止保存
    const jsonValidation = validateJsonBodyInSteps(steps.value)
    if (!jsonValidation.valid) {
      const bodyKind = jsonValidation.kind === 'xml' ? 'XML' : 'JSON'
      window.$message?.error?.(
          `步骤：${jsonValidation.stepName}，请求体${bodyKind}格式错误，请修正后再保存`
      )
      return
    }

    // 请求体为 xml 时校验 XML 语法，有错误则提示并阻止保存
    const xmlValidation = validateXmlBodyInSteps(steps.value)
    if (!xmlValidation.valid) {
      window.$message?.error?.(
          `步骤：${xmlValidation.stepName}，请求体XML格式错误，请修正后再保存`
      )
      return
    }

    const dbValidation = validateDatabaseSteps(steps.value)
    if (!dbValidation.valid) {
      window.$message?.error?.(dbValidation.message)
      return
    }

    const redisValidation = validateRedisSteps(steps.value)
    if (!redisValidation.valid) {
      window.$message?.error?.(redisValidation.message)
      return
    }

    const fileTransferValidation = validateFileTransferSteps(steps.value)
    if (!fileTransferValidation.valid) {
      window.$message?.error?.(fileTransferValidation.message)
      return
    }
    const branchLoopValidation = validateBranchAndLoopSteps(steps.value)
    if (!branchLoopValidation.valid) {
      window.$message?.error?.(branchLoopValidation.message)
      return
    }

    // 键值对去空校验：存在 Key 为空的项时不允许保存
    const emptyKeyValidation = validateEmptyKeyInSteps(steps.value)
    if (!emptyKeyValidation.valid) {
      window.$message?.error?.(
          `步骤：${emptyKeyValidation.stepName}，${emptyKeyValidation.listName}存在键为空的项，请填写或删除后再保存`
      )
      return
    }

    const extractAssertValidation = validateExtractAssertInSteps(steps.value)
    if (!extractAssertValidation.valid) {
      notifyError(extractAssertValidation.message)
      return
    }

    // 公共接口约束（与后端 _validate_public_api_tree 对齐，前置拦截提升体验）：仅 1 步且为 HTTP/TCP
    if (isPublicApiCase.value) {
      const nonCompliant = steps.value.length !== 1 || !['http', 'tcp'].includes(steps.value[0]?.type)
      if (nonCompliant) {
        notifyError('公共接口用例有且仅允许 1 个 HTTP/TCP 请求步骤，请调整后再保存')
        return
      }
    }

    // 获取当前用户信息（用于 updated_user 字段）
    const userStore = useUserStore()
    const currentUser = userStore.username || ''

    // 计算总步骤数（包括子步骤）
    const countTotalSteps = (stepList) => {
      let count = 0
      for (const step of stepList) {
        count++
        if (step.children && step.children.length > 0) {
          count += countTotalSteps(step.children)
        }
      }
      return count
    }
    const totalSteps = countTotalSteps(steps.value)

    // 构建用例信息（AutoTestApiCaseUpdate 格式）
    const isNewCasePage = toPositiveCaseId(caseId.value) == null && !caseCode.value
    const casePayload = caseInfoPanelRef.value?.getCasePayload?.() ?? {}
    let caseInfo
    if (isNewCasePage) {
      caseInfo = {
        case_id: null,
        case_code: null,
        ...casePayload,
        case_steps: totalSteps,
        updated_user: currentUser,
      }
    } else {
      const caseMeta = resolveCaseMetaForPayload()
      caseInfo = {
        case_id: caseMeta.case_id,
        case_code: caseMeta.case_code,
        ...casePayload,
        case_steps: totalSteps,
        updated_user: currentUser,
      }
    }

    // 先保存当前步骤数据源，再组步骤树请求。否则 payload 仍是旧的 data_source_id，
    // 树接口校验看不到刚写入的数据源，会出现第一次保存放过、第二次才报场景列不一致。
    const pendingSceneNames = activeStepEditorRef.value?.getPendingDataSourceSceneNames?.() ?? null
    const dataSourceSavedBefore = await activeStepEditorRef.value?.saveDataSource?.()
    if (dataSourceSavedBefore && dataSourceSavedBefore.success === false && !dataSourceSavedBefore.skipped) {
      return
    }
    // 等待切换步骤时面板卸载触发的静默保存全部落库，避免树接口的场景列一致性校验读到旧数据源而误判放行
    await awaitPendingDataSourceSaves()
    // 新步骤尚无 step_code 时数据源会 skipped：在树保存前用当前面板场景列与用例已落库数据源比对
    if (dataSourceSavedBefore?.skipped && Array.isArray(pendingSceneNames) && pendingSceneNames.length) {
      const caseIdForDs = toPositiveCaseId(caseId.value) ?? toPositiveCaseId(caseInfo?.case_id)
      if (caseIdForDs) {
        try {
          const sceneRes = await api.getSceneNamesByCase({ case_id: caseIdForDs })
          const infoList = Array.isArray(sceneRes?.data?.data_source_info)
              ? sceneRes.data.data_source_info
              : []
          const baseline = infoList
              .map((item) => (Array.isArray(item?.data_source_scene_names) ? item.data_source_scene_names : []))
              .find((names) => names.length > 0)
          if (baseline && (baseline.length !== pendingSceneNames.length
              || baseline.some((name, idx) => name !== pendingSceneNames[idx]))) {
            window.$message?.error?.(
                '数据源场景列名不一致，请先统一各步骤数据源的场景列'
            )
            return
          }
        } catch (_) {
          /* 场景预检失败不阻断；树保存与落库后的数据源接口仍会再校验 */
        }
      }
    }
    await nextTick()

    // 按照树的前序遍历顺序分配 step_no，确保唯一且按顺序递增
    const stepNoMap = assignStepNumbers(steps.value)

    // 转换步骤数据，使用分配好的 step_no，并保持树结构
    const backendSteps = steps.value.map((step) => {
      return convertStepToBackend(step, null, stepNoMap)
    })

    // 构建请求体（AutoTestStepTreeUpdateList 格式）；新建不传主键与 steps[].case
    let payload = {
      case: caseInfo,
      steps: backendSteps
    }
    if (isNewCasePage) {
      payload = stripIdentityFieldsForNewCase(payload)
    }

    // 复制的新步骤此时尚无 step_code，会返回 skipped，待步骤落库获得 step_code 后再补存
    const res = await api.updateOrCreateStepTree(payload)
    if (res?.code === '000000' || res?.code === 200 || res?.code === 0) {
      window.$message?.success?.(res?.message || '保存成功')

      // 将本次保存返回的 step_id/step_code 写回当前步骤树，避免重复点击保存时再次被当作新增
      const stepDetail = res?.data?.steps?.success_detail
      if (Array.isArray(stepDetail) && stepDetail.length > 0) {
        mergeStepTreeWithSuccessDetail(steps.value, stepDetail)
        // 复制的新步骤保存前无 step_code，数据源未保存；步骤落库获得 step_code 后再保存一次数据源（含用户在面板的修改）
        if (dataSourceSavedBefore?.skipped) {
          await nextTick()
          const dataSourceSavedAfter = await activeStepEditorRef.value?.saveDataSource?.()
          if (dataSourceSavedAfter && dataSourceSavedAfter.success === false && !dataSourceSavedAfter.skipped) {
            window.$message?.warning?.(
                '步骤树已保存，但数据源未写入：场景列与同用例其他步骤不一致，请统一后再保存数据源'
            )
          }
        }
      }

      // 先刷新脏检测基准，再改 URL：新建保存会 replace case_id，实例内 watch 才不会误判未保存
      markDirtySaved()
      // 保存可能改了用例名：回写页签标题与注册表（按本实例自有页签 path，休眠中保存完成同样安全）
      syncEditorIdentity()

      // 新增用例保存成功后，将 case_id / case_code 写入 URL，以便后续加载和刷新保留
      if (res?.data?.cases?.success_detail && res.data.cases.success_detail.length > 0) {
        const savedCase = res.data.cases.success_detail[0]
        if (savedCase.case_id && !caseId.value) {
          // query 含 _tid 终身不变：replace 后 KeepAlive 实例键不变，保存零重建。
          // 保存是异步流程，期间用户可能已切换到其他页签：仅当本实例仍是当前路由时才 replace 全局路由，
          // 否则只迁移页签 path（用户切回本页签时由路由快照同步 + 过期检测接管重载）
          const oldFullPath = ownFullPath.value
          const newFullPath = router.resolve({
            path: CASE_EDITOR_PATH,
            query: {...ownQuery.value, case_id: String(savedCase.case_id), case_code: savedCase.case_code || ''}
          }).fullPath
          // 先更新自有页签 path 快照再迁移页签：避免页签 watch 误认本实例页签已关闭而触发自清
          ownFullPath.value = newFullPath
          if (isCurrentRoute()) await router.replace(newFullPath)
          tagsStore.updateTagPath(oldFullPath, newFullPath)
        }
      }

      // 通知同源其他页签（如任务向导）该用例已保存，订阅方据此刷新已选脚本与环境配置
      broadcastCaseSaved(
        toPositiveCaseId(caseId.value) ?? toPositiveCaseId(res?.data?.cases?.success_detail?.[0]?.case_id),
      )

      // 公共家族(公共脚本/公共接口)不允许使用数据源：树保存成功后真正解绑（清空步骤指针 + 软删数据源记录）。
      // 必须在树保存之后执行，否则树保存会用非空指针把已清空的列重新写回。
      if (isPublicFamilyCase.value) {
        const savedCaseId = toPositiveCaseId(caseId.value)
            ?? toPositiveCaseId(res?.data?.cases?.success_detail?.[0]?.case_id)
        if (savedCaseId) {
          try {
            await api.unbindCaseDataSource({ case_id: savedCaseId })
          } catch (e) {
            console.error('解绑公共脚本数据源失败', e)
            window.$message?.warning?.('保存成功，但解绑数据源失败，请重试或检查数据源面板')
          }
        }
      }

      // 保存成功后清除缓存，确保下次加载获取最新数据
      autotestStore.clearStepTreeCache(caseId.value, caseCode.value)
      // 重新加载数据（URL 已更新，loadSteps 会带上 case_id；若无步骤，CaseInfoPanel 保留当前表单）。
      // 保存期间用户已切走页签时跳过重载：切回时由路由快照同步 + 过期检测自动重载
      if (isCurrentRoute()) await loadSteps()
    } else {
      window.$message?.error?.(res?.message || '保存失败')
    }
  } catch (error) {
    console.error('Failed to save step tree', error)
    window.$message?.error?.(error?.response?.data?.message || error?.message || '保存失败')
  } finally {
    saveLoading.value = false
  }
}

/** 调试：校验当前步骤树后打开调试配置弹窗 */
const handleDebug = async () => {
  if (!treeMode.value) {
    window.$message?.warning?.('源数据模式下不可调试，请先切回步骤树模式')
    return
  }
  if (!steps.value?.length) {
    window.$message?.warning?.('请先添加测试步骤')
    return
  }
  if (resolveNumericCaseIdForExecuteApi() == null) {
    window.$message?.warning?.('请先保存用例后再调试')
    return
  }
  const dbValidation = validateDatabaseSteps(steps.value)
  if (!dbValidation.valid) {
    window.$message?.error?.(dbValidation.message)
    return
  }
  const redisValidation = validateRedisSteps(steps.value)
  if (!redisValidation.valid) {
    window.$message?.error?.(redisValidation.message)
    return
  }
  const fileTransferValidation = validateFileTransferSteps(steps.value)
  if (!fileTransferValidation.valid) {
    window.$message?.error?.(fileTransferValidation.message)
    return
  }
  const branchLoopValidation = validateBranchAndLoopSteps(steps.value)
  if (!branchLoopValidation.valid) {
    window.$message?.error?.(branchLoopValidation.message)
    return
  }
  await execConfigModalRef.value?.openDebug({
    sourceSteps: steps.value,
    quoteStepsMap: { ...quoteStepsMap.value },
    getQuoteStepsMap: () => quoteStepsMap.value,
    caseId: caseId.value,
    projectOptions: editorProjectOptions.value,
    ensureQuoteStepsLoaded: refreshAllQuoteSteps,
    resolveCaseId: resolveNumericCaseIdForExecuteApi,
    buildDebugExecutePayload: (step_exec_config_map, datasetPart) => {
      const stepNoMap = assignStepNumbers(steps.value)
      const backendSteps = steps.value.map((step) => convertStepToBackend(step, null, stepNoMap))
      return {
        case_id: resolveNumericCaseIdForExecuteApi(),
        execute_type: '调试执行',
        steps: backendSteps,
        initial_variables: [],
        steps_execute_config: step_exec_config_map || undefined,
        ...datasetPart,
      }
    },
  })
}

/** 从步骤树原始数据提取用例级初始变量池（每个步骤节点均附带 case；零步骤时为仅含 case 的单节点） */
const pickCaseSessionVariables = (rawData) => {
  if (!Array.isArray(rawData)) return null
  for (const node of rawData) {
    const sv = node?.case?.session_variables
    if (Array.isArray(sv) && sv.length > 0) return sv
  }
  return null
}

/**
 * 【用例管理「复制」】从路由 case_info 加载步骤树（不请求 DB）
 * @param {object} caseInfo - 含 is_copy、steps，及用例表单字段
 * @returns {boolean} 是否成功按复制模式加载
 */
const loadStepsFromCopy = (caseInfo) => {
  if (!caseInfo || caseInfo.is_copy !== true) return false

  quoteStepsMap.value = {}
  caseInfoPanelRef.value?.reloadFromRoute?.()

  const rawSteps = Array.isArray(caseInfo.steps) ? caseInfo.steps : []
  const clearCopiedDataSource = (step) => {
    if (!step || typeof step !== 'object') return step
    const next = {
      ...step,
      data_source_id: null,
      data_source_name: null,
      data_source_desc: null,
    }
    if (Array.isArray(step.children)) {
      next.children = step.children.map(clearCopiedDataSource)
    }
    if (Array.isArray(step.quote_steps)) {
      next.quote_steps = step.quote_steps.map(clearCopiedDataSource)
    }
    return next
  }
  const cleanedRawSteps = rawSteps.map(clearCopiedDataSource)
  // 复制场景变量池以路由携带的用例信息为准（零步骤副本无树节点可取）
  const copyPool = caseInfo.session_variables
  loadedCaseSessionVariables.value = Array.isArray(copyPool) && copyPool.length > 0
      ? copyPool
      : pickCaseSessionVariables(cleanedRawSteps)
  const mappedSteps = cleanedRawSteps.map(mapBackendStep).filter(Boolean)
  steps.value = mappedSteps
  selectedKeys.value = [mappedSteps[0]?.id].filter(Boolean)
  fillQuoteStepsMapFromSteps(mappedSteps)
  initializeStepExpandStates()
  updateStepDisplayNames()
  return true
}

const loadSteps = async ({ force = false } = {}) => {
  // 防御：休眠实例禁止加载（正常链路只在本实例为当前路由时触发；挡住未来回归）
  if (!isCurrentRoute()) return
  stepExpandStates.value = new Map()
  stashedQuoteStepsWhenPublic.value = []
  stashedDataSourceWhenPublic.value = []
  appliedCaseMeta.value = {
    case_id: toPositiveCaseId(caseId.value),
    case_code: caseCode.value ? String(caseCode.value) : null,
  }
  loadedCaseInfo.value = ownQuery.value.case_info
  if (!caseId.value && !caseCode.value) {
    // 检查是否为复制进入：case_info 含 is_copy 和 steps
    const caseInfoStr = ownQuery.value.case_info
    if (caseInfoStr) {
      try {
        const caseInfo = JSON.parse(caseInfoStr)
        if (loadStepsFromCopy(caseInfo)) {
          nextTick(() => { markDirtyLoaded(); syncEditorIdentity() })
          return
        }
      } catch (_) {}
    }
    steps.value = []
    selectedKeys.value = []
    appliedCaseMeta.value = { case_id: null, case_code: null }
    loadedCaseSessionVariables.value = null
    caseInfoPanelRef.value?.hydrateFromStepTree?.([])
    nextTick(() => { markDirtyLoaded(); syncEditorIdentity() })
    return
  }
  // 关闭页签或外部标记 freshLoad 后强制走接口；普通切换页签仍可用缓存
  const forceRefresh = force || autotestStore.consumeStepEditorFreshLoad(caseId.value, caseCode.value)
  if (!forceRefresh) {
    const cached = autotestStore.getStepTreeCache(caseId.value, caseCode.value)
    if (cached) {
      caseInfoPanelRef.value?.hydrateFromStepTree?.(cached.rawData)
      loadedCaseSessionVariables.value = pickCaseSessionVariables(cached.rawData)
      steps.value = JSON.parse(JSON.stringify(cached.steps)).filter(Boolean)
      selectedKeys.value = [steps.value[0]?.id].filter(Boolean)
      quoteStepsMap.value = {}
      fillQuoteStepsMapFromSteps(steps.value)
      nextTick(() => { markDirtyLoaded(); syncEditorIdentity() })
      return
    }
  }
  try {
    const params = {}
    if (caseId.value) params.case_id = caseId.value
    if (caseCode.value) params.case_code = caseCode.value
    const res = await api.getAutoTestStepTree(params)
    const data = Array.isArray(res?.data) ? res.data : []
    caseInfoPanelRef.value?.hydrateFromStepTree?.(data)
    loadedCaseSessionVariables.value = pickCaseSessionVariables(data)
    const mappedSteps = data.map(mapBackendStep).filter(Boolean)
    steps.value = mappedSteps
    selectedKeys.value = [steps.value[0]?.id].filter(Boolean)
    // 树响应已内嵌引用链，零请求填充（含 IF 分支内引用壳）
    fillQuoteStepsMapFromSteps(mappedSteps)
    autotestStore.setStepTreeCache(caseId.value, caseCode.value, { rawData: data, steps: mappedSteps })
    nextTick(() => { markDirtyLoaded(); syncEditorIdentity() })
  } catch (error) {
    console.error('Failed to load step tree', error)
    steps.value = []
    selectedKeys.value = []
    loadedCaseSessionVariables.value = null
    caseInfoPanelRef.value?.hydrateFromStepTree?.([])
    quoteStepsMap.value = {}
  }
}

/**
 * 左侧树选中步骤，驱动右侧编辑器。
 *
 * 切换前先等待上一个编辑器保存数据源（异步），保存期间用户可能又点了别的步骤；
 * 用递增序号保证只有最后一次点击能落地，避免旧请求晚返回后把选中项改回去
 * （表现为点 A 却显示之前 B 的编辑页）。
 */
let selectionRequestSeq = 0
const handleSelect = async (keys) => {
  const prevKey = selectedKeys.value?.[0]
  const nextKey = keys?.[0]
  const requestSeq = ++selectionRequestSeq
  if (prevKey && prevKey !== nextKey) {
    try {
      await activeStepEditorRef.value?.saveDataSource?.({ force: false })
    } catch (_) {
      /* 错误由 http 拦截器统一提示 */
    }
  }
  if (requestSeq !== selectionRequestSeq) return
  selectedKeys.value = keys
}

/** 当前选中步骤（含引用内嵌只读步骤） */
const currentStep = computed(() => {
  const key = selectedKeys.value?.[0]
  if (!key) return null
  const quoteInner = getQuoteInnerStep(key)
  if (quoteInner) return quoteInner
  /*
   * 选中哪个节点就展示哪个节点的编辑器。
   * 引用步骤折叠时也必须展示它自己的「用例信息」，不能再回落到第一个内层步骤：
   * 树高亮仍是引用步骤、右侧却显示某个子步骤，会被误判为“点错了步骤”。
   */
  return findStep(key)
})

/** 引用公共接口的父引用步骤（内层步骤选中时定位）；非内层或引用公共脚本时为 null */
const currentParentQuoteStep = computed(() => {
  const step = currentStep.value
  if (!step?.isQuoteInner) return null
  const parsed = parseQuoteInnerKey(selectedKeys.value?.[0])
  const quoteId = parsed?.quoteStepId
  if (!quoteId) return null
  const quoteStep = findStep(quoteId)
  if (!quoteStep || quoteStep.type !== 'quote_public_api') return null
  return quoteStep
})

/** 内层步骤 Request 面板的追加数据源：父引用步骤自身保存的三容器字段（原数据在被引用用例上，天然隔离）；
 *  数据源三元组同样挂在引用步骤上，随 overlay 下发，由内层页面的 DataSource 面板展示编辑（保存落宿主引用步骤） */
const currentQuoteOverlay = computed(() => {
  const quoteStep = currentParentQuoteStep.value
  if (!quoteStep) return null
  const cfg = quoteStep.config || {}
  return {
    defined_variables: Array.isArray(cfg.defined_variables) ? cfg.defined_variables : [],
    extract_variables: Array.isArray(cfg.extract_variables) ? cfg.extract_variables : [],
    assert_validators: Array.isArray(cfg.assert_validators) ? cfg.assert_validators : [],
    data_source_id: cfg.data_source_id ?? null,
    data_source_name: cfg.data_source_name || '',
    data_source_desc: cfg.data_source_desc || '',
    // 数据源面板的落库上下文：宿主引用步骤本身（case_id/step_code取自original，保存落宿主用例）
    dsStep: quoteStep,
  }
})

/** 内层步骤追加区编辑写回：定位父引用步骤并按 key 合并补丁到其 config */
const updateQuoteOverlayConfig = (patch) => {
  const quoteStep = currentParentQuoteStep.value
  if (!quoteStep) return
  updateStepConfig(quoteStep.id, patch)
}

/** 当前步骤类型对应的右侧编辑器组件 */
const editorComponent = computed(() => {
  const step = currentStep.value
  if (!step) return null
  return editorMap[step.type] || null
})

const currentEditorNeedsProject = computed(() => {
  const t = currentStep.value?.type
  return t === 'http' || t === 'tcp' || t === 'database' || t === 'redis' || t === 'file_transfer' || t === 'quote_public_script' || t === 'quote_public_api'
})

const currentEditorNeedsVarAssist = computed(() => {
  const t = currentStep.value?.type
  return t === 'http' || t === 'tcp' || t === 'user_variables'
})

/** 内置环境变量（SERVER_*、TARGET_*）仅HTTP/TCP请求步骤运行时注入 */
const currentEditorNeedsBuiltinVars = computed(() => {
  const t = currentStep.value?.type
  return t === 'http' || t === 'tcp'
})

/** 用例级初始变量池：取树节点附带的用例信息（含未保存的源数据改动），调试时以前端传递为准，不查库 */
const caseSessionVariables = computed(() => {
  let pool = null
  forEachStep(steps.value, (s) => {
    if (pool) return
    const sv = s.original?.case?.session_variables
    if (Array.isArray(sv) && sv.length > 0) pool = sv
  })
  if (pool) return pool
  // 零步骤用例/全部为新插入步骤时树节点无用例信息，回落到加载时暂存的变量池
  const stashed = loadedCaseSessionVariables.value
  return Array.isArray(stashed) && stashed.length > 0 ? stashed : null
})

/** 右侧动态编辑器 props（引用步骤才传 reselectHandler，避免 HTTP 等多根节点组件透传警告） */
const editorComponentProps = computed(() => {
  const step = currentStep.value
  if (!step) return {}
  const props = {
    config: step.config,
    step,
    projectOptions: currentEditorNeedsProject.value ? editorProjectOptions.value : [],
    projectLoading: currentEditorNeedsProject.value ? editorProjectLoading.value : false,
    availableVariableList: currentEditorNeedsVarAssist.value ? availableVariableList.value : [],
    builtinVariableList: currentEditorNeedsBuiltinVars.value ? builtinVariableList.value : [],
    assistFunctions: currentEditorNeedsVarAssist.value ? assistFunctionsList.value : [],
    readonly: !!step.isQuoteInner,
  }
  if ((step.type === 'quote_public_script' || step.type === 'quote_public_api') && !step.isQuoteInner) {
    props.reselectHandler = handleQuoteReselect
  }
  if (step.isQuoteInner && currentQuoteOverlay.value) {
    props.quoteOverlay = currentQuoteOverlay.value
  }
  if (step.type === 'http' || step.type === 'tcp') {
    props.hideDataSource = isPublicFamilyCase.value
    // 调试占位符替换需并入用例级初始变量池（新建未保存步骤无 original.case，由页面统一取）
    props.caseSessionVariables = caseSessionVariables.value
    // 公共接口：Request 面板「所属应用」锁定为用例所属应用（只读），由父级监听强制同步
    props.lockProject = isPublicApiCase.value
    props.caseProjectId = isPublicApiCase.value ? (caseInfoPanelRef.value?.caseForm?.case_project ?? null) : null
    // 公共接口：Request 面板「步骤描述」锁定为用例描述（只读），由父级监听强制同步
    props.lockStepDesc = isPublicApiCase.value
    props.caseDesc = isPublicApiCase.value ? (caseInfoPanelRef.value?.caseForm?.case_desc ?? '') : null
    // 公共接口：Request 面板「步骤名称」锁定为用例名称（只读），由父级监听强制同步
    props.lockStepName = isPublicApiCase.value
    props.caseName = isPublicApiCase.value ? (caseInfoPanelRef.value?.caseForm?.case_name ?? '') : null
    props.layoutVersion = layoutVersion.value
  }
  return props
})

/** 公共接口：请求步骤「所属应用/步骤描述/步骤名称」强制同步用例信息（新建/切换应用/编辑用例名/切换步骤时兜底） */
watch(
    [
      isPublicApiCase,
      () => caseInfoPanelRef.value?.caseForm?.case_project,
      () => caseInfoPanelRef.value?.caseForm?.case_desc,
      () => caseInfoPanelRef.value?.caseForm?.case_name,
      () => currentStep.value?.id,
    ],
    () => {
      if (!isPublicApiCase.value) return
      const step = currentStep.value
      if (!step || (step.type !== 'http' && step.type !== 'tcp')) return
      const casePid = caseInfoPanelRef.value?.caseForm?.case_project
      const caseDesc = caseInfoPanelRef.value?.caseForm?.case_desc ?? ''
      const caseName = caseInfoPanelRef.value?.caseForm?.case_name ?? ''
      const syncConfig = {}
      if (casePid != null && casePid !== '' && Number(step.config?.request_project_id) !== Number(casePid)) {
        // 应用变化后配置逻辑标识必然失效（配置按应用隔离），同步清空强制用户重新选择
        syncConfig.request_project_id = Number(casePid)
        syncConfig.request_config_mode = null
      }
      if ((step.config?.step_desc ?? '') !== caseDesc) {
        syncConfig.step_desc = caseDesc
      }
      if ((step.config?.step_name ?? '') !== caseName) {
        syncConfig.step_name = caseName
      }
      if (Object.keys(syncConfig).length) {
        updateStepConfig(step.id, syncConfig)
      }
    },
    { immediate: true }
)

/** 在根或父步骤下插入新步骤节点 */
const insertStep = (parentId, type, index = null, extraConfig = null) => {
  const def = stepDefinitions[type]
  if (!def) return null

  const defaultConfig = type === 'loop'
      ? {loop_mode: '次数循环', loop_on_error: '中断循环', loop_maximums: '5'}
      : type === 'if'
          ? {branch_items: [{_key: genLocalStepId(), branch_type: 'if', branch_conditions: {condition_expr: '', condition_compare: '不为空', condition_value: ''}, branch_desc: ''}]}
          : type === 'wait'
          ? {seconds: 2}
          : type === 'user_variables'
              ? {step_name: '用户定义变量'}
              : (type === 'quote_public_script' || type === 'quote_public_api')
                  ? {quote_case_id: null, step_name: type === 'quote_public_api' ? '引用公共接口' : '引用公共脚本'}
                  : type === 'database'
                      ? {
                        step_name: '数据库请求',
                        step_desc: '',
                        database_searched: false,
                        database_operates: [],
                        extract_variables: [],
                        assert_validators: []
                      }
                      : type === 'redis'
                          ? {
                            step_name: 'Redis请求',
                            step_desc: '',
                            redis_searched: false,
                            redis_operates: [],
                            extract_variables: [],
                            assert_validators: []
                          }
                          : type === 'file_transfer'
                              ? {
                                step_name: '文件传输',
                                step_desc: '',
                                request_project_id: null,
                                request_config_mode: null,
                                operations: [],
                              }
                              : type === 'assert'
                              ? {
                                step_name: '断言',
                                assert_validators: []
                              }
                              : type === 'extract'
                                  ? {
                                    step_name: '提取',
                                    extract_variables: []
                                  }
                                  : {}
  const defaultName = type === 'loop'
      ? '循环结构(次数循环)'
      : type === 'if'
          ? '条件分支'
          : type === 'wait'
              ? '控制等待(2秒)'
              : type === 'user_variables'
                  ? '用户定义变量'
                  : type === 'database'
                      ? '数据库请求'
                      : type === 'redis'
                          ? 'Redis请求'
                          : type === 'file_transfer'
                              ? '文件传输'
                              : type === 'assert'
                              ? '断言'
                              : type === 'extract'
                                  ? '提取'
                                  : (type === 'quote_public_script' || type === 'quote_public_api') && extraConfig?.step_name
                                  ? extraConfig.step_name
                                  : `${def.label}`
  const config = extraConfig ? {...defaultConfig, ...extraConfig} : defaultConfig
  const newStep = {
    id: genLocalStepId(),
    type,
    name: (type === 'quote_public_script' || type === 'quote_public_api') && config.step_name ? config.step_name : defaultName,
    step_is_skipped: false,
    config
  }
  if (type === 'quote_public_script' || type === 'quote_public_api') {
    newStep.original = {
      quote_case_id: newStep.config.quote_case_id ?? null,
      step_name: newStep.config.step_name || newStep.name,
      step_code: null,
      id: null
    }
  }

  // 只有 loop/if 类型才有 children 字段（即使是空数组）
  if (def.allowChildren) {
    newStep.children = []
    // 如果新步骤允许有子步骤，初始化展开状态为true
    stepExpandStates.value.set(newStep.id, true)
  }
  // 非 loop/if 类型不设置 children 字段

  if (!parentId) {
    // 添加到根级别
    if (index !== null) {
      steps.value.splice(index, 0, newStep)
    } else {
      steps.value.push(newStep)
    }
    return newStep
  }
  // 添加到父步骤的子级
  const parent = findStep(parentId)
  if (parent && stepDefinitions[parent.type]?.allowChildren) {
    // 父步骤允许有子步骤，添加到其children中
    parent.children = parent.children || []
    if (index !== null) {
      parent.children.splice(index, 0, newStep)
    } else {
      parent.children.push(newStep)
    }
    return newStep
  }
  return null
}

/**
 * 把刚插入父级末尾的步骤移动到目标条件分支末尾。
 * 引用/复制的实际插入发生在抽屉确认时，必须补上分支归属，否则会落到第一个分支。
 */
const placeStepInBranch = (parentId, step, branchIndex) => {
  if (!step) return
  const parent = parentId ? findStep(parentId) : null
  if (!parent || parent.type !== 'if' || branchIndex == null) {
    delete step.branch_index
    return
  }
  step.branch_index = branchIndex
  const children = parent.children || []
  const currentIndex = children.indexOf(step)
  if (currentIndex === -1) return
  children.splice(currentIndex, 1)
  const branchChildren = children.filter(c => (c.branch_index ?? 0) === branchIndex)
  let insertIndex
  if (branchChildren.length > 0) {
    insertIndex = children.indexOf(branchChildren[branchChildren.length - 1]) + 1
  } else {
    const laterChild = children.find(c => (c.branch_index ?? 0) > branchIndex)
    insertIndex = laterChild ? children.indexOf(laterChild) : children.length
  }
  children.splice(insertIndex, 0, step)
}

/** 添加步骤：普通类型直接插入；引用/复制打开抽屉 */
const handleAddStep = (type, parentId, branchIndex = null) => {
  if (type === 'quote_public_script' || type === 'quote_public_api') {
    scriptDrawerMode.value = type
    quotePublicScriptParentId.value = parentId
    quotePublicScriptReplaceStepId.value = null
    quotePublicScriptBranchIndex.value = branchIndex
    selectedForQuote.value = []
    quotePublicScriptQueryItems.value.case_type = ''
    quotePublicScriptDrawerVisible.value = true
    return
  }
  // 【复制指定脚本】打开抽屉：多选脚本，确定复制后一次批量接口获取副本并插入当前步骤树
  if (type === 'copy_steps') {
    scriptDrawerMode.value = 'copy'
    quotePublicScriptParentId.value = parentId
    quotePublicScriptReplaceStepId.value = null
    quotePublicScriptBranchIndex.value = branchIndex
    selectedForCopy.value = []
    quotePublicScriptQueryItems.value.case_type = ''
    quotePublicScriptDrawerVisible.value = true
    return
  }
  // 【数据驱动】批量上传数据源：选择 xlsx 后按 sheet 名匹配步骤批量创建
  if (type === 'batch_upload_datasource') {
    handleBatchUploadDatasource()
    return
  }
  // 【数据驱动】汇总下载数据源：导出该用例所有步骤的数据源
  if (type === 'summary_download_datasource') {
    void handleSummaryDownloadDatasource()
    return
  }
  // 【数据驱动】模板下载：导出所有请求步骤的默认数据模板
  if (type === 'template_download_datasource') {
    void handleTemplateDownloadDatasource()
    return
  }
  const created = insertStep(parentId, type)
  if (created) {
    selectedKeys.value = [created.id]
    updateStepDisplayNames()
  }
}

const handleAddStepToBranch = (type, parentId, branchIndex) => {
  if (type === 'quote_public_script' || type === 'quote_public_api' || type === 'copy_steps' || type === 'batch_upload_datasource' || type === 'summary_download_datasource' || type === 'template_download_datasource') {
    handleAddStep(type, parentId, branchIndex)
    return
  }
  const parent = findStep(parentId)
  if (!parent) return
  const created = insertStep(parentId, type)
  if (created) {
    created.branch_index = branchIndex
    const children = parent.children || []
    // 始终重定位到所属分支分组的正确位置（分支末尾；空分支则插入到后续分支之前），
    // 保持 children 数组按分支分组有序：保存时后端按分支序号分组返回 success_detail，
    // 前端回写 step_id/step_code 依赖两边遍历顺序一致，否则标识错配引发 branch_index 错乱
    children.splice(children.indexOf(created), 1)
    const branchChildren = children.filter(c => (c.branch_index ?? 0) === branchIndex)
    let insertIdx
    if (branchChildren.length > 0) {
      insertIdx = children.indexOf(branchChildren[branchChildren.length - 1]) + 1
    } else {
      const laterChild = children.find(c => (c.branch_index ?? 0) > branchIndex)
      insertIdx = laterChild ? children.indexOf(laterChild) : children.length
    }
    children.splice(insertIdx, 0, created)
    selectedKeys.value = [created.id]
    updateStepDisplayNames()
  }
}

const {
  batchUploadFileRef,
  batchUploadLoading,
  summaryDownloadLoading,
  templateDownloadLoading,
  handleBatchUploadDatasource,
  onBatchUploadFileChange,
  handleSummaryDownloadDatasource,
  handleTemplateDownloadDatasource,
} = useDataSourceBatch({ caseId, loadSteps: () => loadSteps() })


/** 从树中递归删除指定 id 的步骤 */
const removeStep = (id, list = steps.value) => {
  const idx = list.findIndex(item => item.id === id)
  if (idx !== -1) {
    list.splice(idx, 1)
    return true
  }
  for (const item of list) {
    if (item.children && item.children.length) {
      const removed = removeStep(id, item.children)
      if (removed) return true
    }
  }
  return false
}

/** 删除步骤并清理展开态与选中态 */
const handleDeleteStep = (id) => {
  // 清理被删除步骤及其子步骤的展开状态
  const step = findStep(id)
  /** 被删除子树里的引用壳 id：同步清掉 quoteStepsMap，避免留下无主内层步骤 */
  const removedQuoteIds = []
  const collectQuoteIds = (node) => {
    if (!node) return
    if (isQuoteStepType(node.type)) removedQuoteIds.push(node.id)
    if (node.children?.length) node.children.forEach(collectQuoteIds)
  }
  collectQuoteIds(step)
  if (step) {
    const cleanupExpandStates = (stepId) => {
      stepExpandStates.value.delete(stepId)
      const stepToClean = findStep(stepId)
      if (stepToClean?.children) {
        stepToClean.children.forEach(child => cleanupExpandStates(child.id))
      }
    }
    cleanupExpandStates(id)
  }

  removeStep(id)
  if (removedQuoteIds.length) {
    const nextQuoteMap = { ...quoteStepsMap.value }
    removedQuoteIds.forEach((quoteId) => {
      delete nextQuoteMap[quoteId]
      quoteExpandStates.value.delete(quoteId)
    })
    quoteStepsMap.value = nextQuoteMap
  }
  // 选中的可能是被删容器内部的子步骤，或已被删引用壳的内层步骤；两种都要回退到首个可用步骤
  const selectedKey = selectedKeys.value[0]
  const selectionStillExists = selectedKey && (findStep(selectedKey) || getQuoteInnerStep(selectedKey))
  if (!selectionStillExists) {
    selectedKeys.value = [steps.value[0]?.id].filter(Boolean)
  }
}


/** 复制步骤不得携带源步骤数据源指针，否则会复用/改写原数据源记录 */
const clearStepDataSourceBinding = (node) => {
  if (!node || typeof node !== 'object') return
  if (node.config && typeof node.config === 'object') {
    node.config.data_source_id = null
    node.config.data_source_name = ''
    node.config.data_source_desc = ''
  }
  if (node.original && typeof node.original === 'object') {
    node.original.data_source_id = null
    node.original.data_source_name = null
    node.original.data_source_desc = null
  }
}

/** 复制步骤（含子树）并插入到同级下一位置 */
const handleCopyStep = (id) => {
  const step = findStep(id)
  if (!step) return
  const copiedStep = JSON.parse(JSON.stringify(step))
  const fixedName = getFixedBranchStepDisplayName(copiedStep)
  copiedStep.name = fixedName ?? `${copiedStep.name}(copy)`
  if (!fixedName && copiedStep.config && Object.prototype.hasOwnProperty.call(copiedStep.config, 'step_name')) {
    copiedStep.config.step_name = copiedStep.name
  }

  // 复制的步骤是新增的，需要删除 original 中的 id 和 step_code
  // 这样 convertStepToBackend 会将其识别为新增步骤
  if (copiedStep.original) {
    delete copiedStep.original.id
    delete copiedStep.original.step_code
    // 保留其他 original 字段（如 case_id, step_type 等），但清除标识字段
  }
  clearStepDataSourceBinding(copiedStep)

  // 确保结构规范：非 loop/if 类型不应该有 children 字段
  const def = stepDefinitions[copiedStep.type]
  if (def && !def.allowChildren && copiedStep.children !== undefined) {
    // 删除不应该存在的 children 字段
    delete copiedStep.children
  } else if (def && def.allowChildren && !copiedStep.children) {
    // 确保 loop/if 类型有 children 字段（即使是空数组）
    copiedStep.children = []
  }

  // 复制引用壳时同步复制其内层步骤展示数据；否则副本会显示「暂无步骤」
  const quoteMapPatches = {}
  const quoteExpandPatches = {}
  // 递归更新子步骤ID，并确保子步骤结构规范，同时删除子步骤的 original.id 和 original.step_code
  const updateIds = (node, sourceId) => {
    const nextId = genLocalStepId()
    node.id = nextId
    if (isQuoteStepType(node.type)) {
      quoteMapPatches[nextId] = JSON.parse(JSON.stringify(quoteStepsMap.value[sourceId] || []))
      quoteExpandPatches[nextId] = isQuoteExpanded(sourceId)
    }
    // 删除子步骤的 original.id 和 original.step_code（复制的子步骤也是新增的）
    if (node.original) {
      delete node.original.id
      delete node.original.step_code
    }
    clearStepDataSourceBinding(node)
    const nodeDef = stepDefinitions[node.type]
    // 确保每个子步骤的结构规范
    if (nodeDef && !nodeDef.allowChildren && node.children !== undefined) {
      delete node.children
    } else if (nodeDef && nodeDef.allowChildren && !node.children) {
      node.children = []
    }
    if (node.children && node.children.length) {
      node.children.forEach((child) => updateIds(child, child.id))
    }
  }
  updateIds(copiedStep, id)

  const parent = findStepParent(id)
  let inserted = false
  if (parent) {
    const parentStep = findStep(parent.id)
    if (parentStep && Array.isArray(parentStep.children)) {
      const index = parentStep.children.findIndex(s => s.id === id)
      if (index !== -1) {
        parentStep.children.splice(index + 1, 0, copiedStep)
        inserted = true
      }
    }
  } else {
    const index = steps.value.findIndex(s => s.id === id)
    if (index !== -1) {
      steps.value.splice(index + 1, 0, copiedStep)
      inserted = true
    }
  }
  if (!inserted) return

  if (Object.keys(quoteMapPatches).length) {
    quoteStepsMap.value = { ...quoteStepsMap.value, ...quoteMapPatches }
    Object.entries(quoteExpandPatches).forEach(([quoteId, expanded]) => {
      quoteExpandStates.value.set(quoteId, expanded)
    })
  }
  // 如果复制的步骤允许有子步骤，初始化展开状态
  if (def && def.allowChildren) {
    stepExpandStates.value.set(copiedStep.id, true)
  }
  selectedKeys.value = [copiedStep.id]
}

/** 条件分支仅更新 branch_items 时：就地合并，避免整包替换 config 加剧响应式抖动 */
const isIfBranchesOnlyPatch = (step, config) => {
  if (!step || step.type !== 'if' || !config?.branch_items) return false
  if (!Array.isArray(config.branch_items)) return false
  return Object.keys(config).length === 1 && Object.keys(config)[0] === 'branch_items'
}

/**
 * 分支结构变化（新增ELIF插入/删除/上下移动）后，按分支稳定标识 _key 重映射子步骤 branch_index：
 * - 分支移动：子步骤跟随分支到新的序号
 * - 分支删除：其子步骤一并移除（否则会错误并入占用原序号的分支）
 * - 新旧任一侧缺少 _key 时跳过（保持原状，退化为按序号对齐）
 */
const remapBranchChildren = (step, oldItems, newItems) => {
  const children = step.children
  if (!Array.isArray(children) || children.length === 0) return
  if (!Array.isArray(oldItems) || !Array.isArray(newItems) || !newItems.length) return
  if (!oldItems.every(b => b?._key) || !newItems.every(b => b?._key)) return
  const newIndexByKey = new Map(newItems.map((b, i) => [b._key, i]))
  const groups = new Map()
  let changed = false
  for (const child of children) {
    const oldIndex = child.branch_index ?? 0
    const oldBranch = oldItems[oldIndex]
    const newIndex = oldBranch ? newIndexByKey.get(oldBranch._key) : undefined
    if (newIndex === undefined) {
      changed = true
      continue
    }
    if (newIndex !== oldIndex) changed = true
    if (!groups.has(newIndex)) groups.set(newIndex, [])
    groups.get(newIndex).push(newIndex === oldIndex ? child : {...child, branch_index: newIndex})
  }
  if (!changed) return
  step.children = [...groups.keys()].sort((a, b) => a - b).flatMap(k => groups.get(k))
}

/** 右侧编辑器更新步骤 config 并同步树展示名 */
const updateStepConfig = (id, config) => {
  const step = findStep(id)
  if (step) {
    if (isIfBranchesOnlyPatch(step, config)) {
      const oldBranchItems = Array.isArray(step.config?.branch_items) ? step.config.branch_items : []
      step.config = {...step.config, branch_items: config.branch_items}
      remapBranchChildren(step, oldBranchItems, config.branch_items)
    } else {
      step.config = {...step.config, ...config}
    }
    // 根据配置更新步骤名称
    const branchFixed = getFixedBranchStepDisplayName(step)
    if (branchFixed) {
      step.name = branchFixed
    } else if (step.type === 'http') {
      // 仅在显式携带 step_name 时同步树展示名；公共接口兜底同步 step_desc/request_project_id 等补丁不含该字段，不得覆盖已有名称
      if (config.step_name !== undefined && config.step_name !== null) {
        step.name = String(config.step_name).trim() || 'HTTP请求'
      }
    } else if (step.type === 'tcp') {
      if (config.step_name !== undefined && config.step_name !== null) {
        step.name = String(config.step_name).trim() || 'TCP请求'
      }
    } else if (step.type === 'wait') {
      step.name = `控制等待(${config.seconds ?? 2}秒)`
    } else if (step.type === 'user_variables') {
      // 用户变量：步骤名称必填，修改时同步到步骤树（与等待控制一致）
      if (config.step_name !== undefined && config.step_name !== null) {
        step.name = String(config.step_name).trim() || '用户定义变量'
      }
    } else if (step.type === 'code') {
      // 如果提供了 step_name，使用用户输入的步骤名称
      if (config.step_name !== undefined) {
        step.name = String(config.step_name).trim() || '代码请求(Python)'
      }
    } else if (step.type === 'assert') {
      if (config.step_name !== undefined && config.step_name !== null) {
        step.name = String(config.step_name).trim() || '断言'
      }
    } else if (step.type === 'extract') {
      if (config.step_name !== undefined && config.step_name !== null) {
        step.name = String(config.step_name).trim() || '提取'
      }
    } else if (step.type === 'database') {
      if (config.step_name !== undefined && String(config.step_name).trim()) {
        step.name = String(config.step_name).trim()
      } else if (!String(step.name || '').trim()) {
        step.name = '数据库请求'
      }
    } else if (step.type === 'redis') {
      if (config.step_name !== undefined && String(config.step_name).trim()) {
        step.name = String(config.step_name).trim()
      } else if (!String(step.name || '').trim()) {
        step.name = 'Redis请求'
      }
    } else if (step.type === 'file_transfer') {
      if (config.step_name !== undefined && String(config.step_name).trim()) {
        step.name = String(config.step_name).trim()
      } else if (!String(step.name || '').trim()) {
        step.name = '文件传输'
      }
    } else if (step.type === 'quote_public_script' || step.type === 'quote_public_api') {
      if (config.step_name !== undefined && config.step_name !== null) {
        step.name = String(config.step_name).trim() || (step.type === 'quote_public_api' ? '引用公共接口' : '引用公共脚本')
      }
    }
    // 条件分支仅改 branch_items 时左侧树展示名不变，跳过同步刷新减轻输入卡顿
    if (!isIfBranchesOnlyPatch(step, config)) {
      updateStepDisplayNames()
    }
  }
}

/** 步骤类型对应的图标名（集中配置见 utils/stepIcons.js） */
const getStepIcon = (type) => getStepTypeIcon(type)

/** 步骤类型对应的图标 CSS 类名（集中配置见 utils/stepIcons.js） */
const getStepIconClass = (type) => getStepTypeIconClass(type)

// 计算步骤编号（按深度优先遍历）
const stepNumberMap = computed(() => {
  const map = new Map()
  let counter = 0

  const traverse = (list) => {
    for (const step of list) {
      counter++
      map.set(step.id, counter)
      if (step.children && step.children.length) {
        traverse(step.children)
      }
    }
  }

  traverse(steps.value)
  return map
})

/** 获取步骤前序序号（#N） */
const getStepNumber = (stepId) => {
  return stepNumberMap.value.get(stepId) || 0
}

// ==================== 步骤名称宽度自适应省略 ====================
// 存储每个步骤按当前面板宽度计算出的显示名称（尾部省略）
const stepDisplayNames = ref(new Map())

/** 行内固定占宽估算（px）：卡片边框 2 + 树容器左右留白 10 + 行左右留白 10 + 箭头 16 + 图标 16 + 两处 6px 间距 12 + 文本右内边距 2 */
const STEP_NAME_FIXED_WIDTH = 68
/** 宽度安全余量（px）：吸收滚动条槽与字体测量的细微差异 */
const STEP_NAME_SAFETY_WIDTH = 4
/** 折叠态“N 步”胶囊占宽（px）：胶囊 + 间距 */
const STEP_COLLAPSED_HINT_WIDTH = 42
/** 每层缩进（px）：与 `.step-item-child` 的 padding-left 保持一致 */
const STEP_TREE_INDENT_WIDTH = 20

let stepNameMeasureCtx = null

/** 用 canvas 按真实字体测量文本宽度，避免按字符数估算导致中英文混排偏差 */
const measureStepNameWidth = (text, font) => {
  if (!stepNameMeasureCtx && typeof document !== 'undefined') {
    stepNameMeasureCtx = document.createElement('canvas').getContext('2d')
  }
  if (!stepNameMeasureCtx) return String(text).length * 13
  stepNameMeasureCtx.font = font
  return stepNameMeasureCtx.measureText(text).width
}

/** 读取步骤名称的实际字体（随主题字号变化），取不到时回落到设计基准 */
const resolveStepNameFont = () => {
  if (typeof document === 'undefined' || typeof getComputedStyle !== 'function') return '400 13px sans-serif'
  const el = document.querySelector('.step-tree-container .step-name-text')
  return (el && getComputedStyle(el).font) || '400 13px sans-serif'
}

/** 折叠态的“N 步”胶囊会挤占名称宽度，预先扣除 */
const hasCollapsedStepHint = (step) => {
  if (isQuoteStepType(step.type)) {
    return (quoteStepsMap.value[step.id] || []).length > 0 && quoteExpandStates.value.get(step.id) === false
  }
  return !!(step.children && step.children.length) && stepExpandStates.value.get(step.id) === false
}

/** 当前层级名称可用宽度 = 面板宽 - 行内固定占宽 - 折叠胶囊 - 层级缩进 */
const resolveStepNameMaxWidth = (step, depth) => {
  const collapsedHint = hasCollapsedStepHint(step) ? STEP_COLLAPSED_HINT_WIDTH : 0
  const width = leftPanelWidth.value - STEP_NAME_FIXED_WIDTH - STEP_NAME_SAFETY_WIDTH - collapsedHint - depth * STEP_TREE_INDENT_WIDTH
  return Math.max(20, width)
}

/** 按真实像素宽度截断名称，尾部统一使用单字符省略号 */
const truncateStepNameToWidth = (text, maxWidth, font) => {
  if (!text) return ''
  if (measureStepNameWidth(text, font) <= maxWidth) return text
  const ellipsis = '…'
  const limit = maxWidth - measureStepNameWidth(ellipsis, font)
  if (limit <= 0) return ellipsis
  const chars = Array.from(text)
  let low = 0
  let high = chars.length
  while (low < high) {
    const mid = Math.ceil((low + high) / 2)
    if (measureStepNameWidth(chars.slice(0, mid).join(''), font) <= limit) {
      low = mid
    } else {
      high = mid - 1
    }
  }
  return low > 0 ? `${chars.slice(0, low).join('')}${ellipsis}` : ellipsis
}

/** 获取步骤显示名称：已按面板宽度算好则用结果，否则回落到全名由 CSS 省略号兜底 */
const getStepDisplayName = (name, stepId) => stepDisplayNames.value.get(stepId) ?? (name || '')

// 更新步骤显示名称（按当前步骤树宽度与层级计算可显示字数，尾部省略）
const updateStepDisplayNames = () => {
  nextTick(() => {
    const nameMap = new Map()
    const font = resolveStepNameFont()

    const updateNames = (list, depth = 0) => {
      for (const step of list) {
        nameMap.set(step.id, truncateStepNameToWidth(step.name || '', resolveStepNameMaxWidth(step, depth), font))
        if (step.children && step.children.length) {
          updateNames(step.children, depth + 1)
        }
      }
    }
    updateNames(steps.value)
    stepDisplayNames.value = nameMap
  })
}

// 监听 steps 变化：防抖刷新左侧树展示名（避免条件分支等编辑器逐字 emit 时整树重算导致输入卡顿）
let stepTreeLayoutTimer = null

/** 防抖重算名称宽度：面板拖宽、折叠恢复与步骤变化共用一个计时器 */
function scheduleStepDisplayNameUpdate() {
  if (stepTreeLayoutTimer) {
    clearTimeout(stepTreeLayoutTimer)
  }
  stepTreeLayoutTimer = setTimeout(() => {
    updateStepDisplayNames()
    stepTreeLayoutTimer = null
  }, 80)
}

watch(() => steps.value, () => {
  if (stepTreeLayoutTimer) {
    clearTimeout(stepTreeLayoutTimer)
  }
  stepTreeLayoutTimer = setTimeout(() => {
    updateStepDisplayNames()
    initializeStepExpandStates()
    stepTreeLayoutTimer = null
  }, 80)
}, {deep: true})

// 当前路由的 case 上下文（case_id/case_code/case_info）与已加载内容是否不一致（需要重载）
const isRouteCaseStale = () => {
  const meta = appliedCaseMeta.value
  return toPositiveCaseId(caseId.value) !== meta.case_id
      || (caseCode.value ? String(caseCode.value) : null) !== meta.case_code
      || ownQuery.value.case_info !== loadedCaseInfo.value
}

// 同页切换用例（仅 query 变化、组件未销毁）时需重新解析 case_info 并拉步骤树；已加载则跳过，避免与 onActivated 重复重载。
// 监听源均为本实例自有快照（ownQuery 派生）：休眠期间全局 route 变化不会触发本 watcher
watch([() => caseId.value, () => caseCode.value, () => ownQuery.value.case_info], () => {
  if (!isRouteCaseStale()) return
  resetDirty()
  caseInfoPanelRef.value?.reloadFromRoute?.()
  loadSteps()
})


onMounted(async () => {
  loadLeftPanelWidth()
  await loadSteps()
  // 辅助函数列表（用于用户变量/关联数据）
  try {
    const res = await api.getAssistFuncList()
    const data = res?.data ?? res
    assistFunctionsList.value = Array.isArray(data) ? data : (data?.data ?? [])
  } catch (e) {
    console.warn('获取辅助函数列表失败', e)
    assistFunctionsList.value = []
  }
  // 内置环境变量列表（HTTP/TCP请求步骤「关联数据」提示）
  try {
    const res = await api.getBuiltinVariableList()
    const data = res?.data ?? res
    builtinVariableList.value = Array.isArray(data) ? data : (data?.data ?? [])
  } catch (e) {
    console.warn('获取内置环境变量列表失败', e)
    builtinVariableList.value = []
  }
})

// keep-alive 重新激活：
// - 切换页签回来且用例未变：保活，不重载
// - 关闭页签后再打开 / 外部 markFreshLoad：hasFreshLoad → 强制拉接口
// - 路由 case 上下文变化：重载
onActivated(() => {
  const needFresh = autotestStore.hasStepEditorFreshLoad(caseId.value, caseCode.value)
  if (!needFresh && !isRouteCaseStale()) return
  if (isRouteCaseStale()) {
    resetDirty()
    caseInfoPanelRef.value?.reloadFromRoute?.()
  }
  loadSteps({ force: needFresh })
})

// 不在 onUpdated 中刷新展示名：每次子编辑器 emit 都会触发父组件 patch，导致输入卡顿/丢字

/**
 * 步骤树上下文：供递归子步骤组件 RecursiveStepChildren 通过 inject 使用。
 * 递归层级深、共享绑定多，用 provide/inject 替代逐层透传 22 个 props。
 */
provide('stepTreeContext', {
  stepDefinitions,
  isStepExpanded,
  toggleStepExpand,
  isBranchCollapsed,
  toggleBranchCollapse,
  isQuoteExpanded,
  toggleQuoteExpand,
  isStepNodeExpandable,
  isStepNodeExpanded,
  toggleStepNodeExpand,
  getCollapsedChildCount,
  quoteStepsMap,
  getQuoteStepsFlattened,
  getQuoteInnerKey,
  selectedKeys,
  getStepIcon,
  getStepIconClass,
  getStepDisplayName,
  getStepNumber,
  handleSelect,
  handleDragStart,
  handleDragOverInChildrenArea,
  handleDragLeaveInChildrenArea,
  handleDragOverOnChild,
  handleDragLeaveOnChild,
  handleDrop,
  handleCopyStep,
  handleDeleteStep,
  toggleSkipStep,
  isStepSkipInherited,
  isPublicFamilyCase,
  handleAddStep,
  handleAddStepToBranch,
  dragState,
})
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 页面容器：限制最大高度为视口高度 */
.page-container {
  height: 100%;
  max-height: calc(100vh - 100px); /* 减去 AppPage 的 padding 和其他空间，可根据实际情况调整 */
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0; /* 允许容器缩小 */
}


.steps-split-layout {
  position: relative;
  display: flex;
  flex: 1;
  align-items: stretch;
  height: 100%;
  min-height: 0;
  min-width: 0;
}

/* 左右分栏拖拽分隔条：扩大命中区，中间竖线 + 握柄 */
.steps-split-resizer {
  position: relative;
  flex-shrink: 0;
  width: 15px;
  margin: 0 0px;
  cursor: col-resize;
  display: flex;
  align-items: center;
  justify-content: center;
  touch-action: none;
  user-select: none;
  z-index: var(--kc-z-raised);
  color: var(--kc-text-3);
}

/* 分隔条中线（常态细线，悬停/拖拽时加粗高亮） */
.steps-split-resizer__line {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: 1px;
  transform: translateX(-50%);
  background: var(--kc-border);
  transition: width var(--kc-dur-fast) ease, background-color var(--kc-dur-fast) ease, box-shadow var(--kc-dur-fast) ease;
  pointer-events: none;
}

/* 分隔条中央握柄（悬停/拖拽时强化可见度） */
.steps-split-resizer__handle {
  position: relative;
  z-index: var(--kc-z-base);
  display: flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  height: 28px;
  border-radius: var(--kc-radius-pill);
  background: var(--kc-surface);
  border: 1px solid var(--kc-border);
  opacity: 0.55;
  transform: scale(0.92);
  transition:
    opacity var(--kc-dur-fast) ease,
    transform 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease,
    background-color 0.15s ease,
    box-shadow 0.15s ease;
  pointer-events: none;
}

.steps-split-resizer:hover .steps-split-resizer__line,
.steps-split-resizer.is-resizing .steps-split-resizer__line {
  width: 1px;
  background: var(--primary-color, #F4511E);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--primary-color, #F4511E) 18%, transparent);
}

.steps-split-resizer:hover .steps-split-resizer__handle,
.steps-split-resizer.is-resizing .steps-split-resizer__handle {
  opacity: 1;
  transform: scale(1);
  color: var(--primary-color, #F4511E);
  border-color: color-mix(in srgb, var(--primary-color, #F4511E) 45%, transparent);
  background: color-mix(in srgb, var(--primary-color, #F4511E) 8%, var(--n-color, #fff));
  box-shadow: 0 2px 6px color-mix(in srgb, var(--primary-color, #F4511E) 16%, transparent);
}

/* 拖拽进行中：分隔条主题色 */
.steps-split-resizer.is-resizing {
  color: var(--primary-color, #F4511E);
}

/* 折叠后：不占布局宽度，浮在左侧边缘中间 */
.steps-split-expand {
  position: absolute;
  left: 0;
  top: 35%;
  z-index: var(--kc-z-panel);
  transform: translateY(-50%);
  width: 25px;
  height: 50px;
  padding: 0;
  margin: 0;
  border: none;
  border-radius: 0 var(--kc-radius-sm) var(--kc-radius-sm) 0;
  background: color-mix(in srgb, var(--kc-text-3) 15%, transparent);
  color: var(--kc-text-3);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: color var(--kc-dur-fast) ease, background-color var(--kc-dur-fast) ease;
}

.steps-split-expand:hover {
  color: var(--primary-color, #F4511E);
  background: color-mix(in srgb, var(--primary-color, #F4511E) 14%, transparent);
}

/* 左侧列：步骤树统一字号与字重 */
.left-column {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  height: 100%;
  min-height: 0;
  min-width: 0;
  font-size: var(--kc-fs-sm);
  font-weight: 400;
}

/* 右侧列：使用 flex 布局，占据剩余空间 */
.right-column {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

.steps-split-main {
  flex: 1;
  min-width: 0;
}

/* 步骤卡片：使用 flex 布局，占满可用高度 */
.step-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-height: 100%;
  overflow: hidden;
}

/* 步骤卡片 header：固定不滚动 */
.step-card :deep(.n-card-header) {
  flex-shrink: 0;
  /* 标题与树内容共用同一条 10px 内容线（容器 5px + 行内 5px），避免头部比步骤行更靠右 */
  padding-left: var(--kc-space-2);
  padding-right: var(--kc-space-2);
}

/* 步骤卡片内容区域：可滚动 */
.step-card :deep(.n-card__content) {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  padding: 0;
}

/* 右侧明细容器：仅布局滚动，同时作为容器查询上下文供窄栏栅格按实际可用宽度折行 */
.config-panel {
  container-type: inline-size;
  container-name: step-editor;
  display: flex;
  flex-direction: column;
  height: 100%;
  max-height: 100%;
  overflow: hidden;
  min-height: 0;
  font-size: var(--step-editor-font-size, 13px);
}

/* 步骤树 / 右侧明细：滚动条规格由 global.scss 统一，.overlay-scroll 供 scrollbarHint 快速命中 */
.step-tree-container,
.config-panel {
  flex: 1;
  overflow-y: auto;
  overflow-x: hidden;
  min-height: 0;
}

.step-tree-container {
  padding: 2px var(--kc-space-1) var(--kc-space-2);
}

.step-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0;
  flex-shrink: 0; /* 防止 header 被压缩 */
}

.step-count {
  font-size: var(--kc-fs-md);
  font-weight: 600;
}

/* 下拉菜单中的图标样式 */
:deep(.n-dropdown-menu .step-icon) {
  flex-shrink: 0;
}

:deep(.step-add-btn .add-step-trigger-btn) {
  width: 100%;
  margin: 2px 0 var(--kc-space-1);
  border-radius: var(--kc-radius-sm);
}

/* 步骤行：扁平行 + 悬浮底色，不再是独立卡片边框——层级由缩进与子级轨道表达，
   容器行用浅底充当「含子步骤」的小节头（与报告明细树 ReportStepTree 同一视觉语言） */
:deep(.step-item) {
  border: none;
  border-radius: var(--kc-radius-sm);
  cursor: pointer;
  padding: 0;
  margin: 1px 0;
}

:deep(.step-item.is-skipped .step-name-text),
:deep(.step-item.is-skip-inherited .step-name-text) {
  /* 本步注释 或 祖先已注释：名称删除线弱化 */
  text-decoration: line-through;
  opacity: 0.55;
}

:deep(.step-item.is-skipped .step-icon),
:deep(.step-item.is-skip-inherited .step-icon) {
  opacity: 0.55;
}

:deep(.step-item.is-skipped .step-method-text),
:deep(.step-item.is-skip-inherited .step-method-text) {
  opacity: 0.55;
}

/* 已注释的行常显行内操作，便于直接恢复执行 */
:deep(.step-item.is-skipped > .step-item-distance > .step-name > .step-actions),
:deep(.step-item.is-skipped > .step-item-child > .step-name > .step-actions) {
  display: flex;
}

/* 容器行（循环 / 条件分支 / 引用）：浅底小节头，与普通步骤行区分（字号/字重/行高保持全树统一） */
:deep(.step-item.is-container > .step-item-distance > .step-name),
:deep(.step-item.is-container > .step-item-child > .step-name) {
  background-color: color-mix(in srgb, var(--n-border-color) 45%, transparent);
}

:deep(.step-item.is-container > .step-item-distance > .step-name:hover),
:deep(.step-item.is-container > .step-item-child > .step-name:hover) {
  background-color: color-mix(in srgb, var(--n-text-color) 11%, transparent);
}

/* 选中：只在当前行左侧打主题色标记，不再用虚线框住整棵子树 */
:deep(.step-item.is-selected > .step-item-distance > .step-name),
:deep(.step-item.is-selected > .step-item-child > .step-name),
:deep(.quote-inner-item.is-selected > .step-name) {
  background-color: color-mix(in srgb, var(--primary-color, #F4511E) 9%, transparent);
  box-shadow: inset 2px 0 0 var(--primary-color, #F4511E);
}

:deep(.step-item.is-selected > .step-item-distance > .step-name:hover),
:deep(.step-item.is-selected > .step-item-child > .step-name:hover),
:deep(.quote-inner-item.is-selected > .step-name:hover) {
  background-color: color-mix(in srgb, var(--primary-color, #F4511E) 12%, transparent);
}

/* 拖拽：可放置容器用内描边标注，命中目标用主题色强化（只描当前行，不框住子树） */
:deep(.step-item.is-drag-target > .step-item-distance > .step-name),
:deep(.step-item.is-drag-target > .step-item-child > .step-name) {
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-color, #F4511E) 28%, transparent);
}

:deep(.step-item.is-drag-over > .step-item-distance > .step-name),
:deep(.step-item.is-drag-over > .step-item-child > .step-name) {
  background-color: color-mix(in srgb, var(--primary-color, #F4511E) 12%, transparent);
  box-shadow: inset 0 0 0 2px var(--primary-color, #F4511E);
}

/* 插入位置指示器：零布局占位，可见线条由 ::before 绝对定位绘制，显示/隐藏不再推动相邻行位移 */
:deep(.step-insert-indicator) {
  height: 0;
  margin: 0;
  overflow: visible;
  position: relative;
}

:deep(.step-insert-indicator)::before {
  content: '';
  position: absolute;
  left: 4px;
  right: 4px;
  top: -1px;
  height: 2px;
  background-color: var(--primary-color, #F4511E);
  /* 1px：进度条/分割线端点，属线宽而非圆角档位 */
  border-radius: 1px;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--primary-color, #F4511E) 18%, transparent);
}

:deep(.step-item[draggable="true"]) {
  cursor: move;
}

/* 拖放目标区：虚线槽位，悬停到可放置状态时转主题色 */
:deep(.step-drop-zone) {
  min-height: 28px;
  /* 左对齐到同级子步骤行（20px），右侧与行内容同一条 5px 内容边 */
  margin: var(--kc-space-1) 0 var(--kc-space-1) var(--kc-space-4);
  border: 1px dashed var(--n-border-color);
  border-radius: var(--kc-radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: border-color var(--kc-dur-fast) ease, background-color var(--kc-dur-fast) ease;
  background-color: color-mix(in srgb, var(--n-text-color) 3%, transparent);
}

:deep(.step-drop-zone.is-drag-over) {
  border-color: var(--primary-color, #F4511E);
  background-color: color-mix(in srgb, var(--primary-color, #F4511E) 10%, transparent);
}

:deep(.step-drop-zone-hint) {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
  font-weight: 400;
  padding: var(--kc-space-1);
}

:deep(.step-drop-zone.is-drag-over .step-drop-zone-hint) {
  color: var(--primary-color, #F4511E);
}

/* 层次缩进的唯一机制：每层 20px（左侧同时留出箭头槽与子级轨道），全树统一 */
:deep(.step-item-child) {
  padding-left: var(--kc-space-4);
  position: relative;
}

.step-item-distance {
  position: relative;
}

/* 行内容：箭头槽 + 类型图标 + 名称 + 悬浮操作 + 步骤序号，同一行内垂直居中对齐 */
:deep(.step-name) {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
  min-height: 30px;
  font-size: var(--kc-fs-sm);
  font-weight: 400;
  color: inherit;
  padding: var(--kc-space-1) var(--kc-space-1);
  border-radius: var(--kc-radius-sm);
  box-sizing: border-box;
  position: relative;
  min-width: 0;
  transition: background-color var(--kc-dur-hover) ease;
}

:deep(.step-name:hover) {
  background-color: color-mix(in srgb, var(--n-text-color) 6%, transparent);
}

/* 折叠箭头：常显；叶子行用同宽占位保持图标列对齐 */
:deep(.step-twist) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 16px;
  width: 16px;
  height: 16px;
  padding: 0;
  border-radius: var(--kc-radius-xs);
  color: var(--kc-text-3);
  cursor: pointer;
  opacity: 0.75;
  transition: opacity var(--kc-dur-fast) ease, background-color var(--kc-dur-fast) ease;
}

:deep(.step-twist:hover) {
  opacity: 1;
  background-color: color-mix(in srgb, var(--kc-text-3) 16%, transparent);
}

:deep(.step-twist.is-placeholder) {
  visibility: hidden;
}

/* 折叠态下提示被隐藏的步骤数 */
:deep(.step-collapsed-count) {
  flex-shrink: 0;
  padding: 0 var(--kc-space-1);
  border-radius: var(--kc-radius-pill);
  background-color: color-mix(in srgb, var(--n-text-color) 6%, transparent);
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
  line-height: 16px;
}

:deep(.step-name-text) {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding-right: 2px;
  display: inline-block;
  font-size: inherit;
  font-weight: inherit;
}

:deep(.step-actions) {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex-shrink: 0;
  opacity: 0.45;
  transition: opacity var(--kc-dur-hover) ease;
}

:deep(.step-name:hover .step-actions),
:deep(.step-name:focus-within .step-actions),
:deep(.step-item.is-skipped .step-actions) {
  opacity: 1;
}

/* 序号常显、悬停/聚焦不改占位，避免名称宽度与文字截断抖动；键盘 Tab 可达 */
:deep(.step-number) {
  display: inline-block;
  flex: 0 0 auto;
  min-width: 24px;
  padding-right: 2px;
  text-align: right;
  color: var(--kc-text-3);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: var(--kc-fs-xs);
  font-variant-numeric: tabular-nums;
}



:deep(.step-icon) {
  font-size: var(--kc-fs-lg);
  flex-shrink: 0;
  align-items: center;
}

/* step-icon 按类型着色（icon-http/icon-loop/icon-code 等）见全局 autotest-theme.scss「步骤图标着色」，本地不再定义 */

:deep(.action-btn) {
  padding: 1px 2px;
  border-radius: var(--kc-radius-xs);
  opacity: 1;
  transition: opacity var(--kc-dur-fast) ease, background-color var(--kc-dur-fast) ease;
}

:deep(.action-btn:hover) {
  opacity: 1;
  background-color: color-mix(in srgb, var(--kc-text-3) 14%, transparent);
}

:deep(.step-add-btn) {
  padding: 1px 0 1px var(--kc-space-4);
}

/* 引用步骤内容区：只读的公共用例内容，用主题色淡底 + 标题说明与可编辑步骤区分 */
:deep(.quote-inner-steps) {
  /* 面板左沿对齐子级轨道（10px），内部再留 10px 使只读步骤与同级子步骤行同一条 20px 网格；
     右侧与步骤行同一条内容边，面板底色因此在左侧形成 10px 归属槽 */
  margin: 1px 0 var(--kc-space-1) var(--kc-space-2);
  padding: 2px 0 var(--kc-space-1) var(--kc-space-2);
  border-radius: var(--kc-radius-sm);
  background-color: color-mix(in srgb, var(--primary-color, #F4511E) 5%, var(--n-color-embedded));
}

:deep(.quote-inner-list) {
  margin-top: 0;
}

:deep(.quote-inner-item) {
  padding: 0;
  border-radius: var(--kc-radius-sm);
}

:deep(.quote-inner-empty) {
  font-size: var(--kc-fs-xs);
  font-weight: 400;
  color: var(--kc-text-3);
  padding: var(--kc-space-1) 2px;
}


</style>
