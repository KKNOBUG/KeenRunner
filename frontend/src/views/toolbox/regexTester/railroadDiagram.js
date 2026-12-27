export const DEFAULT_DIAGRAM_PALETTE = {
  rail: '#94a3b8',
  text: '#1e293b',
  label: '#64748b',
  groupStroke: '#f4511e',
  accent: '#f4511e',
  quantifier: '#64748b',
  background: '#ffffff',
  tones: {
    literal: { fill: '#eff6ff', stroke: '#2080F0' },
    character: { fill: '#ecfdf5', stroke: '#18A058' },
    assertion: { fill: '#fffbeb', stroke: '#F0A020' },
    reference: { fill: '#fff7ed', stroke: '#F4511E' },
  },
}

const CHARACTER_TYPE_LABELS = {
  d: '数字 [0-9]',
  D: '非数字 [^0-9]',
  w: '单词字符 [A-Za-z0-9_]',
  W: '非单词字符 [^A-Za-z0-9_]',
  s: '空白字符',
  S: '非空白字符',
}

const SPECIAL_CHARACTERS = {
  '\0': { symbol: 'NUL', name: 'NUL 字符' },
  '\b': { symbol: '⌫', name: '退格符' },
  '\t': { symbol: '⇥', name: '制表符' },
  '\n': { symbol: '␊', name: '换行符' },
  '\v': { symbol: '␋', name: '垂直制表符' },
  '\f': { symbol: '␌', name: '换页符' },
  '\r': { symbol: '␍', name: '回车符' },
  ' ': { symbol: '␠', name: '空格' },
  '\u00a0': { symbol: '⍽', name: '不换行空格' },
  '\u2028': { symbol: 'LS', name: '行分隔符' },
  '\u2029': { symbol: 'PS', name: '段分隔符' },
  '\ufeff': { symbol: 'BOM', name: '字节顺序标记' },
}

const GROUP_LABELS = {
  nonCapturing: '仅分组',
  lookahead: '零宽 · 正向前瞻',
  negativeLookahead: '零宽 · 负向前瞻',
  lookbehind: '零宽 · 正向后顾',
  negativeLookbehind: '零宽 · 负向后顾',
}

const GROUP_DESCRIPTIONS = {
  nonCapturing: '非捕获组：只组织表达式，不保存捕获结果',
  lookahead: '零宽断言：当前位置之后的内容必须匹配该路径，不消耗字符',
  negativeLookahead: '零宽断言：当前位置之后的内容不能匹配该路径，不消耗字符',
  lookbehind: '零宽断言：当前位置之前的内容必须匹配该路径，不消耗字符',
  negativeLookbehind: '零宽断言：当前位置之前的内容不能匹配该路径，不消耗字符',
}

const escapeXml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
})[char])

const resolveCodePoint = (char) => `U+${char.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}`

const resolveVisibleText = (value) => Array.from(String(value)).map((char) => {
  if (SPECIAL_CHARACTERS[char]) return SPECIAL_CHARACTERS[char].symbol
  const codePoint = char.codePointAt(0)
  const isInvisible = codePoint <= 0x1F
    || (codePoint >= 0x7F && codePoint <= 0x9F)
    || (codePoint >= 0x200B && codePoint <= 0x200F)
    || (codePoint >= 0x202A && codePoint <= 0x202E)
    || (codePoint >= 0x2060 && codePoint <= 0x206F)
  return isInvisible ? resolveCodePoint(char) : char
}).join('')

const describeLiteral = (value) => {
  const characters = Array.from(String(value))
  if (characters.length === 1 && SPECIAL_CHARACTERS[characters[0]]) {
    return `匹配${SPECIAL_CHARACTERS[characters[0]].name}（${resolveCodePoint(characters[0])}）`
  }
  return `匹配文本 ${resolveVisibleText(value)}`
}

const resolveCharacterTypeLabel = (name, flags) => {
  if (name === 'w' && flags.includes('u') && flags.includes('i')) return '单词字符（含大小写折叠）'
  return CHARACTER_TYPE_LABELS[name]
}

const describeCharacterType = (name, flags) => {
  if (name === 'w' && flags.includes('u') && flags.includes('i')) {
    return '匹配 [A-Za-z0-9_]，以及 Unicode 大小写折叠后属于该范围的字符，如 ſ、K'
  }
  if (name === 'W' && flags.includes('u') && flags.includes('i')) {
    return '匹配不属于启用 i、u 后单词字符集合的字符'
  }
  return CHARACTER_TYPE_LABELS[name]
}

