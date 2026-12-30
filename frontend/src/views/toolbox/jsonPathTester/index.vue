<template>
  <AppPage>
    <div class="jsonpath-page">
      <div class="primary-workspace">
        <n-card class="json-card">
          <template #header>
            <strong>JSON 内容</strong>
          </template>
          <template #header-extra>
            <span class="query-summary">
              {{ isQuerying ? '正在解析…' : queryError || diagramResult.error ? '解析未完成' : `找到 ${totalMatches} 个节点` }}
            </span>
          </template>
          <textarea
            v-model="jsonText"
            class="json-input"
            placeholder="在此输入一个完整 JSON 值……"
            aria-label="JSON 内容"
            spellcheck="false"
          />
        </n-card>

        <n-card class="match-card">
          <template #header>
            <strong>匹配详情</strong>
          </template>
          <template #header-extra>
            <span v-if="remainingMatchCount" class="query-summary">
              前 50 条，还有 {{ remainingMatchCount }} 条
            </span>
          </template>

          <n-alert v-if="queryError" type="warning" title="无法完成解析">
            {{ queryError }}
          </n-alert>
          <div v-else-if="matches.length" class="match-list">
            <article v-for="(match, index) in matches" :key="`${match.path}-${index}`" class="match-item">
              <div class="match-header">
                <n-tag size="small" type="info">节点 {{ index + 1 }}</n-tag>
                <code class="match-path">{{ match.path }}</code>
              </div>
              <pre class="match-value">{{ formatValue(match.value) }}</pre>
            </article>
          </div>
          <n-empty
            v-else
            :description="isQuerying ? '正在计算匹配结果…' : path && jsonText && !diagramResult.error ? '无匹配' : '匹配结果将显示在此处'"
          />
        </n-card>
      </div>

      <n-card>
        <template #header>
          <strong>表达式</strong>
        </template>
        <template #header-extra>
          <code class="engine-label">RFC 9535 · JavaScript</code>
        </template>

        <div class="template-options" role="group" aria-label="常用 JSONPath 查询">
          <n-button
            v-for="template in jsonPathTemplates"
            :key="template.name"
            size="small"
            secondary
            :title="`${template.description}；结果示例：${template.sample}`"
            @click="handleApplyTemplate(template)"
          >
            {{ template.name }}
          </n-button>
        </div>

        <div class="expression-divider" aria-hidden="true" />

        <n-input
          v-model:value="path"
          placeholder="如：$.store.book[?@.price < 10].title"
          class="path-input"
          aria-label="JSONPath 表达式"
        >
          <template #prefix><code>JSONPath</code></template>
        </n-input>

        <n-alert v-if="diagramResult.error" type="warning" title="表达式无效" class="error-alert">
          {{ diagramResult.error }}
        </n-alert>
      </n-card>

      <div class="diagram-section">
        <n-card>
          <template #header>
            <strong>语法图</strong>
        </template>
        <template #header-extra>
          <n-space :size="8" wrap>
            <n-button size="small" secondary :disabled="!diagramResult.svg" @click="handleOpenDiagramModal">
              全屏查看
            </n-button>
            <n-button size="small" secondary :disabled="!diagramResult.svg" @click="handleDownloadSvg">
              下载 SVG
            </n-button>
            <n-button
              size="small"
              secondary
              :loading="isExportingPng"
              :disabled="!diagramResult.svg"
              @click="handleDownloadPng"
            >
              下载 PNG
            </n-button>
            <n-button size="small" secondary :disabled="!diagramResult.svg" @click="handleCopyDiagram">
              复制 SVG
            </n-button>
          </n-space>
        </template>

        <div v-if="diagramResult.svg" class="diagram-legend" aria-label="语法图颜色图例">
          <span v-for="item in diagramLegend" :key="item.tone">
            <i :class="['legend-swatch', `legend-swatch--${item.tone}`]" />
            {{ item.label }}
            <n-tooltip trigger="click" placement="top">
              <template #trigger>
                <button
                  type="button"
                  class="legend-tip-trigger"
                  :aria-label="`${item.label}说明`"
                  @keydown.enter.prevent="$event.currentTarget.click()"
                  @keydown.space.prevent="$event.currentTarget.click()"
                >
                  <TheIcon icon="material-symbols:info-outline" :size="14" />
                </button>
              </template>
              <div class="legend-tip-content">{{ item.tip }}</div>
            </n-tooltip>
          </span>
        </div>
        <div v-if="diagramResult.svg" ref="diagramHost" class="diagram-viewport">
          <div class="diagram-canvas" v-html="diagramResult.svg" />
        </div>
        <n-empty v-else-if="!path" description="输入 JSONPath 表达式以查看语法图" />
          <n-alert v-else type="warning">
            请先修正上方表达式错误，修正后自动生成语法图。
          </n-alert>
        </n-card>
      </div>

      <n-modal
        v-model:show="isDiagramModalVisible"
        preset="card"
        title="JSONPath 语法图"
        class="kc-modal-squircle jsonpath-diagram-modal"
        :mask-closable="true"
        :close-on-esc="true"
      >
        <div class="diagram-viewport diagram-viewport--modal">
          <div class="diagram-canvas" v-html="diagramResult.svg" />
        </div>
      </n-modal>
    </div>
  </AppPage>
