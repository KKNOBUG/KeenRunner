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
              首条查询若返回至少一行数据，则终止本步骤内后续 SQL，不再执行
            </n-tooltip>
            <n-switch v-model:value="state.form.database_searched" :disabled="props.readonly" size="small"/>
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
          <n-input
              v-model:value="state.form.step_name"
              placeholder="请输入步骤名称"
              clearable
              :disabled="props.readonly"
          />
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
                      <template v-if="editingDatabaseOpKey === String(opKeyOf(item)) && !props.readonly">
                        <n-input
                            v-model:value="item.name"
                            size="small"
                            class="db-op-title-input"
                            :placeholder="databaseOpDefaultTitle(opKeyOf(item))"
                            clearable
                            @click.stop
                            @blur="endEditDatabaseOpTitle"
                            @keydown.enter.prevent="endEditDatabaseOpTitle"
                        />
                      </template>
                      <template v-else>
                        <span class="db-op-title-text">{{ databaseOpDisplayTitle(item, opKeyOf(item)) }}</span>
                        <n-tooltip v-if="!props.readonly" trigger="hover">
                          <template #trigger>
                            <n-button text size="tiny" class="db-op-title-edit" @click.stop="startEditDatabaseOpTitle(opKeyOf(item))">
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
                          <n-input v-model:value="item.variable_name" placeholder="写入变量池的变量名" clearable :disabled="props.readonly"/>
                        </n-form-item>
                      </div>
                      <div class="db-op-field-row db-op-field-row--sql">
                        <n-form-item label="SQL语句" required class="db-op-fi-fill">
                          <n-input
                              v-model:value="item.expr"
                              type="textarea"
                              placeholder="支持表名/字段中使用 ${变量名}"
                              :autosize="{ minRows: 2, maxRows: 18 }"
                              :disabled="props.readonly"
                              class="db-op-expr-textarea"
                          />
                        </n-form-item>
                      </div>
                    </div>
                  </n-form>
                </div>
              </n-card>
            </div>
            </VueDraggable>
            <n-button type="primary" @click="addOp" block dashed :disabled="props.readonly">添加数据库操作</n-button>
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
              mode="database"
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
              mode="database"
              :readonly="props.readonly"
              :source-options="DB_ASSERT_OBJECT_OPTIONS"
              lock-source
          />
        </n-tab-pane>
      </n-tabs>
    </n-collapse-transition>
  </n-card>
</template>

<script setup>
import {computed, ref, watch} from 'vue'
import {
  NBadge,
  NButton,
  NCard,
  NCollapseTransition,
  NForm,
  NFormItem,
  NInput,
  NSpace,
  NSwitch,
  NSelect,
  NTabPane,
  NTabs,
  NTooltip
} from 'naive-ui'
import {VueDraggable} from 'vue-draggable-plus'
import TheIcon from '@/components/icon/TheIcon.vue'
import StepExtractPanel from '@/components/autotest/StepExtractPanel.vue'
import StepAssertPanel from '@/components/autotest/StepAssertPanel.vue'
import {
  ASSERT_MODE_DATABASE,
  buildAssertListFromDict,
  buildExtractListFromDict,
  countDictKeys,
  DB_ASSERT_OBJECT_OPTIONS,
  EXTRACT_MODE_DATABASE,
  hydrateAssertDictFromBackend,
  hydrateExtractDictFromBackend,
  normalizeBackendList,
} from '@/utils/autotestExtractAssert'
import { useStepEditorForm, useOperatesListEditor, useDictCardSort, findProjectNameById, findProjectIdByName } from '@/composables/step-editor'

const props = defineProps({
  config: {type: Object, default: () => ({})},
  step: {type: Object, default: () => ({})},
  projectOptions: {type: Array, default: () => []},
  projectLoading: {type: Boolean, default: false},
  readonly: {type: Boolean, default: false}
})

const emit = defineEmits(['update:config'])

const mainCardCollapsed = ref(false)
const toggleMainCardCollapsed = () => {
  mainCardCollapsed.value = !mainCardCollapsed.value
}

const extractCount = computed(() => countDictKeys(state.form.extract_variables))
const validatorsCount = computed(() => countDictKeys(state.form.assert_validators))

const buildExtractForBackend = () =>
    buildExtractListFromDict(state.form.extract_variables, EXTRACT_MODE_DATABASE)

const buildValidatorsForBackend = () =>
    buildAssertListFromDict(state.form.assert_validators, ASSERT_MODE_DATABASE)

const buildConfigFromState = () => {
  const list = opKeys.value.map((k) => {
    const row = state.form.database_operates[k] || {}
    const pname = String(row.project_name ?? '').trim() || projectNameFromId(row.project_id)
    const rawPid = row.project_id
    const projectId =
        rawPid != null && rawPid !== '' && !Number.isNaN(Number(rawPid)) ? Number(rawPid) : null
    return {
      name: String(row.name ?? '').trim(),
      desc: row.desc ?? '',
      project_id: projectId,
      project_name: pname,
      config_mode: row.config_mode ?? '',
      expr: row.expr ?? '',
      variable_name: row.variable_name ?? ''
    }
  })
  const ex = buildExtractForBackend()
  const as = buildValidatorsForBackend()
  return {
    step_name: state.form.step_name,
    step_desc: state.form.step_desc,
    database_searched: !!state.form.database_searched,
    database_operates: list,
    extract_variables: ex.length ? ex : null,
    assert_validators: as.length ? as : null
  }
}

