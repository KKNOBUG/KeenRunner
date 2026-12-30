<template>
  <AppPage>
    <div class="regex-page">
      <div class="primary-workspace">
        <n-card class="test-card">
          <template #header>
            <strong>测试内容</strong>
          </template>
          <template #header-extra>
            <span class="match-summary">
              {{ matchSummary }}
            </span>
          </template>

          <div class="test-editor">
            <pre ref="highlightLayer" class="test-highlight" aria-hidden="true"><span
              v-for="(segment, index) in highlightSegments"
              :key="index"
              :class="['highlight-segment', { 'highlight-primary': segment.tone === 0, 'highlight-secondary': segment.tone === 1 }]"
              v-text="segment.text"
            /><span v-text="'\n'" /></pre>
            <textarea
              v-model="testText"
              class="test-input"
              placeholder="在此输入测试文本……"
              aria-label="测试内容"
              spellcheck="false"
              @scroll="handleTextScroll"
            />
          </div>
          <div v-if="highlightLimitReached" class="limit-hint">
            命中较多，仅高亮前 2000 处非零长度匹配。
          </div>
        </n-card>

        <n-card class="match-card">
          <template #header>
            <strong>匹配详情</strong>
          </template>
          <template #header-extra>
            <span v-if="remainingMatchCount" class="match-summary">
              前 50 条，还有 {{ remainingMatchCount }} 条
            </span>
          </template>

          <n-alert v-if="matchError" type="warning" title="无法完成匹配">
            {{ matchError }}
          </n-alert>
          <div v-else-if="matches.length" class="match-list">
            <article v-for="(match, index) in matches" :key="`${match.index}-${index}`" class="match-item">
              <div class="match-header">
                <n-tag size="small" type="info">匹配 {{ index + 1 }}</n-tag>
                <code class="match-range">[{{ match.index }}–{{ match.end }}]</code>
              </div>
              <code class="match-value">{{ formatValue(match.value) }}</code>
              <div v-if="match.groups.length" class="group-list">
                <div v-for="group in match.groups" :key="`group-${group.number}`" class="group-item">
                  <strong>组 {{ group.number }}<template v-if="group.name"> · {{ group.name }}</template></strong>
                  <code v-if="group.matched">{{ formatValue(group.value) }}</code>
                  <span v-else class="unmatched-group">未参与匹配</span>
                </div>
              </div>
            </article>
          </div>
          <n-empty
            v-else
            :description="isMatching ? '正在计算匹配结果…' : !pattern || !testText ? '匹配结果将显示在此处' : '无匹配'"
          />
        </n-card>
      </div>

      <n-card>
        <template #header>
          <strong>表达式</strong>
        </template>
        <template #header-extra>
          <code class="engine-label">JavaScript RegExp</code>
        </template>

        <div class="template-options" role="group" aria-label="常用匹配模式">
          <n-button
            v-for="template in regexTemplates"
            :key="template.name"
            size="small"
            secondary
            :title="`${template.description}；匹配示例：${template.sample}`"
            @click="handleApplyTemplate(template)"
          >
            {{ template.name }}
          </n-button>
        </div>

        <div class="expression-divider" aria-hidden="true" />

        <div class="flag-list" aria-label="正则表达式标志位">
          <n-button
            v-for="flag in regexFlags"
            :key="flag.key"
            size="small"
            :secondary="flags[flag.key]"
            :type="flags[flag.key] ? 'primary' : 'default'"
            :title="flag.description"
            :aria-pressed="flags[flag.key]"
            @click="handleToggleFlag(flag.key)"
          >
            <code>{{ flag.key }}</code>&nbsp;{{ flag.label }}
          </n-button>
        </div>

        <n-input
          v-model:value="pattern"
          placeholder="如：(?<word>[A-Za-z]+)-(\d+)"
          class="pattern-input"
          aria-label="正则表达式"
        >
          <template #prefix><code>/</code></template>
          <template #suffix><code>/{{ activeFlags }}</code></template>
        </n-input>
      </n-card>

      <div class="railroad-section">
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
          <div
            v-if="diagramResult.svg"
            ref="diagramHost"
            class="diagram-viewport"
          >
            <div class="diagram-canvas" v-html="diagramResult.svg" />
          </div>
          <n-empty
            v-else-if="!pattern"
            description="输入正则表达式以查看语法图"
          />
          <n-alert v-if="pattern && diagramResult.error" type="warning" class="diagram-error">
            {{ diagramResult.nativeError ? '请先修正上方表达式错误，修正后自动生成语法图。' : '语法图暂无法解析，匹配测试仍可使用。' }}
            <code v-if="!diagramResult.nativeError">{{ diagramResult.error }}</code>
          </n-alert>
        </n-card>
      </div>

      <n-modal
        v-model:show="isDiagramModalVisible"
        preset="card"
        title="语法图"
        class="kc-modal-squircle regex-diagram-modal"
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
import useRegexTester from '@/composables/useRegexTester'
import { copyTextToClipboard } from '@/utils/common/common'
import { buildRailroadDiagram, DEFAULT_DIAGRAM_PALETTE } from './railroadDiagram'
import { REGEX_FLAGS, REGEX_TEMPLATES } from './regexData'