</template>

<script setup>
import AppPage from '@/components/page/AppPage.vue'
import useJsonPathTester from '@/composables/useJsonPathTester'
import { copyTextToClipboard } from '@/utils/common/common'
import { buildPathDiagram, DEFAULT_PATH_DIAGRAM_PALETTE } from './pathDiagram'
import { JSON_PATH_TEMPLATES } from './jsonPathData'

defineOptions({ name: 'JSONPath解析' })

const jsonPathTemplates = JSON_PATH_TEMPLATES
const diagramLegend = [
  { tone: 'root', label: '根节点', tip: '$ 表示完整 JSON 文档，是所有绝对查询的起点；过滤器中的 $ 仍指向这个根节点。' },
  { tone: 'name', label: '成员', tip: '按对象成员名选择值，点号与括号写法等价，成员名区分大小写；数组和标量没有可选择的对象成员。' },
  { tone: 'index', label: '索引与切片', tip: '索引只用于数组，从 0 开始，负数从末尾计数；切片起点包含、终点不包含，支持自定义步长和反向选择。' },
  { tone: 'wildcard', label: '通配符', tip: '* 选择当前对象的全部成员值或数组的全部元素；递归段会先扩展到当前节点及其全部后代。' },
  { tone: 'filter', label: '筛选', tip: '[?...] 对当前对象的成员值或数组元素逐个求值，支持存在性判断、严格比较、逻辑组合与标准函数。' },
]
const isDiagramModalVisible = ref(false)
const diagramHost = ref(null)
const isExportingPng = ref(false)

const {
  path,
  jsonText,
  matches,
  totalMatches,
  queryError,
  isQuerying,
  diagramResult,
  remainingMatchCount,
  handleApplyTemplate,
} = useJsonPathTester()

const formatValue = (value) => JSON.stringify(value, null, 2)

const resolveCssColor = (value) => {
  const probe = document.createElement('span')
  probe.style.color = value
  probe.style.display = 'none'
  document.body.appendChild(probe)
  const resolved = getComputedStyle(probe).color
  probe.remove()
  const match = resolved.match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)$/)
  if (!match) return resolved
  const channels = match.slice(1, 4).map((channel) => Math.round(Number(channel) * 255))
  return match[4] === undefined
    ? `rgb(${channels.join(', ')})`
    : `rgba(${channels.join(', ')}, ${match[4]})`
}

const resolveDiagramPalette = () => {
  const styles = getComputedStyle(diagramHost.value || document.documentElement)
  const resolve = (name) => styles.getPropertyValue(name).trim()
  const background = resolve('--kc-surface') || DEFAULT_PATH_DIAGRAM_PALETTE.background
  const primary = resolve('--primary-color') || DEFAULT_PATH_DIAGRAM_PALETTE.tones.root.stroke
  const info = resolve('--info-color') || DEFAULT_PATH_DIAGRAM_PALETTE.tones.name.stroke
  const success = resolve('--success-color') || DEFAULT_PATH_DIAGRAM_PALETTE.tones.index.stroke
  const warning = resolve('--warning-color') || DEFAULT_PATH_DIAGRAM_PALETTE.tones.wildcard.stroke
  const soft = (color) => resolveCssColor(`color-mix(in srgb, ${color} 12%, ${background})`)
  return {
    rail: resolve('--kc-text-3') || DEFAULT_PATH_DIAGRAM_PALETTE.rail,
    text: resolve('--kc-text-1') || DEFAULT_PATH_DIAGRAM_PALETTE.text,
    label: resolve('--kc-text-2') || DEFAULT_PATH_DIAGRAM_PALETTE.label,
    background,
    tones: {
      root: { fill: soft(primary), stroke: primary },
      name: { fill: soft(info), stroke: info },
      index: { fill: soft(success), stroke: success },
      wildcard: { fill: soft(warning), stroke: warning },
      filter: { fill: soft(primary), stroke: primary },
    },
  }
}

