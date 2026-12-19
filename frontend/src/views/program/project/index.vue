<script setup>
import { renderToneTag } from '@/utils/common/toneTag'
import { computed, h, onMounted, ref, resolveDirective, withDirectives } from 'vue'
import {
  NButton,
  NDynamicTags,
  NForm,
  NFormItem,
  NGi,
  NGrid,
  NInput,
  NPopconfirm,
  NSelect,
  NText,
} from 'naive-ui'

import CommonPage from '@/components/page/CommonPage.vue'
import QueryBarItem from '@/components/query-bar/QueryBarItem.vue'
import CrudModal from '@/components/table/CrudModal.vue'
import CrudTable from '@/components/table/CrudTable.vue'

import { apiPermissionKey, renderIcon } from '@/utils'
import { useApiPermission, useBatchDeleteGuard, useCRUD } from '@/composables'
import { useUserStore } from '@/store'
import api from '@/api'

defineOptions({ name: '项目管理' })

const $table = ref(null)
const userStore = useUserStore()
const { pickDeletableIds } = useBatchDeleteGuard()
const { hasApiPermission } = useApiPermission()
/** 与 CrudTable 分页同步，用于「序号」列跨页连续编号 */
const listPaginationMeta = ref({ page: 1, page_size: 10 })
function onListPaginationMeta(meta) {
  listPaginationMeta.value = meta
}

const checkedRowKeys = ref([])
const queryItems = ref({
  project_name: '',
  project_state: null,
  project_phase: null,
  project_dev_owners: '',
  project_test_owners: '',
})
const vPermission = resolveDirective('permission')

/** 常用状态预设 + 历史值聚合，减少自由文本分裂 */
const STATE_PRESETS = ['规划中', '开发中', '测试中', '已上线', '维护中', '已下线']
const PHASE_PRESETS = ['需求', '设计', '开发', '联调', '测试', '验收', '上线', '运维']
const stateOptions = ref(STATE_PRESETS.map((v) => ({ label: v, value: v })))
const phaseOptions = ref(PHASE_PRESETS.map((v) => ({ label: v, value: v })))
const envOptions = ref([])

const {
  modalVisible,
  modalAction,
  modalTitle,
  modalLoading,
  handleAdd,
  handleDelete,
  handleEdit,
  handleSave,
  modalForm,
  modalFormRef,
} = useCRUD({
  name: '应用',
  initForm: {
    project_name: '',
    project_code: '',
    project_desc: '',
    project_state: null,
    project_phase: null,
    project_dev_owners: [],
    project_developers: [],
    project_test_owners: [],
    project_testers: [],
    project_current_month_env: null,
  },
  doCreate: (form) => {
    const payload = {
      project_name: String(form.project_name ?? '').trim(),
      project_desc: trimOrUndef(form.project_desc),
      project_state: trimOrUndef(form.project_state),
      project_phase: trimOrUndef(form.project_phase),
      project_dev_owners: toOwnerList(form.project_dev_owners) ?? [],
      project_developers: toOwnerList(form.project_developers) ?? [],
      project_test_owners: toOwnerList(form.project_test_owners) ?? [],
      project_testers: toOwnerList(form.project_testers) ?? [],
      project_current_month_env: trimOrUndef(form.project_current_month_env),
    }
    return api.createProject(payload)
  },
  doDelete: (params) => api.deleteProject(params),
  doUpdate: (form) => {
    // 可清空字段必须传当前值（含 '' / []），否则后端 exclude_unset 会忽略未传字段
    const payload = {
      project_id: form.project_id,
      project_code: form.project_code ?? undefined,
      project_name: String(form.project_name ?? '').trim(),
      project_desc: form.project_desc ?? '',
      project_state: form.project_state ?? '',
      project_phase: form.project_phase ?? '',
      project_dev_owners: toOwnerList(form.project_dev_owners) ?? [],
      project_developers: toOwnerList(form.project_developers) ?? [],
      project_test_owners: toOwnerList(form.project_test_owners) ?? [],
      project_testers: toOwnerList(form.project_testers) ?? [],
      project_current_month_env: form.project_current_month_env ?? '',
    }
    return api.updateProject(payload)
  },
  refresh: () => {
    $table.value?.handleSearch()
    refreshMetaOptions()
  },
})

