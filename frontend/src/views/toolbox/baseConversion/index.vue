<template>
  <AppPage>
    <div class="base-conversion-layout">
      <n-card class="config-card">
        <template #header>
          <strong>进制配置</strong>
        </template>
        <template #header-extra>
          <span class="config-meta">支持 2～64 进制与超长整数</span>
        </template>

        <n-form label-placement="top" require-mark-placement="right-hanging">
          <div class="base-settings">
            <n-form-item label="输入进制">
              <n-select
                :value="inputBase"
                :options="baseOptions"
                :disabled="inputBase === 'custom'"
                placeholder="选择进制"
                @update:value="handlePresetBaseChange"
              />
            </n-form-item>
            <n-form-item label="自定义进制">
              <n-input-number
                :value="customBase"
                :disabled="inputBase !== 'custom'"
                :precision="0"
                placeholder="2～64"
                clearable
                @update:value="handleCustomBaseChange"
              />
            </n-form-item>
          </div>
          <n-form-item label="待转换数字" class="number-input">
            <n-input
              v-model:value="numberInput"
              type="textarea"
              :rows="10"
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
        </n-form>
      </n-card>

      <n-card class="result-card">
        <template #header>
          <strong>转换结果</strong>
        </template>
        <template #header-extra>
          <span v-if="resultRows.length" class="result-count">共 {{ resultRows.length }} 项</span>
        </template>

        <div v-if="resultRows.length" class="result-grid">
          <div v-for="row in resultRows" :key="row.base" class="result-item">
            <span class="result-label">{{ row.base }} 进制</span>
            <n-input
              :value="row.value"
              type="textarea"
              readonly
              :rows="2"
              class="result-value"
            />
            <n-button
              text
              type="primary"
              size="small"
              class="result-copy"
              :title="`复制 ${row.base} 进制结果`"
              :aria-label="`复制 ${row.base} 进制结果`"
              @click="handleCopy(row.value)"
            >
              <template #icon>
                <component :is="copyIcon" />
              </template>
            </n-button>
          </div>
        </div>
        <n-empty v-else class="result-empty" description="输入数字并点击“立即转换”，结果将同时展示 8 种进制" />
      </n-card>
    </div>
  </AppPage>
</template>

<script setup>
import AppPage from '@/components/page/AppPage.vue'
import useBaseConversion from '@/composables/useBaseConversion'
import { renderIcon } from '@/utils'
import { copyTextToClipboard } from '@/utils/common/common'

defineOptions({ name: '进制转换' })

const baseOptions = [
  ...[2, 8, 10, 16, 32, 58, 62, 64].map((value) => ({ label: `${value} 进制`, value })),
  { label: '自定义（2～64）', value: 'custom' },
]
const copyIcon = renderIcon('material-symbols:content-copy-outline', { size: 16 })

const {
  inputBase,
  customBase,
  numberInput,
  resultRows,
  errorMessage,
  currentAlphabet,
  handleConvert,
  handleClear,
} = useBaseConversion()

const handlePresetBaseChange = (value) => {
  inputBase.value = value
}

const handleCustomBaseChange = (value) => {
  if (value === null) {
    inputBase.value = 10
    customBase.value = null
    return
  }
  inputBase.value = 'custom'
  customBase.value = value
}

const handleCopy = (value) => copyTextToClipboard(value, '复制成功')

const handleKeydown = (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
    event.preventDefault()
    handleConvert()
  }
}
</script>

<style lang="scss" scoped>
.base-conversion-layout {
  display: grid;
  grid-template-columns: minmax(360px, 0.8fr) minmax(0, 1.2fr);
  gap: var(--kc-space-4);
  align-items: stretch;
}

.config-card,
.result-card {
  min-width: 0;
}

.result-card {
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  /* 结果区不参与同排高度计算，由左侧配置卡确定高度。 */
  contain: size;
}

.result-card :deep(.n-card__content) {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--kc-space-4);
  min-height: 0;
  overflow: hidden;
}

.config-meta,
.result-count {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.base-settings {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.base-settings :deep(.n-input-number) {
  width: 100%;
}

.number-input :deep(textarea),
.result-value :deep(textarea) {
  font-family: var(--kc-font-mono, monospace);
}

.number-input :deep(textarea),
.result-value :deep(textarea) {
  word-break: break-all;
}

.number-input :deep(textarea) {
  resize: vertical;
}

.alphabet-hint {
  display: flex;
  align-items: flex-start;
  gap: var(--kc-space-2);
  padding: var(--kc-space-3);
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
  line-height: 1.6;
  background: var(--kc-surface-subtle);
  border-radius: var(--kc-radius-sm);
}

.alphabet-hint span {
  flex: none;
}

.alphabet-hint code {
  color: var(--kc-text-2);
  overflow-wrap: anywhere;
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

.result-grid {
  display: grid;
  flex: 1;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--kc-space-4);
  min-height: 0;
  padding-top: var(--kc-space-2);
  overflow-y: auto;
}

.result-item {
  position: relative;
  min-width: 0;
}

.result-label {
  position: absolute;
  top: 0;
  left: var(--kc-space-3);
  z-index: var(--kc-z-base);
  padding: 0 var(--kc-space-1);
  color: var(--kc-text-2);
  font-size: var(--kc-fs-xs);
  font-weight: var(--kc-fw-medium);
  line-height: 1.5;
  background: var(--kc-surface);
  transform: translateY(-50%);
}

.result-copy {
  position: absolute;
  top: var(--kc-space-1);
  right: var(--kc-space-2);
  z-index: var(--kc-z-base);
  background: var(--kc-surface);
  border-radius: var(--kc-radius-xs);
}

.result-value :deep(textarea) {
  padding-right: var(--kc-space-6);
  resize: none;
}

.result-empty {
  margin: auto;
  padding: var(--kc-space-6) 0;
}

@media (max-width: 1199px) {
  .base-conversion-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .result-card {
    height: 520px;
    contain: none;
  }
}

@media (max-width: 666px) {
  .config-meta {
    display: none;
  }

  .form-actions .n-button {
    flex: 1;
  }
}
</style>