defineOptions({ name: 'Regex解析' })

const regexFlags = REGEX_FLAGS
const regexTemplates = REGEX_TEMPLATES
const diagramLegend = [
  { tone: 'literal', label: '文本', tip: '固定字面内容，按顺序匹配并消耗字符。例如 abc 匹配连续的 abc。' },
  { tone: 'character', label: '字符', tip: '匹配一个符合范围或类别的字符。例如 \\d 匹配一个数字，[a-z] 匹配一个小写字母。' },
  { tone: 'assertion', label: '零宽断言', tip: '只检查位置条件，不消耗字符。例如 ^、$、\\b 和 (?=abc)。' },
  { tone: 'reference', label: '捕获与引用', tip: '捕获组保存匹配内容，反向引用再次匹配该内容。例如 (\\d+)-\\1 匹配 123-123。' },
]
const isDiagramModalVisible = ref(false)
const diagramHost = ref(null)
const highlightLayer = ref(null)
const isExportingPng = ref(false)

const {
  pattern,
  testText,
  flags,
  matches,
  totalMatches,
  matchError,
  isMatching,
  activeFlags,
  diagramResult,
  remainingMatchCount,
  highlightLimitReached,
  highlightSegments,
  handleToggleFlag,
  handleApplyTemplate,
} = useRegexTester()

const matchSummary = computed(() => {
  if (isMatching.value) return '正在匹配…'
  if (matchError.value) return '匹配未完成'
  if (!pattern.value || !testText.value) return '待输入'
  return `找到 ${totalMatches.value} 个匹配`
})
const formatValue = (value) => JSON.stringify(value)

const handleTextScroll = (event) => {
  if (!highlightLayer.value) return
  highlightLayer.value.scrollTop = event.target.scrollTop
  highlightLayer.value.scrollLeft = event.target.scrollLeft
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
  const background = resolve('--kc-surface') || DEFAULT_DIAGRAM_PALETTE.background
  const primary = resolve('--primary-color') || DEFAULT_DIAGRAM_PALETTE.accent
  const info = resolve('--info-color') || DEFAULT_DIAGRAM_PALETTE.tones.literal.stroke
  const success = resolve('--success-color') || DEFAULT_DIAGRAM_PALETTE.tones.character.stroke
  const warning = resolve('--warning-color') || DEFAULT_DIAGRAM_PALETTE.tones.assertion.stroke
  const soft = (color) => resolveCssColor(`color-mix(in srgb, ${color} 12%, ${background})`)
  return {
    rail: resolve('--kc-text-3') || DEFAULT_DIAGRAM_PALETTE.rail,
    text: resolve('--kc-text-1') || DEFAULT_DIAGRAM_PALETTE.text,
    label: resolve('--kc-text-2') || DEFAULT_DIAGRAM_PALETTE.label,
    groupStroke: primary,
    accent: primary,
    quantifier: resolve('--kc-text-2') || DEFAULT_DIAGRAM_PALETTE.quantifier,
    background,
    tones: {
      literal: { fill: soft(info), stroke: info },
      character: { fill: soft(success), stroke: success },
      assertion: { fill: soft(warning), stroke: warning },
      reference: { fill: soft(primary), stroke: primary },
    },
  }
}

const buildExportSvg = () => {
  if (!diagramResult.value.ast) return ''
  return buildRailroadDiagram(diagramResult.value.ast, {
    flags: activeFlags.value,
    palette: resolveDiagramPalette(),
  })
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
  downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), 'regex-railroad.svg')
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
    downloadBlob(blob, 'regex-railroad.png')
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
.regex-page {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
}

.engine-label,
.match-summary,
.limit-hint {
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

.pattern-input :deep(input) {
  font-family: var(--kc-font-mono, monospace);
}

.flag-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kc-space-2);
  margin-bottom: var(--kc-space-3);
}