function trimOrUndef(v) {
  const s = String(v ?? '').trim()
  return s || undefined
}

/** 将人员字段转为后端 List[str]；支持数组或逗号分隔字符串 */
function toOwnerList(v) {
  if (v == null || v === '') return undefined
  if (Array.isArray(v)) {
    const list = v.map((s) => String(s).trim()).filter(Boolean)
    return list.length ? list : undefined
  }
  const list = String(v)
      .replace(/，/g, ',')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  return list.length ? list : undefined
}

function normalizePeople(v) {
  if (Array.isArray(v)) return v.map((s) => String(s).trim()).filter(Boolean)
  if (v == null || v === '') return []
  return String(v)
      .replace(/，/g, ',')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
}

function formatPeople(v) {
  const list = normalizePeople(v)
  return list.length ? list.join(', ') : '-'
}

/**
 * 应用状态 → 语义色调：
 * 规划中=灰；开发中/测试中=蓝；已上线=绿；维护中/已下线=红。
 * 注意先判「已上线」再判「上线」类词，避免被更宽的关键词抢先命中。
 */
const PROJECT_STATE_TONE = {
  规划中: 'unknown',
  开发中: 'info',
  测试中: 'info',
  已上线: 'success',
  维护中: 'error',
  已下线: 'error',
}

function stateTone(state) {
  const s = String(state ?? '').trim()
  if (!s) return 'unknown'
  if (PROJECT_STATE_TONE[s]) return PROJECT_STATE_TONE[s]
  // 兜底：未登记的新状态按关键词归类，避免出现无样式标签
  if (s.includes('上线')) return 'success'
  if (s.includes('开发') || s.includes('测试')) return 'info'
  if (s.includes('下线') || s.includes('维护')) return 'error'
  return 'unknown'
}

function customHandleEdit(row) {
  handleEdit({
    ...row,
    project_state: row.project_state || null,
    project_phase: row.project_phase || null,
    project_dev_owners: normalizePeople(row.project_dev_owners),
    project_developers: normalizePeople(row.project_developers),
    project_test_owners: normalizePeople(row.project_test_owners),
    project_testers: normalizePeople(row.project_testers),
    project_current_month_env: row.project_current_month_env || null,
  })
}

/** QueryBar：左搜索+右更多（分裂按钮）；无接口权限的入口不下发 */
const queryBarProps = {
  addReset: true,
  addSearch: true,
  addCreate: hasApiPermission('post', '/autotest/project/create'),
  addDelete: hasApiPermission('post', '/autotest/project/delete'),
  actionMode: 'split',
}

async function handleBatchDelete() {
  const ids = checkedRowKeys.value || []
  if (!ids.length) {
    window.$message?.warning?.('请先勾选要删除的应用')
    return
  }
  // 先剔除不在可删范围的应用，避免整批请求被后端删除权限整体拒绝
  const deletableIds = pickDeletableIds({
    ids,
    rows: $table.value?.tableData || [],
    keyField: 'project_id',
    label: '应用',
  })
  if (!deletableIds.length) {
    window.$message?.warning?.('选中的应用均不在可删范围，无法删除')
    return
  }
  await $dialog.confirm({
    title: '提示',
    type: 'warning',
    content: `确定删除选中的 ${deletableIds.length} 条应用吗？`,
    async confirm() {
      await api.deleteProjectBatch({ project_ids: deletableIds })
      window.$message?.success?.('删除成功')
      checkedRowKeys.value = []
      $table.value?.handleSearch?.()
      refreshMetaOptions()
    },
  })
}

function buildSearchBody(overrides = {}) {
  const q = queryItems.value
  return {
    state: 0,
    ...overrides,
    project_name: (overrides.project_name ?? q.project_name) || undefined,
    project_state: (overrides.project_state ?? q.project_state) || undefined,
    project_phase: (overrides.project_phase ?? q.project_phase) || undefined,
    project_dev_owners: toOwnerList(overrides.project_dev_owners ?? q.project_dev_owners),
    project_test_owners: toOwnerList(overrides.project_test_owners ?? q.project_test_owners),
  }
}

