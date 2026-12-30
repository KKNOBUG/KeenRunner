<template>
  <!-- 报告执行明细工作台：左侧按轮次/分支分组的步骤树，右侧联动步骤详情 -->
  <NDrawer v-model:show="listDrawerVisible" placement="left" width="min(1560px, 96vw)">
    <NDrawerContent
        closable
        :native-scrollbar="false"
        body-style="padding: 0; overflow: hidden"
        body-content-style="height: 100%; min-height: 0; display: flex; flex-direction: column"
    >
      <template #header>
        <div class="rpt-drawer-head">
          <div class="rpt-drawer-title-line">
            <span class="rpt-drawer-title">报告详情</span>
            <span class="rpt-drawer-sep">·</span>
            <span class="rpt-drawer-result" :class="reportResultClass">{{ reportResultText }}</span>
          </div>
          <div class="rpt-drawer-actions">
            <NCheckbox v-model:checked="onlyShowFailed">仅查看失败步骤</NCheckbox>
          </div>
        </div>
      </template>

      <div class="rpt-workbench" :class="{ 'has-selection': !!selectedRow, 'is-mobile-detail': mobileDetail }">
        <aside class="rpt-tree-pane">
          <ReportStepTree
              ref="treeRef"
              :nodes="displayTree"
              :loading="loading"
              :selected-key="selectedRow?.key || ''"
              :only-failed="onlyShowFailed"
              :tree-id="treeVersion"
              @select="handleSelectRow"
          />
          <footer
              v-if="reportInsight"
              class="rpt-insight"
              :class="{ 'is-failed': hasFailedSteps }"
              :title="reportInsightText"
          >
            <TheIcon
                class="rpt-insight__icon"
                :icon="hasFailedSteps ? 'gravity-ui:circle-exclamation' : 'gravity-ui:circle-info'"
                :size="13"
            />
            <span class="rpt-insight__text">
              共 {{ reportInsight.total }} 步
              <template v-if="reportInsight.failed"> · <span class="rpt-insight__danger">{{ reportInsight.failed }} 步失败</span></template>
              <template v-if="reportInsight.slowestLabel"> · 最慢 {{ reportInsight.slowestLabel }} {{ reportInsight.slowestElapsed }}</template>
            </span>
          </footer>
        </aside>

        <section class="rpt-detail-pane step-tree-container">
          <template v-if="selectedRow && currentDetail">
            <header class="rpt-detail-head">
              <div class="rpt-crumbs">
                <NButton class="rpt-back-btn" text size="tiny" @click="mobileDetail = false">
                  <template #icon>
                    <TheIcon icon="gravity-ui:arrow-left" :size="14" />
                  </template>
                  返回
                </NButton>
                <NBreadcrumb class="rpt-breadcrumb" separator="/">
                  <NBreadcrumbItem
                      v-for="(crumb, index) in breadcrumbs"
                      :key="`${crumb.kind}-${crumb.key || index}`"
                      class="rpt-breadcrumb-item"
                      :class="{ 'is-current': crumb.kind === 'current', 'is-link': crumb.kind !== 'current' }"
                      @click="crumb.kind !== 'current' && handleCrumb(crumb)"
                  >
                    <span class="rpt-crumb" :title="crumb.label">
                      <span class="rpt-crumb-icon" :class="crumb.iconClass">
                        <TheIcon :icon="crumb.icon" :size="14" />
                      </span>
                      <span class="rpt-crumb-label">{{ crumb.label }}</span>
                    </span>
                  </NBreadcrumbItem>
                </NBreadcrumb>
              </div>
              <span v-if="detailLoading" class="rpt-detail-loading-inline">加载中…</span>
            </header>

            <div class="rpt-detail-scroll">
              <NTabs type="line" animated>
                <template #suffix>
                  <div class="rpt-tabs-actions">
                    <NButton
                        text
                        size="tiny"
                        class="rpt-tab-action"
                        :disabled="!prevRow"
                        title="查看上一步执行详情"
                        @click="navigateStep(-1)"
                    >
                      <template #icon>
                        <TheIcon icon="codicon:debug-step-out" :size="16" />
                      </template>
                    </NButton>
                    <NButton
                        text
                        size="tiny"
                        class="rpt-tab-action"
                        :disabled="!nextRow"
                        title="查看下一步执行详情"
                        @click="navigateStep(1)"
                    >
                      <template #icon>
                        <TheIcon icon="codicon:debug-step-into" :size="16" />
                      </template>
                    </NButton>
                    <NButton
                        text
                        size="tiny"
                        class="rpt-tab-action"
                        title="跳转至用例编辑页"
                        @click="handleOpenCase"
                    >
                      <template #icon>
                        <TheIcon icon="codicon:debug-step-over" :size="16" />
                      </template>
                    </NButton>
                  </div>
                </template>
          <!-- 基本信息 -->
          <NTabPane name="basic" tab="基本信息">
            <NSpace vertical :size="16">
              <NCard title="步骤信息" size="small" :bordered="false">
                <div class="step-info-grid">
                  <div class="step-info-row">
                    <div class="step-info-label">用例ID：</div>
                    <div class="step-info-value">{{ currentDetail.case_id || '-' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">用例标识：</div>
                    <div class="step-info-value">
                      <NText copyable>{{ currentDetail.case_code || '-' }}</NText>
                    </div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">报告标识：</div>
                    <div class="step-info-value">
                      <NText copyable>{{ currentDetail.report_code || '-' }}</NText>
                    </div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">步骤标识：</div>
                    <div class="step-info-value">
                      <NText copyable>{{ currentDetail.step_code || '-' }}</NText>
                    </div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">步骤序号：</div>
                    <div class="step-info-value">{{ currentDetail.step_no || '-' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">步骤状态：</div>
                    <div class="step-info-value">
                      <span class="tone-tag" :class="detailStateOk ? 'tone-success' : 'tone-error'">
                        {{ detailStateText }}
                      </span>
                    </div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">步骤名称：</div>
                    <div class="step-info-value">
                      <NText strong>{{ currentDetail.step_name || '-' }}</NText>
                    </div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">步骤类型：</div>
                    <div class="step-info-value">
                      <span class="tone-tag tone-info">{{ currentDetail.step_type || '-' }}</span>
                    </div>
                  </div>
                  <div class="step-info-row" v-if="selectedCycle != null">
                    <div class="step-info-label">所属轮次：</div>
                    <div class="step-info-value">
                      <span class="tone-tag tone-warning">第 {{ selectedCycle }} 轮</span>
                    </div>
                  </div>
                  <div class="step-info-row" v-if="detailBranch && !isConditionDetail">
                    <div class="step-info-label">所属分支：</div>
                    <div class="step-info-value rpt-inline-branch">
                      <span class="rpt-inline-chip" :class="`tone-${detailBranchTone}`">
                        {{ detailBranchLabel }}
                      </span>
                      <span v-if="detailBranch.desc" class="rpt-inline-desc">{{ detailBranch.desc }}</span>
                    </div>
                  </div>
                </div>
              </NCard>

              <NCard
                  v-if="isLoopDetail"
                  :title="loopRoundTotal
                    ? `循环轮次（共 ${loopRoundTotal} 轮${loopFailedRounds ? `，${loopFailedRounds} 轮失败` : ''}）`
                    : '循环轮次'"
                  size="small"
                  :bordered="false"
              >
                <div v-if="loopRounds.length" class="rpt-round-list">
                  <div v-if="loopRoundTotal > loopRounds.length" class="rpt-round-hint">
                    仅看失败模式：仅列出含失败轮次，完整执行共 {{ loopRoundTotal }} 轮
                  </div>
                  <button
                      v-for="round in loopRounds"
                      :key="round.key"
                      type="button"
                      class="rpt-round-item"
                      :class="{ 'is-failed': round.summary.failed }"
                      @click="revealRound(round)"
                  >
                    <span class="rpt-round-no">{{ round.label }}</span>
                    <span class="rpt-round-state" :class="round.summary.failed ? 'is-failed' : 'is-success'">
                      {{ round.summary.failed ? '失败' : '成功' }}
                    </span>
                    <span class="rpt-round-meta">
                      {{ round.summary.count }} 步
                      <template v-if="round.summary.failed"> · {{ round.summary.failed }} 失败</template>
                      <template v-if="round.summary.elapsed != null">
                        · {{ formatElapsedText(round.summary.elapsed) }}
                      </template>
                    </span>
                    <TheIcon icon="gravity-ui:chevron-right" :size="14" class="rpt-round-arrow" />
                  </button>
                </div>
                <div v-else class="rpt-round-empty">
                  <template v-if="selectedRow?.children?.length">
                    当前明细未按轮次记录，左侧已按原始执行顺序展示 {{ selectedRow.summary?.count || 0 }} 步
                  </template>
                  <template v-else>本步未产生轮次明细</template>
                </div>
              </NCard>

              <NCard v-if="isLoopDetail" title="循环结构配置" size="small" :bordered="false">
                <div class="step-info-grid">
                  <div class="step-info-row">
                    <div class="step-info-label">循环模式：</div>
                    <div class="step-info-value">{{ currentDetail.loop_mode || '-' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">最大循环次数：</div>
                    <div class="step-info-value">{{ currentDetail.loop_maximums || '-' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">循环间隔时间：</div>
                    <div class="step-info-value">{{ currentDetail.loop_interval ? `${currentDetail.loop_interval}s` : '-' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">循环对象来源：</div>
                    <div class="step-info-value">{{ currentDetail.loop_iterable || '-' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">循环索引变量：</div>
                    <div class="step-info-value">{{ currentDetail.loop_index || 'loop_index' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">循环键名变量（字典循环）：</div>
                    <div class="step-info-value">{{ currentDetail.loop_key || 'loop_key' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">循环数据变量：</div>
                    <div class="step-info-value">{{ currentDetail.loop_value || 'loop_value' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">错误处理策略：</div>
                    <div class="step-info-value">
                      <NTag type="warning">{{ currentDetail.loop_on_error || '-' }}</NTag>
                    </div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">循环超时时间：</div>
                    <div class="step-info-value">{{ currentDetail.loop_timeout ? `${currentDetail.loop_timeout}s` : '-' }}</div>
                  </div>
                </div>
                <div v-if="currentDetail.loop_conditions" style="margin-top: var(--kc-space-3);">
                  <div style="margin-bottom: var(--kc-space-2); color: var(--n-text-color-2);">条件循环判断条件（loop_conditions）：</div>
                  <MonacoEditor
                      :value="formatJson(currentDetail.loop_conditions)"
                      :options="monacoEditorOptions(true)"
                      class="kc-panel-h-sm"
                  />
                </div>
              </NCard>

              <NCard v-if="isConditionDetail" title="本次命中分支" size="small" :bordered="false">
                <div
                    v-if="detailBranchMatched"
                    class="rpt-branch-hero"
                    :class="`tone-${detailBranchTone}`"
                >
                  <span class="rpt-branch-hero-chip">{{ detailBranchLabel }}</span>
                  <div class="rpt-branch-hero-body">
                    <div class="rpt-branch-hero-desc">
                      {{ detailBranchDesc || '未填写分支描述' }}
                    </div>
                    <div v-if="detailBranchConditionText" class="rpt-branch-hero-cond">
                      <span class="rpt-branch-hero-cond-label">判断条件</span>
                      <code>{{ detailBranchConditionText }}</code>
                    </div>
                  </div>
                </div>
                <NEmpty
                    v-else
                    description="所有分支条件均未命中，本步跳过执行"
                    size="small"
                />

                <NCollapse
                    v-if="detailBranchMatched && detailMatchedBranchSnapshot"
                    style="margin-top: var(--kc-space-3)"
                    arrow-placement="right"
                >
                  <NCollapseItem title="命中分支快照">
                    <MonacoEditor
                        :value="formatJson(detailMatchedBranchSnapshot)"
                        :options="monacoEditorOptions(true)"
                        class="kc-panel-h-md"
                    />
                  </NCollapseItem>
                </NCollapse>
              </NCard>

              <NCard v-if="currentDetail.step_type === '等待控制'" title="等待控制配置" size="small" :bordered="false">
                <div class="step-info-grid">
                  <div class="step-info-row">
                    <div class="step-info-label">等待时间：</div>
                    <div class="step-info-value">
                      <NTag type="info">{{ currentDetail.wait != null ? `${currentDetail.wait}s` : '-' }}</NTag>
                    </div>
                  </div>
                </div>
              </NCard>

              <NCard title="时间信息" size="small" :bordered="false">
                <div class="step-info-grid">
                  <div class="step-info-row">
                    <div class="step-info-label">开始时间：</div>
                    <div class="step-info-value">{{ currentDetail.step_st_time || '-' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">结束时间：</div>
                    <div class="step-info-value">{{ currentDetail.step_ed_time || '-' }}</div>
                  </div>
                  <div class="step-info-row">
                    <div class="step-info-label">消耗时间：</div>
                    <div class="step-info-value">
                      <NTag type="info">{{ currentDetail.step_elapsed ? `${currentDetail.step_elapsed}s` : '-' }}</NTag>
                    </div>
                  </div>
                  <div class="step-info-row" v-if="currentDetail.response_elapsed != null && currentDetail.response_elapsed !== ''">
                    <div class="step-info-label">响应耗时：</div>
                    <div class="step-info-value">
                      <NTag type="info">{{ currentDetail.response_elapsed }}s</NTag>
                    </div>
                  </div>
                </div>
              </NCard>

              <NCard v-if="currentDetail.dataset_name" title="参数化驱动" size="small" :bordered="false">
                <div class="step-info-grid">
                  <div class="step-info-row">
                    <div class="step-info-label">数据集名称：</div>
                    <div class="step-info-value">{{ currentDetail.dataset_name }}</div>
                  </div>
                  <div class="step-info-row" v-if="currentDetail.dataset_snapshot && typeof currentDetail.dataset_snapshot === 'object'">
                    <div class="step-info-label">数据快照：</div>
                    <div class="step-info-value" style="width: 100%;">
                      <MonacoEditor
                          :value="formatJson(currentDetail.dataset_snapshot)"
                          :options="monacoEditorOptions(true)"
                          class="kc-panel-h-sm"
                      />
                    </div>
                  </div>
                </div>
              </NCard>

              <NCard title="日志信息" size="small" :bordered="false">
                <template v-if="!hasAnyExecutionLogLines">
                  <NEmpty description="暂无执行日志" />
                </template>
                <NCollapse
                    v-else
                    :default-expanded-names="['errorInfo', 'execLogger']"
                    arrow-placement="right"
                >
                  <NCollapseItem title="错误日志" name="errorInfo" v-if="currentDetail.step_exec_except">
                    <pre class="autotest-error-log-pre">{{ currentDetail.step_exec_except }}</pre>
                  </NCollapseItem>
                  <NCollapseItem title="普通日志" name="execLogger" v-if="executionNormalLines.length">
                    <NSpace vertical :size="12">
                      <pre
                          v-for="(log, index) in executionNormalLines"
                          :key="'exec-logger-' + index"
                          class="log-item"
                      >{{ log }}</pre>
                    </NSpace>
                  </NCollapseItem>
                </NCollapse>
              </NCard>
            </NSpace>
          </NTabPane>

          <!-- 请求信息（优先展示明细中的实际请求，与后端一致） -->
          <NTabPane name="request" tab="请求信息" v-if="hasRequestInfo">
            <NSpace vertical :size="16">
              <NCollapse
                  :default-expanded-names="['requestBasic', 'requestHeaders', 'requestParams', 'requestBody', 'requestFormFile', 'requestCode', 'requestDatabase', 'requestRedis']"
                  arrow-placement="right"
              >
                <NCollapseItem
                    title="Basic"
                    name="requestBasic"
                    v-if="isReportHttpStep || isReportTcpStep || isReportDatabaseStep || isReportRedisStep || isReportFileTransferStep"
                >
                  <!-- HTTP / TCP 共用一块 Basic：类型相关字段 + 环境名称 + 配置名称 -->
                  <div v-if="isReportHttpStep || isReportTcpStep" class="step-info-grid">
                    <template v-if="isReportHttpStep">
                      <div class="step-info-row">
                        <div class="step-info-label">请求方法：</div>
                        <div class="step-info-value">
                          <NTag :type="getMethodTagType(requestMethod)" size="small">{{ requestMethod || '-' }}</NTag>
                        </div>
                      </div>
                      <div class="step-info-row">
                        <div class="step-info-label">请求URL：</div>
                        <div class="step-info-value">
                          <NText copyable style="font-family: monospace; font-size: var(--kc-fs-xs);">{{ requestUrl || '-' }}</NText>
                        </div>
                      </div>
                    </template>
                    <template v-else>
                      <div class="step-info-row">
                        <div class="step-info-label">请求地址：</div>
                        <div class="step-info-value">
                          <NText copyable style="font-family: monospace; font-size: var(--kc-fs-xs);">{{ requestUrl || '-' }}</NText>
                        </div>
                      </div>
                      <div class="step-info-row">
                        <div class="step-info-label">请求端口：</div>
                        <div class="step-info-value">
                          <NTag type="info" size="small">{{ requestPort || '-' }}</NTag>
                        </div>
                      </div>
                    </template>
                    <div v-if="requestEnvName !== '-'" class="step-info-row">
                      <div class="step-info-label">环境名称：</div>
                      <div class="step-info-value">
                        <NText copyable style="font-size: var(--kc-fs-xs);">{{ requestEnvName }}</NText>
                      </div>
                    </div>
                    <div v-if="requestConfigName !== '-'" class="step-info-row">
                      <div class="step-info-label">配置名称：</div>
                      <div class="step-info-value">
                        <NText copyable style="font-size: var(--kc-fs-xs);">{{ requestConfigName }}</NText>
                      </div>
                    </div>
                  </div>
                  <div v-else-if="isReportFileTransferStep" class="step-info-grid">
                    <div class="step-info-row">
                      <div class="step-info-label">服务器地址：</div>
                      <div class="step-info-value">
                        <NText copyable style="font-family: monospace; font-size: var(--kc-fs-xs);">{{ requestUrl }}</NText>
                      </div>
                    </div>
                    <div class="step-info-row">
                      <div class="step-info-label">端口：</div>
                      <div class="step-info-value">
                        <NTag type="info" size="small">{{ requestPort }}</NTag>
                      </div>
                    </div>
                    <div v-if="requestEnvName !== '-'" class="step-info-row">
                      <div class="step-info-label">环境名称：</div>
                      <div class="step-info-value">
                        <NText copyable style="font-size: var(--kc-fs-xs);">{{ requestEnvName }}</NText>
                      </div>
                    </div>
                    <div v-if="requestConfigName !== '-'" class="step-info-row">
                      <div class="step-info-label">配置名称：</div>
                      <div class="step-info-value">
                        <NText copyable style="font-size: var(--kc-fs-xs);">{{ requestConfigName }}</NText>
                      </div>
                    </div>
                  </div>
                  <div v-else-if="isReportDatabaseStep" class="step-info-grid">
                    <div class="step-info-row">
                      <div class="step-info-label">查到即止：</div>
                      <div class="step-info-value">
                        <NTag :type="databaseSearchedForReport === true ? 'success' : 'default'" size="small">
                          {{ databaseSearchedLabel }}
                        </NTag>
                      </div>
                    </div>
                  </div>
                  <div v-else-if="isReportRedisStep" class="step-info-grid">
                    <div class="step-info-row">
                      <div class="step-info-label">查到即止：</div>
                      <div class="step-info-value">
                        <NTag :type="redisSearchedForReport === true ? 'success' : 'default'" size="small">
                          {{ redisSearchedLabel }}
                        </NTag>
                      </div>
                    </div>
                    <div v-if="requestEnvName !== '-'" class="step-info-row">
                      <div class="step-info-label">环境名称：</div>
                      <div class="step-info-value">
                        <NText copyable style="font-size: var(--kc-fs-xs);">{{ requestEnvName }}</NText>
                      </div>
                    </div>
                  </div>
                </NCollapseItem>
                <NCollapseItem title="Headers" name="requestHeaders" v-if="normalizedRequestHeaders != null">
                  <div v-if="isObjectRequestHeaders">
                    <MonacoEditor
                        :value="formatJson(normalizedRequestHeaders)"
                        :options="monacoEditorOptions(true)"
                        class="kc-panel-h-lg"
                    />
                  </div>
                  <pre v-else class="autotest-pre-block">{{ formatRequestHeadersText() }}</pre>
                </NCollapseItem>
                <NCollapseItem title="Params" name="requestParams" v-if="normalizedRequestParams && Object.keys(normalizedRequestParams).length > 0">
                  <div v-if="isObjectRequestParams">
                    <MonacoEditor
                        :value="formatJson(normalizedRequestParams)"
                        :options="monacoEditorOptions(true)"
                        class="kc-panel-h-lg"
                    />
                  </div>
                  <pre v-else class="autotest-pre-block">{{ formatJson(normalizedRequestParams) }}</pre>
                </NCollapseItem>
                <NCollapseItem title="Form File" name="requestFormFile" v-if="requestFormFileTable.length > 0">
                  <NDataTable
                      :columns="withResizableColumns([{ title: 'Key', key: 'key' }, { title: 'Value', key: 'value' }])"
                      :data="requestFormFileTable"
                      size="small"
                      :bordered="true"
                  />
                </NCollapseItem>
                <NCollapseItem :title="`Body (${requestBodyType})`" name="requestBody" v-if="hasRequestBody">
                  <div v-if="isJsonRequestBody">
                    <MonacoEditor
                        :value="formatJson(requestBody)"
                        :options="monacoEditorOptions(true)"
                        class="kc-editor-body kc-editor-body--tall"
                    />
                  </div>
                  <div v-else-if="isXmlRequestBody">
                    <MonacoEditor
                        :value="requestBodyForDisplay"
                        :options="monacoEditorOptions(true, 'xml')"
                        class="kc-editor-body kc-editor-body--tall"
                    />
                  </div>
                  <NDataTable
                      v-else-if="requestFormDataTable.length > 0"
                      :columns="withResizableColumns([{ title: 'Key', key: 'key' }, { title: 'Value', key: 'value' }])"
                      :data="requestFormDataTable"
                      size="small"
                      :bordered="true"
                  />
                  <pre v-else class="autotest-pre-block">{{ requestBodyText }}</pre>
                </NCollapseItem>

                <NCollapseItem title="Code (Python)" name="requestCode" v-if="isReportPythonStep && reportPythonCodeFromDetail">
                  <MonacoEditor
                      :value="reportPythonCodeFromDetail"
                      :options="monacoEditorOptions(true, 'python')"
                      class="kc-editor-body kc-editor-body--tall"
                  />
                </NCollapseItem>
                <NCollapseItem title="Database" name="requestDatabase" v-if="databaseOperatesForReport?.length">
                  <MonacoEditor
                      :value="formatJson(databaseOperatesForReport)"
                      :options="monacoEditorOptions(true)"
                      class="kc-editor-body kc-editor-body--tall"
                  />
                </NCollapseItem>
                <NCollapseItem title="Redis" name="requestRedis" v-if="redisOperatesForReport?.length">
                  <MonacoEditor
                      :value="formatJson(redisOperatesForReport)"
                      :options="monacoEditorOptions(true)"
                      class="kc-editor-body kc-editor-body--tall"
                  />
                </NCollapseItem>
              </NCollapse>
            </NSpace>
          </NTabPane>

          <!-- 响应信息 -->
          <NTabPane name="response" tab="响应信息" v-if="hasResponseInfo">
            <NSpace vertical :size="16">
              <NCollapse
                  :key="responseCollapseKey"
                  :default-expanded-names="responseDefaultExpanded"
                  arrow-placement="right"
              >
                <NCollapseItem title="Headers" name="responseHeaders" v-if="currentDetail.response_header">
                  <MonacoEditor
                      :value="formatJson(currentDetail.response_header)"
                      :options="monacoEditorOptions(true)"
                      class="kc-panel-h-lg"
                  />
                </NCollapseItem>
                <NCollapseItem title="Cookies" name="responseCookies" v-if="currentDetail.response_cookie">
                  <pre style="white-space: pre-wrap; word-wrap: break-word;">{{ formatJson(currentDetail.response_cookie) }}</pre>
                </NCollapseItem>
                <NCollapseItem title="文件产物" name="responseFiles" v-if="isReportFileTransferStep && fileTransferArtifacts.length">
                  <div class="rpt-file-artifacts">
                    <div v-for="(file, index) in fileTransferArtifacts" :key="`${file.path}-${index}`" class="rpt-file-artifact kc-card">
                      <div class="rpt-file-artifact__body">
                        <div class="rpt-file-artifact__row">
                          <span class="rpt-file-artifact__label">{{ file.operationLabel }}：</span>
                          <span class="rpt-file-artifact__name" :title="file.name">{{ file.name }}</span>
                          <span v-if="file.size != null" class="rpt-file-artifact__size">{{ formatFileSize(file.size) }}</span>
                        </div>
                        <div class="rpt-file-artifact__row rpt-file-artifact__row--path">
                          <span class="rpt-file-artifact__label">远端文件路径：</span>
                          <span class="rpt-file-artifact__path" :title="file.remotePath || '-'">{{ file.remotePath || '-' }}</span>
                        </div>
                      </div>
                      <NButton size="tiny" type="primary" secondary class="rpt-file-artifact__download" @click="downloadFileTransferArtifact(file)">下载</NButton>
                    </div>
                  </div>
                </NCollapseItem>
                <NCollapseItem title="Body" name="responseBody">
                  <div v-if="isJsonResponse">
                    <MonacoEditor
                        :value="formatJson(responseBodyText)"
                        :options="monacoEditorOptions(true)"
                        class="kc-editor-body kc-editor-body--tall"
                    />
                  </div>
                  <div v-else-if="isXmlResponse">
                    <MonacoEditor
                        :value="responseBodyText"
                        :options="monacoEditorOptions(true, 'xml')"
                        class="kc-editor-body kc-editor-body--tall"
                    />
                  </div>
                  <NCode v-else :code="formatResponseText()" :language="responseLanguage" show-line-numbers />
                </NCollapseItem>
              </NCollapse>
            </NSpace>
          </NTabPane>

          <!-- 数据提取 -->
          <NTabPane name="extract" tab="数据提取">
            <NDataTable
                v-if="extractVariablesData.length > 0"
                :columns="withResizableColumns(reportExtractColumns)"
                :data="extractVariablesData"
                size="small"
                :scroll-x="2000"
                :bordered="false"
            />
            <NEmpty v-else description="暂无数据提取结果" />
          </NTabPane>

          <!-- 断言结果 -->
          <NTabPane name="assert" tab="断言结果">
            <NDataTable
                v-if="assertValidatorsData.length > 0"
                :columns="withResizableColumns(reportValidatorColumns)"
                :data="assertValidatorsData"
                size="small"
                :scroll-x="2000"
                :bordered="false"
            />
            <NEmpty v-else description="暂无断言结果" />
          </NTabPane>

          <!-- 会话变量 -->
          <NTabPane name="variables" tab="会话变量" v-if="currentDetail.session_variables">
            <div v-if="isJsonSessionVariables">
              <MonacoEditor
                  :value="formatJson(currentDetail.session_variables)"
                  :options="monacoEditorOptions(true)"
                  class="kc-panel-h-tall"
              />
            </div>
            <pre v-else style="white-space: pre-wrap; word-wrap: break-word;">{{
                formatJson(currentDetail.session_variables)
              }}</pre>
          </NTabPane>
              </NTabs>
            </div>
          </template>

          <div v-else class="rpt-detail-empty">
            <span class="rpt-detail-empty-icon">
              <TheIcon icon="gravity-ui:layout-cells" :size="34" />
            </span>
            <div class="rpt-detail-empty-title">选择左侧步骤查看执行详情</div>
            <div class="rpt-detail-empty-hint">
              循环结构按轮次分组，条件分支标注实际命中的 IF / ELIF / ELSE；
              含失败的轮次会自动展开并定位到失败步骤。
            </div>
          </div>
        </section>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<script setup>
import { withResizableColumns } from '@/utils/common/tableResizable'
import { computed, h, nextTick, ref, shallowRef, watch } from 'vue'
import {
  NButton,
  NBreadcrumb,
  NBreadcrumbItem,
  NCard,
  NCheckbox,
  NCode,
  NCollapse,
  NCollapseItem,
  NDataTable,
  NDrawer,
  NDrawerContent,
  NEmpty,
  NSpace,
  NTabPane,
  NTabs,
  NTag,
  NText,
} from 'naive-ui'
import ReportStepTree from '@/components/autotest/ReportStepTree.vue'
import { renderToneTag } from '@/utils/common/toneTag'
import TheIcon from '@/components/icon/TheIcon.vue'
import MonacoEditor from '@/components/monaco/index.vue'
import api from '@/api'
import { useApiPermission } from '@/composables'
import { openCaseEditor } from '@/utils/common/caseEditorOpen'
import { isCaseSuccess } from '@/views/api_automation/utils/reportBatchRows'
import { getStepTypeIcon, getStepTypeIconClass } from '@/views/api_automation/steps/utils/stepIcons'
import { backendTypeToLocal } from '@/views/api_automation/steps/utils/stepTreeMap'
import { downloadBlobResponse, handleDownloadError } from '@/utils/common/downloadFile'
import {
  branchLabel,
  branchTone,
  buildReportTree,
  findFirstFailedRow,
  findRowByDetailId,
  flattenAllStepRows,
  formatBranchCondition,
  formatElapsedText,
  isConditionStep,
  isLoopStep,
  isStepFailed,
} from '@/views/api_automation/utils/reportDetailTree'

const props = defineProps({
  /** v-model 控制报告执行明细抽屉的显示 */
  show: { type: Boolean, default: false },
  /** 当前选中的报告行，需包含 case_id、report_code，用于请求步骤明细 */
  reportRow: { type: Object, default: null },
})

const emit = defineEmits(['update:show'])

const listDrawerVisible = computed({
  get: () => props.show,
  set: (v) => emit('update:show', v),
})

const detailList = shallowRef([])
const loading = ref(false)
const onlyShowFailed = ref(false)
const currentDetail = shallowRef(null)
const selectedRow = shallowRef(null)
const detailLoading = ref(false)
const treeVersion = ref(0)
const treeRef = ref(null)
const mobileDetail = ref(false)
const { hasApiPermission } = useApiPermission()

/** 明细详情接口权限：无权限时不主动预拉右侧详情，避免打开报告即出现失败提示 */
const canReadDetail = () => hasApiPermission('get', '/autotest/detail/get')

/** 明细详情缓存：选中行与分支元数据补拉共用，避免重复请求 */
const detailCache = new Map()
const detailPending = new Map()
let activeDetailId = null
let activeReportKey = ''
let fetchSeq = 0

const reportResult = computed(() => {
  const state = props.reportRow?.case_state
  if (state == null || state === '') return null
  return isCaseSuccess(state)
})
const reportResultText = computed(() => {
  if (reportResult.value === null) return '执行结果未知'
  return reportResult.value ? '执行成功' : '执行失败'
})
const reportResultClass = computed(() => {
  if (reportResult.value === null) return 'is-muted'
  return reportResult.value ? 'is-success' : 'is-failed'
})

/** 展示树：循环按轮次分组、条件分支携带命中信息，原始层级不变 */
const displayTree = computed(() => buildReportTree(detailList.value))
const allStepRows = computed(() => flattenAllStepRows(displayTree.value))
const hasFailedSteps = computed(() => allStepRows.value.some((row) => isStepFailed(row.node)))

/** 报告底部只保留一条最关键的业务洞察：步骤规模、失败数与最慢步骤 */
const reportInsight = computed(() => {
  const rows = allStepRows.value
  if (!rows.length) return null
  const failed = rows.filter((row) => isStepFailed(row.node)).length
  const slowest = rows.reduce((current, row) => {
    if (row.children?.length) return current
    const seconds = Number.parseFloat(row.node?.step_elapsed)
    if (!Number.isFinite(seconds)) return current
    if (!current || seconds > current.seconds) return { seconds, label: row.label }
    return current
  }, null)
  return {
    total: rows.length,
    failed,
    slowestLabel: slowest?.label || '',
    slowestElapsed: slowest ? formatElapsedText(slowest.seconds) : '',
  }
})

const reportInsightText = computed(() => {
  const insight = reportInsight.value
  if (!insight) return ''
  const parts = [`共 ${insight.total} 步`]
  if (insight.failed) parts.push(`${insight.failed} 步失败`)
  if (insight.slowestLabel) parts.push(`最慢 ${insight.slowestLabel} ${insight.slowestElapsed}`)
  return parts.join(' · ')
})

const currentStepIndex = computed(() => {
  if (!selectedRow.value) return -1
  return allStepRows.value.findIndex((row) => row.key === selectedRow.value.key)
})
const prevRow = computed(() => (currentStepIndex.value > 0 ? allStepRows.value[currentStepIndex.value - 1] : null))
const nextRow = computed(() => {
  if (currentStepIndex.value < 0) return null
  return allStepRows.value[currentStepIndex.value + 1] || null
})

const selectedCycle = computed(() => {
  const row = selectedRow.value
  if (!row) return null
  const round = (row.parents || []).find((parent) => parent.kind === 'round')
  return round?.cycle ?? row.node?.loop_cycles ?? null
})
const breadcrumbs = computed(() => {
  const row = selectedRow.value
  if (!row) return []
  const crumbs = (row.parents || []).map((parent) => {
    const isRound = parent.kind === 'round'
    const branchText = !isRound && parent.branch ? ` · ${branchLabel(parent.branch)}` : ''
    return {
      kind: isRound ? 'round' : 'step',
      key: parent.key,
      label: `${isRound ? parent.label : parent.label || '步骤'}${branchText}`,
      detailId: parent.detailId,
      // 与用例编辑页左侧步骤树保持同一套类型图标与配色
      icon: isRound ? 'gravity-ui:arrows-rotate-right' : getStepTypeIcon(backendTypeToLocal(parent.stepType)),
      iconClass: isRound ? 'icon-loop' : getStepTypeIconClass(backendTypeToLocal(parent.stepType)),
    }
  })
  const currentType = row.kind === 'round' ? '循环结构' : row.node?.step_type
  crumbs.push({
    kind: 'current',
    key: row.key,
    label: row.kind === 'round' ? row.label : (row.node?.step_name || row.node?.step_type || '步骤'),
    icon: getStepTypeIcon(backendTypeToLocal(currentType)),
    iconClass: getStepTypeIconClass(backendTypeToLocal(currentType)),
  })
  return crumbs
})

const isConditionDetail = computed(() => isConditionStep(currentDetail.value))
const isLoopDetail = computed(() => isLoopStep(currentDetail.value))
const loopRounds = computed(() => {
  if (!isLoopDetail.value) return []
  return (selectedRow.value?.children || []).filter((child) => child.kind === 'round')
})
const loopRoundTotal = computed(() => currentDetail.value?.round_count ?? loopRounds.value.length)
const loopFailedRounds = computed(() => loopRounds.value.filter((round) => round.summary?.failed > 0).length)

/** 明细表 code：本次执行使用的 Python 代码快照 */
const reportPythonCodeFromDetail = computed(() => {
  const c = currentDetail.value?.code
  if (c == null) return ''
  const s = String(c).trim()
  return s
})

/** 本次命中的条件分支快照（明细表 branch_items 仅存命中项） */
const detailMatchedBranchSnapshot = computed(() => {
  let items = currentDetail.value?.branch_items
  if (typeof items === 'string') {
    try {
      items = JSON.parse(items)
    } catch {
      return null
    }
  }
  if (Array.isArray(items) && items.length) return items[0]
  if (items && typeof items === 'object' && !Array.isArray(items)) return items
  return null
})

/** 条件分支上下文：条件步骤取本次命中项，分支内子步骤继承上级命中信息 */
const detailBranch = computed(() => {
  const snapshot = detailMatchedBranchSnapshot.value
  if (snapshot) {
    return {
      index: currentDetail.value?.branch_match ?? null,
      matched: true,
      type: snapshot.branch_type || snapshot.type || null,
      desc: snapshot.branch_desc || snapshot.desc || '',
      conditions: snapshot.branch_conditions || snapshot.conditions || null,
    }
  }
  return selectedRow.value?.branch || null
})

const detailBranchMatched = computed(() => {
  if (!isConditionDetail.value) return !!detailBranch.value
  return currentDetail.value?.branch_match != null || detailBranch.value?.matched === true
})
const detailBranchLabel = computed(() => {
  if (detailBranch.value) return branchLabel(detailBranch.value)
  return isConditionDetail.value ? '未命中' : ''
})
const detailBranchTone = computed(() => branchTone(detailBranch.value))
const detailBranchDesc = computed(() => detailBranch.value?.desc || '')
const detailBranchConditionText = computed(() => formatBranchCondition(detailBranch.value))

const detailState = computed(() => {
  const state = currentDetail.value?.step_state
  if (state === true || state === 1 || state === 'true' || state === '1') return true
  if (isStepFailed(currentDetail.value)) return false
  return null
})
const detailStateOk = computed(() => detailState.value !== false)
const detailStateText = computed(() => {
  if (detailState.value === null) return '-'
  return detailState.value ? '成功' : '失败'
})
/** 普通执行日志：后端落库为换行文本，兼容 list[str] */
const normalizeLoggerLines = (raw) => {
  if (raw == null) return []
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x)).filter((line) => line.length > 0)
  }
  const text = String(raw)
  if (!text.trim()) return []
  return text.split(/\r?\n/).filter((line) => line.length > 0)
}

const executionNormalLines = computed(() =>
    normalizeLoggerLines(currentDetail.value?.step_exec_logger)
)

const hasAnyExecutionLogLines = computed(
    () =>
        !!(currentDetail.value?.step_exec_except && String(currentDetail.value.step_exec_except).trim()) ||
        executionNormalLines.value.length > 0
)

async function loadDetail(detailId) {
  if (detailCache.has(detailId)) {
    return detailCache.get(detailId)
  }
  if (detailPending.has(detailId)) return detailPending.get(detailId)
  const pending = api.getApiDetail({ detail_id: detailId }).then((res) => {
    const data = res?.data ?? null
    if (data) {
      detailCache.set(detailId, data)
    }
    return data
  })
  detailPending.set(detailId, pending)
  try {
    return await pending
  } finally {
    detailPending.delete(detailId)
  }
}

function resetReportState() {
  fetchSeq += 1
  detailList.value = []
  selectedRow.value = null
  currentDetail.value = null
  detailCache.clear()
  detailPending.clear()
  detailLoading.value = false
  activeDetailId = null
  treeVersion.value += 1
}

// 拉取报告明细：建树/层级序号/失败祖先链裁剪均由后端接口完成，前端只做展示分组
const fetchDetailList = async (row) => {
  const seq = ++fetchSeq
  loading.value = true
  try {
    const res = await api.getApiDetailTree({
      case_id: row.case_id,
      report_code: row.report_code,
      only_failed: onlyShowFailed.value,
      state: 0,
    })
    if (seq !== fetchSeq) return
    detailList.value = res?.data ?? []
    treeVersion.value += 1

    const previous = selectedRow.value
    const nextSelected = previous ? findRowByDetailId(displayTree.value, previous.node?.detail_id) : null
    if (nextSelected) {
      selectedRow.value = nextSelected
    } else if (previous) {
      selectedRow.value = null
      currentDetail.value = null
    }
    if (!selectedRow.value) {
      const defaultSelected = findFirstFailedRow(displayTree.value) || allStepRows.value[0]
      if (defaultSelected) selectRow(defaultSelected, { focus: false, fetchDetail: canReadDetail() })
    }
  } catch (e) {
    if (seq !== fetchSeq) return
    // 接口异常已由拦截器提示，这里只回退页面状态
    console.error('查询明细树失败', e)
    detailList.value = []
    selectedRow.value = null
    currentDetail.value = null
  } finally {
    if (seq === fetchSeq) loading.value = false
  }
}

function selectRow(row, { reveal = true, focus = true, fetchDetail = true } = {}) {
  if (!row || row.kind !== 'step') return
  const detailId = row.node?.detail_id
  if (focus) mobileDetail.value = true
  if (selectedRow.value?.key === row.key && detailId != null && currentDetail.value?.detail_id === detailId) {
    selectedRow.value = row
    return
  }
  selectedRow.value = row
  activeDetailId = detailId
  currentDetail.value = row.node
  if (detailId == null) return

  const cached = detailCache.get(detailId)
  if (cached) {
    currentDetail.value = { ...row.node, ...cached }
    detailLoading.value = false
  } else if (fetchDetail) {
    detailLoading.value = true
    loadDetail(detailId)
        .then((data) => {
          if (activeDetailId !== detailId || !data) return
          currentDetail.value = { ...row.node, ...data }
        })
        .catch((e) => {
          // 接口异常已由拦截器提示，轻量字段仍可展示
          console.error('查询明细详情失败', e)
        })
        .finally(() => {
          if (activeDetailId === detailId) detailLoading.value = false
        })
  } else {
    detailLoading.value = false
  }
  if (reveal) nextTick(() => treeRef.value?.revealDetail(detailId))
}

function handleSelectRow(row) {
  selectRow(row)
}

function navigateStep(offset) {
  const index = currentStepIndex.value
  if (index < 0) return
  const target = allStepRows.value[index + offset]
  if (target) selectRow(target)
}

function revealRound(round) {
  mobileDetail.value = false
  nextTick(() => treeRef.value?.revealKey(round.key))
}

function handleCrumb(crumb) {
  if (crumb.kind === 'round') {
    revealRound({ key: crumb.key })
    return
  }
  if (crumb.kind !== 'step' || crumb.detailId == null) return
  const row = allStepRows.value.find((item) => item.node?.detail_id === crumb.detailId)
  if (row) selectRow(row)
}

function handleOpenCase() {
  const caseId = currentDetail.value?.case_id ?? props.reportRow?.case_id
  if (caseId) openCaseEditor({ caseId })
}

// 分支元数据补齐后展示树会重建，重新绑定选中行，保证右侧上下文同步
watch(displayTree, (tree) => {
  if (!selectedRow.value) return
  const next = findRowByDetailId(tree, selectedRow.value.node?.detail_id)
  if (next) selectedRow.value = next
})

// show/报告/仅看失败变化时刷新；关闭抽屉时释放缓存与选中态
watch(
    () => [props.show, props.reportRow?.case_id, props.reportRow?.report_code, onlyShowFailed.value],
    async ([show, caseId, reportCode]) => {
      if (!show || !caseId || !reportCode) {
        if (!show) {
          activeReportKey = ''
          resetReportState()
        }
        return
      }
      const reportKey = `${caseId}:${reportCode}`
      if (reportKey !== activeReportKey) {
        activeReportKey = reportKey
        resetReportState()
      }
      await fetchDetailList(props.reportRow)
    },
    { immediate: true },
)

const formatJson = (data) => {
  if (!data) return ''
  if (typeof data === 'string') {
    try {
      return JSON.stringify(JSON.parse(data), null, 2)
    } catch {
      return data
    }
  }
  return JSON.stringify(data, null, 2)
}

const isJsonResponse = computed(() => {
  const body = currentDetail.value?.response_body ?? currentDetail.value?.response_text
  if (!body) return false
  if (typeof body === 'object') return true
  if (typeof body === 'string') {
    try {
      JSON.parse(body)
      return true
    } catch {
      return false
    }
  }
  return false
})

const isXmlResponse = computed(() => {
  const body = currentDetail.value?.response_body ?? currentDetail.value?.response_text
  if (!body) return false
  if (typeof body === 'string') {
    const trimmed = body.trim()
    return trimmed.startsWith('<') && trimmed.endsWith('>')
  }
  return false
})

const responseBodyText = computed(() => {
  return currentDetail.value?.response_body || currentDetail.value?.response_text || ''
})

const parsedResponseBody = computed(() => {
  const body = responseBodyText.value
  if (!body) return null
  if (typeof body === 'object') return body
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body)
      return parsed && typeof parsed === 'object' ? parsed : null
    } catch {
      return null
    }
  }
  return null
})

const FILE_TRANSFER_OPERATION_LABELS = {
  local_upload: '本地文件上传',
  host_download: '主机文件下载',
  host_transfer: '主机文件中转',
}

const fileTransferArtifacts = computed(() => {
  if (!isReportFileTransferStep.value) return []
  const items = parsedResponseBody.value
  if (!Array.isArray(items)) return []
  return items
      .filter((item) => item && item.local_path)
      .map((item) => ({
        name: item.file_name || '文件产物',
        path: item.local_path,
        size: item.size,
        operationLabel: FILE_TRANSFER_OPERATION_LABELS[item.operation] || '文件传输',
        remotePath: item.remote_path || '',
      }))
})

const responseLanguage = computed(() => {
  // 优先从 response_header 判断
  const headers = currentDetail.value?.response_header
  if (headers && typeof headers === 'object') {
    const ct = headers['content-type'] || headers['Content-Type'] || ''
    if (ct.includes('json')) return 'json'
    if (ct.includes('xml')) return 'xml'
    if (ct.includes('html')) return 'html'
  }
  // 无 header 时从 body 内容推断（TCP 等协议无 HTTP 头）
  if (isJsonResponse.value) return 'json'
  if (isXmlResponse.value) return 'xml'
  return 'text'
})

const formatResponseText = () => {
  if (!currentDetail.value) return ''
  if (currentDetail.value.response_text) return currentDetail.value.response_text
  if (currentDetail.value.response_body) return formatJson(currentDetail.value.response_body)
  return ''
}

const monacoEditorOptions = (readOnly = false, language = 'json') => ({
  readOnly,
  language,
  theme: 'vs',
  automaticLayout: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: 'on',
  formatOnPaste: true,
  formatOnType: true,
})

const extractVariablesData = computed(() => {
  if (!currentDetail.value?.extract_variables) return []
  const vars = currentDetail.value.extract_variables
  if (typeof vars === 'object' && !Array.isArray(vars)) {
    return Object.entries(vars).map(([name, value]) => ({
      name,
      source: '-',
      scope: '-',
      expr: '-',
      extract_value: value,
      success: true,
      error: '-',
    }))
  }
  if (Array.isArray(vars)) {
    return vars.map((item) => {
      const s = item.scope
      return {
        name: item.name ?? item.key ?? '-',
        source: item.source ?? '-',
        scope: s !== undefined && s !== null && s !== '' ? s : '-',
        expr: item.expr ?? '-',
        extract_value: item.extract_value ?? item.value ?? '-',
        success: item.success !== false,
        error: item.error ?? '-',
      }
    })
  }
  return []
})

const assertValidatorsData = computed(() => {
  if (!currentDetail.value?.assert_validators) return []
  const validators = currentDetail.value.assert_validators
  if (Array.isArray(validators)) {
    return validators.map((v) => ({
      name: v.name ?? '-',
      source: v.source ?? '-',
      expr: v.expr ?? '-',
      actual_value: v.actual_value ?? '-',
      operation: v.operation ?? '-',
      except_value: v.except_value ?? v.expect_value ?? '-',
      success: v.success !== false,
      error: v.error ?? '-',
    }))
  }
  return []
})

const isJsonSessionVariables = computed(() => {
  if (!currentDetail.value?.session_variables) return false
  return typeof currentDetail.value.session_variables === 'object'
})

const reportExtractColumns = [
  { title: '变量名', key: 'name'},
  {
    title: '提取来源',
    key: 'source',
    render: (row) => {
      const map = {
        'Request Json': 'Request Json',
        'Request Text': 'Request Text',
        'Request XML': 'Request XML',
        'Request Headers': 'Request Headers',
        'Request Cookie': 'Request Cookie',
        'Request Form-Data': 'Request Form-Data',
        'Response Json': 'Response Json',
        'Response Text': 'Response Text',
        'Response XML': 'Response XML',
        'Response Headers': 'Response Headers',
        'Response Cookie': 'Response Cookie',
      }
      return map[row.source] || row.source
    },
  },
  { title: '提取范围', key: 'scope', render: (row) => {
      const s = row.scope
      return s === 'ALL' ? '全部提取' : (s && s !== '-' ? s : '-')
    } },
  { title: '提取路径', key: 'expr',  ellipsis: { tooltip: true } },
  {
    title: '提取值',
    key: 'extract_value',
    ellipsis: { tooltip: true },
    render: (row) => {
      if (row.extract_value === null || row.extract_value === undefined) return '-'
      const value = typeof row.extract_value === 'object' ? JSON.stringify(row.extract_value) : String(row.extract_value)
      return value.length > 100 ? value.substring(0, 100) + '...' : value
    },
  },
  {
    title: '提取结果',
    key: 'success',
    render: (row) => renderToneTag(h, row.success ? 'success' : 'error', row.success ? 'pass' : 'fail'),
  },
  { title: '错误信息', key: 'error', ellipsis: { tooltip: true }, render: (row) => row.error || '-' },
]

const reportValidatorColumns = [
  { title: '断言名称', key: 'name', ellipsis: { tooltip: true } },
  {
    title: '断言对象',
    key: 'source',
    render: (row) => {
      const map = {
        'Request Json': 'requestJson',
        'Request Text': 'requestText',
        'Request XML': 'requestXml',
        'Request Headers': 'requestHeaders',
        'Request Cookie': 'requestCookie',
        'Request Form-Data': 'requestFormData',
        'Response Json': 'responseJson',
        'Response Text': 'responseText',
        'Response XML': 'responseXml',
        'Response Headers': 'responseHeaders',
        'Response Cookie': 'responseCookie',
        '变量池': '变量池',
      }
      return map[row.source] || row.source
    },
  },
  { title: '断言路径', key: 'expr', ellipsis: { tooltip: true } },
  { title: '实际值', key: 'actual_value', ellipsis: { tooltip: true }, render: (row) => (row.actual_value != null ? String(row.actual_value) : '-') },
  { title: '断言方式', key: 'operation', },
  { title: '期望值', key: 'expect_value', ellipsis: { tooltip: true }, render: (row) => { const v = row.except_value ?? row.expect_value; return v != null ? String(v) : '-'; } },
  {
    title: '断言结果',
    key: 'success',
    render: (row) => renderToneTag(h, row.success ? 'success' : 'error', row.success ? 'pass' : 'fail'),
  },
  { title: '错误信息', key: 'error', ellipsis: { tooltip: true }, render: (row) => row.error || '-' },
]

// 报告页仅展示明细表中的「实际发出的请求」字段，不回退到步骤定义表。
function normalizeRequestField (val) {
  if (val == null) return null
  if (Array.isArray(val)) {
    const obj = {}
    for (const item of val) {
      if (item && typeof item === 'object' && item.key !== undefined) {
        obj[item.key] = item.value
      }
    }
    return Object.keys(obj).length ? obj : null
  }
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return normalizeRequestField(parsed)
    } catch {
      return null
    }
  }
  return typeof val === 'object' ? val : null
}

const databaseOperatesForReport = computed(() => {
  const d = currentDetail.value
  if (!d) return null
  const fromDetail = d.database_operates
  if (Array.isArray(fromDetail) && fromDetail.length) return fromDetail
  return null
})

const redisOperatesForReport = computed(() => {
  const d = currentDetail.value
  if (!d) return null
  const fromDetail = d.redis_operates
  if (Array.isArray(fromDetail) && fromDetail.length) return fromDetail
  if (fromDetail && typeof fromDetail === 'object') return Object.values(fromDetail)
  return null
})

const databaseSearchedForReport = computed(() => {
  const d = currentDetail.value
  if (!d) return null
  if (d.database_searched != null) return !!d.database_searched
  return null
})

const redisSearchedForReport = computed(() => {
  const d = currentDetail.value
  if (!d) return null
  if (d.redis_searched != null) return !!d.redis_searched
  return null
})

const databaseSearchedLabel = computed(() => {
  const v = databaseSearchedForReport.value
  if (v === null || v === undefined) return '-'
  return v ? '是' : '否'
})

const redisSearchedLabel = computed(() => {
  const v = redisSearchedForReport.value
  if (v === null || v === undefined) return '-'
  return v ? '是' : '否'
})

const reportStepType = computed(() => currentDetail.value?.step_type || '')
const isReportHttpStep = computed(() => reportStepType.value === 'HTTP请求')
const isReportTcpStep = computed(() => reportStepType.value === 'TCP请求')
const isReportDatabaseStep = computed(() => reportStepType.value === '数据库请求')
const isReportRedisStep = computed(() => reportStepType.value === 'Redis请求')
const isReportFileTransferStep = computed(() => reportStepType.value === '文件传输')
const responseCollapseKey = computed(() => (isReportFileTransferStep.value ? 'file-transfer' : 'standard'))
const responseDefaultExpanded = computed(() => (
  isReportFileTransferStep.value ? ['responseFiles'] : ['responseHeaders', 'responseBody']
))
const isReportPythonStep = computed(() => {
  const t = reportStepType.value
  return t === '代码请求(Python)'
})

const requestMethod = computed(() => {
  const d = currentDetail.value
  const m = d?.request_method
  if (m != null && String(m).trim() !== '') return m
  return '-'
})
const requestUrl = computed(() => {
  const d = currentDetail.value
  const u = d?.request_url
  if (u != null && String(u).trim() !== '') return u
  return '-'
})
/** 明细表 request_config_name，与步骤里所选环境配置名称一致 */
const requestConfigName = computed(() => {
  const d = currentDetail.value
  const n = d?.request_config_name
  if (n != null && String(n).trim() !== '') return String(n).trim()
  return '-'
})
/** 明细表 request_env_name，本次执行所选环境枚举名称 */
const requestEnvName = computed(() => {
  const d = currentDetail.value
  const n = d?.request_env_name
  if (n != null && String(n).trim() !== '') return String(n).trim()
  return '-'
})
const requestPort = computed(() => {
  const d = currentDetail.value
  const p = d?.request_port
  if (p != null && String(p).trim() !== '') return p
  return '-'
})

const requestHeadersRaw = computed(() => currentDetail.value?.request_header ?? null)
const requestParamsRaw = computed(() => {
  const p = currentDetail.value?.request_params
  if (p == null) return {}
  if (typeof p === 'string') {
    try {
      return JSON.parse(p)
    } catch {
      return {}
    }
  }
  return p || {}
})
const requestBodyRaw = computed(() => currentDetail.value?.request_body ?? null)
const requestFormDataRaw = computed(() => currentDetail.value?.request_form_data ?? null)
const requestFormUrlencodedRaw = computed(() => currentDetail.value?.request_form_urlencoded ?? null)
const requestFormFileRaw = computed(() => currentDetail.value?.request_form_file ?? null)
const requestTextRaw = computed(() => currentDetail.value?.request_text ?? null)
const requestArgsTypeRaw = computed(() => currentDetail.value?.request_args_type ?? null)

const normalizedRequestHeaders = computed(() => normalizeRequestField(requestHeadersRaw.value))
const normalizedRequestParams = computed(() => {
  const p = requestParamsRaw.value
  const normalized = normalizeRequestField(p)
  return normalized && typeof normalized === 'object' && !Array.isArray(normalized) ? normalized : {}
})
const requestBody = computed(() => {
  const b = requestBodyRaw.value
  if (b != null && typeof b === 'object') return b
  if (typeof b === 'string') {
    try {
      return JSON.parse(b)
    } catch {
      return null
    }
  }
  return b
})
const requestFormData = computed(() => normalizeRequestField(requestFormDataRaw.value))
const requestFormUrlencoded = computed(() => normalizeRequestField(requestFormUrlencodedRaw.value))
const requestFormFile = computed(() => normalizeRequestField(requestFormFileRaw.value))
const requestText = computed(() => (requestTextRaw.value != null && requestTextRaw.value !== '') ? requestTextRaw.value : null)

// 根据 request_args_type 判断请求体类型（与后端一致）
const requestArgsType = computed(() => {
  const raw = requestArgsTypeRaw.value
  if (!raw) return null
  return String(raw).toLowerCase()
})
const isJsonRequestBody = computed(() => {
  // XML 优先：如果 args_type 是 xml，不展示 JSON body
  if (requestArgsType.value === 'xml') return false
  // 如果 args_type 是 json，展示 JSON body
  if (requestArgsType.value === 'json') return requestBody.value != null && typeof requestBody.value === 'object'
  // 未指定 args_type 时，按原有逻辑判断
  if (requestArgsType.value === 'raw' || requestArgsType.value === 'form-data' || requestArgsType.value === 'x-www-form-urlencoded') return false
  return requestBody.value != null && typeof requestBody.value === 'object'
})
const isXmlRequestBody = computed(() => {
  if (requestArgsType.value === 'xml') return !!requestText.value
  return false
})
const isRawRequestBody = computed(() => {
  if (requestArgsType.value === 'raw') return !!requestText.value
  return false
})
const requestBodyForDisplay = computed(() => {
  if (isXmlRequestBody.value) return requestText.value || ''
  if (isRawRequestBody.value) return requestText.value || ''
  return null
})
const run_code = computed(() => {
  const s = reportPythonCodeFromDetail.value
  return s || null
})

const hasResponseInfo = computed(() => {
  const stepTypeText = reportStepType.value || ''
  const isRequestStep = stepTypeText.includes('请求') || stepTypeText === '文件传输'
  const hasResponseData =
      !!(currentDetail.value?.response_body) ||
      !!(currentDetail.value?.response_header) ||
      !!(currentDetail.value?.response_text) ||
      !!(currentDetail.value?.response_cookie)
  return isRequestStep && hasResponseData
})

const hasRequestInfo = computed(() => {
  const stepTypeText = reportStepType.value || ''
  const isRequestStep = stepTypeText.includes('请求') || stepTypeText === '文件传输'
  if (!isRequestStep) return false
  if (databaseOperatesForReport.value?.length) return true
  if (redisOperatesForReport.value?.length) return true
  const hasRequestData =
      (requestMethod.value && requestMethod.value !== '-') ||
      (requestUrl.value && requestUrl.value !== '-') ||
      (requestEnvName.value && requestEnvName.value !== '-') ||
      (requestConfigName.value && requestConfigName.value !== '-') ||
      normalizedRequestHeaders.value != null ||
      (normalizedRequestParams.value && Object.keys(normalizedRequestParams.value).length > 0) ||
      requestBody.value != null ||
      requestFormData.value != null ||
      requestFormUrlencoded.value != null ||
      requestFormFile.value != null ||
      requestText.value != null ||
      run_code.value != null
  return hasRequestData
})

const hasRequestBody = computed(() => !!(requestBody.value || requestFormData.value || requestFormUrlencoded.value || requestText.value))

const requestBodyType = computed(() => {
  // 根据 request_args_type 优先判断
  if (requestArgsType.value === 'json' && requestBody.value) return 'JSON'
  if (requestArgsType.value === 'xml' && requestText.value) return 'XML'
  if (requestArgsType.value === 'raw' && requestText.value) return 'Raw'
  if (requestArgsType.value === 'form-data' && requestFormData.value) return 'Form Data'
  if (requestArgsType.value === 'x-www-form-urlencoded' && requestFormUrlencoded.value) return 'x-www-form-urlencoded'
  // 未指定 args_type 时按原有逻辑
  if (requestBody.value) return 'JSON'
  if (requestFormData.value) return 'Form Data'
  if (requestFormUrlencoded.value) return 'x-www-form-urlencoded'
  if (requestText.value) return 'Text'
  return 'None'
})

const requestBodyText = computed(() => {
  if (requestText.value) return requestText.value
  if (requestFormUrlencoded.value && typeof requestFormUrlencoded.value === 'object') {
    return Object.entries(requestFormUrlencoded.value)
        .map(([k, v]) => `${k}=${v}`)
        .join('&')
  }
  if (requestFormUrlencoded.value != null) return String(requestFormUrlencoded.value)
  return ''
})

const isObjectRequestHeaders = computed(() => normalizedRequestHeaders.value != null && typeof normalizedRequestHeaders.value === 'object' && !Array.isArray(normalizedRequestHeaders.value))
const isObjectRequestParams = computed(() => normalizedRequestParams.value && typeof normalizedRequestParams.value === 'object' && Object.keys(normalizedRequestParams.value).length > 0)

const requestFormDataTable = computed(() => {
  if (!requestFormData.value || typeof requestFormData.value !== 'object') return []
  return Object.entries(requestFormData.value).map(([key, value]) => ({
    key,
    value: typeof value === 'object' ? JSON.stringify(value) : String(value ?? ''),
  }))
})

const requestFormFileTable = computed(() => {
  if (!requestFormFile.value || typeof requestFormFile.value !== 'object') return []
  return Object.entries(requestFormFile.value).map(([key, value]) => ({
    key,
    value: typeof value === 'object' ? JSON.stringify(value) : String(value ?? ''),
  }))
})

const formatRequestHeadersText = () => {
  const h = normalizedRequestHeaders.value
  if (!h) return ''
  if (typeof h === 'object' && !Array.isArray(h)) {
    return Object.entries(h)
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n')
  }
  return String(h)
}

const getMethodTagType = (method) => {
  if (!method || method === '-') return 'default'
  const u = method.toUpperCase()
  if (u === 'GET') return 'info'
  if (u === 'POST') return 'success'
  if (u === 'PUT') return 'warning'
  if (u === 'DELETE') return 'error'
  return 'default'
}

const formatFileSize = (size) => {
  const n = Number(size || 0)
  if (n < 1024) return `${n}B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`
  return `${(n / 1024 / 1024).toFixed(1)}MB`
}

async function downloadFileTransferArtifact(file) {
  try {
    const res = await api.downloadFileTransferArtifact({ file_path: file.path, filename: file.name })
    await downloadBlobResponse(res, file.name || '文件产物')
  } catch (e) {
    await handleDownloadError(e, '下载文件传输产物失败')
  }
}

</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.rpt-workbench {
  /* 分支 / 状态色调统一取自动化测试语义色板（见 styles/autotest-theme.scss） */
  --rpt-tone-if: var(--autotest-tone-success);
  --rpt-tone-elif: var(--autotest-tone-warning);
  --rpt-tone-else: var(--autotest-tone-info);
  --rpt-tone-unknown: var(--autotest-tone-unknown);
  --rpt-tone-error: var(--autotest-tone-error);
  --rpt-accent: var(--n-color-primary, var(--primary-color, #f4511e));
  display: flex;
  height: 100%;
  min-height: 0;
  position: relative;
  background: var(--n-color);
}

.rpt-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-4);
  width: 100%;
  min-width: 0;
  padding-right: var(--kc-space-2);
}

:deep(.n-drawer-header__main) {
  flex: 1;
  min-width: 0;
}

.rpt-drawer-title-line {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
}

.rpt-drawer-title {
  font-size: var(--kc-fs-lg);
  font-weight: 600;
  line-height: 1.4;
}

.rpt-drawer-sep {
  color: var(--kc-text-3);
  font-weight: 600;
}

.rpt-drawer-result {
  font-size: var(--kc-fs-md);
  font-weight: 600;
  line-height: 1.4;
}

.rpt-drawer-result.is-success {
  color: var(--autotest-tone-success);
}

.rpt-drawer-result.is-failed {
  color: var(--autotest-tone-error);
}

.rpt-file-artifacts {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-2);
}

.rpt-file-artifact {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-3);
  padding: var(--kc-space-2) var(--kc-space-3);
}

.rpt-file-artifact__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-1);
}

.rpt-file-artifact__row {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
}

.rpt-file-artifact__label {
  flex-shrink: 0;
  white-space: nowrap;
}

.rpt-file-artifact__name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--kc-text-1);
  font-size: var(--kc-fs-sm);
  font-weight: 600;
}

.rpt-file-artifact__size {
  flex-shrink: 0;
  margin-left: var(--kc-space-1);
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
  white-space: nowrap;
}

.rpt-file-artifact__row--path {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.rpt-file-artifact__path {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: monospace;
}

.rpt-file-artifact__download {
  flex-shrink: 0;
}

.rpt-drawer-result.is-muted {
  color: var(--kc-text-3);
}

.rpt-drawer-actions {
  display: flex;
  align-items: center;
  gap: var(--kc-space-3);
  flex-shrink: 0;
}

.rpt-tree-pane {
  width: 44%;
  min-width: 400px;
  max-width: 760px;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-right: 1px solid var(--n-border-color);
  background: var(--n-color);
}

/* 步骤树让出底部一条洞察栏的高度，避免树滚动区与洞察重叠 */
.rpt-tree-pane :deep(.rpt-tree) {
  flex: 1;
  height: auto;
  min-height: 0;
}

.rpt-insight {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
  flex-shrink: 0;
  min-height: 32px;
  padding: var(--kc-space-1) var(--kc-space-3);
  border-top: 1px solid var(--n-border-color);
  background: var(--n-color);
  color: var(--kc-text-3);
  font-size: var(--kc-fs-2xs);
  line-height: 1.5;
}

.rpt-insight__icon {
  flex-shrink: 0;
  color: var(--kc-text-3);
}

.rpt-insight.is-failed .rpt-insight__icon {
  color: var(--autotest-tone-error);
}

.rpt-insight__danger {
  color: var(--autotest-tone-error);
  font-weight: 600;
}

.rpt-insight__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.rpt-detail-pane {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: var(--n-color);
}

.rpt-detail-head {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  flex-shrink: 0;
  padding: var(--kc-space-3) var(--kc-space-4) var(--kc-space-2);
  border-bottom: 1px solid var(--n-border-color);
}

.rpt-crumbs {
  display: flex;
  align-items: center;
  flex: 1;
  min-width: 0;
  min-height: 24px;
}

.rpt-breadcrumb {
  --n-font-size: var(--kc-fs-xs);
  --n-item-text-color: var(--kc-text-3);
  --n-item-text-color-hover: var(--rpt-accent);
  --n-item-text-color-pressed: var(--rpt-accent);
  --n-item-text-color-active: var(--n-text-color);
  --n-item-color-hover: color-mix(in srgb, var(--rpt-accent) 8%, transparent);
  --n-item-color-pressed: color-mix(in srgb, var(--rpt-accent) 14%, transparent);
  --n-separator-color: var(--n-border-color);
  --n-item-border-radius: var(--kc-radius-sm);
}

.rpt-breadcrumb :deep(.n-breadcrumb-item) {
  display: inline-flex;
  align-items: center;
  min-width: 0;
}

.rpt-breadcrumb-item.is-link :deep(.n-breadcrumb-item__link) {
  cursor: pointer;
}

.rpt-breadcrumb :deep(.n-breadcrumb-item__link) {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-1);
  padding: 2px var(--kc-space-1);
  border-radius: var(--kc-radius-sm);
  font-size: var(--kc-fs-xs);
  line-height: 20px;
  transition: background-color var(--kc-dur-base);
}

.rpt-breadcrumb :deep(.n-breadcrumb-item__separator) {
  margin: 0 2px;
  color: var(--n-border-color);
  font-size: var(--kc-fs-xs);
}

.rpt-breadcrumb-item.is-current :deep(.n-breadcrumb-item__link),
.rpt-breadcrumb-item.is-current :deep(.n-breadcrumb-item__link:hover) {
  background: transparent;
  cursor: default;
}

.rpt-crumb {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-1);
  max-width: 240px;
  min-width: 0;
  font-size: var(--kc-fs-xs);
  line-height: 20px;
  color: inherit;
}

.rpt-crumb-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 14px;
  height: 14px;
  opacity: 0.9;
  transition: opacity var(--kc-dur-base);
}

.rpt-crumb-icon :deep(.n-icon) {
  font-size: var(--kc-fs-md);
}

.rpt-breadcrumb :deep(.n-breadcrumb-item__link:hover) .rpt-crumb-icon {
  opacity: 1;
}

.rpt-crumb-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rpt-breadcrumb-item.is-current .rpt-crumb {
  color: var(--n-text-color);
  font-weight: 600;
  cursor: default;
}

.rpt-back-btn {
  display: none;
  margin-right: var(--kc-space-1);
}

.rpt-detail-loading-inline {
  font-size: var(--kc-fs-xs);
  color: var(--kc-text-3);
  flex-shrink: 0;
}

.rpt-tabs-actions {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
  margin-left: var(--kc-space-3);
  padding-left: var(--kc-space-3);
  border-left: 1px solid var(--n-border-color);
  flex-shrink: 0;
}

/* 仅图标按钮：保持 24×24 点击热区，悬浮时露出浅底，禁用时只降低透明度 */
.rpt-tabs-actions .rpt-tab-action :deep(.n-button__content) {
  display: inline-flex;
}

.rpt-tabs-actions .rpt-tab-action {
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: var(--kc-radius-sm);
  color: var(--n-text-color-2);
  transition: background-color var(--kc-dur-base), color var(--kc-dur-base);
}

.rpt-tabs-actions .rpt-tab-action:hover:not(.n-button--disabled) {
  background: color-mix(in srgb, var(--rpt-accent) 10%, transparent);
  color: var(--rpt-accent);
}

.rpt-detail-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: var(--kc-space-1) var(--kc-space-4) var(--kc-space-5);
}

.rpt-detail-scroll :deep(.n-tabs-nav) {
  position: sticky;
  top: 0;
  z-index: var(--kc-z-raised);
  padding-top: var(--kc-space-1);
  background: var(--n-color);
}

.rpt-detail-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--kc-space-2);
  padding: var(--kc-space-6);
  text-align: center;
  color: var(--kc-text-3);
}

.rpt-detail-empty-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--n-color-embedded);
  color: var(--kc-text-3);
}