.railroad-section {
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

.legend-swatch--literal {
  background: color-mix(in srgb, var(--info-color) 10%, var(--kc-surface));
  border-color: var(--info-color);
}

.legend-swatch--character {
  background: color-mix(in srgb, var(--success-color) 10%, var(--kc-surface));
  border-color: var(--success-color);
}

.legend-swatch--assertion {
  background: color-mix(in srgb, var(--warning-color) 12%, var(--kc-surface));
  border-color: var(--warning-color);
}

.legend-swatch--reference {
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

:global(.regex-diagram-modal) {
  width: fit-content;
  min-width: min(320px, calc(100vw - 48px));
  max-width: 95vw;
  height: auto;
  max-height: 95vh;
}

:global(.regex-diagram-modal > .n-card__content) {
  flex: 1;
  min-height: 0;
  max-height: none;
  overflow: auto;
}

:global(.regex-diagram-modal .diagram-viewport) {
  max-height: none;
  overflow: visible;
}

.diagram-canvas {
  display: flex;
  justify-content: center;
  width: max-content;
  min-width: 100%;
}

.diagram-viewport :deep(.railroad-diagram) {
  display: block;
  flex: none;
  max-width: none;
}

.diagram-viewport :deep(.railroad-diagram path) {
  stroke: var(--kc-text-3);
}

.diagram-viewport :deep(.railroad-node--literal) {
  fill: color-mix(in srgb, var(--info-color, #2080F0) 10%, var(--kc-surface));
  stroke: var(--info-color, #2080F0);
}

.diagram-viewport :deep(.railroad-node--character) {
  fill: color-mix(in srgb, var(--success-color, #18A058) 10%, var(--kc-surface));
  stroke: var(--success-color, #18A058);
}

.diagram-viewport :deep(.railroad-node--assertion) {
  fill: color-mix(in srgb, var(--warning-color, #F0A020) 12%, var(--kc-surface));
  stroke: var(--warning-color, #F0A020);
}

.diagram-viewport :deep(.railroad-node--reference) {
  fill: color-mix(in srgb, var(--primary-color, #F4511E) 10%, var(--kc-surface));
  stroke: var(--primary-color, #F4511E);
}

.diagram-viewport :deep(.group-rect) {
  fill: none;
}

.diagram-viewport :deep(.group-rect--capture) {
  stroke: var(--primary-color, #F4511E);
}

.diagram-viewport :deep(.group-rect--neutral) {
  stroke: var(--kc-text-3);
}

.diagram-viewport :deep(.group-rect--assertion) {
  stroke: var(--warning-color, #F0A020);
}

.diagram-viewport :deep(.railroad-diagram text) {
  fill: var(--kc-text-1);
}

.diagram-viewport :deep(.railroad-diagram .group-label),
.diagram-viewport :deep(.railroad-diagram .quantifier-label) {
  fill: var(--kc-text-2);
}

.diagram-viewport :deep(.repeat-arrow) {
  fill: var(--kc-text-3);
}

.diagram-viewport :deep(.railroad-diagram circle) {
  fill: var(--primary-color, #F4511E);
}

.diagram-viewport :deep(.railroad-diagram circle[stroke]) {
  fill: var(--kc-surface);
  stroke: var(--primary-color, #F4511E);
}

.diagram-error {
  margin-top: var(--kc-space-3);
}

.diagram-error code {
  display: block;
  margin-top: var(--kc-space-1);
  word-break: break-all;
}

.test-editor {
  position: relative;
  height: 320px;
}

.test-highlight,
.test-input {
  position: absolute;
  inset: 0;
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: var(--kc-space-3);
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
  font-family: var(--kc-font-mono, monospace);
  font-size: var(--kc-fs-sm);
  font-weight: var(--kc-fw-regular);
  line-height: 1.65;
  letter-spacing: normal;
  tab-size: 4;
  white-space: pre-wrap;
  word-break: break-all;
  overflow-wrap: anywhere;
  scrollbar-gutter: stable;
}

.test-highlight {
  overflow: auto;
  color: transparent;
  pointer-events: none;
}

.test-input {
  resize: none;
  overflow: auto;
  color: var(--kc-text-1);
  caret-color: var(--kc-text-1);
  background: transparent;
  outline: none;
  transition: border-color var(--kc-dur-fast);
}

.test-input:focus {
  border-color: var(--primary-color);
}

.highlight-segment {
  color: transparent;
  border-radius: var(--kc-radius-xs);
}

.highlight-primary {
  background: color-mix(in srgb, var(--warning-color) 34%, transparent);
}

.highlight-secondary {
  background: color-mix(in srgb, var(--info-color) 30%, transparent);
}

.limit-hint {
  margin-top: var(--kc-space-2);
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

.match-range,
.match-value,
.group-item code {
  font-family: var(--kc-font-mono, monospace);
}

.match-range {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
}

.match-value {
  display: block;
  color: var(--kc-text-1);
  white-space: pre-wrap;
  word-break: break-all;
}

.group-list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kc-space-2);
  margin-top: var(--kc-space-3);
}

.group-item {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-2);
  max-width: 100%;
  padding: var(--kc-space-1) var(--kc-space-2);
  color: var(--kc-text-2);
  background: var(--kc-surface);
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-xs);
  font-size: var(--kc-fs-xs);
}

.group-item code {
  min-width: 0;
  overflow-wrap: anywhere;
}

.unmatched-group {
  color: var(--kc-text-3);
}

@media (max-width: 991px) {
  .primary-workspace {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 666px) {
  .test-editor {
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