/** 从现有应用聚合状态/阶段选项，供查询与表单复用 */
async function refreshMetaOptions() {
  try {
    const res = await api.getProjectList({ page: 1, page_size: 9999, state: 0 })
    const rows = res?.data || []
    const states = new Set(STATE_PRESETS)
    const phases = new Set(PHASE_PRESETS)
    for (const row of rows) {
      const st = String(row.project_state ?? '').trim()
      const ph = String(row.project_phase ?? '').trim()
      if (st) states.add(st)
      if (ph) phases.add(ph)
    }
    stateOptions.value = [...states].map((v) => ({ label: v, value: v }))
    phaseOptions.value = [...phases]
        .sort((a, b) => a.localeCompare(b, 'zh-CN'))
        .map((v) => ({ label: v, value: v }))
  } catch (_) {
    /* 保留预设 */
  }
}

async function loadEnvOptions() {
  // 下拉只做候选项；无环境名称读取权限时保留手工输入能力，不触发必然 403 的请求
  if (!hasApiPermission('get', '/autotest/env/get_names')) {
    envOptions.value = []
    return
  }
  try {
    // 环境名称去重由后端按可见范围返回，无需拉取全量环境绑定行
    const res = await api.getApiEnvNames()
    const names = (res?.data ?? [])
        .map((name) => String(name ?? '').trim())
        .filter(Boolean)
    envOptions.value = [...new Set(names)]
        .sort((a, b) => a.localeCompare(b, 'zh-CN'))
        .map((name) => ({ label: name, value: name }))
  } catch (_) {
    envOptions.value = []
  }
}

onMounted(() => {
  refreshMetaOptions()
  loadEnvOptions()
})

const columns = computed(() => {
  const { page, page_size } = listPaginationMeta.value
  const seqBase = (page - 1) * page_size
  return [
    { type: 'selection', fixed: 'left', width: 48 },
    {
      title: '序号',
      key: '__seq',
      width: 50,
      align: 'center',
      render(_row, rowIndex) {
        return seqBase + rowIndex + 1
      },
    },
    {
      title: '应用名称',
      key: 'project_name',
      minWidth: 150,
      align: 'center',
      ellipsis: { tooltip: true },
      render(row) {
        const name = row.project_name || ''
        // 名称链接是编辑入口，无编辑接口权限时降级为纯文本
        if (!hasApiPermission('post', '/autotest/project/update')) {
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
                customHandleEdit(row)
              },
            },
            name
        )
      },
    },
    {
      title: '应用状态',
      key: 'project_state',
      width: 100,
      align: 'center',
      render(row) {
        const s = String(row.project_state ?? '').trim()
        if (!s) return h(NText, { depth: 3 }, { default: () => '-' })
        return renderToneTag(h, stateTone(s), s)
      },
    },
    {
      title: '应用阶段',
      key: 'project_phase',
      width: 100,
      align: 'center',
      ellipsis: { tooltip: true },
      render(row) {
        const p = String(row.project_phase ?? '').trim()
        return p || h(NText, { depth: 3 }, { default: () => '-' })
      },
    },
    {
      title: '开发负责人',
      key: 'project_dev_owners',
      minWidth: 100,
      align: 'center',
      ellipsis: { tooltip: true },
      render(row) {
        return formatPeople(row.project_dev_owners)
      },
    },
    {
      title: '开发人员',
      key: 'project_developers',
      minWidth: 200,
      align: 'center',
      ellipsis: { tooltip: true },
      render(row) {
        return formatPeople(row.project_developers)
      },
    },
    {
      title: '测试负责人',
      key: 'project_test_owners',
      minWidth: 100,
      align: 'center',
      ellipsis: { tooltip: true },
      render(row) {
        return formatPeople(row.project_test_owners)
      },
    },
    {
      title: '测试人员',
      key: 'project_testers',
      minWidth: 200,
      align: 'center',
      ellipsis: { tooltip: true },
      render(row) {
        return formatPeople(row.project_testers)
      },
    },
    {
      title: '应用描述',
      key: 'project_desc',
      minWidth: 200,
      align: 'center',
      ellipsis: { tooltip: true },
      render(row) {
        const d = String(row.project_desc ?? '').trim()
        return d || h(NText, { depth: 3 }, { default: () => '-' })
      },
    },
    {
      title: '应用代码',
      key: 'project_code',
      width: 400,
      align: 'center',
      ellipsis: { tooltip: true }
    },
    {
      title: '操作',
      key: 'actions',
      width: 80,
      align: 'center',
      fixed: 'right',
      render(row) {
        // 编辑全员可用；删除按后端行级 can_delete（含角色删除范围），再叠加接口权限指令
        const deletable = userStore.canDeleteData(row.created_user, row.can_delete)
        return [
          withDirectives(
              h(
                  NButton,
                  {
                    size: 'tiny',
                    quaternary: true,
                    type: 'info',
                    onClick: () => customHandleEdit(row),
                  },
                  {
                    default: () => '编辑',
                    icon: renderIcon('material-symbols:edit-outline', { size: 16 }),
                  }
              ),
              [[vPermission, apiPermissionKey('post', '/autotest/project/update')]]
          ),
          deletable
              ? h(
                  NPopconfirm,
                  {
                    onPositiveClick: () => handleDelete({ project_id: row.project_id }, false),
                    onNegativeClick: () => {},
                  },
                  {
                    trigger: () =>
                        withDirectives(
                            h(
                                NButton,
                                {
                                  size: 'tiny',
                                  quaternary: true,
                                  type: 'error',
                                },
                                {
                                  default: () => '删除',
                                  icon: renderIcon('material-symbols:delete-outline', { size: 16 }),
                                }
                            ),
                            [[vPermission, apiPermissionKey('delete', '/autotest/project/delete')]]
                        ),
                    default: () => h('div', {}, '确定删除该应用吗？'),
                  }
              )
              : null,
        ].filter(Boolean)
      },
    },
  ]
})
</script>

