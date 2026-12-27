export const DEFAULT_DIAGRAM_PALETTE = {
  rail: '#94a3b8',
  text: '#1e293b',
  label: '#64748b',
  groupStroke: '#f4511e',
  accent: '#f4511e',
  quantifier: '#F0A020',
  background: '#ffffff',
  tones: {
    literal: { fill: '#eff6ff', stroke: '#2080F0' },
    character: { fill: '#ecfdf5', stroke: '#18A058' },
    assertion: { fill: '#fffbeb', stroke: '#F0A020' },
    reference: { fill: '#fff7ed', stroke: '#F4511E' },
  },
}

const CONTROL_LABELS = {
  '\\n': '换行符',
  '\\r': '回车符',
  '\\t': '制表符',
  '\\v': '垂直制表符',
  '\\f': '换页符',
  '\\b': '退格符',
}

const CHARACTER_TYPE_LABELS = {
  d: '数字 [0-9]',
  D: '非数字 [^0-9]',
  w: '单词字符 [A-Za-z0-9_]',
  W: '非单词字符 [^A-Za-z0-9_]',
  s: '空白字符',
  S: '非空白字符',
}

const CHARACTER_TYPE_DESCRIPTIONS = {
  d: '数字 [0-9]',
  D: '非数字 [^0-9]',
  w: '单词字符 [A-Za-z0-9_]',
  W: '非单词字符',
  s: '空白字符',
  S: '非空白字符',
}

const GROUP_LABELS = {
  nonCapturing: '仅分组',
  lookahead: '正向前瞻',
  negativeLookahead: '负向前瞻',
  lookbehind: '正向后顾',
  negativeLookbehind: '负向后顾',
}

const GROUP_DESCRIPTIONS = {
  nonCapturing: '非捕获组：只组织表达式，不保存捕获结果',
  lookahead: '当前位置后面必须匹配该路径',
  negativeLookahead: '当前位置后面不能匹配该路径',
  lookbehind: '当前位置前面必须匹配该路径',
  negativeLookbehind: '当前位置前面不能匹配该路径',
}

const escapeXml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
})[char])

const measureText = (value, fontSize = 12) => Array.from(String(value)).reduce((width, char) => (
  width + (char.charCodeAt(0) > 255 ? fontSize : fontSize * 0.62)
), 0)

const path = (data, palette) => `<path d="${data}" fill="none" stroke="${palette.rail}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />`

const text = (x, y, value, palette, options = {}) => {
  const size = options.size || 12
  const anchor = options.anchor || 'middle'
  const color = options.color || palette.text
  const weight = options.weight || 500
  const className = options.className ? ` class="${options.className}"` : ''
  return `<text${className} x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" fill="${color}">${escapeXml(value)}</text>`
}

const createNode = (label, palette, options = {}) => {
  const tone = options.tone || 'literal'
  const colors = palette.tones[tone] || palette.tones.literal
  const width = Math.ceil(Math.max(options.minWidth || 48, measureText(label) + 20))
  const description = options.description || label
  return {
    width,
    height: 32,
    mid: 16,
    svg: [
      `<g class="railroad-node-group">`,
      `<title>${escapeXml(description)}</title>`,
      `<rect class="railroad-node railroad-node--${tone}" x="0" y="0" width="${width}" height="32" rx="6" fill="${colors.fill}" stroke="${colors.stroke}" stroke-width="1.4" />`,
      text(width / 2, 20, label, palette, { className: 'node-text' }),
      '</g>',
    ].join(''),
  }
}

const createEmptyNode = (palette) => ({
  width: 40,
  height: 16,
  mid: 8,
  svg: path('M0 8 H40', palette),
})

const wrapGroup = (child, label, palette, options = {}) => {
  const width = Math.ceil(Math.max(child.width + 28, measureText(label, 11) + 28))
  const childX = (width - child.width) / 2
  const childY = 28
  const height = child.height + 42
  const mid = childY + child.mid
  const stroke = options.stroke || palette.groupStroke
  return {
    width,
    height,
    mid,
    svg: [
      `<g><title>${escapeXml(options.description || label)}</title>`,
      `<rect class="group-rect group-rect--${options.tone || 'capture'}" x="0" y="0" width="${width}" height="${height}" rx="8" fill="none" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="5 3" />`,
      text(12, 17, label, palette, { size: 11, anchor: 'start', color: palette.label, weight: 600 }),
      path(`M0 ${mid} H${childX}`, palette),
      `<g transform="translate(${childX}, ${childY})">${child.svg}</g>`,
      path(`M${childX + child.width} ${mid} H${width}`, palette),
      '</g>',
    ].join(''),
  }
}

const renderSequence = (node, context) => {
  if (!node.elements.length) return createEmptyNode(context.palette)
  const children = node.elements.map((element) => renderNode(element, context))
  const mid = Math.max(...children.map((child) => child.mid))
  const height = Math.max(...children.map((child) => mid - child.mid + child.height))
  const gap = 20
  const width = children.reduce((total, child) => total + child.width, 0) + gap * (children.length - 1)
  const parts = []
  let x = 0

  children.forEach((child, index) => {
    parts.push(`<g transform="translate(${x}, ${mid - child.mid})">${child.svg}</g>`)
    x += child.width
    if (index < children.length - 1) {
      parts.push(path(`M${x} ${mid} H${x + gap}`, context.palette))
      x += gap
    }
  })

  return { width, height, mid, svg: parts.join('') }
}

