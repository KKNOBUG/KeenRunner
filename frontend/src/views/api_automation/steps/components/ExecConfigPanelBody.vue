<template>
  <div class="exec-config-panel-root">
    <!-- 任务向导：扁平工具栏（无「应用环境配置」折叠，数据源为是否开启单选） -->
    <div v-if="panel.taskWizardLayout" class="exec-config-task-toolbar">
      <div class="exec-config-task-toolbar-row">
        <div class="exec-config-datasource-radio">
          <span class="exec-config-datasource-radio-label">是否启用数据源：</span>
          <n-switch
              v-model:value="panel.debugExecDataSourceEnabled"
              size="small"
              class="exec-config-datasource-switch"
          >
            <template #checked>已开启</template>
            <template #unchecked>未开启</template>
          </n-switch>
          <!-- 任务向导仅开关控制数据源：执行时各脚本按自身条件查询全部数据源，不展示/选择具体场景 -->
          <span v-if="panel.debugExecDataSourceEnabled" class="exec-config-datasource-tip">
            开启后执行时各脚本自动纳入其全部数据场景
          </span>
        </div>
        <span class="exec-config-global-env-label">全局环境：</span>
        <!-- 多环境模式下行级环境独立生效，全局环境不参与环境更新，置灰避免无效交互 -->
        <n-select
            v-model:value="panel.debugGlobalEnvId"
            :options="panel.debugEnvOptions"
            :loading="panel.envLoading"
            :disabled="panel.debugEnvMode === 'multi'"
            placeholder="全局环境"
            size="small"
            clearable
            filterable
            class="exec-config-global-env-select"
        />
        <div class="exec-config-mode">
          <n-button
              tertiary
              size="small"
              :type="panel.debugEnvMode === 'single' ? 'primary' : 'default'"
              @click="panel.debugEnvMode = 'single'"
          >
            单环境
          </n-button>
          <n-button
              tertiary
              size="small"
              :type="panel.debugEnvMode === 'multi' ? 'primary' : 'default'"
              @click="panel.debugEnvMode = 'multi'"
          >
            多环境
          </n-button>
        </div>
      </div>
    </div>

    <n-collapse
        v-model:expanded-names="panel.execConfigCollapseExpanded"
        class="exec-config-collapse"
        :class="{ 'exec-config-collapse--flat': panel.taskWizardLayout }"
        arrow-placement="right"
    >
      <n-collapse-item title="应用环境配置" name="env" class="exec-config-env-collapse-item">
        <template v-if="!panel.taskWizardLayout" #header-extra>
          <div class="exec-config-env-header-extra" @click.stop>
            <n-switch
                v-model:value="panel.debugExecDataSourceEnabled"
                size="small"
                class="exec-config-datasource-switch"
            >
              <template #checked>请选择数据源</template>
              <template #unchecked>未启用数据源</template>
            </n-switch>
            <div class="exec-config-env-header-controls">
              <span class="exec-config-global-env-label">全局环境：</span>
              <!-- 多环境模式下行级环境独立生效，全局环境不参与环境更新，置灰避免无效交互 -->
              <n-select
                  v-model:value="panel.debugGlobalEnvId"
                  :options="panel.debugEnvOptions"
                  :loading="panel.envLoading"
                  :disabled="panel.debugEnvMode === 'multi'"
                  placeholder="全局环境"
                  size="small"
                  clearable
                  filterable
                  class="exec-config-global-env-select"
              />
              <div class="exec-config-mode">
                <n-button
                    tertiary size="small"
                    :type="panel.debugEnvMode === 'single' ? 'primary' : 'default'"
                    @click="panel.debugEnvMode = 'single'"
                >
                  单环境
                </n-button>
                <n-button
                    tertiary size="small"
                    :type="panel.debugEnvMode === 'multi' ? 'primary' : 'default'"
                    @click="panel.debugEnvMode = 'multi'"
                >
                  多环境
                </n-button>
              </div>
            </div>
          </div>
        </template>
        <div class="exec-config-modal">
          <div class="exec-config-left">
            <div class="exec-config-app-list overlay-scroll">
              <div
                  v-for="app in panel.debugApps"
                  :key="String(app.project_id)"
                  class="exec-config-app-item"
                  :class="{ 'is-active': String(app.project_id) === String(panel.debugSelectedProjectId) }"
                  @click="panel.debugSelectedProjectId = app.project_id"
              >
                <div class="exec-config-app-name">{{ app.label }}</div>
                <div class="exec-config-app-count">{{ app.totalCount }}条配置</div>
              </div>
              <div v-if="panel.debugApps.length === 0" class="exec-config-empty">
                暂无可配置的请求步骤
              </div>
            </div>
          </div>

          <div class="exec-config-right overlay-scroll">
            <div v-if="panel.debugApps.length === 0" class="exec-config-empty">暂无可配置的请求步骤</div>
            <div v-else-if="!panel.debugSelectedProjectId" class="exec-config-empty">请选择应用</div>
            <template v-else>
              <div v-if="panel.debugApiRowsForSelected.length" class="exec-config-section">
                <div class="exec-config-section-title">
                  API
                  <n-tag size="small" type="info">{{ panel.debugApiRowsForSelected.length }}条</n-tag>
                </div>
                <div class="exec-config-table">
                  <div class="exec-config-table-header">
                    <div class="col idx">#</div>
                    <div class="col env">环境</div>
                    <div class="col config">配置名</div>
                    <div class="col addr">IP/端口</div>
                  </div>
                  <div class="exec-config-table-body overlay-scroll">
                    <div
                        v-for="(row, idx) in panel.debugApiRowsForSelected"
                        :key="row.key"
                        class="exec-config-table-row"
                        :class="{ 'is-missing': !!panel.rowMissingReason(row) }"
                    >
                      <div class="col idx">{{ idx + 1 }}</div>
                      <div class="col env">
                        <n-select
                            :value="panel.resolveRowEnvId(row)"
                            :options="panel.getRowEnvOptions(row)"
                            size="small"
                            :disabled="panel.debugEnvMode === 'single'"
                            placeholder="请选择环境"
                            clearable
                            @update:value="(v) => (row.env_id = v)"
                        />
                      </div>
                      <div class="col config">
                        <n-input :value="panel.getRowConfigName(row)" size="small" disabled placeholder="未选择配置" />
                      </div>
                      <div class="col addr">
                        <n-input
                            :value="panel.getRowAddrPreview(row, 'app')"
                            size="small"
                            disabled
                            :placeholder="panel.rowMissingReason(row) || ''"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="panel.debugDbRowsForSelected.length" class="exec-config-section">
                <div class="exec-config-section-title">
                  DataBase
                  <n-tag size="small" type="warning">{{ panel.debugDbRowsForSelected.length }}条</n-tag>
                </div>
                <div class="exec-config-table is-db">
                  <div class="exec-config-table-header">
                    <div class="col idx">#</div>
                    <div class="col env">环境</div>
                    <div class="col config">配置名</div>
                    <div class="col config">数据库名</div>
                    <div class="col addr">IP/端口</div>
                  </div>
                  <div class="exec-config-table-body overlay-scroll">
                    <div
                        v-for="(row, idx) in panel.debugDbRowsForSelected"
                        :key="row.key"
                        class="exec-config-table-row"
                        :class="{ 'is-missing': !!panel.rowMissingReason(row) }"
                    >
                      <div class="col idx">{{ idx + 1 }}</div>
                      <div class="col env">
                        <n-select
                            :value="panel.resolveRowEnvId(row)"
                            :options="panel.getRowEnvOptions(row)"
                            size="small"
                            :disabled="panel.debugEnvMode === 'single'"
                            placeholder="请选择环境"
                            clearable
                            @update:value="(v) => (row.env_id = v)"
                        />
                      </div>
                      <div class="col config">
                        <n-input :value="panel.getRowConfigName(row)" size="small" disabled placeholder="未选择配置" />
                      </div>
                      <div class="col config">
                        <n-input
                            :value="panel.getDbDatabaseDisplay(row)"
                            size="small"
                            disabled
                            :placeholder="panel.rowMissingReason(row) || ''"
                        />
                      </div>
                      <div class="col addr">
                        <n-input
                            :value="panel.getRowAddrPreview(row, row.config_bucket || 'database')"
                            size="small"
                            disabled
                            :placeholder="panel.rowMissingReason(row) || ''"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="panel.debugRedisRowsForSelected.length" class="exec-config-section">
                <div class="exec-config-section-title">
                  Redis
                  <n-tag size="small" type="error">{{ panel.debugRedisRowsForSelected.length }}条</n-tag>
                </div>
                <div class="exec-config-table is-db">
                  <div class="exec-config-table-header">
                    <div class="col idx">#</div>
                    <div class="col env">环境</div>
                    <div class="col config">配置名</div>
                    <div class="col config">库编号</div>
                    <div class="col addr">IP/端口</div>
                  </div>
                  <div class="exec-config-table-body overlay-scroll">
                    <div
                        v-for="(row, idx) in panel.debugRedisRowsForSelected"
                        :key="row.key"
                        class="exec-config-table-row"
                        :class="{ 'is-missing': !!panel.rowMissingReason(row) }"
                    >
                      <div class="col idx">{{ idx + 1 }}</div>
                      <div class="col env">
                        <n-select
                            :value="panel.resolveRowEnvId(row)"
                            :options="panel.getRowEnvOptions(row)"
                            size="small"
                            :disabled="panel.debugEnvMode === 'single'"
                            placeholder="请选择环境"
                            clearable
                            @update:value="(v) => (row.env_id = v)"
                        />
                      </div>
                      <div class="col config">
                        <n-input :value="panel.getRowConfigName(row)" size="small" disabled placeholder="未选择配置" />
                      </div>
                      <div class="col config">
                        <n-input
                            :value="panel.getDbDatabaseDisplay(row)"
                            size="small"
                            disabled
                            :placeholder="panel.rowMissingReason(row) || ''"
                        />
                      </div>
                      <div class="col addr">
                        <n-input
                            :value="panel.getRowAddrPreview(row, 'redis')"
                            size="small"
                            disabled
                            :placeholder="panel.rowMissingReason(row) || ''"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="panel.debugFileRowsForSelected.length" class="exec-config-section">
                <div class="exec-config-section-title">
                  File Server
                  <n-tag size="small" type="success">{{ panel.debugFileRowsForSelected.length }}条</n-tag>
                </div>
                <div class="exec-config-table">
                  <div class="exec-config-table-header">
                    <div class="col idx">#</div>
                    <div class="col env">环境</div>
                    <div class="col config">配置名</div>
                    <div class="col addr">IP/端口</div>
                  </div>
                  <div class="exec-config-table-body overlay-scroll">
                    <div
                        v-for="(row, idx) in panel.debugFileRowsForSelected"
                        :key="row.key"
                        class="exec-config-table-row"
                        :class="{ 'is-missing': !!panel.rowMissingReason(row) }"
                    >
                      <div class="col idx">{{ idx + 1 }}</div>
                      <div class="col env">
                        <n-select
                            :value="panel.resolveRowEnvId(row)"
                            :options="panel.getRowEnvOptions(row)"
                            size="small"
                            :disabled="panel.debugEnvMode === 'single'"
                            placeholder="请选择环境"
                            clearable
                            @update:value="(v) => (row.env_id = v)"
                        />
                      </div>
                      <div class="col config">
                        <n-input :value="panel.getRowConfigName(row)" size="small" disabled placeholder="未选择配置" />
                      </div>
                      <div class="col addr">
                        <n-input
                            :value="panel.getRowAddrPreview(row, 'file')"
                            size="small"
                            disabled
                            :placeholder="panel.rowMissingReason(row) || ''"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </n-collapse-item>

      <n-collapse-item
          v-if="!panel.taskWizardLayout && panel.debugExecDataSourceEnabled"
          title="数据驱动配置"
          name="dataset"
      >
        <div class="exec-config-dataset-wrap">
          <div class="exec-config-dataset-table">
            <div class="exec-config-dataset-header">
              <div class="col check"></div>
              <div class="col idx">#</div>
              <div class="col name">数据驱动场景名称</div>
            </div>
            <div v-if="panel.debugExecDatasetLoading" class="exec-config-dataset-empty">
              <n-spin size="medium" description="加载数据源列表..." />
            </div>
            <div v-else-if="!panel.debugExecDatasetRows.length" class="exec-config-dataset-empty">
              <n-empty description="暂无数据, 请先上传数据源或确认用例已保存" />
            </div>
            <div v-else class="exec-config-dataset-body overlay-scroll">
              <div
                  v-for="(row, idx) in panel.debugExecDatasetRows"
                  :key="row.id"
                  class="exec-config-dataset-row"
              >
                <div class="col check">
                  <n-checkbox
                      size="small"
                      :checked="panel.debugExecDatasetSelectedIds.includes(row.id)"
                      @update:checked="(v) => panel.toggleDebugExecDatasetRow(row.id, v)"
                  />
                </div>
                <div class="col idx">{{ idx + 1 }}</div>
                <div class="col name">{{ row.name }}</div>
              </div>
            </div>
          </div>
          <div class="exec-config-dataset-footer">
            <div class="exec-config-dataset-footer-inner">
              <n-space :size="8">
                <n-button
                    size="tiny"
                    quaternary
                    :disabled="panel.debugExecDatasetBatchDisabled"
                    @click="panel.selectAllDebugExecDatasets"
                >
                  全选
                </n-button>
                <n-button
                    size="tiny"
                    quaternary
                    :disabled="panel.debugExecDatasetBatchDisabled"
                    @click="panel.clearDebugExecDatasetSelection"
                >
                  取消全选
                </n-button>
              </n-space>
              <div class="exec-config-dataset-footer-count">
                已选 {{ panel.debugExecDatasetSelectedCount }} 项
                <span v-if="panel.execConfigMode === 'debug'" class="exec-config-dataset-mode-tip">(调试模式仅可选 1 条)</span>
              </div>
            </div>
          </div>
        </div>
      </n-collapse-item>
    </n-collapse>
  </div>
