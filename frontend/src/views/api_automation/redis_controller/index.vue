<template>
  <n-card :bordered="false" style="width: 100%;" :class="['step-editor-card', { 'is-collapsed': mainCardCollapsed }]">
    <template #header>
      <div class="card-header-row">
        <div class="panel-title">Request</div>
        <div class="card-header-actions">
          <n-space align="center" :size="8">
            <n-tooltip trigger="hover">
              <template #trigger>
                <span class="db-stop-label">查到即止</span>
              </template>
              首条命令若返回有效结果，则终止本步骤内后续 Redis 命令，不再执行
            </n-tooltip>
            <n-switch v-model:value="state.form.redis_searched" :disabled="props.readonly" size="small"/>
          </n-space>
          <n-button text size="tiny" @click="toggleMainCardCollapsed" class="collapse-tiny-btn">
            <template #icon>
              <TheIcon
                  :icon="mainCardCollapsed ? 'material-symbols:expand-more' : 'material-symbols:expand-less'"
                  :size="18"
              />
            </template>
            {{ mainCardCollapsed ? '展开' : '收起' }}
          </n-button>
        </div>
      </div>
    </template>

    <n-collapse-transition :show="!mainCardCollapsed">
      <n-form class="step-editor-form" :model="state.form" label-placement="left" label-width="80px" size="small">
        <n-form-item label="步骤名称" path="step_name" required>
          <div class="redis-step-name-debug">
            <n-input
                v-model:value="state.form.step_name"
                placeholder="请输入步骤名称"
                clearable
                :disabled="props.readonly"
            />
            <n-button
                type="primary"
                :loading="debugLoading"
                @click="debugging"
            >
              调试
            </n-button>
          </div>
        </n-form-item>
        <n-form-item label="步骤描述" path="step_desc">
          <n-input
              type="textarea"
              v-model:value="state.form.step_desc"
              placeholder="请输入步骤描述"
              clearable
              :autosize="{ minRows: 1 }"
              :disabled="props.readonly"
          />
        </n-form-item>
      </n-form>

      <n-tabs type="line" animated style="margin-top: var(--kc-space-3);">
        <n-tab-pane name="request" tab="请求">
          <template #tab>
            <n-badge :value="opKeys.length" :max="99" show-zero>
              <span>请求</span>
            </n-badge>
          </template>
          <div class="extract-validator-list step-card-sort-list">
            <VueDraggable
                v-model="opSortableItems"
                class="step-card-sort-items"
                :disabled="props.readonly"
                :filter="cardSortFilter"
                :prevent-on-filter="false"
                :fallback-tolerance="5"
                :animation="150"
                easing="cubic-bezier(0.2, 0, 0, 1)"
                :force-fallback="true"
                :fallback-on-body="true"
                ghost-class="step-card-sort-ghost"
                drag-class="step-card-sort-fallback"
                @start="handleSortStart"
            >
            <div v-for="item in opSortableItems" :key="resolveOpItemKey(item)" class="db-op-card-wrap step-card-sort-item">
              <n-card
                  size="small"
                  :class="['kc-hover-border', { 'is-item-collapsed': opCollapseState[opKeyOf(item)] }]"
              >
                <template #header>
                  <div class="extract-validator-card-header db-op-header">
                    <div
                        class="db-op-title-row"
                        role="button"
                        tabindex="0"
                        @click="toggleOpCollapse(opKeyOf(item))"
                        @keydown.enter.prevent="toggleOpCollapse(opKeyOf(item))"
                    >
                      <TheIcon
                          class="panel-collapse-icon"
                          :icon="opCollapseState[opKeyOf(item)] ? 'material-symbols:chevron-right' : 'material-symbols:expand-more'"
                          :size="20"
                      />
                      <template v-if="editingRedisOpKey === String(opKeyOf(item)) && !props.readonly">
                        <n-input
                            v-model:value="item.name"
                            size="small"
                            class="db-op-title-input"
                            :placeholder="redisOpDefaultTitle(opKeyOf(item))"
                            clearable
                            @click.stop
                            @blur="endEditRedisOpTitle"
                            @keydown.enter.prevent="endEditRedisOpTitle"
                        />
                      </template>
                      <template v-else>
                        <span class="db-op-title-text">{{ redisOpDisplayTitle(item, opKeyOf(item)) }}</span>
                        <n-tooltip v-if="!props.readonly" trigger="hover">
                          <template #trigger>
                            <n-button text size="tiny" class="db-op-title-edit" @click.stop="startEditRedisOpTitle(opKeyOf(item))">
                              <template #icon>
                                <TheIcon icon="material-symbols:edit-outline" :size="18"/>
                              </template>
                            </n-button>
                          </template>
                          编辑显示名称
                        </n-tooltip>
                      </template>
                    </div>
                    <n-space @click.stop>
                      <n-button text @click="duplicateOp(opKeyOf(item))" type="info" size="small" :disabled="props.readonly">
                        <template #icon>
                          <TheIcon icon="material-symbols:content-copy" :size="18"/>
                        </template>
                      </n-button>
                      <n-button text @click="removeOp(opKeyOf(item))" type="error" size="small" :disabled="props.readonly">
                        <template #icon>
                          <TheIcon icon="material-symbols:delete-outline" :size="18"/>
                        </template>
                      </n-button>
                    </n-space>
                  </div>
                </template>
                <div v-show="!opCollapseState[opKeyOf(item)]" class="db-op-body">
                  <n-form class="step-editor-form" :model="item" label-width="90px" label-placement="left" size="small">
                    <div class="db-op-field-rows">
                      <div class="db-op-field-row db-op-field-row--cols3">
                        <n-form-item label="所属应用" required class="db-op-fi-fill">
                          <n-select
                              v-model:value="item.project_id"
                              placeholder="请选择所属应用"
                              :options="props.projectOptions"
                              :loading="props.projectLoading"
                              clearable
                              filterable
                              :disabled="props.readonly"
                              @update:value="() => onProjectChange(item)"
                          />
                        </n-form-item>
                        <n-form-item label="配置名称" required class="db-op-fi-fill">
                          <n-select
                              v-model:value="item.config_mode"
                              :options="configOptionsForRow(item)"
                              placeholder="请选择配置名称"
                              clearable
                              filterable
                              :render-label="renderConfigModeLabel"
                              :disabled="props.readonly"
                              @update:value="() => onConfigModeChange(item)"
                          />
                        </n-form-item>
                        <n-form-item label="存储变量" required class="db-op-fi-fill">
                          <n-input
                              v-model:value="item.variable_name"
                              placeholder="写入变量池的变量名"
                              clearable
                              :disabled="props.readonly"
                          />
                        </n-form-item>
                      </div>
                      <div class="db-op-field-row db-op-field-row--full">
                        <n-form-item label="Redis命令" required class="db-op-fi-fill">
                          <n-input
                              v-model:value="item.expr"
                              type="textarea"
                              placeholder="如 GET mykey、LRANGE mylist 0 -1；负数索引写 -1 勿加空格；支持 ${变量名}"
                              :autosize="{ minRows: 1, maxRows: 18 }"
                              :disabled="props.readonly"
                              class="redis-expr-textarea"
                          />
                        </n-form-item>
                      </div>
                    </div>
                  </n-form>
                </div>
              </n-card>
            </div>
            </VueDraggable>
            <n-button type="primary" @click="addOp" block dashed :disabled="props.readonly">添加Redis操作</n-button>
          </div>
        </n-tab-pane>

        <n-tab-pane name="extract" tab="提取">
          <template #tab>
            <n-badge :value="extractCount" :max="99" show-zero>
              <span>提取</span>
            </n-badge>
          </template>
          <StepExtractPanel
              v-model="state.form.extract_variables"
              mode="redis"
              :readonly="props.readonly"
              :source-options="storageVariableSelectOptions"
          />
        </n-tab-pane>

        <n-tab-pane name="assert" tab="断言">
          <template #tab>
            <n-badge :value="validatorsCount" :max="99" show-zero>
              <span>断言</span>
            </n-badge>
          </template>
          <StepAssertPanel
              v-model="state.form.assert_validators"
              mode="redis"
              :readonly="props.readonly"
              :source-options="storageVariableSelectOptions"
          />
        </n-tab-pane>
      </n-tabs>
    </n-collapse-transition>
  </n-card>

  <n-card
      v-if="response || debugLoading"
      :bordered="false"
      style="width: 100%; margin-top: var(--kc-space-2);"
      :class="['step-editor-card', { 'is-collapsed': responseCardCollapsed }]"
      ref="debugResultRef"
  >
    <template #header>
      <div class="card-header-row">
        <div class="panel-title">Response</div>
        <div class="card-header-actions">
          <n-space align="center">
            <n-space v-if="response && !debugLoading" align="center">
              <n-tag :type="responseStatusType" round size="small">Status: {{ responseStatusText }}</n-tag>
              <n-tag :type="durationTagType" round size="small">Time: {{ response.elapsed }}s</n-tag>
              <n-tag :type="sizeTagType" round size="small">Size: {{ response.size }}</n-tag>
              <n-tag round size="small">Type: {{ contentType }}</n-tag>
            </n-space>
            <n-tag v-if="debugLoading" type="info" round size="small">
              <template #icon>
                <n-spin size="small"/>
              </template>
              请求中...
            </n-tag>
            <n-button text size="tiny" @click="toggleResponseCardCollapsed" class="collapse-tiny-btn">
              <template #icon>
                <TheIcon
                    :icon="responseCardCollapsed ? 'material-symbols:expand-more' : 'material-symbols:expand-less'"
                    :size="18"
                />
              </template>
              {{ responseCardCollapsed ? '展开' : '收起' }}
            </n-button>
          </n-space>
        </div>
      </div>
    </template>
    <n-collapse-transition :show="!responseCardCollapsed">
      <div v-if="debugLoading" class="debug-loading">
        <n-spin size="large" description="正在发送请求，请稍候..."/>
      </div>
      <n-tabs v-else type="line" animated>
        <n-tab-pane name="requestInfo">
          <template #tab>
            <n-badge :value="2" :max="99" show-zero>
              <span>请求信息</span>
            </n-badge>
          </template>
          <n-space vertical :size="16" v-if="response">
            <n-collapse :default-expanded-names="['requestBasic', 'requestBody']">
              <n-collapse-item title="Basic" name="requestBasic">
                <n-space vertical :size="12">
                  <n-descriptions bordered :column="2" size="small">
                    <n-descriptions-item label="环境">
                      <n-text copyable>{{ requestInfo.request_env_name || '-' }}</n-text>
                    </n-descriptions-item>
                    <n-descriptions-item label="查到即止">
                      <n-tag :type="requestInfo.redis_searched ? 'warning' : 'default'" size="small">
                        {{ requestInfo.redis_searched ? '是' : '否' }}
                      </n-tag>
                    </n-descriptions-item>
                  </n-descriptions>
                </n-space>
              </n-collapse-item>
              <n-collapse-item title="Redis操作" name="requestBody">
                <monaco-editor
                    v-model:value="formattedRedisOperates"
                    :options="monacoEditorOptions(true)"
                    class="json-editor kc-editor-body"
                />
              </n-collapse-item>
            </n-collapse>
          </n-space>
        </n-tab-pane>
        <n-tab-pane name="responseInfo">
          <template #tab>
            <n-badge :value="1" :max="99" show-zero>
              <span>响应信息</span>
            </n-badge>
          </template>
          <n-space vertical :size="16" v-if="response">
            <n-collapse :default-expanded-names="['responseBody']" arrow-placement="right">
              <n-collapse-item :title="`Body (${contentType})`" name="responseBody">
                <monaco-editor
                    v-model:value="formattedResponse"
                    :options="monacoEditorOptions(true)"
                    class="json-editor kc-editor-body"
                />
              </n-collapse-item>
            </n-collapse>
          </n-space>
        </n-tab-pane>
        <n-tab-pane name="extract_variables">
          <template #tab>
            <n-badge :value="response?.extract_results?.length || 0" :max="99" show-zero>
              <span>数据提取</span>
            </n-badge>
          </template>
          <n-data-table
              v-if="response && response.extract_results && response.extract_results.length > 0"
              :columns="withResizableColumns(extractColumns)"
              :data="response.extract_results"
              size="small"
              :bordered="true"
          />
          <n-empty v-else description="暂无数据提取结果"/>
        </n-tab-pane>
        <n-tab-pane name="assert">
          <template #tab>
            <n-badge :value="response?.validator_results?.length || 0" :max="99" show-zero>
              <span>断言结果</span>
            </n-badge>
          </template>
          <n-data-table
              v-if="response && response.validator_results && response.validator_results.length > 0"
              :columns="withResizableColumns(validatorColumns)"
              :data="response.validator_results"
              size="small"
              :bordered="true"
          />
          <n-empty v-else description="暂无断言结果"/>
        </n-tab-pane>
        <n-tab-pane name="logs">
          <template #tab>
            <n-badge :value="response?.logs?.length || 0" :max="99" show-zero>
              <span>执行日志</span>
            </n-badge>
          </template>
          <n-space vertical :size="12" v-if="response && response.logs && response.logs.length > 0">
            <pre
                v-for="(log, index) in response.logs"
                :key="index"
                class="log-item"
            >{{ log }}</pre>
          </n-space>
          <n-empty v-else description="暂无执行日志"/>
        </n-tab-pane>
      </n-tabs>
    </n-collapse-transition>
  </n-card>

  <n-modal
      v-model:show="debugModalVisible"
      preset="dialog"
      title="选择调试环境"
      positive-text="确定"
      negative-text="取消"
      @positive-click="confirmDebugModal"
  >
    <div style="padding: var(--kc-space-2) 0;">
      <div style="margin-bottom: var(--kc-space-2);">执行环境：</div>
      <n-select
          v-model:value="selectedDebugEnvId"
          :options="envOptions"
          :loading="envLoading"
          placeholder="请选择执行环境"
          clearable
          filterable
          style="width: 100%;"
      />
    </div>
  </n-modal>
