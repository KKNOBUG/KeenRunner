const XML_DECLARATION_RE = /<\?xml(?:\s|>|\?)/i
const XML_PLACEHOLDER_RE = /\$\{[^}]*\}/
const XML_LINE_START_TAG_RE = /(^|\r?\n)[ \t]*(?=<[A-Za-z_][\w:.-]*(?:\s|\/?>))/g
const XML_INLINE_START_TAG_RE = /(?:^|\})[ \t]*<[A-Za-z_][\w:.-]*(?:\s|\/?>)/g

/**
 * 定位真实 XML 文档起点，忽略传输封装头/签名域等前置文本。
 * 优先识别 XML 声明，其次识别行首标签，最后兼容同一行拼接的标签。
 */
export const findXmlPayloadStart = (raw) => {
  const text = String(raw ?? '')
  if (!text.trim()) return -1

  const declaration = XML_DECLARATION_RE.exec(text)
  if (declaration) return declaration.index

  XML_LINE_START_TAG_RE.lastIndex = 0
  const lineMatch = XML_LINE_START_TAG_RE.exec(text)
  if (lineMatch) return lineMatch.index + lineMatch[0].length

  XML_INLINE_START_TAG_RE.lastIndex = 0
  const inlineMatch = XML_INLINE_START_TAG_RE.exec(text)
  if (inlineMatch) {
    return inlineMatch.index + inlineMatch[0].indexOf('<')
  }
  return -1
}

export const hasXmlPayload = (raw) => findXmlPayloadStart(raw) >= 0

const parseXmlDocument = (text) => {
  if (typeof DOMParser === 'undefined') return { supported: false, doc: null }
  const doc = new DOMParser().parseFromString(text, 'text/xml')
  const parseError = doc.querySelector('parsererror')
  if (parseError && String(parseError.textContent || '').trim()) {
    return { supported: true, doc: null }
  }
  if (!doc.documentElement) return { supported: true, doc: null }
  return { supported: true, doc }
}

/** 文本级排版：模板占位符在执行前可能补全标签，无法严格解析时仍可从真实 XML 标签开始排版。 */
const formatXmlText = (xml) => {
  const normalized = String(xml).replace(/>\s*</g, '>\n<')
  const lines = []
  let pad = 0
  normalized.split('\n').forEach((line) => {
    const node = line.trim()
    if (!node) return
    if (/^<\//.test(node)) {
      pad = Math.max(0, pad - 1)
      lines.push(`${'  '.repeat(pad)}${node}`)
      return
    }
    lines.push(`${'  '.repeat(pad)}${node}`)
    const isOpeningTag = /^<[A-Za-z_][\w:.-]*(?:\s[^>]*)?>$/.test(node)
    const hasClosingTag = /<\/[A-Za-z_][\w:.-]*>\s*$/.test(node)
    const isSelfClosing = /\/>\s*$/.test(node)
    if (isOpeningTag && !hasClosingTag && !isSelfClosing) pad += 1
  })
  return lines.join('\n')
}

/**
 * 校验报文中的 XML 区域；传输封装头不参与校验。
 * XML 模板含 `${...}` 时，占位符可能补全当前被截断的属性或标签，替换前允许保存。
 */
export const validateXmlPayload = (raw) => {
  const text = String(raw ?? '').trim()
  if (!text) return { valid: true }
  const start = findXmlPayloadStart(text)
  if (start < 0) return { valid: false, message: 'XML 语法错误' }
  const xmlText = text.slice(start)
  if (XML_PLACEHOLDER_RE.test(xmlText)) return { valid: true }
  const { supported, doc } = parseXmlDocument(xmlText)
  if (!supported) return { valid: false, message: '当前环境不支持XML解析' }
  if (!doc) return { valid: false, message: 'XML 语法错误' }
  return { valid: true }
}

/** 仅格式化真实 XML 区域并保留原有传输封装头；无法识别或非法 XML 返回 null。 */
export const formatXmlPayload = (raw) => {
  const text = String(raw ?? '')
  if (!text.trim()) return null
  const start = findXmlPayloadStart(text)
  if (start < 0) return null
  const prefix = text.slice(0, start)
  const xmlText = text.slice(start)
  const isTemplate = XML_PLACEHOLDER_RE.test(xmlText)

  if (!isTemplate) {
    const { supported, doc } = parseXmlDocument(xmlText)
    if (!supported) return null
    if (!doc) return null
    const declaration = xmlText.match(/^(<\?[\s\S]*?\?>)/)
    const serialized = new XMLSerializer().serializeToString(doc.documentElement)
    const source = declaration ? `${declaration[1]}\n${serialized}` : serialized
    return `${prefix}${formatXmlText(source)}`
  }
  return `${prefix}${formatXmlText(xmlText)}`
}
