<template>
  <AppPage>
    <div class="xpath-page">
      <div class="primary-workspace">
        <n-card class="xml-card">
          <template #header>
            <strong>XML 内容</strong>
          </template>
          <template #header-extra>
            <span class="query-summary">
              {{ summaryText }}
            </span>
          </template>
          <textarea
            v-model="xmlText"
            class="xml-input"
            placeholder="在此输入一个完整 XML 文档……"
            aria-label="XML 内容"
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
                <n-tag size="small" type="info">结果 {{ index + 1 }}</n-tag>
                <n-tag size="small">{{ match.kind }}</n-tag>
                <code class="match-path">{{ match.path }}</code>
              </div>
              <pre class="match-value">{{ formatValue(match) }}</pre>
            </article>
          </div>
          <n-empty
            v-else
            :description="isQuerying ? '正在计算匹配结果…' : path && xmlText && !expressionError ? (emptyHint || '无匹配') : '匹配结果将显示在此处'"
          />
        </n-card>
      </div>

      <n-card>
        <template #header>
          <strong>表达式</strong>
        </template>
        <template #header-extra>
          <code class="engine-label">XPath 1.0 · XML</code>
        </template>

        <div class="template-options" role="group" aria-label="常用 XPath 查询">
          <n-button
            v-for="template in xpathTemplates"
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
          placeholder="如：//book[@category='fiction' and price < 10]/title"
          class="path-input"
          aria-label="XPath 表达式"
        >
          <template #prefix><code>XPath</code></template>
        </n-input>

        <n-alert v-if="expressionError" type="warning" title="表达式无效" class="error-alert">
          {{ expressionError }}
        </n-alert>
      </n-card>

      <div class="diagram-section">
        <n-card>
          <template #header>
            <strong>语法图</strong>
          </template>
          <template #header-extra>
            <n-space :size="8" wrap>
              <n-button size="small" secondary :disabled="!hasDiagram" @click="handleOpenDiagramModal">
                全屏查看
              </n-button>
              <n-button size="small" secondary :disabled="!hasDiagram" @click="handleDownloadSvg">
                下载 SVG
              </n-button>
              <n-button
                size="small"
                secondary
                :loading="isExportingPng"
                :disabled="!hasDiagram"
                @click="handleDownloadPng"
              >
                下载 PNG
              </n-button>
              <n-button size="small" secondary :disabled="!hasDiagram" @click="handleCopyDiagram">
                复制 SVG
              </n-button>
            </n-space>
          </template>

          <div v-if="hasDiagram" class="diagram-legend" aria-label="语法图颜色图例">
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
          <div v-if="hasDiagram" ref="diagramHost" class="diagram-viewport">
            <div class="diagram-canvas" v-html="diagramResult.svg" />
          </div>
          <n-empty v-else-if="!path" description="输入 XPath 表达式以查看语法图" />
          <n-alert v-else-if="expressionError" type="warning" class="diagram-error">
            请先修正上方表达式错误，修正后自动生成语法图。
          </n-alert>
          <n-alert v-else type="warning" class="diagram-error">
            语法图暂无法生成，匹配测试仍可使用。
            <code>{{ diagramResult.error }}</code>
          </n-alert>
        </n-card>
      </div>

      <n-modal
        v-model:show="isDiagramModalVisible"
        preset="card"
        title="语法图"
        class="kc-modal-squircle xpath-diagram-modal"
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
import useXPathTester from '@/composables/useXPathTester'
import { copyTextToClipboard } from '@/utils/common/common'
import { buildXPathDiagram, DEFAULT_XPATH_DIAGRAM_PALETTE } from './xpathDiagram'
import { XPATH_TEMPLATES } from './xpathData'

defineOptions({ name: 'XPath解析' })

const xpathTemplates = XPATH_TEMPLATES
const diagramLegend = [
  { tone: 'name', label: '节点测试', tip: '决定当前步骤选择哪类节点。例如 book 选择同名元素，* 选择任意元素，text() 选择文本节点。' },
  { tone: 'axis', label: '轴与路径', tip: '确定查找方向和范围：/ 选择直接子级，// 选择任意深度的后代；parent::、following-sibling:: 等轴沿对应节点关系查找。' },
  { tone: 'predicate', label: '谓词', tip: "在方括号中筛选当前候选节点，位置从 1 开始。例如 [1] 选择首项，[@category='fiction'] 按属性筛选，[price < 10] 按数值条件筛选。" },
  { tone: 'value', label: '值表达式', tip: '对节点集合或值进行计算，可返回字符串、数字、布尔值或节点集合。例如 count(//book) 返回节点数量，//title | //author 返回节点并集。' },
]
const isDiagramModalVisible = ref(false)
const diagramHost = ref(null)
const isExportingPng = ref(false)

const {
  path,
  xmlText,
  matches,
  totalMatches,
  queryError,
  expressionError,
  emptyHint,
  isQuerying,
  diagramResult,
  remainingMatchCount,
  handleApplyTemplate,
} = useXPathTester()

const summaryText = computed(() => {
  if (isQuerying.value) return '正在解析…'
  if (queryError.value || expressionError.value) return '解析未完成'
  if (!path.value || !xmlText.value) return '待输入'
  return `找到 ${totalMatches.value} 项结果`
})
const hasDiagram = computed(() => Boolean(diagramResult.value.svg && !expressionError.value))

