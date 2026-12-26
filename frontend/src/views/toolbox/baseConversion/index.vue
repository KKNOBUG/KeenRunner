<template>
  <AppPage>
    <div class="base-conversion-page">
      <n-card>
        <template #header>
          <strong>进制配置</strong>
        </template>
        <template #header-extra>
          <span class="config-meta">支持 2～64 进制与超长整数</span>
        </template>

        <n-form label-placement="top" require-mark-placement="right-hanging">
          <div class="base-settings">
            <n-form-item label="输入进制">
              <n-select v-model:value="inputBase" :options="baseOptions" />
            </n-form-item>
            <n-form-item v-if="inputBase === 'custom'" label="自定义进制">
              <n-input-number
                v-model:value="customBase"
                :precision="0"
                placeholder="2～64"
              />
            </n-form-item>
          </div>
          <n-form-item label="待转换数字" class="number-input">
            <n-input
              v-model:value="numberInput"
              type="textarea"
              :autosize="{ minRows: 3, maxRows: 8 }"
              placeholder="按当前进制输入整数，支持负号和超长整数"
              @keydown="handleKeydown"
            />
          </n-form-item>

          <div class="alphabet-hint">
            <span>当前字符表</span>
            <code>{{ currentAlphabet || '请先设置有效进制' }}</code>
          </div>
          <n-alert v-if="errorMessage" type="warning" title="无法转换" class="error-alert">
            {{ errorMessage }}
          </n-alert>
          <div class="form-actions">
            <n-button @click="handleClear">清空</n-button>
            <n-button type="primary" @click="handleConvert">立即转换</n-button>
          </div>
          <div class="shortcut-hint">输入内容最多 10000 字符，可按 Ctrl / Command + Enter 快速转换。</div>
        </n-form>
      </n-card>

      <n-card>
        <template #header>
          <div class="result-heading">
            <strong>转换结果</strong>
            <code v-if="normalizedInput" class="normalized-input">{{ sourceBase }} 进制 · {{ normalizedInput }}</code>
          </div>
        </template>
        <template #header-extra>
          <span v-if="resultRows.length" class="result-count">共 {{ resultRows.length }} 项</span>
        </template>

        <div v-if="resultRows.length" class="result-grid">
          <div v-for="row in resultRows" :key="row.base" class="result-item kc-card">
            <div class="result-item-header">
              <n-tag size="small" type="info">{{ row.base }} 进制</n-tag>
              <n-button text type="primary" size="small" @click="handleCopy(row.value)">复制</n-button>
            </div>
            <n-input
              :value="row.value"
              type="textarea"
              readonly
              :autosize="{ minRows: 2, maxRows: 6 }"
              class="result-value"
            />
          </div>
        </div>
        <n-empty v-else description="输入数字并点击“立即转换”，结果将同时展示 8 种进制" />
      </n-card>
    </div>
  </AppPage>
</template>

<script setup>
import AppPage from '@/components/page/AppPage.vue'
import useBaseConversion from '@/composables/useBaseConversion'
import { copyTextToClipboard } from '@/utils/common/common'

defineOptions({ name: '进制转换' })

const baseOptions = [
  ...[2, 8, 10, 16, 32, 58, 62, 64].map((value) => ({ label: `${value} 进制`, value })),
  { label: '自定义（2～64）', value: 'custom' },
]

const {
  inputBase,
  customBase,
  numberInput,
  resultRows,
  errorMessage,
  normalizedInput,
  sourceBase,
  currentAlphabet,
  handleConvert,
  handleClear,
} = useBaseConversion()

const handleCopy = (value) => copyTextToClipboard(value, '复制成功')

const handleKeydown = (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault()
    handleConvert()
  }
}
</script>

<style lang="scss" scoped>
.base-conversion-page {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
}

.config-meta,
.result-count,
.shortcut-hint {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.base-settings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 240px));
  gap: var(--kc-space-4);
}

.base-settings :deep(.n-input-number) {
  width: 100%;
}

.number-input :deep(textarea),
.result-value :deep(textarea) {
  font-family: var(--kc-font-mono, monospace);
  word-break: break-all;
}

.alphabet-hint {
  display: flex;
  align-items: flex-start;
  gap: var(--kc-space-2);
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
  line-height: 1.6;
}

.alphabet-hint span {
  flex: none;
}

.alphabet-hint code,
.normalized-input {
  color: var(--kc-text-2);
  word-break: break-all;
}

.error-alert {
  margin-top: var(--kc-space-4);
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--kc-space-3);
  margin-top: var(--kc-space-4);
}

.shortcut-hint {
  margin-top: var(--kc-space-2);
  text-align: right;
}

.result-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: var(--kc-space-2);
  min-width: 0;
}

.normalized-input {
  font-size: var(--kc-fs-xs);
  font-weight: var(--kc-fw-regular);
}

.result-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-4);
}

.result-item {
  min-width: 0;
  padding: var(--kc-space-4);
}

.result-item-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: var(--kc-space-3);
}

@media (max-width: 666px) {
  .base-settings,
  .result-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .shortcut-hint {
    text-align: left;
  }
}
</style>
