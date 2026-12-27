<template>
  <AppPage>
    <div class="text-analysis-page">
      <ToolCatalog v-if="showCatalog" :tools="toolDefinitions" @select="handleSelectTool" />
      <div v-else class="workspace-header">
        <n-button text type="primary" size="small" @click="handleBackCatalog">
          <TheIcon icon="tabler:arrow-left" :size="16" />
          返回工具目录
        </n-button>
      </div>

      <div v-show="activeDefinition && !['merge', 'naming'].includes(activeTool)" class="text-workspace">
        <n-card class="toolbar-card">
        <template #header>
          <strong>{{ activeDefinition?.title }}</strong>
        </template>
        <template #header-extra>
          <span class="editor-meta">{{ isDiff ? '比对模式' : '编辑模式' }} · {{ characterCount }} 字符</span>
        </template>

        <div class="toolbar">
          <div v-if="['json', 'xmlFormat', 'yaml', 'xml', 'toml', 'csv', 'cleanup'].includes(activeTool)" class="toolbar-group">
            <n-button v-if="showAction('format')" size="small" secondary type="primary" :disabled="formatting" @click="handleFormat">格式化</n-button>
            <n-button v-if="showAction('format')" size="small" secondary :disabled="formatting" @click="handleCompact">压缩</n-button>
            <n-button v-if="showAction('yaml')" size="small" secondary :disabled="formatting" @click="handleJsonToYaml">JSON 转 YAML</n-button>
            <n-button v-if="showAction('yaml')" size="small" secondary :disabled="formatting" @click="handleYamlToJson">YAML 转 JSON</n-button>
            <n-button v-if="showAction('xml')" size="small" secondary :disabled="formatting" @click="handleJsonToXml">JSON 转 XML</n-button>
            <n-button v-if="showAction('xml')" size="small" secondary :disabled="formatting" @click="handleXmlToJson">XML 转 JSON</n-button>
            <n-button v-if="showAction('json')" size="small" secondary :disabled="formatting" @click="handleJsonSort('asc')">正序</n-button>
            <n-button v-if="showAction('json')" size="small" secondary :disabled="formatting" @click="handleJsonSort('desc')">倒序</n-button>
            <n-button v-if="showAction('toml')" size="small" secondary :disabled="formatting" @click="handleJsonToToml">JSON 转 TOML</n-button>
            <n-button v-if="showAction('toml')" size="small" secondary :disabled="formatting" @click="handleTomlToJson">TOML 转 JSON</n-button>
            <n-button v-if="showAction('csv')" size="small" secondary :disabled="formatting" @click="handleJsonToCsv">JSON 转 CSV</n-button>
            <n-button v-if="showAction('csv')" size="small" secondary :disabled="formatting" @click="handleCsvToJson">CSV 转 JSON</n-button>
            <n-popover v-if="showAction('cleanup')" trigger="click" placement="bottom-start">
              <template #trigger>
                <n-button size="small" secondary :disabled="formatting">一键清理</n-button>
              </template>
              <div class="cleanup-panel">
                <n-checkbox-group v-model:value="cleanupOptions" class="cleanup-options">
                  <n-checkbox value="null" label="剔除 null 值" />
                  <n-checkbox value="emptyString" label="剔除空字符串" />
                  <n-checkbox value="emptyArray" label="剔除空数组" />
                  <n-checkbox value="emptyObject" label="剔除空对象" />
                </n-checkbox-group>
                <n-button size="small" type="primary" :disabled="formatting || cleanupOptions.length === 0" @click="handleJsonCleanup">
                  执行清理
                </n-button>
              </div>
            </n-popover>
          </div>
          <div v-if="['json', 'xmlFormat', 'yaml', 'xml', 'toml'].includes(activeTool)" class="toolbar-group">
            <span class="toolbar-label">辅助处理</span>
            <n-button v-if="showAction('json')" size="small" secondary :disabled="formatting" @click="applyTransformation(encodeJsonString)">JSON 转义</n-button>
            <n-button v-if="showAction('json')" size="small" secondary :disabled="formatting" @click="applyTransformation(decodeJsonString)">JSON 去转义</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(encodeChinese)">中文转 Unicode</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(decodeUnicode)">Unicode 解码</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(convertChineseComma)">中文逗号转英文</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(removeEmptyLines)">去除空行</n-button>
            <n-button size="small" secondary :disabled="formatting" @click="applyTransformation(trimContent)">去除首尾空白</n-button>
          </div>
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
          <n-space :size="8" align="center">
            <n-checkbox v-if="activeTool !== 'diff'" v-model:checked="selectionOnly">仅转换选区</n-checkbox>
            <n-tooltip trigger="click" placement="top">
              <template #trigger>
                <n-button text size="small" class="hint-button" aria-label="操作提示">
                  <template #icon>
                    <TheIcon icon="material-symbols:info-outline" :size="16" />
                  </template>
                </n-button>
              </template>
              {{ activeHint }}
            </n-tooltip>
            <n-button v-if="['json', 'xmlFormat', 'yaml', 'xml', 'toml'].includes(activeTool)" size="small" secondary @click="handleFoldAll">折叠</n-button>
            <n-button v-if="['json', 'xmlFormat', 'yaml', 'xml', 'toml'].includes(activeTool)" size="small" secondary @click="handleUnfoldAll">展开</n-button>
            <n-dropdown trigger="click" :options="editorActionOptions" @select="handleEditorAction">
              <n-button size="small" secondary>
                操作
                <template #icon>
                  <TheIcon icon="material-symbols:keyboard-arrow-down" :size="16" />
                </template>
              </n-button>
            </n-dropdown>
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

      <JsonMergePanel v-show="activeDefinition && activeTool === 'merge'" />
      <NamingConversionPanel v-show="activeDefinition && activeTool === 'naming'" />
    </div>
  </AppPage>
