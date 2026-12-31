<!--
  ScriptSelectDrawer — 脚本选择抽屉（纯 UI 壳）

  业务逻辑在父组件 index.vue：
  - 引用模式（quote_public_script / quote_public_api）：新增时多选 selectedForQuote，底部「确定引用」→ confirmQuoteSelection；
    「重新选择」替换时保持单选，表格列 onSelect → onSelectPublicScript
  - copy 模式：多选 selectedForCopy，底部「确定复制」→ confirmCopySteps

  父组件传入 columns、getData（getScriptListForDrawer），本组件只负责展示与查询。
-->
<template>
  <n-drawer
      v-model:show="showModel"
      :width="'min(1200px, 95vw)'"
      placement="right"
      :trap-focus="false"
      block-scroll
  >
    <n-drawer-content :title="drawerTitle" closable :native-scrollbar="false">
      <CrudTable
          ref="tableRef"
          v-model:query-items="queryItemsModel"
          :is-pagination="true"
          :columns="columns"
          :get-data="getData"
          :auto-load="false"
          :row-key="'case_id'"
      >
        <template #queryBar>
          <QueryBarItem v-if="scriptDrawerMode === 'copy'" label="用例类型：">
            <n-select
                v-model:value="queryItemsModel.case_type"
                :options="caseTypeOptionsForCopy"
                placeholder="全部"
                clearable
                @update:value="tableRef?.handleSearch?.()"
            />
          </QueryBarItem>
          <QueryBarItem label="用例名称：">
            <n-input
                v-model:value="queryItemsModel.case_name"
                clearable
                placeholder="请输入用例名称"
                @keypress.enter="tableRef?.handleSearch?.()"
            />
          </QueryBarItem>
          <QueryBarItem label="创建人员：">
            <n-input
                v-model:value="queryItemsModel.created_user"
                clearable
                placeholder="请输入创建人员"
                @keypress.enter="tableRef?.handleSearch?.()"
            />
          </QueryBarItem>
        </template>
      </CrudTable>
      <template #footer>
        <div v-if="scriptDrawerMode === 'copy'" class="script-drawer-footer">
          <span>已选 {{ selectedForCopy.length }} 个脚本</span>
          <n-button type="primary" :disabled="selectedForCopy.length === 0 || confirmLoading" :loading="confirmLoading" @click="emit('confirm-copy')">
            确定复制
          </n-button>
        </div>
        <div v-else-if="quoteMultiSelect" class="script-drawer-footer">
          <span>已选 {{ selectedForQuote.length }} 个公共用例</span>
          <n-button type="primary" :disabled="selectedForQuote.length === 0 || confirmLoading" :loading="confirmLoading" @click="emit('confirm-quote')">
            确定引用
          </n-button>
        </div>
      </template>
    </n-drawer-content>
  </n-drawer>
</template>

<script setup>
/**
 * Props（均由 index.vue 传入）：
 * - scriptDrawerMode: 'quote_public_script' | 'quote_public_api' | 'copy'
 * - columns: 表格列（含行点击选脚本逻辑）
 * - getData: 拉取用例列表，一般为 getScriptListForDrawer
 * - caseTypeOptionsForCopy / selectedForCopy: 仅 copy 模式使用
 * - selectedForQuote / quoteMultiSelect: 引用新增模式多选使用（替换单选时 quoteMultiSelect 为 false）
 *
 * v-model:show / v-model:queryItems — 与父双向绑定
 *
 * defineExpose.handleSearch — 抽屉打开时父组件 nextTick 后刷新表格
 */
import { computed, ref } from 'vue'
import { NButton, NDrawer, NDrawerContent, NInput, NSelect } from 'naive-ui'
import CrudTable from '@/components/table/CrudTable.vue'
import QueryBarItem from '@/components/query-bar/QueryBarItem.vue'

const props = defineProps({
  scriptDrawerMode: { type: String, default: 'quote_public_script' },
  columns: { type: Array, required: true },
  getData: { type: Function, required: true },
  caseTypeOptionsForCopy: { type: Array, default: () => [] },
  selectedForCopy: { type: Array, default: () => [] },
  selectedForQuote: { type: Array, default: () => [] },
  quoteMultiSelect: { type: Boolean, default: false },
  confirmLoading: { type: Boolean, default: false },
})

const emit = defineEmits(['confirm-copy', 'confirm-quote'])

/** 抽屉标题：按引用类型区分公共脚本/公共接口 */
const drawerTitle = computed(() => {
  if (props.scriptDrawerMode === 'copy') return '选择复制脚本'
  if (props.scriptDrawerMode === 'quote_public_api') return '选择公共接口'
  return '选择公共脚本'
})

const showModel = defineModel('show', { type: Boolean, default: false })
const queryItemsModel = defineModel('queryItems', { type: Object, required: true })

const tableRef = ref(null)

defineExpose({
  handleSearch: () => tableRef.value?.handleSearch?.(),
})
</script>

<style scoped>

.script-drawer-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--kc-space-3) 0;
  margin-top: var(--kc-space-3);
  border-top: 1px solid var(--n-border-color);
}



</style>