</template>

<script setup>
import { withResizableColumns } from '@/utils/common/tableResizable'
import {computed, h, nextTick, ref, watch} from 'vue'
import { buildDebugAssertResultColumns } from '@/utils/common/debugAssertColumns'
import {
  NBadge,
  NButton,
  NCard,
  NCollapse,
  NCollapseItem,
  NCollapseTransition,
  NDataTable,
  NDescriptions,
  NDescriptionsItem,
  NEmpty,
  NForm,
  NFormItem,
  NInput,
  NModal,
  NSpace,
  NSpin,
  NSwitch,
  NSelect,
  NTabPane,
  NTabs,
  NTag,
  NText,
  NTooltip
} from 'naive-ui'
import { VueDraggable } from 'vue-draggable-plus'
import TheIcon from '@/components/icon/TheIcon.vue'
import MonacoEditor from '@/components/monaco/index.vue'
import StepExtractPanel from '@/components/autotest/StepExtractPanel.vue'
import StepAssertPanel from '@/components/autotest/StepAssertPanel.vue'
import api from '@/api'
import {
  ASSERT_MODE_REDIS,
  buildAssertListFromDict,
  buildExtractListFromDict,
  countDictKeys,
  EXTRACT_MODE_REDIS,
  hydrateAssertDictFromBackend,
  hydrateExtractDictFromBackend,
  normalizeBackendList,
  validateAssertList,
  validateExtractList,
} from '@/utils/autotestExtractAssert'
import { useStepEditorForm, useOperatesListEditor, useDictCardSort, useStepTreeValidation, findProjectNameById, findProjectIdByName } from '@/composables/step-editor'
import { renderToneTag } from '@/utils/common/toneTag'

