<template>
  <AppPage>
    <div class="text-analysis-page">
      <n-card class="toolbar-card">
        <template #header>
          <strong>文本解析</strong>
        </template>
        <template #header-extra>
          <span class="editor-meta">{{ isDiff ? '比对模式' : '编辑模式' }} · {{ characterCount }} 字符</span>
        </template>

        <div class="toolbar">
          <div class="toolbar-group">
            <span class="toolbar-label">JSON</span>
            <n-button size="small" secondary type="primary" :disabled="formatting" @click="handleFormat">格式化</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="handleCompact">压缩</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="handleJsonToYaml">JSON 转 YAML</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="handleYamlToJson">YAML 转 JSON</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="handleJsonToXml">JSON 转 XML</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="handleXmlToJson">XML 转 JSON</n-button>
          </div>
          <div class="toolbar-group">
            <span class="toolbar-label">文本转换</span>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(encodeJsonString)">JSON 转义</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(decodeJsonString)">JSON 去转义</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(encodeChinese)">中文转 Unicode</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(decodeUnicode)">Unicode 解码</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(convertChineseComma)">中文逗号转英文</n-button>
          </div>
          <div class="toolbar-group">
            <span class="toolbar-label">行处理</span>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(removeEmptyLines)">去除空行</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(trimContent)">去除首尾空白</n-button>
          </div>
          <div class="toolbar-group">
            <span class="toolbar-label">视图</span>
            <n-button size="small" secondary @click="handleFoldAll">折叠</n-button>
            <n-button size="small" secondary @click="handleUnfoldAll">展开</n-button>
            <n-button size="small" secondary :type="isDiff ? 'primary' : 'default'" :disabled="formatting" @click="handleToggleDiff">
              {{ isDiff ? '退出比对' : '比对' }}
            </n-button>
          </div>
        </div>
        <div class="toolbar-footer">
          <n-checkbox v-model:checked="selectionOnly">仅转换选区</n-checkbox>
          <span class="toolbar-hint">JSON 格式化、压缩始终处理全文，其余转换支持选区；JSON 与 YAML/XML 互转后自动切换语法高亮。XML 使用 @attributes 与 #text 约定，文本和属性按字符串读取，不保证无损往返。</span>
        </div>
      </n-card>

      <n-card class="editor-card">
        <template #header>
          <div v-if="isDiff" class="diff-heading">
            <span>原始快照（只读）</span>
            <span>当前内容（可编辑）</span>
          </div>
          <strong v-else>编辑区</strong>
        </template>
        <template #header-extra>
          <n-space :size="8">
            <n-button size="small" secondary @click="handleCopy">复制</n-button>
            <n-button size="small" secondary @click="handleDownload">下载</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="handleClear">清空</n-button>
          </n-space>
        </template>
        <div class="editor-shell">
          <monaco-editor
            ref="monacoEditorRef"
            v-model:value="jsonData"
            :lang="editorLanguage"
            :is-diff="isDiff"
            :old-string="originalText"
            :original-lang="originalLanguage"
            :options="editorOptions"
          />
        </div>
      </n-card>
    </div>
  </AppPage>
</template>

<script setup>
import AppPage from '@/components/page/AppPage.vue'
import useTextAnalysis from '@/composables/useTextAnalysis'
import { copyTextToClipboard } from '@/utils/common/common'

defineOptions({ name: '文本解析' })

const {
  monacoEditorRef,
  jsonData,
  editorLanguage,
  originalText,
  originalLanguage,
  isDiff,
  selectionOnly,
  formatting,
  editorOptions,
  characterCount,
  getEditorValue,
  applyTransformation,
  encodeJsonString,
  decodeJsonString,
  encodeChinese,
  decodeUnicode,
  convertChineseComma,
  trimContent,
  removeEmptyLines,
  handleFormat,
  handleCompact,
  handleJsonToYaml,
  handleYamlToJson,
  handleJsonToXml,
  handleXmlToJson,
  handleFoldAll,
  handleUnfoldAll,
  handleToggleDiff,
  handleDownload,
  handleClear,
} = useTextAnalysis()

const handleCopy = () => copyTextToClipboard(getEditorValue(), '复制成功')
</script>

<style lang="scss" scoped>
.text-analysis-page {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
  min-height: 100%;
}

.toolbar-card {
  flex: none;
}

.editor-meta,
.toolbar-hint {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kc-space-3) var(--kc-space-5);
}

.toolbar-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kc-space-2);
}

.toolbar-label {
  margin-right: var(--kc-space-1);
  color: var(--kc-text-2);
  font-size: var(--kc-fs-xs);
  font-weight: var(--kc-fw-semibold);
}

.toolbar-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kc-space-3);
  margin-top: var(--kc-space-4);
  padding-top: var(--kc-space-3);
  border-top: 1px solid var(--kc-border);
}

.editor-card {
  flex: 1;
  min-height: 0;
}

.editor-card :deep(.n-card__content) {
  height: 100%;
  min-height: 560px;
}

.editor-shell {
  height: 100%;
  min-height: 560px;
  overflow: hidden;
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
}

.editor-shell :deep(.monaco-editor) {
  min-height: 560px;
}

.diff-heading {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-4);
  width: 100%;
  font-size: var(--kc-fs-sm);
}

@media (max-width: 666px) {
  .toolbar-footer {
    align-items: flex-start;
    flex-direction: column;
  }

  .editor-card :deep(.n-card__content),
  .editor-shell,
  .editor-shell :deep(.monaco-editor) {
    min-height: 420px;
  }

  .diff-heading {
    gap: var(--kc-space-2);
    font-size: var(--kc-fs-xs);
  }
}
</style>
