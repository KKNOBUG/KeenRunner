<!--
  StepSourceJsonPanel — 用例编辑「源数据模式」：编辑 update_or_create_tree 同构 JSON
-->
<template>
  <n-card size="small" :bordered="false" class="step-source-json-card">
    <template #header>
      <div class="source-json-header">
        <span class="source-json-title">源数据（case + steps）</span>
        <n-space :size="8">
          <n-button size="small" @click="emit('reset')">重置</n-button>
          <n-button type="primary" size="small" :loading="applyLoading" @click="emit('apply')">
            应用JSON数据
          </n-button>
        </n-space>
      </div>
    </template>
    <div class="source-json-editor-wrap">
      <MonacoEditor
          :value="modelValue"
          lang="json"
          theme="vs"
          :read-only="false"
          :options="editorOptions"
          @update:value="(v) => emit('update:modelValue', v)"
      />
    </div>
  </n-card>
</template>

<script setup>
import { NButton, NCard, NSpace } from 'naive-ui'
import MonacoEditor from '@/components/monaco/index.vue'

defineProps({
  modelValue: { type: String, default: '' },
  applyLoading: { type: Boolean, default: false },
})

const emit = defineEmits(['update:modelValue', 'reset', 'apply'])

const editorOptions = {
  automaticLayout: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: 'on',
  fontSize: 13,
  tabSize: 2,
  formatOnPaste: true,
}
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.step-source-json-card {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.step-source-json-card :deep(.n-card__content) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding-top: var(--kc-space-2);
}

.source-json-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-3);
  width: 100%;
}

.source-json-title {
  font-size: var(--kc-fs-sm);
  font-weight: 500;
}

.source-json-editor-wrap {
  flex: 1;
  min-height: 480px;
  height: calc(100vh - 280px);
  border: 1px solid var(--n-border-color);
  border-radius: var(--kc-radius-xs);
  overflow: hidden;
}

.source-json-editor-wrap :deep(.monaco-editor) {
  /* !important：覆盖 Naive/第三方组件的内联样式，普通特异性压不住 */
  /* !important：Monaco 会在容器上写内联 height */
  height: 100% !important;
  min-height: 480px;
}
</style>