const formatValue = (match) => {
  if (match.valueType === 'string') return JSON.stringify(match.value)
  if (['number', 'boolean'].includes(match.valueType)) return String(match.value)
  return match.value
}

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
  const background = resolve('--kc-surface') || DEFAULT_XPATH_DIAGRAM_PALETTE.background
  const primary = resolve('--primary-color') || DEFAULT_XPATH_DIAGRAM_PALETTE.tones.root.stroke
  const info = resolve('--info-color') || DEFAULT_XPATH_DIAGRAM_PALETTE.tones.name.stroke
  const success = resolve('--success-color') || DEFAULT_XPATH_DIAGRAM_PALETTE.tones.axis.stroke
  const warning = resolve('--warning-color') || DEFAULT_XPATH_DIAGRAM_PALETTE.tones.predicate.stroke
  const soft = (color) => resolveCssColor(`color-mix(in srgb, ${color} 12%, ${background})`)
  return {
    rail: resolve('--kc-text-3') || DEFAULT_XPATH_DIAGRAM_PALETTE.rail,
    text: resolve('--kc-text-1') || DEFAULT_XPATH_DIAGRAM_PALETTE.text,
    label: resolve('--kc-text-2') || DEFAULT_XPATH_DIAGRAM_PALETTE.label,
    background,
    tones: {
      root: { fill: soft(primary), stroke: primary },
      name: { fill: soft(info), stroke: info },
      axis: { fill: soft(success), stroke: success },
      predicate: { fill: soft(warning), stroke: warning },
      value: { fill: soft(primary), stroke: primary },
    },
  }
}

const buildExportSvg = () => {
  if (!diagramResult.value.ast || expressionError.value) return ''
  return buildXPathDiagram(diagramResult.value.ast, { palette: resolveDiagramPalette() })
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
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), 'xpath-diagram.svg')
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
    downloadBlob(blob, 'xpath-diagram.png')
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
.xpath-page {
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

.xml-input {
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
  tab-size: 4;
  transition: border-color var(--kc-dur-fast);
}

.xml-input:focus {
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
  display: block;
  margin: 0;
  color: var(--kc-text-1);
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

.legend-swatch--name {
  background: color-mix(in srgb, var(--info-color) 10%, var(--kc-surface));
  border-color: var(--info-color);
}

.legend-swatch--axis {
  background: color-mix(in srgb, var(--success-color) 10%, var(--kc-surface));
  border-color: var(--success-color);
}

.legend-swatch--predicate {
  background: color-mix(in srgb, var(--warning-color) 12%, var(--kc-surface));
  border-color: var(--warning-color);
}

.legend-swatch--value {
  background: color-mix(in srgb, var(--primary-color) 10%, var(--kc-surface));
  border-color: var(--primary-color);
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

.diagram-viewport :deep(.xpath-diagram) {
  display: block;
  flex: none;
  max-width: none;
}

.diagram-viewport :deep(.xpath-diagram > rect) {
  fill: var(--kc-surface);
}

.diagram-viewport :deep(.xpath-diagram path) {
  stroke: var(--kc-text-3);
}

.diagram-viewport :deep(.xpath-diagram polygon) {
  fill: var(--kc-text-3);
}

.diagram-viewport :deep(.xpath-node--root),
.diagram-viewport :deep(.xpath-node--value) {
  fill: color-mix(in srgb, var(--primary-color, #F4511E) 10%, var(--kc-surface));
  stroke: var(--primary-color, #F4511E);
}

.diagram-viewport :deep(.xpath-node--name) {
  fill: color-mix(in srgb, var(--info-color, #2080F0) 10%, var(--kc-surface));
  stroke: var(--info-color, #2080F0);
}

.diagram-viewport :deep(.xpath-node--axis) {
  fill: color-mix(in srgb, var(--success-color, #18A058) 10%, var(--kc-surface));
  stroke: var(--success-color, #18A058);
}

.diagram-viewport :deep(.xpath-node--predicate) {
  fill: color-mix(in srgb, var(--warning-color, #F0A020) 12%, var(--kc-surface));
  stroke: var(--warning-color, #F0A020);
}

.diagram-viewport :deep(.step-rect) {
  fill: none;
  stroke: var(--kc-text-2);
}

.diagram-viewport :deep(.xpath-diagram text) {
  fill: var(--kc-text-1);
}

.diagram-viewport :deep(.xpath-diagram .step-label) {
  fill: var(--kc-text-2);
}

:global(.xpath-diagram-modal) {
  width: fit-content;
  min-width: min(320px, calc(100vw - 48px));
  max-width: 95vw;
  height: auto;
  max-height: 95vh;
}

:global(.xpath-diagram-modal > .n-card__content) {
  flex: 1;
  min-height: 0;
  max-height: none;
  overflow: auto;
}

:global(.xpath-diagram-modal .diagram-viewport) {
  max-height: none;
  overflow: visible;
}

.diagram-error {
  margin-top: var(--kc-space-3);
}

.diagram-error code {
  display: block;
  margin-top: var(--kc-space-1);
  word-break: break-all;
}

@media (max-width: 991px) {
  .primary-workspace {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 666px) {
  .xml-input {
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