</template>

<script setup>
import AppPage from '@/components/page/AppPage.vue'
import TheIcon from '@/components/icon/TheIcon.vue'
import ToolCatalog from '@/components/toolbox/ToolCatalog.vue'
import JsonMergePanel from '@/components/toolbox/JsonMergePanel.vue'
import NamingConversionPanel from '@/components/toolbox/NamingConversionPanel.vue'
import useTextAnalysis from '@/composables/useTextAnalysis'
import { tomlToJson } from '@/composables/useTomlConversion'
import { jsonToCsv, csvToJson } from '@/composables/useCsvConversion'
import { copyTextToClipboard } from '@/utils/common/common'

defineOptions({ name: '数据处理' })

const toolDefinitions = [
  { id: 'json', title: 'JSON 格式化', description: '格式化与压缩 JSON，递归调整键顺序，并支持折叠查看和字符串转义还原。', icon: 'material-symbols:braces', tone: 'info' },
  { id: 'xmlFormat', title: 'XML 格式化', description: '格式化与压缩 XML，保留元素、属性、文本、注释和 CDATA，并支持折叠查看。', icon: 'material-symbols:code', tone: 'warning' },
  { id: 'yaml', title: 'JSON & YAML 互转', description: '在 JSON 与 YAML 间双向转换，支持嵌套结构并保留大整数原始精度。', icon: 'material-symbols:sync-alt', tone: 'success' },
  { id: 'xml', title: 'JSON & XML 互转', description: '在 JSON 与 XML 间转换对象、数组、属性和文本，自动处理特殊字符。', icon: 'material-symbols:code', tone: 'warning' },
  { id: 'toml', title: 'JSON & TOML 互转', description: '在 JSON 与 TOML 间转换表、数组和标量，覆盖常用配置场景。', icon: 'material-symbols:settings', tone: 'danger' },
  { id: 'csv', title: 'JSON & CSV 互转', description: '支持对象数组、二维数组与 CSV 双向转换，保留表头、换行及大整数。', icon: 'material-symbols:table', tone: 'success' },
  { id: 'naming', title: '变量命名风格转换', description: '自动分词并生成驼峰、下划线、短横线、包名等九种命名格式。', icon: 'material-symbols:text-fields', tone: 'warning' },
  { id: 'merge', title: 'JSON 合并处理', description: '动态添加多个 JSON，按深度、覆盖或保留策略合并，并支持数组去重。', icon: 'material-symbols:merge-type', tone: 'info' },
  { id: 'cleanup', title: 'JSON 一键清理', description: '按选项递归剔除 null、空字符串、空数组与空对象，保留有效数据结构。', icon: 'material-symbols:clear-all', tone: 'error' },
  { id: 'diff', title: '文本比对', description: '对照原始快照与当前内容，查看文本差异并保留独立编辑状态。', icon: 'material-symbols:compare-arrows', tone: 'unknown' },
]