const renderAlternation = (node, context) => {
  const children = node.alternatives.map((alternative) => renderNode(alternative, context))
  const contentWidth = Math.max(...children.map((child) => child.width))
  const width = contentWidth + 72
  const gap = 16
  const offsets = []
  let nextY = 0
  children.forEach((child, index) => {
    offsets.push(nextY)
    nextY += child.height + (index < children.length - 1 ? gap : 0)
  })
  const height = nextY
  const mid = children[0].mid
  const parts = []

  children.forEach((child, index) => {
    const childX = 36 + (contentWidth - child.width) / 2
    const childY = offsets[index]
    const branchMid = childY + child.mid
    if (index === 0) {
      parts.push(path(`M0 ${mid} H${childX}`, context.palette))
      parts.push(path(`M${childX + child.width} ${branchMid} H${width}`, context.palette))
    } else {
      parts.push(path(`M0 ${mid} H18 V${branchMid} H${childX}`, context.palette))
      parts.push(path(`M${childX + child.width} ${branchMid} H${width - 18} V${mid} H${width}`, context.palette))
    }
    parts.push(`<g transform="translate(${childX}, ${childY})">${child.svg}</g>`)
  })

  return { width, height, mid, svg: parts.join('') }
}

const resolveQuantifierLabel = (node) => {
  let label = ''
  if (node.min === 0 && node.max === 1) label = '可选'
  else if (node.max === Infinity) label = `${node.min}+ 次`
  else if (node.min === node.max) label = `恰好 ${node.min} 次`
  else label = `${node.min}～${node.max} 次`
  return `${label}${node.greedy ? '' : ' · 惰性'}`
}

const renderQuantifier = (node, context) => {
  const child = renderNode(node.child, context)
  const childX = 28
  const childY = 24
  const width = child.width + 56
  const mid = childY + child.mid
  const hasRepeat = node.max > 1
  const repeatY = childY + child.height + (hasRepeat ? 16 : 0)
  const labelY = hasRepeat ? repeatY + 15 : childY + child.height + 15
  const height = labelY + 8
  const parts = [
    path(`M0 ${mid} H${childX}`, context.palette),
    `<g transform="translate(${childX}, ${childY})">${child.svg}</g>`,
    path(`M${childX + child.width} ${mid} H${width}`, context.palette),
  ]

  if (node.min === 0) {
    parts.push(path(`M0 ${mid} H12 V8 H${width - 12} V${mid} H${width}`, context.palette))
  }
  if (hasRepeat) {
    parts.push(path(`M${childX + child.width} ${mid} V${repeatY} H${childX} V${mid}`, context.palette))
    parts.push(`<polygon class="repeat-arrow" points="${childX - 3},${mid + 6} ${childX + 3},${mid + 6} ${childX},${mid}" fill="${context.palette.rail}" />`)
  }
  parts.push(text(width / 2, labelY, resolveQuantifierLabel(node), context.palette, {
    size: 11,
    color: context.palette.quantifier,
    weight: 500,
    className: 'quantifier-label',
  }))

  return { width, height, mid, svg: parts.join('') }
}

const resolveClassItemLabel = (item) => {
  if (item.type === 'range') return `${item.from.value}～${item.to.value}`
  if (item.type === 'characterType') return CHARACTER_TYPE_LABELS[item.name]
  if (item.type === 'unicodeProperty') return `Unicode ${item.negated ? '非' : ''}属性 ${item.property}`
  if (CONTROL_LABELS[item.raw]) return CONTROL_LABELS[item.raw]
  return item.value === ' ' ? '空格' : `“${item.value}”`
}

const describeClassItem = (item) => {
  if (item.type === 'range') return `${item.from.value} 到 ${item.to.value}`
  if (item.type === 'characterType') return CHARACTER_TYPE_DESCRIPTIONS[item.name]
  if (item.type === 'unicodeProperty') return `Unicode ${item.negated ? '非' : ''}属性 ${item.property}`
  if (CONTROL_LABELS[item.raw]) return CONTROL_LABELS[item.raw]
  return item.value === ' ' ? '空格' : `字符 ${item.value}`
}

const resolveCharacterClassLabel = (node) => {
  if (!node.items.length) return node.negated ? '任意字符' : '空集合'
  const items = node.items.map(resolveClassItemLabel)
  const label = items.length === 2 ? items.join(' 或 ') : items.join('、')
  const prefix = node.negated ? '排除 ' : '匹配其一 '
  const combined = `${prefix}${label}`
  return Array.from(combined).length <= 40
    ? combined
    : `${prefix}${node.items.length} 项字符`
}