const props = defineProps({
  config: {type: Object, default: () => ({})},
  step: {type: Object, default: () => ({})},
  projectOptions: {type: Array, default: () => []},
  projectLoading: {type: Boolean, default: false},
  readonly: {type: Boolean, default: false},
  caseSessionVariables: {type: Array, default: null}
})

const emit = defineEmits(['update:config'])

const mainCardCollapsed = ref(false)

const toggleMainCardCollapsed = () => {
  mainCardCollapsed.value = !mainCardCollapsed.value
}

const extractCount = computed(() => countDictKeys(state.form.extract_variables))
const validatorsCount = computed(() => countDictKeys(state.form.assert_validators))

const buildExtractForBackend = () =>
    buildExtractListFromDict(state.form.extract_variables, EXTRACT_MODE_REDIS)

const buildValidatorsForBackend = () =>
    buildAssertListFromDict(state.form.assert_validators, ASSERT_MODE_REDIS)

const buildConfigFromState = () => {
  const list = opKeys.value.map((k) => {
    const row = state.form.redis_operates[k] || {}
    const pname = String(row.project_name ?? '').trim() || projectNameFromId(row.project_id)
    const rawPid = row.project_id
    const projectId =
        rawPid != null && rawPid !== '' && !Number.isNaN(Number(rawPid)) ? Number(rawPid) : null
    return {
      name: String(row.name ?? '').trim(),
      project_id: projectId,
      project_name: pname,
      config_mode: row.config_mode ?? '',
      database_name: resolveDatabaseNameForRow(row),
      variable_name: row.variable_name ?? '',
      expr: row.expr ?? '',
      desc: row.desc ?? '',
    }
  })
  const ex = buildExtractForBackend()
  const as = buildValidatorsForBackend()
  return {
    step_name: state.form.step_name,
    step_desc: state.form.step_desc,
    redis_searched: !!state.form.redis_searched,
    redis_operates: list,
    extract_variables: ex.length ? ex : null,
    assert_validators: as.length ? as : null
  }
}

