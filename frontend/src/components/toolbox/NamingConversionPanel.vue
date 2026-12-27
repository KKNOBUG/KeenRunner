<template>
  <div class="naming-conversion-panel">
    <NCard>
      <template #header>
        <strong>命名格式转换</strong>
      </template>
      <template #header-extra>
        <span class="panel-meta">本地转换，一次生成九种格式</span>
      </template>

      <NAlert type="info" :show-icon="false">
        支持按空格、下划线、短横线、点号分词，并识别 userName、HTTPServer 等大小写边界。
      </NAlert>

      <label class="input-field">
        <span class="input-label">原始字符串</span>
        <NInput
          v-model:value="rawInput"
          type="textarea"
          :autosize="{ minRows: 3, maxRows: 8 }"
          placeholder="例如：HTTPServer、user_name 或 user-account.profile"
          @keydown="errorMessage = ''"
        />
      </label>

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
    </NCard>

    <NCard class="result-card">
      <template #header>
        <strong>转换结果</strong>
      </template>
      <template v-if="resultItems.length" #header-extra>
        <span class="panel-meta">共 {{ resultItems.length }} 项</span>
      </template>

      <NEmpty
        v-if="!resultItems.length"
        description="输入原始字符串，点击“一键转换”后在这里查看结果"
        class="result-empty"
      />
      <template v-else>
        <div class="source-summary kc-card kc-card--subtle">
          <span class="source-label">输入原文</span>
          <span class="source-value kc-clamp-2" :title="sourceInput">{{ sourceInput }}</span>
        </div>

        <div class="result-grid">
          <section
            v-for="item in resultItems"
            :key="item.key"
            class="result-item kc-card kc-card--subtle"
          >
            <div class="result-heading">
              <span class="result-label">{{ item.label }}</span>
              <NButton
                size="small"
                tertiary
                type="primary"
                :aria-label="`复制${item.label}`"
                @click="handleCopy(item)"
              >
                复制
              </NButton>
            </div>
            <code class="result-value">{{ item.value }}</code>
          </section>
        </div>
      </template>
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
} from 'naive-ui'
import useNamingConversion from '@/composables/useNamingConversion'
import { copyTextToClipboard } from '@/utils/common/common'

defineOptions({ name: 'NamingConversionPanel' })

const {
  rawInput,
  sourceInput,
  resultItems,
  errorMessage,
  handleConvert,
  handleClear,
} = useNamingConversion()

const handleCopy = (item) => copyTextToClipboard(item.value, `已复制${item.label}`)
</script>

<style lang="scss" scoped>
.naming-conversion-panel {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
}

.panel-meta {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.input-field {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-2);
  margin-top: var(--kc-space-4);
}

.input-label {
  color: var(--kc-text-2);
  font-size: var(--kc-fs-sm);
  font-weight: var(--kc-fw-medium);
}

.input-field :deep(textarea),
.result-value,
.source-value {
  font-family: var(--kc-font-mono, monospace);
  overflow-wrap: anywhere;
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

.source-summary {
  display: flex;
  align-items: flex-start;
  gap: var(--kc-space-3);
  padding: var(--kc-space-3);
}

.source-label {
  flex: none;
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
  line-height: 1.6;
}

.source-value {
  min-width: 0;
  color: var(--kc-text-2);
  font-size: var(--kc-fs-xs);
  line-height: 1.6;
  white-space: pre-wrap;
}

.result-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: var(--kc-space-3);
  margin-top: var(--kc-space-4);
}

.result-item {
  min-width: 0;
  padding: var(--kc-space-3);
}

.result-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-3);
}

.result-label {
  color: var(--kc-text-2);
  font-size: var(--kc-fs-sm);
  font-weight: var(--kc-fw-medium);
}

.result-value {
  display: block;
  margin-top: var(--kc-space-2);
  color: var(--kc-text-1);
  font-size: var(--kc-fs-md);
  line-height: 1.6;
  white-space: pre-wrap;
}

.result-empty {
  padding: var(--kc-space-6) 0;
}

@media (max-width: 666px) {
  .panel-meta {
    display: none;
  }

  .source-summary {
    flex-direction: column;
    gap: var(--kc-space-1);
  }

  .result-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
