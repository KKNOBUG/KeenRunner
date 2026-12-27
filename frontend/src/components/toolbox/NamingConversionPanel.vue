<template>
  <div class="naming-conversion-panel">
    <NCard class="config-card">
      <template #header>
        <strong>命名配置</strong>
      </template>

      <NForm label-placement="top" require-mark-placement="right-hanging">
        <NFormItem label="原始字符串" class="name-input">
          <NInput
            v-model:value="rawInput"
            type="textarea"
            :rows="15"
            placeholder="例如：HTTPServer、user_name 或 user-account.profile"
            @keydown="errorMessage = ''"
          />
        </NFormItem>

        <NAlert
          v-if="errorMessage"
          type="warning"
          title="无法转换"
          class="error-alert"
        >
          {{ errorMessage }}
        </NAlert>

        <div class="form-actions">
          <NButton @click="handleClear">清空</NButton>
          <NButton type="primary" @click="handleConvert">一键转换</NButton>
        </div>
      </NForm>
    </NCard>

    <NCard class="result-card">
      <template #header>
        <strong>转换结果</strong>
      </template>
      <template v-if="resultItems.length" #header-extra>
        <span class="panel-meta">共 {{ resultItems.length }} 项</span>
      </template>

      <div v-if="resultItems.length" class="result-grid">
        <div v-for="item in resultItems" :key="item.key" class="result-item">
          <span class="result-label">{{ item.label }}</span>
          <NInput
            :value="item.value"
            type="textarea"
            readonly
            :rows="2"
            class="result-value"
          />
          <NButton
            text
            type="primary"
            size="small"
            class="result-copy"
            :title="`复制${item.label}`"
            :aria-label="`复制${item.label}`"
            @click="handleCopy(item.value)"
          >
            <template #icon>
              <component :is="copyIcon" />
            </template>
          </NButton>
        </div>
      </div>
      <NEmpty
        v-else
        description="输入原始字符串，点击“一键转换”后在这里查看结果"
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
  NForm,
  NFormItem,
  NInput,
} from 'naive-ui'
import useNamingConversion from '@/composables/useNamingConversion'
import { renderIcon } from '@/utils'
import { copyTextToClipboard } from '@/utils/common/common'

defineOptions({ name: 'NamingConversionPanel' })

const copyIcon = renderIcon('material-symbols:content-copy-outline', { size: 16 })

const {
  rawInput,
  resultItems,
  errorMessage,
  handleConvert,
  handleClear,
} = useNamingConversion()

const handleCopy = (value) => copyTextToClipboard(value, '复制成功')
</script>

<style lang="scss" scoped>
.naming-conversion-panel {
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
  min-height: 0;
  overflow: hidden;
}

.panel-meta {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.name-input :deep(textarea),
.result-value :deep(textarea) {
  font-family: var(--kc-font-mono, monospace);
  word-break: break-all;
}

.name-input :deep(textarea) {
  resize: vertical;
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
  .naming-conversion-panel {
    grid-template-columns: minmax(0, 1fr);
  }

  .result-card {
    height: 520px;
    contain: none;
  }
}

@media (max-width: 666px) {
  .panel-meta {
    display: none;
  }

  .form-actions .n-button {
    flex: 1;
  }
}
</style>