const resolveDatabaseNameForRow = (item) => {
  const pid = item?.project_id
  const configMode = item?.config_mode
  if (!pid || !configMode) return item?.database_name || '0'
  const rows = (configCache[pid] || []).filter((r) => r.config_mode === configMode)
  const names = [...new Set(rows.map((r) => r.database_name).filter(Boolean))]
  if (names.length === 1) return names[0]
  return item?.database_name || '0'
}

/** 从 props 合并出表单值（config 优先、original 兜底）；纯函数，供 useStepEditorForm 灌入 */
const hydrateRedisForm = (p) => {
  const cfg = p.config || {}
  const original = p.step?.original || {}

  const src = cfg.redis_operates ?? original.redis_operates
  const list = !src ? [] : Array.isArray(src) ? src : typeof src === 'object' ? Object.values(src) : []
  const next = {}
  list.forEach((row, index) => {
    next[index + 1] = {
      name: row.name ?? '',
      project_id: row.project_id ?? findProjectIdByName(p.projectOptions, row.project_name),
      project_name: String(row.project_name ?? '').trim() || findProjectNameById(p.projectOptions, row.project_id) || '',
      config_mode: row.config_mode ?? '',
      database_name: row.database_name ?? '0',
      variable_name: row.variable_name ?? '',
      expr: row.expr ?? '',
      desc: row.desc ?? '',
    }
  })

  return {
    step_name: cfg.step_name ?? original.step_name ?? '',
    step_desc: cfg.step_desc ?? original.step_desc ?? '',
    redis_searched: !!(cfg.redis_searched ?? original.redis_searched),
    redis_operates: next,
    extract_variables: hydrateExtractDictFromBackend(
        normalizeBackendList(cfg.extract_variables ?? original.extract_variables),
        EXTRACT_MODE_REDIS
    ),
    assert_validators: hydrateAssertDictFromBackend(
        normalizeBackendList(cfg.assert_validators ?? original.assert_validators),
        ASSERT_MODE_REDIS
    ),
  }
}