const actionGroups = {
  json: ['format', 'json', 'fold'],
  xmlFormat: ['format', 'fold'],
  yaml: ['yaml', 'fold'],
  xml: ['xml', 'fold'],
  toml: ['toml', 'fold'],
  csv: ['csv'],
  cleanup: ['cleanup'],
  diff: ['diff'],
}

const toolHints = {
  json: '格式化与压缩始终处理全文，其余操作支持选区；折叠展开用于查看嵌套结构。',
  xmlFormat: '格式化与压缩始终处理全文，保留混合内容中的文本空白；其余操作支持选区，折叠展开用于查看嵌套结构。',
  yaml: 'JSON 与 YAML 支持全文或选区互转，折叠展开用于查看嵌套结构。',
  xml: 'JSON 与 XML 支持全文或选区互转，使用 @attributes 与 #text 约定，文本和属性按字符串读取。',
  toml: 'JSON 与 TOML 支持全文或选区互转，整数和浮点格式按目标格式校验。',
  csv: 'JSON 与 CSV 支持全文或选区互转，空值按空单元格输出，字段内容不自动推断类型。',
  cleanup: '递归剔除所选空值类型，支持仅清理选区。',
  diff: '左侧为只读原始快照，右侧为可编辑当前内容。',
}

const activeTool = ref('')
const activeDefinition = computed(() => toolDefinitions.find((tool) => tool.id === activeTool.value))
const activeHint = computed(() => toolHints[activeTool.value] || '')
const showCatalog = computed(() => !activeDefinition.value)
const showAction = (action) => actionGroups[activeTool.value]?.includes(action)
const handleSelectTool = (tool) => {
  if (tool === 'diff' && !isDiff.value) {
    handleToggleDiff()
  } else if (tool !== 'diff' && isDiff.value) {
    handleToggleDiff()
  }
  activeTool.value = tool
  if (tool === 'json') editorLanguage.value = 'json'
  if (tool === 'xmlFormat') editorLanguage.value = 'xml'
}
const handleBackCatalog = () => {
  handleSelectTool('')
}

const {
  monacoEditorRef,
  jsonData,
  editorLanguage,
  originalText,
  originalLanguage,
  isDiff,
  selectionOnly,
  formatting,
  cleanupOptions,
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
  handleJsonSort,
  handleJsonToToml,
  handleJsonCleanup,
  handleFoldAll,
  handleUnfoldAll,
  handleToggleDiff,
  handleDownload,
  handleClear,
} = useTextAnalysis()

const handleTomlToJson = () => {
  if (applyTransformation(tomlToJson) && !selectionOnly.value) {
    editorLanguage.value = 'json'
  }
}

const handleJsonToCsv = () => {
  if (applyTransformation(jsonToCsv) && !selectionOnly.value) {
    editorLanguage.value = 'plaintext'
  }
}

const handleCsvToJson = () => {
  if (applyTransformation(csvToJson) && !selectionOnly.value) {
    editorLanguage.value = 'json'
  }
}

const handleCopy = () => copyTextToClipboard(getEditorValue(), '复制成功')

const editorActionOptions = computed(() => [
  { label: '复制', key: 'copy' },
  { label: '下载', key: 'download' },
  { label: '清空', key: 'clear', disabled: formatting.value },
])

const handleEditorAction = (action) => {
  if (action === 'copy') handleCopy()
  if (action === 'download') handleDownload()
  if (action === 'clear') handleClear()
}
</script>

<style lang="scss" scoped>
.text-analysis-page {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
  min-height: 100%;
}

.workspace-header {
  display: flex;
  align-items: center;
}

.text-workspace {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
}

.toolbar-card {
  flex: none;
}

.editor-meta,
.hint-button {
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

.cleanup-panel,
.cleanup-options {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
}

.cleanup-panel {
  min-width: 180px;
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