const buildExportSvg = () => {
  if (!diagramResult.value.ast) return ''
  return buildPathDiagram(diagramResult.value.ast, { palette: resolveDiagramPalette() })
}

const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 0)
}

const handleDownloadSvg = () => {
  const svg = buildExportSvg()
  if (!svg) return
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), 'jsonpath-diagram.svg')
  window.$message?.success('SVG 下载成功')
}

const handleDownloadPng = async () => {
  const svg = buildExportSvg()
  const sourceSvg = diagramHost.value?.querySelector('svg')
  if (!svg || !sourceSvg) return

  isExportingPng.value = true
  let imageUrl = ''
  try {
    const width = sourceSvg.viewBox.baseVal.width
    const height = sourceSvg.viewBox.baseVal.height
    const scale = 2
    imageUrl = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
    const image = new Image()
    await new Promise((resolve, reject) => {
      image.onload = resolve
      image.onerror = reject
      image.src = imageUrl
    })

    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(width * scale)
    canvas.height = Math.ceil(height * scale)
    const context = canvas.getContext('2d')
    context.fillStyle = resolveDiagramPalette().background
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.scale(scale, scale)
    context.drawImage(image, 0, 0, width, height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error('PNG encoding failed')
    downloadBlob(blob, 'jsonpath-diagram.png')
    window.$message?.success('PNG 下载成功')
  } catch (error) {
    console.error(error)
    window.$message?.error('暂时无法导出 PNG，请改用 SVG')
  } finally {
    if (imageUrl) URL.revokeObjectURL(imageUrl)
    isExportingPng.value = false
  }
}

const handleCopyDiagram = () => {
  const svg = buildExportSvg()
  if (svg) copyTextToClipboard(svg, '语法图 SVG 已复制')
}

const handleOpenDiagramModal = () => {
  isDiagramModalVisible.value = true
}
</script>

<style lang="scss" scoped>
.jsonpath-page {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
}

.engine-label,
.query-summary {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.primary-workspace {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-4);
  align-items: stretch;
}

.match-card :deep(.n-card__content) {
  display: flex;
  flex-direction: column;
}

.match-card :deep(.n-empty) {
  flex: 1;
  justify-content: center;
}

.json-input {
  width: 100%;
  height: 320px;
  margin: 0;
  padding: var(--kc-space-3);
  resize: none;
  overflow: auto;
  color: var(--kc-text-1);
  caret-color: var(--kc-text-1);
  background: transparent;
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
  outline: none;
  font-family: var(--kc-font-mono, monospace);
  font-size: var(--kc-fs-sm);
  font-weight: var(--kc-fw-regular);
  line-height: 1.65;
  letter-spacing: normal;
  tab-size: 4;
  white-space: pre-wrap;
  word-break: break-all;
  overflow-wrap: anywhere;
  transition: border-color var(--kc-dur-fast);
}

.json-input:focus {
  border-color: var(--primary-color);
}

.match-list {
  display: grid;
  align-content: start;
  gap: var(--kc-space-3);
  height: 320px;
  overflow: auto;
}

.match-item {
  min-width: 0;
  padding: var(--kc-space-3);
  background: var(--kc-surface-subtle);
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
}

.match-header {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  margin-bottom: var(--kc-space-2);
}

.match-header :deep(.n-tag) {
  flex: none;
}

.match-path,
.match-value {
  font-family: var(--kc-font-mono, monospace);
}

.match-path {
  min-width: 0;
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
  line-height: 1.8;
  overflow-wrap: anywhere;
}

.match-value {
  margin: 0;
  color: var(--kc-text-1);
  font-size: var(--kc-fs-sm);
  white-space: pre-wrap;
  word-break: break-all;
}

.template-options {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(144px, 1fr));
  gap: var(--kc-space-2);
}

.template-options :deep(.n-button) {
  width: 100%;
}

.expression-divider {
  height: 1px;
  margin: var(--kc-space-4) 0;
  background: linear-gradient(90deg, transparent, var(--kc-border), transparent);
}

.path-input :deep(input) {
  font-family: var(--kc-font-mono, monospace);
}