const { form } = useStepEditorForm({
  props,
  emit,
  defaults: () => ({
    step_name: '',
    step_desc: '',
    redis_searched: false,
    redis_operates: {},
    extract_variables: {},
    assert_validators: {}
  }),
  hydrate: hydrateRedisForm,
  buildConfig: () => buildConfigFromState(),
})

/** 模板与各 helper 沿用 state.form 访问方式 */
const state = { form }

/** 操作项列表共享逻辑（CRUD / 折叠 / 标题编辑 / 配置加载 / 应用联动）；别名解构保持原名 */
const {
  editingOpKey: editingRedisOpKey,
  opCollapseState,
  configCache,
  opKeys,
  storageVariableSelectOptions,
  ensureCollapseKeys,
  toggleOpCollapse,
  opDefaultTitle: redisOpDefaultTitle,
  opDisplayTitle: redisOpDisplayTitle,
  startEditOpTitle: startEditRedisOpTitle,
  endEditOpTitle: endEditRedisOpTitle,
  projectNameFromId,
  loadConfigsForProject,
  configOptionsForRow,
  addOp,
  removeOp,
  duplicateOp,
  onProjectChange,
  onConfigModeChange,
  renderConfigModeLabel,
} = useOperatesListEditor({
  props,
  form,
  operatesField: 'redis_operates',
  labelPrefix: 'Redis请求',
  configType: 'redis',
  emptyOp: () => ({
    name: '',
    project_id: null,
    project_name: '',
    config_mode: '',
    database_name: '0',
    variable_name: '',
    expr: '',
  }),
})

