const MAX_DIAGRAM_WIDTH = 12000
const MAX_DIAGRAM_HEIGHT = 2000
const MAX_DIAGRAM_AREA = 4000000

export const DEFAULT_XPATH_DIAGRAM_PALETTE = {
  rail: '#94a3b8',
  text: '#1e293b',
  label: '#64748b',
  background: '#ffffff',
  tones: {
    root: { fill: '#fff7ed', stroke: '#f4511e' },
    name: { fill: '#eff6ff', stroke: '#2080F0' },
    axis: { fill: '#ecfdf5', stroke: '#18A058' },
    predicate: { fill: '#fffbeb', stroke: '#F0A020' },
    value: { fill: '#f5f3ff', stroke: '#8b5cf6' },
  },
}

const AXIS_LABELS = {
  attribute: '属性轴',
  child: '子元素轴',
  descendant: '后代轴',
  parent: '父节点轴',
  self: '自身轴',
  'descendant-or-self': '自身及后代轴',
  ancestor: '祖先轴',
  'ancestor-or-self': '自身及祖先轴',
  following: '后续节点轴',
  'following-sibling': '后续兄弟轴',
  preceding: '前序节点轴',
  'preceding-sibling': '前序兄弟轴',
  namespace: '命名空间轴',
}

const escapeXml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
})[character])

const SVG_FONT_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

let textMeasureContext
const measureText = (value, fontSize = 12, fontWeight = 500) => {
  if (typeof document !== 'undefined') {
    if (textMeasureContext === undefined) textMeasureContext = document.createElement('canvas').getContext('2d')
    if (textMeasureContext) {
      textMeasureContext.font = `${fontWeight} ${fontSize}px ${SVG_FONT_FAMILY}`
      return textMeasureContext.measureText(String(value)).width
    }
  }
  return Array.from(String(value)).reduce((width, character) => (
    width + (character.codePointAt(0) > 255 ? fontSize : fontSize * 0.62)
  ), 0)
}

const compactText = (value, limit = 56) => {
  const characters = Array.from(String(value))
  return characters.length > limit ? `${characters.slice(0, limit).join('')}…` : characters.join('')
}

const svgText = (x, y, value, palette, options = {}) => (
  `<text x="${x}" y="${y}" text-anchor="${options.anchor || 'middle'}" font-family="${SVG_FONT_FAMILY}" font-size="${options.size || 12}" font-weight="${options.weight || 500}" fill="${options.color || palette.text}"${options.className ? ` class="${options.className}"` : ''}>${escapeXml(value)}</text>`
)

const createBox = (label, tone, title, palette) => {
  const colors = palette.tones[tone]
  const displayLabel = compactText(label)
  const width = Math.ceil(Math.max(112, Math.min(640, measureText(displayLabel) + 24)))
  return {
    width,
    height: 32,
    svg: [
      `<g><title>${escapeXml(title || label)}</title>`,
      `<rect class="xpath-node xpath-node--${tone}" x="0" y="0" width="${width}" height="32" rx="6" fill="${colors.fill}" stroke="${colors.stroke}" stroke-width="1.4" />`,
      svgText(width / 2, 20, displayLabel, palette, { className: 'node-text' }),
      '</g>',
    ].join(''),
  }
}

const createRootNode = (absolute, palette) => createBox(
  absolute ? '/ · 文档根' : '上下文节点（文档根 /）',
  'root',
  absolute ? '从 XML 文档根节点开始' : '相对路径以文档根节点（/）为上下文节点',
  palette,
)

const createStepNode = (step, palette) => {
  const relationLabel = step.relation === 'descendant' ? '后代 · //' : step.relation === 'child' ? '直接子级 · /' : '相对路径'
  const axisLabel = AXIS_LABELS[step.axis] || `${step.axis} 轴`
  const boxes = [createBox(step.base, step.axis === 'child' ? 'name' : 'axis', `${axisLabel}：${step.base}`, palette)]
  step.predicates.forEach((predicate) => {
    boxes.push(createBox(`谓词 · [${predicate}]`, 'predicate', `在当前步骤候选节点上筛选：${predicate}`, palette))
  })
  const contentWidth = Math.max(...boxes.map((box) => box.width))
  const width = Math.max(contentWidth + 24, measureText(relationLabel, 11, 600) + 24)
  const contentHeight = boxes.reduce((total, box) => total + box.height, 0) + (boxes.length - 1) * 8
  const contentY = 30
  const height = contentY + contentHeight + 12
  const parts = [
    `<g><title>${escapeXml(step.raw)}</title>`,
    `<rect class="step-rect step-rect--${step.relation}" x="0" y="0" width="${width}" height="${height}" rx="8" fill="none" stroke="${palette.label}" stroke-width="1.2" stroke-dasharray="${step.relation === 'descendant' ? '5 3' : 'none'}" />`,
    svgText(12, 18, relationLabel, palette, { anchor: 'start', size: 11, weight: 600, color: palette.label, className: 'step-label' }),
  ]
  let y = contentY
  boxes.forEach((box) => {
    const x = (width - box.width) / 2
    parts.push(`<g transform="translate(${x}, ${y})">${box.svg}</g>`)
    y += box.height + 8
  })
  parts.push('</g>')
  return { width, height, svg: parts.join('') }
}