.rpt-detail-empty-title {
  font-size: var(--kc-fs-lg);
  font-weight: 600;
  color: var(--n-text-color-2);
}

.rpt-detail-empty-hint {
  max-width: 420px;
  font-size: var(--kc-fs-xs);
  line-height: 1.7;
}

.rpt-inline-branch {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--kc-space-2);
}

.rpt-inline-chip {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 var(--kc-space-2);
  border-radius: var(--kc-radius-xs);
  border: 1px solid transparent;
  font-size: var(--kc-fs-2xs);
  font-weight: 600;
}

.rpt-inline-chip.tone-if {
  color: var(--rpt-tone-if);
  background: color-mix(in srgb, var(--rpt-tone-if) 12%, transparent);
  border-color: var(--autotest-tone-success-border);
}

.rpt-inline-chip.tone-elif {
  color: var(--rpt-tone-elif);
  background: color-mix(in srgb, var(--rpt-tone-elif) 12%, transparent);
  border-color: var(--autotest-tone-warning-border);
}

.rpt-inline-chip.tone-else {
  color: var(--rpt-tone-else);
  background: color-mix(in srgb, var(--rpt-tone-else) 12%, transparent);
  border-color: var(--autotest-tone-info-border);
}

.rpt-inline-chip.tone-unknown {
  color: var(--rpt-tone-unknown);
  background: color-mix(in srgb, var(--rpt-tone-unknown) 10%, transparent);
  border-color: var(--autotest-tone-unknown-border);
}