const {
  sortableItems: opSortableItems,
  keyOf: opKeyOf,
  resolveItemKey: resolveOpItemKey,
  cardSortFilter,
  handleSortStart,
} = useDictCardSort({
  getDict: () => form.redis_operates,
  setDict: (nextDict) => { form.redis_operates = nextDict },
  collapseState: opCollapseState,
  readonly: () => props.readonly,
  onSortStart: endEditRedisOpTitle,
})

/** 步骤切换后重置折叠态并预加载各操作项所属应用的配置（表单灌入由 useStepEditorForm 完成） */
watch(
    () => props.step?.id,
    () => {
      Object.keys(opCollapseState).forEach((k) => delete opCollapseState[k])
      editingRedisOpKey.value = ''
      ensureCollapseKeys()
      const preload = new Set(
          Object.values(state.form.redis_operates).map((r) => r.project_id).filter(Boolean)
      )
      preload.forEach((pid) => loadConfigsForProject(pid))
    },
    {immediate: true}
)

/* =================== Debug =================== */
const response = ref(null)
const debugLoading = ref(false)
const responseCardCollapsed = ref(false)
const debugResultRef = ref(null)
const requestInfo = ref({
  request_env_name: '',
  redis_searched: false,
  redis_operates: []
})

const toggleResponseCardCollapsed = () => { responseCardCollapsed.value = !responseCardCollapsed.value }

const monacoEditorOptions = (readOnly) => {
  const options = {
    theme: 'vs-dark',
    language: 'json',
    fontSize: 14,
    tabSize: 4,
    automaticLayout: true,
    minimap: { enabled: true },
    lineNumbers: 'on',
    renderLineHighlight: 'line',
    wordWrap: 'on',
    scrollBeyondLastLine: false,
    folding: true,
    foldingStrategy: 'auto',
    roundedSelection: false,
    cursorStyle: 'line',
  }
  if (readOnly) {
    options.readOnly = true
  }
  return options
}

const contentType = computed(() => 'application/json')

const formattedResponse = computed(() => {
  try {
    return JSON.stringify(response.value?.data, null, 4)
  } catch {
    return response.value?.data ?? ''
  }
})

const formattedRedisOperates = computed(() => {
  try {
    return JSON.stringify(requestInfo.value.redis_operates, null, 4)
  } catch {
    return '[]'
  }
})

const responseStatusText = computed(() => {
  if (!response.value) return '-'
  const data = response.value.data
  if (Array.isArray(data) && data.some((item) => item?.error)) return 'ERROR'
  return response.value.status ?? 'OK'
})

const responseStatusType = computed(() => {
  if (!response.value) return 'default'
  if (responseStatusText.value === 'ERROR') return 'error'
  const validators = response.value.validator_results
  if (Array.isArray(validators) && validators.some((v) => !v.success)) return 'error'
  return 'success'
})

const durationTagType = computed(() => {
  if (!response.value) return 'default'
  return parseFloat(response.value.elapsed) > 1 ? 'warning' : 'success'
})

const sizeTagType = computed(() => {
  if (!response.value) return 'default'
  const match = String(response.value.size || '').match(/^([\d.]+)\s*(B|KB|MB|GB)$/i)
  if (!match) return 'default'
  const num = parseFloat(match[1])
  const unit = match[2].toUpperCase()
  const bytes = unit === 'B' ? num : unit === 'KB' ? num * 1024 : unit === 'MB' ? num * 1048576 : num * 1073741824
  return bytes >= 102400 ? 'warning' : 'success'
})