const createExpressionNode = (expression, palette) => createBox(
  `值表达式 · ${expression.raw}`,
  'value',
  '该表达式返回节点集合、字符串、数字或布尔值，具体类型由原生 XPath 引擎决定',
  palette,
)

const createUnionNode = (branches, palette) => {
  const boxes = branches.map((branch, index) => createBox(`分支 ${index + 1} · ${branch.raw}`, 'value', branch.raw, palette))
  const contentWidth = Math.max(...boxes.map((box) => box.width))
  const width = Math.max(contentWidth + 24, 144)
  const contentHeight = boxes.reduce((total, box) => total + box.height, 0) + (boxes.length - 1) * 8
  const contentY = 30
  const height = contentY + contentHeight + 12
  const parts = [
    '<g><title>节点并集：去除重复节点并按文档顺序返回</title>',
    `<rect class="step-rect" x="0" y="0" width="${width}" height="${height}" rx="8" fill="none" stroke="${palette.label}" stroke-width="1.2" />`,
    svgText(12, 18, '并集 · |', palette, { anchor: 'start', size: 11, weight: 600, color: palette.label, className: 'step-label' }),
  ]
  let y = contentY
  boxes.forEach((box) => {
    const x = (width - box.width) / 2
    parts.push(`<g transform="translate(${x}, ${y})">${box.svg}</g>`)
    y += box.height + 8
  })
  parts.push('</g>')
  return { width, height, svg: parts.join('') }
}

const createNodes = (ast, palette) => {
  if (ast.branches.length > 1) return [createRootNode(true, palette), createUnionNode(ast.branches, palette)]
  const branch = ast.branches[0]
  if (branch.type === 'expression') return [createRootNode(false, palette), createExpressionNode(branch, palette)]
  return [createRootNode(branch.absolute, palette), ...branch.steps.map((step) => createStepNode(step, palette))]
}

export function buildXPathDiagram(ast, options = {}) {
  if (!ast) return ''
  const palette = options.palette || DEFAULT_XPATH_DIAGRAM_PALETTE
  const nodes = createNodes(ast, palette)
  const gap = 36
  const padding = 24
  const contentWidth = nodes.reduce((total, node) => total + node.width, 0) + gap * (nodes.length - 1)
  const contentHeight = Math.max(...nodes.map((node) => node.height))
  const width = Math.ceil(contentWidth + padding * 2)
  const height = Math.ceil(contentHeight + padding * 2)
  if (width > MAX_DIAGRAM_WIDTH || height > MAX_DIAGRAM_HEIGHT || width * height > MAX_DIAGRAM_AREA) {
    throw new Error('语法图尺寸超出限制，请减少路径步骤、谓词或并集分支')
  }
  const parts = []
  let x = padding

  nodes.forEach((node, index) => {
    const y = padding + (contentHeight - node.height) / 2
    parts.push(`<g transform="translate(${x}, ${y})">${node.svg}</g>`)
    x += node.width
    if (index < nodes.length - 1) {
      const lineY = padding + contentHeight / 2
      parts.push(`<path d="M${x} ${lineY} H${x + gap}" fill="none" stroke="${palette.rail}" stroke-width="1.8" stroke-linecap="round" />`)
      parts.push(`<polygon points="${x + gap - 7},${lineY - 4} ${x + gap - 7},${lineY + 4} ${x + gap - 2},${lineY}" fill="${palette.rail}" />`)
      x += gap
    }
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" class="xpath-diagram" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="XPath 语法图"><rect width="100%" height="100%" fill="${palette.background}" rx="8" />${parts.join('')}</svg>`
}