.rpt-inline-desc {
  font-size: var(--kc-fs-xs);
  font-weight: 400;
  color: var(--kc-text-3);
}

.rpt-round-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  max-height: 300px;
  overflow: auto;
  padding-right: var(--kc-space-1);
}

.rpt-round-hint {
  padding: 0 2px var(--kc-space-1);
  font-size: var(--kc-fs-xs);
  color: var(--kc-text-3);
}

.rpt-round-item {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  width: 100%;
  padding: var(--kc-space-1) var(--kc-space-2);
  border: none;
  border-radius: var(--kc-radius-sm);
  background: color-mix(in srgb, var(--rpt-accent) 8%, var(--n-color));
  color: var(--n-text-color);
  font-size: var(--kc-fs-xs);
  text-align: left;
  cursor: pointer;
}

.rpt-round-item:hover {
  background: color-mix(in srgb, var(--rpt-accent) 14%, var(--n-color));
}

.rpt-round-item.is-failed {
  background: color-mix(in srgb, var(--autotest-tone-error) 8%, var(--n-color));
}

.rpt-round-no {
  min-width: 66px;
  font-weight: 600;
}

.rpt-round-state {
  font-size: var(--kc-fs-2xs);
  font-weight: 600;
}

.rpt-round-state.is-success {
  color: var(--autotest-tone-success);
}