const extractColumns = [
  { title: '变量名', key: 'name', width: 120 },
  {
    title: '提取来源',
    key: 'source',
    width: 120,
    render: (row) => row.source || '-'
  },
  {
    title: '提取范围',
    key: 'scope',
    width: 120,
    render: (row) => (row.scope === 'ALL' ? '全部提取' : '部分提取')
  },
  { title: '提取路径', key: 'expr', width: 120, ellipsis: { tooltip: true } },
  {
    title: '提取值',
    key: 'extract_value',
    width: 120,
    ellipsis: { tooltip: true },
    render: (row) => {
      if (row.extract_value === null || row.extract_value === undefined) return '-'
      const value = typeof row.extract_value === 'object'
          ? JSON.stringify(row.extract_value)
          : String(row.extract_value)
      return value.length > 100 ? value.substring(0, 100) + '...' : value
    }
  },
  {
    title: '提取结果',
    key: 'success',
    width: 120,
    render: (row) => renderToneTag(h, row.success ? 'success' : 'error', row.success ? 'pass' : 'fail')
  },
  {
    title: '错误信息',
    key: 'error',
    width: 120,
    ellipsis: { tooltip: true },
    render: (row) => row.error || '-'
  }
]

const validatorColumns = buildDebugAssertResultColumns({ sourceLabels: null })

const envOptions = ref([])
const envLoading = ref(false)
/** 调试所选环境绑定ID（与后端 /redis_debugging schema 的 env_id 对齐，必须是 REDIS 节点环境） */
const selectedDebugEnvId = ref(null)
const debugModalVisible = ref(false)

const loadEnvNames = async () => {
  envLoading.value = true
  try {
    // 顶层 env_id 必须是 REDIS 节点绑定（后端据此反查环境名称再按各操作所属应用解析）；同名环境跨应用只保留一条
    const res = await api.listEnvNames({ project_id: [] })
    const byProject = res?.data || {}
    const options = []
    const seen = new Set()
    Object.values(byProject).forEach((byType) => {
      if (!byType || typeof byType !== 'object') return
      const redisEnvs = byType.redis
      if (!Array.isArray(redisEnvs)) return
      redisEnvs.forEach((item) => {
        const id = Number(item?.env_id)
        const name = String(item?.env_name ?? '').trim()
        if (!Number.isInteger(id) || id <= 0 || !name || seen.has(name)) return
        seen.add(name)
        options.push({ label: name, value: id })
      })
    })
    envOptions.value = options.sort((a, b) => a.label.localeCompare(b.label, 'zh-CN'))
    if (envOptions.value.length > 0 && selectedDebugEnvId.value == null) {
      selectedDebugEnvId.value = envOptions.value[0].value
    }
  } catch (e) {
    console.error('加载环境列表失败', e)
    envOptions.value = []
  } finally {
    envLoading.value = false
  }
}

const { validateRedisSteps: validateRedisStepsInTree } = useStepTreeValidation({ stepDefinitions: {} })

const validateBeforeDebug = () => {
  if (!String(state.form.step_name ?? '').trim()) {
    window.$message?.warning?.('请填写步骤名称')
    return false
  }
  const config = buildConfigFromState()
  const stepCheck = validateRedisStepsInTree([{ ...props.step, type: 'redis', config }])
  if (!stepCheck.valid) {
    window.$message?.warning?.(stepCheck.message)
    return false
  }
  const ev = buildExtractForBackend()
  const extractCheck = validateExtractList(ev)
  if (!extractCheck.valid) {
    window.$message?.error?.(extractCheck.message)
    return false
  }
  const av = buildValidatorsForBackend()
  const assertCheck = validateAssertList(av)
  if (!assertCheck.valid) {
    window.$message?.error?.(assertCheck.message)
    return false
  }
  return true
}

const openDebugModal = () => {
  selectedDebugEnvId.value = null
  debugModalVisible.value = true
  loadEnvNames()
}

const confirmDebugModal = () => {
  const envId = Number(selectedDebugEnvId.value)
  if (!Number.isInteger(envId) || envId <= 0) {
    window.$message?.warning?.('请选择执行环境')
    return false
  }
  debugModalVisible.value = false
  doDebugRequest(envId)
  return true
}

const debugging = () => {
  if (!validateBeforeDebug()) return
  openDebugModal()
}