</template>

<script setup>
import { inject } from 'vue'
import {
  NButton,
  NCheckbox,
  NCollapse,
  NCollapseItem,
  NEmpty,
  NInput,
  NSelect,
  NSpace,
  NSpin,
  NSwitch,
  NTag,
} from 'naive-ui'

const panel = inject('execConfigPanel')
if (!panel) {
  throw new Error('ExecConfigPanelBody requires execConfigPanel inject')
}
</script>

<style scoped>
/* 本文件多处 !important：同上，折叠面板的 header/body 由 Naive 主题变量生成 */
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.exec-config-panel-root {
  width: 100%;
}

.exec-config-task-toolbar {
  margin-bottom: var(--kc-space-3);
  padding: var(--kc-space-2) var(--kc-space-3);
  border: 1px solid var(--n-border-color);
  border-radius: var(--kc-radius-sm);
  background: var(--n-color);
}

.exec-config-task-toolbar-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kc-space-3) var(--kc-space-4);
}

.exec-config-datasource-radio {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kc-space-2);
}

.exec-config-datasource-radio-label {
  font-size: var(--kc-fs-sm);
  color: var(--n-text-color-2);
  white-space: nowrap;
}

.exec-config-datasource-tip {
  font-size: var(--kc-fs-xs);
  color: var(--n-text-color-3);
}

.exec-config-datasource-tip.is-warn {
  color: var(--n-warning-color);
}

.exec-config-collapse--flat :deep(.n-collapse-item__header) {
  /* !important：覆盖 Naive/第三方组件的内联样式，普通特异性压不住 */
  /* !important：折叠面板头由 Naive 渲染为 flex，需强压隐藏 */
  display: none !important;
}

.exec-config-collapse--flat :deep(.n-collapse-item) {
  border: none !important;
  margin: 0 !important;
}

.exec-config-collapse--flat :deep(.n-collapse-item__content-inner) {
  /* !important：覆盖 Naive/第三方组件的内联样式，普通特异性压不住 */
  padding-top: 0 !important;
}

/* 行级缺失标红（Q15）：环境未选/当前环境未配置该逻辑标识时仍展示绑定配置名 */
.exec-config-table-row.is-missing {
  box-shadow: inset 3px 0 0 var(--autotest-tone-error);
}

.exec-config-table-row.is-missing :deep(.n-input .n-input__input-el),
.exec-config-table-row.is-missing :deep(.n-input .n-input__placeholder) {
  color: var(--autotest-tone-error);
}
</style>
