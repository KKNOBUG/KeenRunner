<template>
  <AppPage>
    <div class="encryption-page">
      <n-card>
        <template #header>
          <strong>加解密配置</strong>
        </template>
        <template #header-extra>
          <span class="config-meta">本地计算，明文与密钥不会上传</span>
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
                placeholder="解密时必须使用相同密钥"
                clearable
              />
            </n-form-item>
          </div>

          <n-alert type="info" :show-icon="false" class="format-alert">
            密文统一使用 Base64。AES、DES、RC4、Rabbit、TripleDes 使用口令模式并随机加盐；SM4 使用 SHA-256 派生密钥、CBC 与随机 IV。空密钥按空口令处理，DES、RC4 等旧算法仅建议用于兼容性调试。
          </n-alert>

          <n-form-item label="输入内容" class="input-content">
            <n-input
              v-model:value="inputText"
              type="textarea"
              :autosize="{ minRows: 7, maxRows: 16 }"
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

      <n-card>
        <template #header>
          <div class="result-heading">
            <strong>{{ resultTitle }}</strong>
            <n-tag v-if="resultAlgorithm" size="small" type="info">{{ resultAlgorithm }}</n-tag>
          </div>
        </template>
        <template #header-extra>
          <n-space v-if="outputText" :size="8">
            <n-button size="small" secondary @click="handleUseResult">填入输入区</n-button>
            <n-button size="small" secondary type="primary" @click="handleCopy">复制结果</n-button>
          </n-space>
        </template>

        <n-input
          v-if="outputText"
          :value="outputText"
          type="textarea"
          readonly
          :autosize="{ minRows: 7, maxRows: 16 }"
          class="result-value"
        />
        <n-empty v-else description="输入内容并点击“加密”或“解密”，结果将在这里展示" />
        <div v-if="outputText" class="result-hint">
          反向解密：点击“填入输入区”，确认算法与密钥不变，再点击“解密”。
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
.encryption-page {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
}

.config-meta,
.result-hint {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.encryption-settings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-4);
}

.format-alert,
.error-alert {
  margin-bottom: var(--kc-space-4);
}

.input-content :deep(textarea),
.result-value :deep(textarea) {
  font-family: var(--kc-font-mono, monospace);
  word-break: break-all;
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

.result-hint {
  margin-top: var(--kc-space-3);
}

@media (max-width: 666px) {
  .encryption-settings {
    grid-template-columns: minmax(0, 1fr);
    gap: 0;
  }

  .config-meta {
    display: none;
  }

  .form-actions {
    flex-wrap: wrap;
  }
}
</style>