const doDebugRequest = async (env_id) => {
  const ev = buildExtractForBackend()
  const av = buildValidatorsForBackend()
  const cfg = buildConfigFromState()
  const original = props.step?.original || {}

  debugLoading.value = true
  try {
    const debugPayload = {
      env_id,
      step_name: state.form.step_name || original.step_name || 'Redis 调试',
      redis_searched: !!cfg.redis_searched,
      redis_operates: cfg.redis_operates || [],
      session_variables: Array.isArray(props.caseSessionVariables) && props.caseSessionVariables.length > 0 ? props.caseSessionVariables : null,
    }
    if (ev.length > 0) {
      debugPayload.extract_variables = ev
    }
    if (av.length > 0) {
      debugPayload.assert_validators = av
    }

    const res = await api.redisRequestDebugging(debugPayload)
    if (res.code === '000000') {
      response.value = res.data
      if (res.data.extract_results) {
        response.value.extract_results = res.data.extract_results
      }
      if (res.data.validator_results) {
        response.value.validator_results = res.data.validator_results
      }
      if (res.data.logs) {
        response.value.logs = res.data.logs
      }
      if (res.data.request_info) {
        const reqInfo = res.data.request_info
        requestInfo.value = {
          request_env_name: reqInfo.request_env_name || '',
          redis_searched: !!reqInfo.redis_searched,
          redis_operates: reqInfo.redis_operates || []
        }
      } else {
        requestInfo.value = {
          request_env_name: '',
          redis_searched: !!cfg.redis_searched,
          redis_operates: cfg.redis_operates || []
        }
      }
      window.$message?.success?.('调试成功')
      nextTick(() => {
        debugResultRef.value?.$el?.scrollIntoView({
          behavior: 'smooth',
          block: 'start'
        })
      })
    }
  } catch (error) {
    // 失败提示由全局响应拦截器统一弹出；后端在 FailureResponse.data 回传已产出的执行日志
    const failureData = error?.error?.data
    const errorText = failureData?.error || error?.message || 'Redis请求调试失败'
    response.value = {
      status: 'ERROR',
      elapsed: failureData?.elapsed ?? '0.00',
      size: failureData?.size ?? '0B',
      data: Array.isArray(failureData?.data) ? failureData.data : [{ error: errorText }],
      extract_results: Array.isArray(failureData?.extract_results) ? failureData.extract_results : [],
      validator_results: Array.isArray(failureData?.validator_results) ? failureData.validator_results : [],
      logs: Array.isArray(failureData?.logs) ? failureData.logs : [],
    }
    requestInfo.value = {
      request_env_name: requestInfo.value.request_env_name || '',
      redis_searched: !!cfg.redis_searched,
      redis_operates: cfg.redis_operates || []
    }
  } finally {
    debugLoading.value = false
  }
}
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 卡片壳 / 标题 / 折叠见 .step-editor-card */

.card-header-actions {
  gap: var(--kc-space-3);
}

.redis-step-name-debug {
  display: flex;
  align-items: center;
  gap: var(--kc-space-3);
  width: 100%;
}

.redis-step-name-debug :deep(.n-input) {
  flex: 1;
  min-width: 0;
}

/* db-stop-label / db-op-* 公共部分 / json-editor / debug-loading 样式见全局 autotest-theme.scss（.step-editor-card 作用域） */

.db-op-field-row--cols3 {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 4fr) minmax(0, 3fr);
  gap: var(--kc-space-3);
  align-items: start;
}

@container (max-width: 860px) {
  .db-op-field-row--cols3 {
    grid-template-columns: 1fr;
  }
}

/* 第二行：Redis命令 */
.db-op-field-row--full {
  width: 100%;
}

.db-op-field-row--cols3 :deep(.n-form-item),
.db-op-field-row--full :deep(.n-form-item) {
  min-width: 0;
}

.db-op-fi-fill :deep(.n-input-number) {
  width: 100%;
}

.redis-expr-textarea :deep(textarea) {
  resize: vertical;
  min-height: 34px;
}

.extract-validator-list {
  width: 100%;
}

.extract-validator-list :deep(.n-space-item) {
  width: 100%;
}

</style>
