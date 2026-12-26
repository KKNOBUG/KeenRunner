<template>
  <AppPage>
    <div class="encryption-layout">
      <n-card class="config-card">
        <template #header>
          <strong>加解密配置</strong>
        </template>

        <n-form label-placement="top" require-mark-placement="right-hanging">
          <div class="encryption-settings">
            <n-form-item label="加密算法">
              <n-select v-model:value="algorithm" :options="algorithmOptions" />
            </n-form-item>
            <n-form-item label="密钥（可为空）">
              <n-input
                v-model:value="secretKey"
                type="password"
                show-password-on="click"
                placeholder="解密时使用相同密钥"
                clearable
              />
            </n-form-item>
          </div>

          <n-form-item label="输入内容" class="input-content">
            <n-input
              v-model:value="inputText"
              type="textarea"
              :rows="18"
              placeholder="加密时输入明文；解密时输入 Base64 密文"
            />
          </n-form-item>

          <n-alert v-if="errorMessage" type="warning" title="操作未完成" class="error-alert">
            {{ errorMessage }}
          </n-alert>
          <div class="form-actions">
            <n-button @click="handleClear">清空</n-button>
            <n-button secondary type="primary" @click="handleDecrypt">解密</n-button>
            <n-button type="primary" @click="handleEncrypt">加密</n-button>
          </div>
        </n-form>
      </n-card>

      <n-card class="result-card">
        <template #header>
          <div class="result-heading">
            <strong>{{ resultTitle }}</strong>
            <n-tag v-if="resultAlgorithm" size="small" type="info">{{ resultAlgorithm }}</n-tag>
          </div>
        </template>
        <template #header-extra>
          <n-space :size="8">
            <n-button size="small" secondary :disabled="!outputText" @click="handleUseResult">回填输入</n-button>
            <n-button size="small" secondary type="primary" :disabled="!outputText" @click="handleCopy">复制结果</n-button>
          </n-space>
        </template>

        <div class="result-body">
          <n-input
            v-if="outputText"
            :value="outputText"
            type="textarea"
            readonly
            class="result-value"
          />
          <n-empty v-else class="result-empty" description="完成左侧操作后，结果将在这里展示" />
        </div>
      </n-card>
    </div>
  </AppPage>
</template>

<script setup>
import AppPage from '@/components/page/AppPage.vue'
import useEncryptionTool, { ENCRYPTION_ALGORITHM_OPTIONS } from '@/composables/useEncryptionTool'
import { copyTextToClipboard } from '@/utils/common/common'

defineOptions({ name: '加解密工具' })

const algorithmOptions = ENCRYPTION_ALGORITHM_OPTIONS

const {
  algorithm,
  secretKey,
  inputText,
  outputText,
  errorMessage,
  resultTitle,
  resultAlgorithm,
  handleEncrypt,
  handleDecrypt,
  handleUseResult,
  handleClear,
} = useEncryptionTool()

const handleCopy = () => copyTextToClipboard(outputText.value, '复制成功')
</script>

<style lang="scss" scoped>
.encryption-layout {
  display: grid;
  grid-template-columns: minmax(420px, 0.9fr) minmax(0, 1.1fr);
  gap: var(--kc-space-4);
  align-items: stretch;
}

.config-card,
.result-card {
  min-width: 0;
}

.encryption-settings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-4);
}

.input-content :deep(textarea),
.result-value :deep(textarea) {
  font-family: var(--kc-font-mono, monospace);
  word-break: break-all;
}

.input-content :deep(.n-input__textarea),
.input-content :deep(textarea) {
  height: 390px;
}

.error-alert {
  margin-bottom: var(--kc-space-4);
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--kc-space-3);
}

.result-heading {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
}

.result-card :deep(.n-card__content) {
  display: flex;
  flex: 1;
  min-height: 520px;
}

.result-body {
  display: flex;
  flex: 1;
  min-width: 0;
}

.result-value {
  flex: 1;
}

.result-value :deep(.n-input__textarea),
.result-value :deep(textarea) {
  height: 100%;
}

.result-value :deep(textarea) {
  resize: none;
}

.result-empty {
  flex: 1;
  align-self: center;
}

@media (max-width: 1199px) {
  .encryption-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .result-card :deep(.n-card__content) {
    min-height: 420px;
  }
}

@media (max-width: 666px) {
  .encryption-settings {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .form-actions {
    flex-wrap: wrap;
  }

  .input-content :deep(.n-input__textarea),
  .input-content :deep(textarea) {
    height: 320px;
  }

  .result-card :deep(.n-card__content) {
    min-height: 360px;
  }
}
</style>
