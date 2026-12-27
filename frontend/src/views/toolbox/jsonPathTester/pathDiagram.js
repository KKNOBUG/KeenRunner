export const DEFAULT_PATH_DIAGRAM_PALETTE = {
  rail: '#94a3b8',
  text: '#1e293b',
  label: '#64748b',
  background: '#ffffff',
  tones: {
    root: { fill: '#fff7ed', stroke: '#f4511e' },
    name: { fill: '#eff6ff', stroke: '#2080F0' },
    index: { fill: '#ecfdf5', stroke: '#18A058' },
    wildcard: { fill: '#fffbeb', stroke: '#F0A020' },
    filter: { fill: '#f5f3ff', stroke: '#8b5cf6' },
  },
}

const escapeXml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
})[character])

let textMeasureContext
const measureText = (value, fontSize = 12, fontWeight = 500) => {
  if (typeof document !== 'undefined') {
    if (textMeasureContext === undefined) textMeasureContext = document.createElement('canvas').getContext('2d')
    if (textMeasureContext) {
      textMeasureContext.font = `${fontWeight} ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
      return textMeasureContext.measureText(String(value)).width
    }
  }
  return Array.from(String(value)).reduce((width, character) => (
    width + (character.codePointAt(0) > 255 ? fontSize : fontSize * 0.62)
  ), 0)
}

const compactText = (value, limit = 48) => {
  const characters = Array.from(String(value))
  return characters.length > limit ? `${characters.slice(0, limit).join('')}…` : characters.join('')
}

const svgText = (x, y, value, palette, options = {}) => (
  `<text x="${x}" y="${y}" text-anchor="${options.anchor || 'middle'}" font-size="${options.size || 12}" font-weight="${options.weight || 500}" fill="${options.color || palette.text}"${options.className ? ` class="${options.className}"` : ''}>${escapeXml(value)}</text>`
)

const createSelectorNode = (selector, palette) => {
  const labels = {
    name: `成员 · ${JSON.stringify(selector.value)}`,
    index: `索引 · ${selector.value}`,
    wildcard: '通配符 · 全部子级',
    slice: `切片 · ${selector.raw}`,
    filter: `筛选 · ${selector.raw.slice(1)}`,
  }
  const tones = { name: 'name', index: 'index', slice: 'index', wildcard: 'wildcard', filter: 'filter' }
  const label = compactText(labels[selector.type])
  const tone = tones[selector.type]
  const colors = palette.tones[tone]
  const width = Math.ceil(Math.max(112, Math.min(560, measureText(label) + 24)))
  return {
    width,
    height: 32,
    svg: [
      `<g><title>${escapeXml(labels[selector.type])}</title>`,
      `<rect class="jsonpath-node jsonpath-node--${tone}" x="0" y="0" width="${width}" height="32" rx="6" fill="${colors.fill}" stroke="${colors.stroke}" stroke-width="1.4" />`,
      svgText(width / 2, 20, label, palette, { className: 'node-text' }),
      '</g>',
    ].join(''),
  }
}

const createRootNode = (palette) => {
  const width = 112
  const height = 32
  const colors = palette.tones.root
  return {
    width,
    height,
    mid: 16,
    svg: [
      '<g><title>从完整 JSON 文档开始查询</title>',
      `<rect class="jsonpath-node jsonpath-node--root" x="0" y="0" width="${width}" height="${height}" rx="6" fill="${colors.fill}" stroke="${colors.stroke}" stroke-width="1.4" />`,
      svgText(width / 2, 20, '$ · 根节点', palette, { className: 'node-text' }),
      '</g>',
    ].join(''),
  }
}

const createSegmentNode = (segment, palette) => {
  const selectorNodes = segment.selectors.map((selector) => createSelectorNode(selector, palette))
  const contentWidth = Math.max(...selectorNodes.map((node) => node.width))
  const title = segment.type === 'descendant' ? '递归 · 当前节点及全部后代' : '子级 · 直接成员或元素'
  const width = Math.max(contentWidth + 24, measureText(title, 12, 600) + 24)
  const contentHeight = selectorNodes.reduce((total, node) => total + node.height, 0) + (selectorNodes.length - 1) * 8
  const contentY = 30
  const height = contentY + contentHeight + 12
  const mid = contentY + selectorNodes[0].height / 2
  const parts = [
    `<g><title>${escapeXml(segment.raw)}</title>`,
    `<rect class="segment-rect segment-rect--${segment.type}" x="0" y="0" width="${width}" height="${height}" rx="8" fill="none" stroke="${palette.label}" stroke-width="1.2" stroke-dasharray="${segment.type === 'descendant' ? '5 3' : 'none'}" />`,
    svgText(12, 18, title, palette, { anchor: 'start', size: 11, weight: 600, color: palette.label, className: 'segment-label' }),
  ]
  let y = contentY
  selectorNodes.forEach((node) => {
    const x = (width - node.width) / 2
    parts.push(`<g transform="translate(${x}, ${y})">${node.svg}</g>`)
    y += node.height + 8
  })
  parts.push('</g>')
  return { width, height, mid, svg: parts.join('') }
}

export function buildPathDiagram(ast, options = {}) {
  if (!ast) return ''
  const palette = options.palette || DEFAULT_PATH_DIAGRAM_PALETTE
  const nodes = [createRootNode(palette), ...ast.segments.map((segment) => createSegmentNode(segment, palette))]
  const gap = 36
  const padding = 24
  const contentWidth = nodes.reduce((total, node) => total + node.width, 0) + gap * (nodes.length - 1)
  const contentHeight = Math.max(...nodes.map((node) => node.height))
  const width = Math.ceil(contentWidth + padding * 2)
  const height = Math.ceil(contentHeight + padding * 2 + 20)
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

  return `<svg xmlns="http://www.w3.org/2000/svg" class="jsonpath-diagram" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="JSONPath 语法图"><rect width="100%" height="100%" fill="${palette.background}" rx="8" /><g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">${parts.join('')}</g></svg>`
}