.rpt-round-state.is-failed {
  color: var(--autotest-tone-error);
}

.rpt-round-meta {
  color: var(--kc-text-3);
}

.rpt-round-arrow {
  flex-shrink: 0;
  margin-left: auto;
  color: var(--kc-text-3);
}

.rpt-round-empty {
  padding: var(--kc-space-3) var(--kc-space-1);
  font-size: var(--kc-fs-xs);
  color: var(--kc-text-3);
}

.rpt-branch-hero {
  display: flex;
  align-items: flex-start;
  gap: var(--kc-space-3);
  padding: var(--kc-space-3) var(--kc-space-3);
  border: 1px solid var(--n-border-color);
  border-left: 3px solid var(--n-text-color-3);
  border-radius: var(--kc-radius-sm);
  background: var(--n-color-embedded);
}

.rpt-branch-hero.tone-if {
  border-left-color: var(--rpt-tone-if);
  background: color-mix(in srgb, var(--rpt-tone-if) 7%, var(--n-color));
}

.rpt-branch-hero.tone-elif {
  border-left-color: var(--rpt-tone-elif);
  background: color-mix(in srgb, var(--rpt-tone-elif) 7%, var(--n-color));
}

.rpt-branch-hero.tone-else {
  border-left-color: var(--rpt-tone-else);
  background: color-mix(in srgb, var(--rpt-tone-else) 7%, var(--n-color));
}

