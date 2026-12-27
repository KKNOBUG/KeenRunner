<template>
  <div class="json-merge-panel">
    <NCard>
      <template #header>
        <strong>多 JSON 合并</strong>
      </template>
      <template #header-extra>
        <span class="panel-meta">本地解析，保留大整数精度</span>
      </template>

      <div class="merge-settings">
        <label class="strategy-field">
          <span class="strategy-label">对象策略</span>
          <NSelect v-model:value="objectStrategy" :options="objectStrategyOptions" />
        </label>
        <label class="strategy-field">
          <span class="strategy-label">数组策略</span>
          <NSelect
            v-model:value="arrayStrategy"
            :options="arrayStrategyOptions"
            :disabled="objectStrategy !== 'deep'"
          />
        </label>
      </div>

      <NAlert type="info" :show-icon="false" class="strategy-alert">
        空输入会被忽略，至少需要两个非空 JSON。深度合并会递归处理同名对象，数组策略仅在深度合并时生效；不同数据类型冲突时保留后者。
      </NAlert>

      <div class="input-list">
        <section
          v-for="(_, index) in jsonInputs"
          :key="index"
          class="input-item kc-card kc-card--subtle"
        >
          <div class="input-heading">
            <strong>JSON {{ index + 1 }}</strong>
            <NButton
              size="small"
              tertiary
              type="error"
              :disabled="jsonInputs.length <= 1"
              @click="handleRemoveInput(index)"
            >
              删除
            </NButton>
          </div>
          <NInput
            v-model:value="jsonInputs[index]"
            type="textarea"
            :autosize="{ minRows: 6, maxRows: 14 }"
            :placeholder="`请输入第 ${index + 1} 个 JSON`"
            class="json-input"
          />
        </section>
      </div>

      <NAlert v-if="errorMessage" type="warning" title="无法合并" class="error-alert">
        {{ errorMessage }}
      </NAlert>

      <div class="form-actions">
        <NButton secondary class="add-button" @click="handleAddInput">新增 JSON</NButton>
        <NButton @click="handleFillExample">示例填充</NButton>
        <NButton @click="handleClear">清空</NButton>
        <NButton type="primary" @click="handleMerge">合并</NButton>
      </div>
    </NCard>

    <NCard class="result-card">
      <template #header>
        <strong>合并结果</strong>
      </template>
      <template #header-extra>
        <NButton
          size="small"
          secondary
          type="primary"
          :disabled="!resultText"
          @click="handleCopy"
        >
          复制结果
        </NButton>
      </template>

      <div v-if="resultText" class="result-editor">
        <MonacoEditor
          :value="resultText"
          lang="json"
          :read-only="true"
          :options="editorOptions"
        />
      </div>
      <NEmpty
        v-else
        description="至少填写两个非空 JSON，点击“合并”后在这里查看结果"
        class="result-empty"
      />
    </NCard>
  </div>
</template>

<script setup>
import {
  NAlert,
  NButton,
  NCard,
  NEmpty,
  NInput,
  NSelect,
} from 'naive-ui'
import MonacoEditor from '@/components/monaco/index.vue'
import useJsonMerge, {
  ARRAY_STRATEGY_OPTIONS,
  OBJECT_STRATEGY_OPTIONS,
} from '@/composables/useJsonMerge'
import { copyTextToClipboard } from '@/utils/common/common'

defineOptions({ name: 'JsonMergePanel' })

const objectStrategyOptions = OBJECT_STRATEGY_OPTIONS
const arrayStrategyOptions = ARRAY_STRATEGY_OPTIONS
const editorOptions = {
  automaticLayout: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: 'on',
}

const {
  jsonInputs,
  objectStrategy,
  arrayStrategy,
  resultText,
  errorMessage,
  handleAddInput,
  handleRemoveInput,
  handleMerge,
  handleFillExample,
  handleClear,
} = useJsonMerge()

const handleCopy = () => copyTextToClipboard(resultText.value, '复制成功')
</script>

<style lang="scss" scoped>
.json-merge-panel {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
}

.panel-meta,
.strategy-label {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.merge-settings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-4);
}

.strategy-field {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-2);
  min-width: 0;
}

.strategy-label {
  color: var(--kc-text-2);
  font-weight: var(--kc-fw-medium);
}

.strategy-alert {
  margin-top: var(--kc-space-4);
}

.input-list {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
  margin-top: var(--kc-space-4);
}

.input-item {
  padding: var(--kc-space-4);
}

.input-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-3);
  margin-bottom: var(--kc-space-3);
  color: var(--kc-text-2);
  font-size: var(--kc-fs-sm);
}

.json-input :deep(textarea) {
  font-family: var(--kc-font-mono, monospace);
  word-break: break-all;
}

.error-alert {
  margin-top: var(--kc-space-4);
}

.form-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: var(--kc-space-3);
  margin-top: var(--kc-space-4);
}

.add-button {
  margin-right: auto;
}

.result-editor {
  height: 400px;
  overflow: hidden;
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
}

.result-empty {
  padding: var(--kc-space-6) 0;
}

@media (max-width: 666px) {
  .panel-meta {
    display: none;
  }

  .merge-settings {
    grid-template-columns: minmax(0, 1fr);
  }

  .input-item {
    padding: var(--kc-space-3);
  }

  .add-button {
    margin-right: 0;
  }

  .result-editor {
    height: 320px;
  }
}
</style>