.error-alert {
  margin-top: var(--kc-space-4);
}

.diagram-section {
  min-width: 0;
  background: var(--kc-surface);
}

.diagram-legend {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kc-space-2) var(--kc-space-4);
  margin-bottom: var(--kc-space-3);
  color: var(--kc-text-2);
  font-size: var(--kc-fs-xs);
}

.diagram-legend > span {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-1);
}

.legend-tip-trigger {
  display: inline-flex;
  align-items: center;
  padding: 0;
  color: var(--kc-text-3);
  background: transparent;
  border: 0;
  outline: none;
  cursor: help;
}

.legend-tip-trigger:hover,
.legend-tip-trigger:focus-visible {
  color: var(--kc-text-1);
}

.legend-tip-content {
  max-width: 280px;
  white-space: normal;
  line-height: 1.6;
}

.legend-swatch {
  width: 12px;
  height: 12px;
  border: 1px solid;
  border-radius: var(--kc-radius-xs);
}

.legend-swatch--root,
.legend-swatch--filter {
  background: color-mix(in srgb, var(--primary-color) 10%, var(--kc-surface));
  border-color: var(--primary-color);
}

.legend-swatch--name {
  background: color-mix(in srgb, var(--info-color) 10%, var(--kc-surface));
  border-color: var(--info-color);
}

.legend-swatch--index {
  background: color-mix(in srgb, var(--success-color) 10%, var(--kc-surface));
  border-color: var(--success-color);
}

.legend-swatch--wildcard {
  background: color-mix(in srgb, var(--warning-color) 12%, var(--kc-surface));
  border-color: var(--warning-color);
}

.diagram-viewport {
  max-height: 420px;
  padding: var(--kc-space-3);
  overflow: auto;
  background: var(--kc-surface-subtle);
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
}

.diagram-canvas {
  display: flex;
  justify-content: center;
  width: max-content;
  min-width: 100%;
}

.diagram-viewport :deep(.jsonpath-diagram) {
  display: block;
  flex: none;
  max-width: none;
}

.diagram-viewport :deep(.jsonpath-diagram > rect) {
  fill: var(--kc-surface-subtle);
}

.diagram-viewport :deep(.jsonpath-diagram path) {
  stroke: var(--kc-text-3);
}

.diagram-viewport :deep(.jsonpath-diagram polygon) {
  fill: var(--kc-text-3);
}

.diagram-viewport :deep(.jsonpath-diagram text) {
  fill: var(--kc-text-1);
}

.diagram-viewport :deep(.jsonpath-diagram .segment-label) {
  fill: var(--kc-text-2);
}

.diagram-viewport :deep(.segment-rect) {
  fill: none;
  stroke: var(--kc-text-3);
}

.diagram-viewport :deep(.jsonpath-node--root),
.diagram-viewport :deep(.jsonpath-node--filter) {
  fill: color-mix(in srgb, var(--primary-color, #F4511E) 10%, var(--kc-surface));
  stroke: var(--primary-color, #F4511E);
}

.diagram-viewport :deep(.jsonpath-node--name) {
  fill: color-mix(in srgb, var(--info-color, #2080F0) 10%, var(--kc-surface));
  stroke: var(--info-color, #2080F0);
}

.diagram-viewport :deep(.jsonpath-node--index) {
  fill: color-mix(in srgb, var(--success-color, #18A058) 10%, var(--kc-surface));
  stroke: var(--success-color, #18A058);
}

.diagram-viewport :deep(.jsonpath-node--wildcard) {
  fill: color-mix(in srgb, var(--warning-color, #F0A020) 12%, var(--kc-surface));
  stroke: var(--warning-color, #F0A020);
}

:global(.jsonpath-diagram-modal) {
  width: fit-content;
  min-width: min(320px, calc(100vw - 48px));
  max-width: 95vw;
  height: auto;
  max-height: 95vh;
}

:global(.jsonpath-diagram-modal > .n-card__content) {
  flex: 1;
  min-height: 0;
  max-height: none;
  overflow: auto;
}

:global(.jsonpath-diagram-modal .diagram-viewport) {
  max-height: none;
  overflow: visible;
}

@media (max-width: 991px) {
  .primary-workspace {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 666px) {
  .json-input {
    height: 260px;
  }

  .match-list {
    height: auto;
    max-height: 400px;
  }

  .diagram-viewport {
    padding: var(--kc-space-2);
  }
}
</style>