const renderCharacterClass = (node, context) => {
  const description = node.items.length
    ? `${node.negated ? '排除' : '匹配'}以下任意一项：${node.items.map(describeClassItem).join('；')}`
    : node.negated ? '排除空集合，即匹配任意字符（含换行）' : '空集合，永不匹配'
  return createNode(resolveCharacterClassLabel(node), context.palette, {
    tone: 'character',
    description,
    minWidth: 48,
  })
}

function renderNode(node, context) {
  const { palette } = context
  switch (node.type) {
    case 'sequence':
      return renderSequence(node, context)
    case 'alternation':
      return renderAlternation(node, context)
    case 'quantifier':
      return renderQuantifier(node, context)
    case 'group': {
      let label = GROUP_LABELS[node.kind]
      let description = GROUP_DESCRIPTIONS[node.kind]
      let stroke = node.kind === 'nonCapturing' ? palette.rail : palette.groupStroke
      let tone = node.kind === 'nonCapturing' ? 'neutral' : 'capture'
      if (node.kind.toLowerCase().includes('look')) {
        stroke = palette.tones.assertion.stroke
        tone = 'assertion'
      }
      if (node.kind === 'capturing') {
        label = `捕获组 #${node.number}`
        description = `保存第 ${node.number} 个捕获组`
      }
      if (node.kind === 'named') {
        label = `命名组 #${node.number} · ${node.name}`
        description = `保存第 ${node.number} 个捕获组，名称为 ${node.name}`
      }
      return wrapGroup(renderNode(node.child, context), label, palette, { stroke, description, tone })
    }
    case 'characterClass':
      return renderCharacterClass(node, context)
    case 'literal': {
      const label = CONTROL_LABELS[node.raw] || node.value
      return createNode(label, palette, {
        description: CONTROL_LABELS[node.raw] ? `匹配${label}` : `匹配文本 ${node.value}`,
      })
    }
    case 'dot':
      return createNode(context.flags.includes('s') ? '. 任意字符' : '. 非换行字符', palette, {
        tone: 'character',
        description: context.flags.includes('s') ? '匹配任意字符，包含换行符' : '匹配除换行符外的任意字符',
        minWidth: 88,
      })
    case 'characterType':
      return createNode(CHARACTER_TYPE_LABELS[node.name], palette, {
        tone: 'character',
        description: CHARACTER_TYPE_DESCRIPTIONS[node.name],
        minWidth: 72,
      })
    case 'unicodeProperty':
      return createNode(`Unicode ${node.negated ? '非' : ''}属性 ${node.property}`, palette, {
        tone: 'character',
        description: `匹配 Unicode ${node.negated ? '非' : ''}属性 ${node.property}`,
        minWidth: 64,
      })
    case 'assertion': {
      const labels = {
        start: '^ 开头',
        end: '$ 结尾',
        wordBoundary: '单词边界',
        nonWordBoundary: '非单词边界',
      }
      const descriptions = {
        start: '断言字符串或行的开头，不消耗字符',
        end: '断言字符串或行的结尾，不消耗字符',
        wordBoundary: '断言单词边界，不消耗字符',
        nonWordBoundary: '断言非单词边界，不消耗字符',
      }
      return createNode(labels[node.kind], palette, {
        tone: 'assertion',
        description: descriptions[node.kind],
        minWidth: 72,
      })
    }
    case 'backreference':
      return createNode(node.name ? `引用 ${node.name}` : `引用 #${node.number}`, palette, {
        tone: 'reference',
        description: node.name ? `再次匹配命名组 ${node.name} 的内容` : `再次匹配第 ${node.number} 组的内容`,
        minWidth: 72,
      })
    default:
      return createNode('未知节点', palette)
  }
}

export function buildRailroadDiagram(ast, options = {}) {
  const palette = {
    ...DEFAULT_DIAGRAM_PALETTE,
    ...(options.palette || {}),
    tones: {
      ...DEFAULT_DIAGRAM_PALETTE.tones,
      ...(options.palette?.tones || {}),
    },
  }
  const flags = options.flags || ''
  const body = renderNode(ast, { palette, flags })
  const bodyX = 24
  const bodyY = 12
  const width = Math.ceil(body.width + 48)
  const height = Math.ceil(body.height + 24)
  const mid = bodyY + body.mid
  const endX = width - 8

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="railroad-diagram" role="img" aria-label="正则表达式铁路图">`,
    '<title>正则表达式铁路图</title>',
    `<g font-family="ui-monospace, SFMono-Regular, Menlo, Consolas, monospace">`,
    `<circle cx="7" cy="${mid}" r="4.5" fill="${palette.accent}" />`,
    path(`M11.5 ${mid} H${bodyX}`, palette),
    `<g transform="translate(${bodyX}, ${bodyY})">${body.svg}</g>`,
    path(`M${bodyX + body.width} ${mid} H${endX - 6}`, palette),
    `<circle cx="${endX}" cy="${mid}" r="4.5" fill="${palette.background}" stroke="${palette.accent}" stroke-width="1.8" />`,
    `<circle cx="${endX}" cy="${mid}" r="1.8" fill="${palette.accent}" />`,
    '</g>',
    '</svg>',
  ].join('')
}