/** 从 props 合并出表单值（config 优先、original 兜底）；纯函数，供 useStepEditorForm 灌入 */
const hydrateDatabaseForm = (p) => {
  const cfg = p.config || {}
  const original = p.step?.original || {}

  const src = cfg.database_operates ?? original.database_operates
  const list = !src ? [] : Array.isArray(src) ? src : typeof src === 'object' ? Object.values(src) : []
  const next = {}
  list.forEach((row, index) => {
    next[index + 1] = {
      name: row.name ?? '',
      desc: row.desc ?? '',
      project_id: row.project_id ?? findProjectIdByName(p.projectOptions, row.project_name),
      project_name: String(row.project_name ?? '').trim() || findProjectNameById(p.projectOptions, row.project_id) || '',
      config_mode: row.config_mode ?? '',
      expr: row.expr ?? '',
      variable_name: row.variable_name ?? ''
    }
  })

  return {
    step_name: cfg.step_name ?? original.step_name ?? '',
    step_desc: cfg.step_desc ?? original.step_desc ?? '',
    database_searched: !!(cfg.database_searched ?? original.database_searched),
    database_operates: next,
    extract_variables: hydrateExtractDictFromBackend(
        normalizeBackendList(cfg.extract_variables ?? original.extract_variables),
        EXTRACT_MODE_DATABASE
    ),
    assert_validators: hydrateAssertDictFromBackend(
        normalizeBackendList(cfg.assert_validators ?? original.assert_validators),
        ASSERT_MODE_DATABASE
    ),
  }
}

const { form } = useStepEditorForm({
  props,
  emit,
  defaults: () => ({
    step_name: '',
    step_desc: '',
    database_searched: false,
    database_operates: {},
    extract_variables: {},
    assert_validators: {}
  }),
  hydrate: hydrateDatabaseForm,
  buildConfig: () => buildConfigFromState(),
})

/** 模板与各 helper 沿用 state.form 访问方式 */
const state = { form }

/** 操作项列表共享逻辑（CRUD / 折叠 / 标题编辑 / 配置加载 / 应用联动）；别名解构保持原名 */
const {
  editingOpKey: editingDatabaseOpKey,
  opCollapseState,
  opKeys,
  storageVariableSelectOptions,
  ensureCollapseKeys,
  toggleOpCollapse,
  opDefaultTitle: databaseOpDefaultTitle,
  opDisplayTitle: databaseOpDisplayTitle,
  startEditOpTitle: startEditDatabaseOpTitle,
  endEditOpTitle: endEditDatabaseOpTitle,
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
  operatesField: 'database_operates',
  labelPrefix: '数据库请求',
  configType: 'database',
  emptyOp: () => ({
    name: '',
    desc: '',
    project_id: null,
    project_name: '',
    config_mode: '',
    expr: '',
    variable_name: ''
  }),
})

const {
  sortableItems: opSortableItems,
  keyOf: opKeyOf,
  resolveItemKey: resolveOpItemKey,
  cardSortFilter,
  handleSortStart,
} = useDictCardSort({
  getDict: () => form.database_operates,
  setDict: (nextDict) => { form.database_operates = nextDict },
  collapseState: opCollapseState,
  readonly: () => props.readonly,
  onSortStart: endEditDatabaseOpTitle,
})

/** 步骤切换后重置折叠态并预加载各操作项所属应用的配置（表单灌入由 useStepEditorForm 完成） */
watch(
    () => props.step?.id,
    () => {
      Object.keys(opCollapseState).forEach((k) => delete opCollapseState[k])
      editingDatabaseOpKey.value = ''
      ensureCollapseKeys()
      const preload = new Set(
          Object.values(state.form.database_operates).map((r) => r.project_id).filter(Boolean)
      )
      preload.forEach((pid) => loadConfigsForProject(pid))
    },
    {immediate: true}
)

</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 卡片壳 / 标题 / 折叠见 .step-editor-card */

/* 卡片头操作区由全局 .step-editor-card .card-header-actions 流式右对齐 */

.card-header-actions {
  gap: var(--kc-space-3);
}

/* db-stop-label / db-op-* 公共部分样式见全局 autotest-theme.scss（.step-editor-card 作用域） */

.db-op-field-row--cols3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--kc-space-3);
  align-items: start;
}

.db-op-field-row--sql {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--kc-space-3);
  align-items: start;
}

.db-op-field-row--cols3 :deep(.n-form-item),
.db-op-field-row--sql :deep(.n-form-item) {
  min-width: 0;
}

.db-op-expr-textarea :deep(textarea) {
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