.rpt-branch-hero.tone-unknown {
  border-left-color: var(--rpt-tone-unknown);
}

.rpt-branch-hero-chip {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 var(--kc-space-2);
  border-radius: var(--kc-radius-sm);
  border: 1px solid var(--autotest-tone-unknown-border);
  background: color-mix(in srgb, var(--autotest-tone-unknown) 12%, transparent);
  color: var(--autotest-tone-unknown);
  font-size: var(--kc-fs-2xs);
  font-weight: 700;
  letter-spacing: 0.3px;
}

.rpt-branch-hero.tone-if .rpt-branch-hero-chip {
  color: var(--autotest-tone-success);
  background: color-mix(in srgb, var(--autotest-tone-success) 12%, transparent);
  border-color: var(--autotest-tone-success-border);
}

.rpt-branch-hero.tone-elif .rpt-branch-hero-chip {
  color: var(--autotest-tone-warning);
  background: color-mix(in srgb, var(--autotest-tone-warning) 12%, transparent);
  border-color: var(--autotest-tone-warning-border);
}

.rpt-branch-hero.tone-else .rpt-branch-hero-chip {
  color: var(--autotest-tone-info);
  background: color-mix(in srgb, var(--autotest-tone-info) 12%, transparent);
  border-color: var(--autotest-tone-info-border);
}