<template>
  <CommonPage show-footer title="应用列表">
    <CrudTable
        ref="$table"
        v-model:query-items="queryItems"
        v-model:checked-row-keys="checkedRowKeys"
        :query-bar-props="queryBarProps"
        :is-pagination="true"
        :remote="true"
        :scroll-x="2300"
        :columns="columns"
        :get-data="(params) => api.getProjectList(buildSearchBody(params))"
        :single-line="true"
        row-key="project_id"
        @query-bar-create="handleAdd"
        @query-bar-delete="handleBatchDelete"
        @pagination-meta="onListPaginationMeta"
    >
      <template #queryBar>
        <QueryBarItem label="应用名称：">
          <NInput
              v-model:value="queryItems.project_name"
              clearable
              placeholder="请输入应用名称"
              style="width: 160px"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem label="应用状态：">
          <NSelect
              v-model:value="queryItems.project_state"
              :options="stateOptions"
              clearable
              filterable
              tag
              placeholder="请选择应用状态"
              style="width: 140px"
              @update:value="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem label="应用阶段：">
          <NSelect
              v-model:value="queryItems.project_phase"
              :options="phaseOptions"
              clearable
              filterable
              tag
              placeholder="请选择应用阶段"
              style="width: 140px"
              @update:value="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem label="开发负责人：" :label-width="90">
          <NInput
              v-model:value="queryItems.project_dev_owners"
              clearable
              placeholder="请输入开发负责人"
              style="width: 160px"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
        <QueryBarItem label="测试负责人：" :label-width="90">
          <NInput
              v-model:value="queryItems.project_test_owners"
              clearable
              placeholder="请输入测试负责人"
              style="width: 160px"
              @keypress.enter="$table?.handleSearch()"
          />
        </QueryBarItem>
      </template>
    </CrudTable>

    <CrudModal
      v-model:visible="modalVisible"
      :title="modalTitle"
      :loading="modalLoading"
      width="720px"
      @save="handleSave"
    >
      <!--
        表单基线（全站表单规范参考实现）：
        1. 弹窗内一律「上下结构」（label 在控件上方）——中文标签 2~6 字，上下结构不需要 label-width，
           也就没有「标签宽度不统一导致控件起点错位」的问题；
        2. 必填星号用 right-hanging 悬挂在标签区右端，标签文本左对齐不受星号影响；
        3. 按语义分组（基本信息 / 描述 / 成员），组内两列并排，组间用极淡分隔标题；
        4. 只读元信息（应用代码）不进表单，放在标题下的副标题行，避免占用首屏黄金位置。
      -->
      <div class="form-meta" v-if="modalAction === 'edit' && modalForm.project_code">
        应用代码 · <span class="form-meta__code">{{ modalForm.project_code }}</span>
      </div>
      <NForm
          ref="modalFormRef"
          label-placement="top"
          require-mark-placement="right-hanging"
          :model="modalForm"
          :disabled="modalAction === 'view'"
      >
        <div class="form-section-title">基本信息</div>
        <NFormItem
            label="应用名称"
            path="project_name"
            :rule="{ required: true, message: '请输入应用名称', trigger: ['input', 'blur'] }"
        >
          <NInput
              v-model:value="modalForm.project_name"
              maxlength="128"
              show-count
              clearable
              placeholder="请输入应用名称"
          />
        </NFormItem>
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="应用状态" path="project_state">
              <NSelect
                  v-model:value="modalForm.project_state"
                  :options="stateOptions"
                  clearable
                  filterable
                  tag
                  placeholder="请选择应用状态"
              />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="应用阶段" path="project_phase">
              <NSelect
                  v-model:value="modalForm.project_phase"
                  :options="phaseOptions"
                  clearable
                  filterable
                  tag
                  placeholder="请选择应用阶段"
              />
            </NFormItem>
          </NGi>
        </NGrid>
        <NFormItem label="当前月版环境" path="project_current_month_env">
          <NSelect
              v-model:value="modalForm.project_current_month_env"
              :options="envOptions"
              clearable
              filterable
              tag
              placeholder="请选择环境名称"
          />
        </NFormItem>

        <NFormItem label="应用描述" path="project_desc">
          <NInput
              v-model:value="modalForm.project_desc"
              type="textarea"
              maxlength="2048"
              show-count
              :autosize="{ minRows: 2, maxRows: 8 }"
              placeholder="补充业务背景、验收口径等，便于协作方理解"
          />
        </NFormItem>

        <div class="form-section-title">成员</div>
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="开发负责人" path="project_dev_owners">
              <NDynamicTags v-model:value="modalForm.project_dev_owners" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="开发人员" path="project_developers">
              <NDynamicTags v-model:value="modalForm.project_developers" />
            </NFormItem>
          </NGi>
        </NGrid>
        <NGrid :cols="2" :x-gap="16">
          <NGi>
            <NFormItem label="测试负责人" path="project_test_owners">
              <NDynamicTags v-model:value="modalForm.project_test_owners" />
            </NFormItem>
          </NGi>
          <NGi>
            <NFormItem label="测试人员" path="project_testers">
              <NDynamicTags v-model:value="modalForm.project_testers" />
            </NFormItem>
          </NGi>
        </NGrid>
      </NForm>
    </CrudModal>
  </CommonPage>
</template>

<style scoped>
/* 只读元信息：应用代码等系统生成值，放副标题行而不是表单里 */
.form-meta {
  margin-bottom: 16px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--n-text-color-3, #909399);
}

.form-meta__code {
  font-family: var(--n-font-family-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
  /* 系统生成的 32 位编码不换行，超出省略，避免占满首屏一行 */
  display: inline-block;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}

/* 分组标题：比正文重、比标题轻，只用一条 1px 底线，避免弹窗里出现多条分割线 */
.form-section-title {
  margin: 4px 0 12px;
  padding-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--n-text-color-1, #1f2225);
  border-bottom: 1px solid var(--n-border-color, #efeff5);
}

.form-section-title:not(:first-child) {
  margin-top: 20px;
}

/* 上下结构下表单项间距收紧一点，避免 10 个字段把弹窗撑到屏幕外 */
:deep(.n-form-item) {
  margin-bottom: 4px;
}
</style>