let textMeasureContext
const measureText = (value, fontSize = 12, fontWeight = 500) => {
  const content = String(value)
  if (typeof document !== 'undefined') {
    if (textMeasureContext === undefined) {
      textMeasureContext = document.createElement('canvas').getContext('2d')
    }
    if (textMeasureContext) {
      textMeasureContext.font = `${fontWeight} ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
      return textMeasureContext.measureText(content).width
    }
  }
  return Array.from(content).reduce((width, char) => (
    width + (char.codePointAt(0) > 255 ? fontSize : fontSize * 0.62)
  ), 0)
}

const path = (data, palette) => `<path d="${data}" fill="none" stroke="${palette.rail}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />`

const roundedPath = (points, palette, radius = 8) => {
  let data = `M${points[0][0]} ${points[0][1]}`
  for (let index = 1; index < points.length - 1; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    const next = points[index + 1]
    const incoming = Math.abs(current[0] - previous[0]) + Math.abs(current[1] - previous[1])
    const outgoing = Math.abs(next[0] - current[0]) + Math.abs(next[1] - current[1])
    const corner = Math.min(radius, incoming / 2, outgoing / 2)
    const entry = [
      current[0] + Math.sign(previous[0] - current[0]) * corner,
      current[1] + Math.sign(previous[1] - current[1]) * corner,
    ]
    const exit = [
      current[0] + Math.sign(next[0] - current[0]) * corner,
      current[1] + Math.sign(next[1] - current[1]) * corner,
    ]
    data += ` L${entry[0]} ${entry[1]} Q${current[0]} ${current[1]} ${exit[0]} ${exit[1]}`
  }
  const last = points[points.length - 1]
  return path(`${data} L${last[0]} ${last[1]}`, palette)
}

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
  const width = Math.ceil(Math.max(child.width + 28, measureText(label, 12, 600) + 28))
  const childX = (width - child.width) / 2
  const zeroWidth = Boolean(options.zeroWidth)
  const groupY = zeroWidth ? 20 : 0
  const childY = groupY + 28
  const height = childY + child.height + 14
  const mid = zeroWidth ? 8 : childY + child.mid
  const childMid = childY + child.mid
  const stroke = options.stroke || palette.groupStroke
  const parts = [
    `<g><title>${escapeXml(options.description || label)}</title>`,
    `<rect class="group-rect group-rect--${options.tone || 'capture'}" x="0" y="${groupY}" width="${width}" height="${height - groupY}" rx="8" fill="none" stroke="${stroke}" stroke-width="1.4" stroke-dasharray="5 3" />`,
    text(12, groupY + 17, label, palette, { size: 12, anchor: 'start', color: palette.label, weight: 600, className: 'group-label' }),
    path(`M0 ${childMid} H${childX}`, palette),
    `<g transform="translate(${childX}, ${childY})">${child.svg}</g>`,
    path(`M${childX + child.width} ${childMid} H${width}`, palette),
  ]
  if (zeroWidth) {
    parts.push(path(`M0 8 H${width}`, palette))
    parts.push(path(`M${width / 2} 8 V20`, palette))
  }
  parts.push('</g>')
  return { width, height, mid, svg: parts.join('') }
}

const renderSequence = (node, context) => {
  if (!node.elements.length) return createEmptyNode(context.palette)
  const children = node.elements.map((element) => renderNode(element, context))
  const mid = Math.max(...children.map((child) => child.mid))
  const height = Math.max(...children.map((child) => mid - child.mid + child.height))
  const gap = 24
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
      parts.push(roundedPath([[0, mid], [18, mid], [18, branchMid], [childX, branchMid]], context.palette))
      parts.push(roundedPath([
        [childX + child.width, branchMid],
        [width - 18, branchMid],
        [width - 18, mid],
        [width, mid],
      ], context.palette))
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
  const childY = 24
  const zeroRepetition = node.max === 0
  const quantifierLabel = zeroRepetition
    ? '恰好 0 次 · 子表达式不参与匹配'
    : resolveQuantifierLabel(node)
  const width = Math.ceil(Math.max(child.width + 56, measureText(quantifierLabel, 12) + 24))
  const childX = (width - child.width) / 2
  const mid = zeroRepetition ? 8 : childY + child.mid
  const hasRepeat = node.max > 1
  const repeatY = childY + child.height + (hasRepeat ? 16 : 0)
  const labelY = hasRepeat ? repeatY + 15 : childY + child.height + 15
  const height = labelY + 8
  const parts = [
    `<g transform="translate(${childX}, ${childY})"${zeroRepetition ? ' opacity="0.45"' : ''}>${child.svg}</g>`,
  ]

  if (zeroRepetition) {
    parts.push(path(`M0 8 H${width}`, context.palette))
  } else {
    parts.push(path(`M0 ${mid} H${childX}`, context.palette))
    parts.push(path(`M${childX + child.width} ${mid} H${width}`, context.palette))
  }
  if (!zeroRepetition && node.min === 0) {
    parts.push(roundedPath([
      [0, mid], [12, mid], [12, 8], [width - 12, 8], [width - 12, mid], [width, mid],
    ], context.palette))
  }
  if (hasRepeat) {
    parts.push(roundedPath([
      [childX + child.width, mid], [childX + child.width, repeatY],
      [childX, repeatY], [childX, mid],
    ], context.palette))
    parts.push(`<polygon class="repeat-arrow" points="${childX - 3},${mid + 6} ${childX + 3},${mid + 6} ${childX},${mid}" fill="${context.palette.rail}" />`)
  }
  parts.push(text(width / 2, labelY, quantifierLabel, context.palette, {
    size: 12,
    color: context.palette.quantifier,
    weight: 500,
    className: 'quantifier-label',
  }))

  return { width, height, mid, svg: parts.join('') }
}

const resolveClassItemLabel = (item, flags) => {
  if (item.type === 'range') return `${resolveVisibleText(item.from.value)}～${resolveVisibleText(item.to.value)}`
  if (item.type === 'characterType') return resolveCharacterTypeLabel(item.name, flags)
  if (item.type === 'unicodeProperty') return `Unicode ${item.negated ? '非' : ''}属性 ${item.property}`
  const special = SPECIAL_CHARACTERS[item.value]
  if (!special) return `“${resolveVisibleText(item.value)}”`
  return special.name.startsWith(special.symbol) ? special.name : `${special.symbol} ${special.name}`
}

const describeClassItem = (item, flags) => {
  if (item.type === 'range') {
    return `${resolveVisibleText(item.from.value)}（${resolveCodePoint(item.from.value)}）到 ${resolveVisibleText(item.to.value)}（${resolveCodePoint(item.to.value)}）`
  }
  if (item.type === 'characterType') return describeCharacterType(item.name, flags)
  if (item.type === 'unicodeProperty') return `Unicode ${item.negated ? '非' : ''}属性 ${item.property}`
  const label = resolveVisibleText(item.value)
  return `${SPECIAL_CHARACTERS[item.value]?.name || `字符 ${label}`}（${resolveCodePoint(item.value)}）`
}

const resolveCharacterClassLabel = (node, flags) => {
  if (!node.items.length) return node.negated ? '任意字符（含换行）' : '空集合'
  const items = node.items.map((item) => resolveClassItemLabel(item, flags))
  const label = items.length === 2 ? items.join(' 或 ') : items.join('、')
  const prefix = node.negated ? '排除 ' : '匹配其一 '
  const combined = `${prefix}${label}`
  return Array.from(combined).length <= 40
    ? combined
    : `${prefix}${node.items.length} 项字符`
}

const renderCharacterClass = (node, context) => {
  const description = node.items.length
    ? `${node.negated ? '排除' : '匹配'}以下任意一项：${node.items.map((item) => describeClassItem(item, context.flags)).join('；')}`
    : node.negated ? '排除空集合，即匹配任意字符（含换行）' : '空集合，永不匹配'
  return createNode(resolveCharacterClassLabel(node, context.flags), context.palette, {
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
      const zeroWidth = node.kind.toLowerCase().includes('look')
      if (zeroWidth) {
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
      return wrapGroup(renderNode(node.child, context), label, palette, { stroke, description, tone, zeroWidth })
    }
    case 'characterClass':
      return renderCharacterClass(node, context)
    case 'literal':
      return createNode(resolveVisibleText(node.value), palette, {
        description: describeLiteral(node.value),
      })
    case 'dot':
      return createNode(context.flags.includes('s') ? '. 任意字符' : '. 非行终止符', palette, {
        tone: 'character',
        description: context.flags.includes('s')
          ? '匹配任意字符，包含换行符'
          : '匹配除 LF、CR、U+2028、U+2029 之外的字符',
        minWidth: 88,
      })
    case 'characterType':
      return createNode(resolveCharacterTypeLabel(node.name, context.flags), palette, {
        tone: 'character',
        description: describeCharacterType(node.name, context.flags),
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
      const multiline = context.flags.includes('m')
      const descriptions = {
        start: multiline ? '断言输入或每一行的开头，不消耗字符' : '断言整个输入的开头，不消耗字符',
        end: multiline
          ? '断言输入或每一行的结尾，不消耗字符'
          : '断言整个输入的结尾，或末尾行终止符之前的位置，不消耗字符',
        wordBoundary: '按当前 flags 的单词字符规则断言单词边界，不消耗字符',
        nonWordBoundary: '按当前 flags 的单词字符规则断言非单词边界，不消耗字符',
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
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" class="railroad-diagram" role="img" aria-label="正则表达式语法图">`,
    '<title>正则表达式语法图</title>',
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