.rpt-branch-hero-body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-1);
}

.rpt-branch-hero-desc {
  font-size: var(--kc-fs-sm);
  font-weight: 600;
  word-break: break-word;
}

.rpt-branch-hero-cond {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--kc-space-2);
  font-size: var(--kc-fs-xs);
  color: var(--kc-text-3);
}

.rpt-branch-hero-cond-label {
  flex-shrink: 0;
}

.rpt-branch-hero-cond code {
  padding: 1px var(--kc-space-1);
  border: 1px solid var(--n-border-color);
  border-radius: var(--kc-radius-xs);
  background: var(--n-color);
  color: var(--n-text-color);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: var(--kc-fs-xs);
}

.step-info-grid {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
}
.step-info-row {
  display: grid;
  grid-template-columns: 120px 1fr;
  gap: var(--kc-space-4);
  align-items: center;
}
.step-info-label {
  font-size: var(--kc-fs-md);
  font-weight: bold;
  color: var(--n-text-color-2);
  flex-shrink: 0;
}
.step-info-value {
  flex: 1;
  font-size: var(--kc-fs-md);
  font-weight: 500;
  word-break: break-all;
}

/* 普通日志 pre.log-item 与错误日志 .autotest-error-log-pre 样式均由全局 autotest-theme.scss 提供，与 http_controller 执行日志一致；
   错误日志字体使用语义 danger 色（随语义色板深浅色切换） */
.autotest-error-log-pre {
  color: var(--autotest-tone-error);
}

@media (max-width: 1180px) {
  .rpt-tree-pane {
    width: 42%;
    min-width: 360px;
  }
}

@media (max-width: 900px) {
  .rpt-tree-pane {
    width: 100%;
    min-width: 0;
    max-width: none;
    border-right: none;
  }

  .rpt-detail-pane {
    display: none;
  }

  .rpt-workbench.has-selection.is-mobile-detail .rpt-detail-pane {
    position: absolute;
    inset: 0;
    z-index: var(--kc-z-panel-top);
    display: flex;
    background: var(--n-color);
  }

  .rpt-back-btn {
    display: inline-flex;
  }

  .rpt-tabs-actions {
    margin-left: var(--kc-space-1);
    padding-left: var(--kc-space-1);
    gap: 0;
  }

}
</style>
