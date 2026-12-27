import yaml from 'js-yaml'

export function minifyJsonText(text) {
  JSON.parse(text)
  let result = ''
  let inString = false
  let escaped = false
  for (const char of text) {
    if (inString) {
      result += char
      if (escaped) {
        escaped = false
      } else if (char === '\\') {
        escaped = true
      } else if (char === '"') {
        inString = false
      }
    } else if (char === '"') {
      inString = true
      result += char
    } else if (!/\s/.test(char)) {
      result += char
    }
  }
  return result
}

export class JsonNumber {
  constructor(raw) {
    this.raw = raw
  }
}

export class JsonObject {
  constructor(entries) {
    this.entries = entries
  }
}

export class JsonParser {
  constructor(text) {
    this.text = text
    this.index = 0
  }

  fail(message = 'JSON 格式错误') {
    const before = this.text.slice(0, this.index)
    const line = (before.match(/\n/g) || []).length + 1
    const column = this.index - before.lastIndexOf('\n')
    throw new Error(`${message}（第 ${line} 行，第 ${column} 列）`)
  }

  skipWhitespace() {
    while (this.index < this.text.length && /[ \t\r\n]/.test(this.text[this.index])) {
      this.index += 1
    }
  }

  consume(expected) {
    if (this.text[this.index] !== expected) return false
    this.index += 1
    return true
  }

  expect(expected) {
    if (!this.consume(expected)) {
      this.fail(`JSON 格式错误，此处应为 ${expected}`)
    }
  }

  parse() {
    this.skipWhitespace()
    const value = this.parseValue()
    this.skipWhitespace()
    if (this.index !== this.text.length) {
      this.fail('JSON 末尾存在多余内容')
    }
    return value
  }

  parseValue() {
    this.skipWhitespace()
    const char = this.text[this.index]
    if (char === '"') return this.parseString()
    if (char === '{') return this.parseObject()
    if (char === '[') return this.parseArray()
    if (char === 't') return this.parseLiteral('true', true)
    if (char === 'f') return this.parseLiteral('false', false)
    if (char === 'n') return this.parseLiteral('null', null)
    if (char === '-' || /\d/.test(char || '')) return this.parseNumber()
    this.fail()
  }

  parseString() {
    const start = this.index
    this.index += 1
    while (this.index < this.text.length) {
      const char = this.text[this.index]
      if (char === '"') {
        this.index += 1
        try {
          return JSON.parse(this.text.slice(start, this.index))
        } catch {
          this.index = start
          this.fail('JSON 字符串格式错误')
        }
      }
      if (char === '\\') {
        this.index += 2
      } else {
        if (this.text.charCodeAt(this.index) <= 0x1f) {
          this.fail('JSON 字符串包含未转义的控制字符')
        }
        this.index += 1
      }
    }
    this.fail('JSON 字符串未闭合')
  }

  parseObject() {
    this.index += 1
    const entries = []
    const keys = new Set()
    this.skipWhitespace()
    if (this.consume('}')) return new JsonObject(entries)
    while (this.index < this.text.length) {
      this.skipWhitespace()
      if (this.text[this.index] !== '"') {
        this.fail('JSON 对象键必须为字符串')
      }
      const key = this.parseString()
      if (keys.has(key)) {
        this.fail('JSON 对象存在重复键，无法转换')
      }
      keys.add(key)
      this.skipWhitespace()
      this.expect(':')
      const value = this.parseValue()
      entries.push([key, value])
      this.skipWhitespace()
      if (this.consume('}')) return new JsonObject(entries)
      this.expect(',')
      this.skipWhitespace()
      if (this.text[this.index] === '}') {
        this.fail('JSON 对象存在多余逗号')
      }
    }
    this.fail('JSON 对象未闭合')
  }

  parseArray() {
    this.index += 1
    const values = []
    this.skipWhitespace()
    if (this.consume(']')) return values
    while (this.index < this.text.length) {
      values.push(this.parseValue())
      this.skipWhitespace()
      if (this.consume(']')) return values
      this.expect(',')
      this.skipWhitespace()
      if (this.text[this.index] === ']') {
        this.fail('JSON 数组存在多余逗号')
      }
    }
    this.fail('JSON 数组未闭合')
  }

  parseLiteral(literal, value) {
    if (!this.text.startsWith(literal, this.index)) {
      this.fail()
    }
    this.index += literal.length
    return value
  }

  parseNumber() {
    const matched = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(this.text.slice(this.index))
    if (!matched) {
      this.fail('JSON 数字格式错误')
    }
    this.index += matched[0].length
    return new JsonNumber(matched[0])
  }
}

const yamlReservedKeys = new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'y', 'n', '~'])

const quoteYamlString = (value) => JSON.stringify(value).replace(/[\u007f-\u009f\u2028\u2029\ufffe\uffff]/g, (char) => (
  `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
))

const formatYamlKey = (key) => {
  if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key) && !yamlReservedKeys.has(key.toLowerCase())) {
    return key
  }
  return quoteYamlString(key)
}

const isYamlBlock = (value) => (
  (value instanceof JsonObject && value.entries.length > 0) || (Array.isArray(value) && value.length > 0)
)

const serializeYamlScalar = (value) => {
  if (value instanceof JsonNumber) return value.raw
  if (value === null) return 'null'
  if (typeof value === 'string') return quoteYamlString(value)
  if (typeof value === 'boolean') return String(value)
  if (value instanceof JsonObject) return '{}'
  if (Array.isArray(value)) return '[]'
  throw new Error('存在无法转换为 YAML 的数据')
}

const serializeYamlNode = (value, indent = 0) => {
  const padding = ' '.repeat(indent)
  if (value instanceof JsonObject && value.entries.length > 0) {
    return value.entries.map(([key, item]) => {
      const prefix = `${padding}${formatYamlKey(key)}:`
      if (isYamlBlock(item)) {
        return `${prefix}\n${serializeYamlNode(item, indent + 2)}`
      }
      return `${prefix} ${serializeYamlScalar(item)}`
    }).join('\n')
  }
  if (Array.isArray(value) && value.length > 0) {
    return value.map((item) => {
      const prefix = `${padding}-`
      if (isYamlBlock(item)) {
        return `${prefix}\n${serializeYamlNode(item, indent + 2)}`
      }
      return `${prefix} ${serializeYamlScalar(item)}`
    }).join('\n')
  }
  return padding + serializeYamlScalar(value)
}

export function jsonToYaml(text) {
  return serializeYamlNode(new JsonParser(text).parse())
}

class YamlNumber {
  constructor(raw, isInteger) {
    this.raw = raw
    this.isInteger = isInteger
  }

  get [Symbol.toStringTag]() {
    return 'YamlNumber'
  }

  toString() {
    return normalizeYamlNumber(this)
  }
}

const yamlIntegerType = new yaml.Type('tag:yaml.org,2002:int', {
  kind: 'scalar',
  resolve: yaml.types.int.resolve,
  construct: (data) => new YamlNumber(data, true),
})
const yamlFloatType = new yaml.Type('tag:yaml.org,2002:float', {
  kind: 'scalar',
  resolve: (data) => (
    yaml.types.float.resolve(data) || /^[-+]?\.[0-9_]+(?:[eE][+-]?\d+)?$/.test(data)
  ),
  construct: (data) => new YamlNumber(data, false),
})
const yamlTimestampType = new yaml.Type('tag:yaml.org,2002:timestamp', {
  kind: 'scalar',
  resolve: yaml.types.timestamp.resolve,
  construct: (data) => data,
})
const yamlBinaryType = new yaml.Type('tag:yaml.org,2002:binary', {
  kind: 'scalar',
  resolve: yaml.types.binary.resolve,
  construct: () => {
    throw new Error('YAML 二进制数据无法无损转换为 JSON')
  },
})
const yamlRawNumberSchema = yaml.DEFAULT_SCHEMA.extend({
  implicit: [yamlIntegerType, yamlFloatType, yamlTimestampType],
  explicit: [yamlBinaryType],
})

const normalizeYamlInteger = (number) => {
  const normalized = number.raw.replace(/_/g, '')
  const sign = normalized[0] === '-' ? '-' : ''
  const digits = /^[+-]/.test(normalized) ? normalized.slice(1) : normalized
  if (/^0+$/.test(digits)) return sign === '-' ? '-0' : '0'
  return sign + BigInt(digits).toString()
}

const normalizeYamlFloat = (number) => {
  const normalized = number.raw.replace(/_/g, '').toLowerCase()
  if (normalized.includes('.inf') || normalized.includes('.nan')) {
    throw new Error('YAML 的 Infinity 和 NaN 无法表示为 JSON 数字')
  }
  const [rawMantissa, exponent] = normalized.split('e')
  const sign = rawMantissa[0] === '-' ? '-' : ''
  let mantissa = /^[+-]/.test(rawMantissa) ? rawMantissa.slice(1) : rawMantissa
  if (mantissa.startsWith('.')) mantissa = `0${mantissa}`
  if (mantissa.endsWith('.')) mantissa = `${mantissa}0`
  const [integerPart, fractionPart] = mantissa.split('.')
  const normalizedInteger = integerPart.replace(/^0+(?=\d)/, '')
  const normalizedMantissa = fractionPart === undefined
    ? normalizedInteger
    : `${normalizedInteger}.${fractionPart}`
  return sign + normalizedMantissa + (exponent === undefined ? '' : `e${exponent}`)
}

const normalizeYamlNumber = (number) => (
  number.isInteger ? normalizeYamlInteger(number) : normalizeYamlFloat(number)
)

export const serializeJsonValue = (value, indent = 0, ancestors = new WeakSet()) => {
  if (value instanceof JsonNumber) return value.raw
  if (value instanceof YamlNumber) {
    return normalizeYamlNumber(value)
  }
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value)
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new Error('YAML 的 Infinity 和 NaN 无法表示为 JSON 数字')
    }
    return JSON.stringify(value)
  }
  if (value instanceof Date) return JSON.stringify(value)
  if (typeof value !== 'object') {
    throw new Error('YAML 包含无法转换为 JSON 的数据类型')
  }
  if (ancestors.has(value)) {
    throw new Error('数据包含循环引用，无法转换为 JSON')
  }

  ancestors.add(value)
  try {
    const padding = ' '.repeat(indent)
    const childPadding = ' '.repeat(indent + 2)
    if (Array.isArray(value)) {
      if (value.length === 0) return '[]'
      const items = value.map((item) => (
        childPadding + serializeJsonValue(item, indent + 2, ancestors)
      ))
      return `[\n${items.join(',\n')}\n${padding}]`
    }
    const entries = value instanceof JsonObject ? value.entries : Object.entries(value)
    if (entries.length === 0) return '{}'
    const items = entries.map(([key, item]) => (
      `${childPadding}${JSON.stringify(key)}: ${serializeJsonValue(item, indent + 2, ancestors)}`
    ))
    return `{\n${items.join(',\n')}\n${padding}}`
  } finally {
    ancestors.delete(value)
  }
}

const assertSupportedYaml = (text) => {
  let blockIndent = null
  for (const line of text.split(/\r\n|\n|\r/)) {
    const indent = line.match(/^ */)[0].length
    if (blockIndent !== null) {
      if (!line.trim() || indent > blockIndent) continue
      blockIndent = null
    }
    if (/^\s*\?(?:\s|$)/.test(line) || /^\s*[\[{].*[\]}]\s*:/.test(line) || /^\s*[*&!].*:/.test(line)) {
      throw new Error('YAML 复杂键无法无损转换为 JSON 对象键')
    }
    if (/[|>](?:[1-9][+-]?|[+-][1-9]?)?\s*(?:#.*)?$/.test(line)) {
      blockIndent = indent
    }
  }
}

export function yamlToJson(text) {
  assertSupportedYaml(text)
  let value
  try {
    value = yaml.load(text, { schema: yamlRawNumberSchema })
  } catch (error) {
    if (error.message?.includes('YAML 二进制数据')) {
      throw error
    }
    if (error.message?.includes('duplicated mapping key')) {
      throw new Error('YAML 存在重复键，无法转换为 JSON')
    }
    if (error.message?.includes('expected a single document')) {
      throw new Error('仅支持单个 YAML 文档')
    }
    throw new Error('YAML 格式错误，请检查缩进和语法')
  }
  return serializeJsonValue(value)
}

export function sortJsonData(text, order = 'asc') {
  if (!['asc', 'desc'].includes(order)) {
    throw new Error('排序方式仅支持正序或倒序')
  }
  const sortValue = (value) => {
    if (value instanceof JsonObject) {
      const entries = value.entries.map(([key, item]) => [key, sortValue(item)])
      entries.sort(([left], [right]) => {
        const compared = left < right ? -1 : left > right ? 1 : 0
        return order === 'asc' ? compared : -compared
      })
      return new JsonObject(entries)
    }
    if (Array.isArray(value)) return value.map(sortValue)
    return value
  }
  return serializeJsonValue(sortValue(new JsonParser(text).parse()))
}

const shouldRemoveEmptyValue = (value, options) => {
  if (options.has('null') && value === null) return true
  if (options.has('emptyString') && value === '') return true
  if (options.has('emptyArray') && Array.isArray(value) && value.length === 0) return true
  return options.has('emptyObject') && value instanceof JsonObject && value.entries.length === 0
}

export function cleanJsonData(text, cleanupOptions) {
  const options = new Set(cleanupOptions)
  if (options.size === 0) {
    throw new Error('请至少选择一种清理类型')
  }
  const cleanValue = (value) => {
    if (value instanceof JsonObject) {
      const entries = []
      for (const [key, item] of value.entries) {
        const cleaned = cleanValue(item)
        if (!shouldRemoveEmptyValue(cleaned, options)) {
          entries.push([key, cleaned])
        }
      }
      return new JsonObject(entries)
    }
    if (Array.isArray(value)) {
      return value.map(cleanValue).filter((item) => !shouldRemoveEmptyValue(item, options))
    }
    return value
  }
  return serializeJsonValue(cleanValue(new JsonParser(text).parse()))
}

const tomlString = (value) => JSON.stringify(value).replace(/[\u007f-\u009f\u2028\u2029]/g, (char) => (
  `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`
))
const tomlKey = (key) => /^[A-Za-z0-9_-]+$/.test(key) ? key : tomlString(key)
const tomlIntegerMin = -(2n ** 63n)
const tomlIntegerMax = 2n ** 63n - 1n

const serializeTomlInline = (value, path) => {
  if (value instanceof JsonNumber) {
    if (/^-?\d+$/.test(value.raw)) {
      const integer = BigInt(value.raw)
      if (integer < tomlIntegerMin || integer > tomlIntegerMax) {
        throw new Error(`${path} 的整数超出 TOML 64 位有符号整数范围`)
      }
    } else if (!Number.isFinite(Number(value.raw))) {
      throw new Error(`${path} 的浮点数超出 TOML 可表示范围`)
    }
    return value.raw
  }
  if (value === null) {
    throw new Error(`${path} 的值为 null，TOML 不支持 null`)
  }
  if (typeof value === 'string') return tomlString(value)
  if (typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    return `[${value.map((item, index) => serializeTomlInline(item, `${path}[${index}]`)).join(', ')}]`
  }
  if (value instanceof JsonObject) {
    if (value.entries.length === 0) return '{}'
    const entries = value.entries.map(([key, item]) => (
      `${tomlKey(key)} = ${serializeTomlInline(item, `${path}.${key}`)}`
    ))
    return `{ ${entries.join(', ')} }`
  }
  throw new Error(`${path} 包含无法转换为 TOML 的数据`)
}

export function jsonToToml(text) {
  const root = new JsonParser(text).parse()
  if (!(root instanceof JsonObject)) {
    throw new Error('JSON 根节点必须是对象，才能转换为 TOML 文档')
  }
  const lines = []
  const appendTable = (object, path) => {
    const tables = []
    for (const [key, value] of object.entries) {
      if (value instanceof JsonObject && value.entries.length > 0) {
        tables.push([key, value])
      } else {
        const currentPath = [...path, key].join('.')
        lines.push(`${tomlKey(key)} = ${serializeTomlInline(value, currentPath)}`)
      }
    }
    for (const [key, value] of tables) {
      if (lines.length > 0) lines.push('')
      const tablePath = [...path, key]
      lines.push(`[${tablePath.map(tomlKey).join('.')}]`)
      appendTable(value, tablePath)
    }
  }
  appendTable(root, [])
  return lines.join('\n')
}

const xmlNamePattern = /^[\p{L}_][\p{L}\p{N}_.-]*$/u
const xmlInvalidCharacterPattern = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/

const assertXmlName = (name) => {
  if (!xmlNamePattern.test(name)) {
    throw new Error(`JSON 键 ${name} 无法作为 XML 标签或属性名`)
  }
}

const assertXmlText = (value) => {
  const text = String(value)
  if (xmlInvalidCharacterPattern.test(text) || hasUnpairedSurrogate(text)) {
    throw new Error('内容包含 XML 1.0 不允许的字符')
  }
  return text
}

const escapeXmlText = (value) => assertXmlText(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/\r/g, '&#13;')

const escapeXmlAttribute = (value) => escapeXmlText(value)
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')
  .replace(/\t/g, '&#9;')
  .replace(/\n/g, '&#10;')

const xmlScalarValue = (value) => {
  if (value instanceof JsonNumber) return value.raw
  if (value === null) return ''
  if (typeof value === 'string' || typeof value === 'boolean') return String(value)
  throw new Error('XML 文本和属性仅支持字符串、数字、布尔值或 null')
}

const serializeXmlElement = (name, value, indent) => {
  assertXmlName(name)
  const padding = ' '.repeat(indent)
  if (Array.isArray(value)) {
    if (value.length === 0) return `${padding}<${name} />`
    return value.map((item) => serializeXmlElement(name, item, indent)).join('\n')
  }
  if (!(value instanceof JsonObject)) {
    if (value === null) return `${padding}<${name} />`
    return `${padding}<${name}>${escapeXmlText(xmlScalarValue(value))}</${name}>`
  }

  const attributesEntry = value.entries.find(([key]) => key === '@attributes')
  if (attributesEntry && !(attributesEntry[1] instanceof JsonObject)) {
    throw new Error('@attributes 必须是对象')
  }
  const attributes = (attributesEntry?.[1].entries || []).map(([key, item]) => {
    assertXmlName(key)
    return `${key}="${escapeXmlAttribute(xmlScalarValue(item))}"`
  })
  const openingTag = `${padding}<${name}${attributes.length > 0 ? ` ${attributes.join(' ')}` : ''}`
  const textEntry = value.entries.find(([key]) => key === '#text')
  const text = textEntry ? xmlScalarValue(textEntry[1]) : ''
  const children = value.entries.filter(([key]) => key !== '@attributes' && key !== '#text')
  if (children.length === 0 && !text) return `${openingTag} />`
  if (children.length === 0) {
    return `${openingTag}>${escapeXmlText(text)}</${name}>`
  }
  const lines = [openingTag + '>']
  if (text) lines.push(`${' '.repeat(indent + 2)}${escapeXmlText(text)}`)
  for (const [key, item] of children) {
    lines.push(serializeXmlElement(key, item, indent + 2))
  }
  lines.push(`${padding}</${name}>`)
  return lines.join('\n')
}

const parseXmlDocument = (text) => {
  const document = new DOMParser().parseFromString(text, 'text/xml')
  const root = document.documentElement
  const parserErrors = [
    ...document.getElementsByTagNameNS('http://www.mozilla.org/newlayout/xml/parsererror.xml', 'parsererror'),
    ...document.getElementsByTagNameNS('http://www.w3.org/1999/xhtml', 'parsererror'),
  ]
  const hasBrowserParserError = parserErrors.some((node) => node.hasAttribute('style'))
  if (!root || root.localName === 'parsererror' || hasBrowserParserError) {
    return null
  }
  return document
}

const preserveXmlInlineContent = (element) => {
  const childNodes = Array.from(element.childNodes)
  const hasCharacterData = childNodes.some((node) => node.nodeType === 3 || node.nodeType === 4)
  const onlyCharacterData = hasCharacterData && childNodes.every((node) => node.nodeType === 3 || node.nodeType === 4)
  return onlyCharacterData || childNodes.some((node) => (
    node.nodeType === 4 || (node.nodeType === 3 && Boolean(node.data.trim()))
  ))
}

const readXmlProlog = (text) => {
  const result = { doctype: null, nodes: [], hasEntity: false }
  const skipDelimited = (index, delimiter) => {
    const end = text.indexOf(delimiter, index)
    return end < 0 ? text.length : end + delimiter.length
  }
  let index = 0
  while (index < text.length) {
    if (text.startsWith('<!--', index)) {
      const end = skipDelimited(index + 4, '-->')
      result.nodes.push(text.slice(index, end))
      index = end
      continue
    }
    if (text.startsWith('<?', index)) {
      const end = skipDelimited(index + 2, '?>')
      const isDeclaration = text.slice(index, index + 5).toLowerCase() === '<?xml' && /[\s?]/.test(text[index + 5] || '')
      if (!isDeclaration) result.nodes.push(text.slice(index, end))
      index = end
      continue
    }
    if (text.slice(index, index + 9).toUpperCase() !== '<!DOCTYPE') {
      if (text[index] === '<') return result
      index += 1
      continue
    }

    const start = index
    index += 9
    let subsetDepth = 0
    let quote = ''
    let isComplete = false
    while (index < text.length) {
      const char = text[index]
      if (quote) {
        if (char === quote) quote = ''
        index += 1
        continue
      }
      if (text.startsWith('<!--', index)) {
        index = skipDelimited(index + 4, '-->')
        continue
      }
      if (text.startsWith('<?', index)) {
        index = skipDelimited(index + 2, '?>')
        continue
      }
      if (text.slice(index, index + 8).toUpperCase() === '<!ENTITY') {
        result.hasEntity = true
      }
      if (char === '"' || char === "'") {
        quote = char
      } else if (char === '[') {
        subsetDepth += 1
      } else if (char === ']') {
        subsetDepth = Math.max(0, subsetDepth - 1)
      } else if (char === '>' && subsetDepth === 0) {
        result.doctype = text.slice(start, index + 1)
        result.nodes.push(result.doctype)
        index += 1
        isComplete = true
        break
      }
      index += 1
    }
    if (!isComplete) return result
  }
  return result
}

const serializeXmlNode = (node, pretty, indent, serializer) => {
  const output = []
  const stack = [{ node, indent, children: null, closingTag: '', index: 0 }]
  while (stack.length > 0) {
    const frame = stack[stack.length - 1]
    if (frame.children === null) {
      const current = frame.node
      if (current.nodeType !== 1) {
        output.push(serializer.serializeToString(current))
        stack.pop()
        continue
      }
      if (current.getAttribute('xml:space') === 'preserve' || preserveXmlInlineContent(current)) {
        // 注释和 CDATA 的换行已由 DOMParser 归一化，剩余回车需保留为字符引用。
        output.push(serializer.serializeToString(current).replace(/\r/g, '&#13;'))
        stack.pop()
        continue
      }
      const attributes = Array.from(current.attributes)
        .map((attribute) => ` ${attribute.nodeName}="${escapeXmlAttribute(attribute.value)}"`)
        .join('')
      const openingTag = `<${current.nodeName}${attributes}>`
      const children = Array.from(current.childNodes)
        .filter((child) => child.nodeType !== 3 || Boolean(child.data.trim()))
      if (children.length === 0) {
        output.push(`${openingTag.slice(0, -1)} />`)
        stack.pop()
        continue
      }
      frame.children = children
      frame.closingTag = `</${current.nodeName}>`
      output.push(pretty ? `${openingTag}\n` : openingTag)
    }

    if (frame.index < frame.children.length) {
      const child = frame.children[frame.index]
      if (pretty) {
        output.push(`${frame.index > 0 ? '\n' : ''}${' '.repeat(frame.indent + 2)}`)
      }
      frame.index += 1
      stack.push({ node: child, indent: pretty ? frame.indent + 2 : 0, children: null, closingTag: '', index: 0 })
      continue
    }

    if (pretty) output.push(`\n${' '.repeat(frame.indent)}`)
    output.push(frame.closingTag)
    stack.pop()
  }
  return output.join('')
}

const transformXmlWhitespace = (text, pretty) => {
  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') {
    throw new Error('当前环境不支持 XML 解析')
  }
  const prolog = readXmlProlog(text)
  if (prolog.hasEntity) {
    throw new Error('不支持包含 ENTITY 的 XML 文档')
  }
  const document = parseXmlDocument(text)
  if (!document) {
    throw new Error('XML 格式错误，请检查标签、属性和命名空间')
  }
  if (document.doctype && !prolog.doctype) {
    throw new Error('暂时无法保留 XML 的 DOCTYPE 声明')
  }
  const serializer = new XMLSerializer()
  const nodes = Array.from(document.childNodes)
    .filter((node) => node.nodeType !== 3 || Boolean(node.data.trim()))
  const pendingProlog = [...prolog.nodes]
  // 浏览器会把 DTD 内部注释和处理指令列为文档节点，只输出原文中的顶层节点。
  const parts = []
  let reachedRoot = false
  for (const node of nodes) {
    if (node.nodeType === 1) {
      reachedRoot = true
      parts.push(serializeXmlNode(node, pretty, 0, serializer))
      continue
    }
    const source = node.nodeType === 10 ? prolog.doctype : serializer.serializeToString(node)
    const expected = pendingProlog[0]
    const matchesExpected = expected && (
      source === expected || source.replace(/\r\n?/g, '\n') === expected.replace(/\r\n?/g, '\n')
    )
    if (reachedRoot) {
      parts.push(source)
    } else if (matchesExpected) {
      parts.push(pendingProlog.shift())
    }
  }
  const declaration = text.match(/^\uFEFF?(<\?xml(?=[\s?])[\s\S]*?\?>)/i)?.[1]
  if (declaration) parts.unshift(declaration)
  const result = parts.join(pretty ? '\n' : '')
  if (!parseXmlDocument(result)) {
    throw new Error('XML 格式化失败，请检查当前内容')
  }
  return result
}

export const formatXmlDocument = (text) => transformXmlWhitespace(text, true)
export const minifyXmlDocument = (text) => transformXmlWhitespace(text, false)

export function jsonToXml(text) {
  const value = new JsonParser(text).parse()
  let rootName = 'root'
  let rootValue = value
  if (value instanceof JsonObject && value.entries.length === 1) {
    const [key, item] = value.entries[0]
    if (key !== '@attributes' && key !== '#text') {
      rootName = key
      rootValue = item
    }
  }
  let body
  if (Array.isArray(rootValue)) {
    if (rootValue.length === 0) {
      body = `<${rootName} />`
    } else {
      body = `<${rootName}>\n${rootValue.map((item) => serializeXmlElement('item', item, 2)).join('\n')}\n</${rootName}>`
    }
  } else {
    body = serializeXmlElement(rootName, rootValue, 0)
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n${body}`
  if (typeof DOMParser !== 'undefined' && !parseXmlDocument(xml)) {
    throw new Error('生成的 XML 未通过语法或命名空间校验')
  }
  return xml
}

const parseXmlElement = (element) => {
  const attributes = Object.create(null)
  for (const attribute of Array.from(element.attributes)) {
    attributes[attribute.nodeName] = attribute.value
  }
  const children = Array.from(element.children)
  const text = Array.from(element.childNodes)
    .filter((node) => node.nodeType === 3 || node.nodeType === 4)
    .map((node) => node.textContent)
    .join('')
  if (Object.keys(attributes).length === 0 && children.length === 0) {
    return text
  }

  const result = Object.create(null)
  if (Object.keys(attributes).length > 0) {
    result['@attributes'] = attributes
  }
  for (const child of children) {
    const name = child.nodeName
    const value = parseXmlElement(child)
    if (Object.prototype.hasOwnProperty.call(result, name)) {
      if (!Array.isArray(result[name])) {
        result[name] = [result[name]]
      }
      result[name].push(value)
    } else {
      result[name] = value
    }
  }
  if (text && (children.length === 0 || text.trim())) {
    result['#text'] = text
  }
  return result
}

export function xmlToJson(text) {
  if (typeof DOMParser === 'undefined') {
    throw new Error('当前环境不支持 XML 解析')
  }
  if (!/^\s*</.test(text)) {
    throw new Error('XML 格式错误，内容必须以标签开始')
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) {
    throw new Error('不支持包含 DOCTYPE 或 ENTITY 的 XML 文档')
  }
  const document = parseXmlDocument(text)
  if (!document) {
    throw new Error('XML 格式错误，请检查标签、属性和命名空间')
  }
  return serializeJsonValue({ [document.documentElement.nodeName]: parseXmlElement(document.documentElement) })
}

export function encodeJsonString(text) {
  return JSON.stringify(text)
}

export function decodeJsonString(text) {
  let decoded
  try {
    decoded = JSON.parse(text)
  } catch {
    throw new Error('请输入带首尾引号的有效 JSON 字符串')
  }
  if (typeof decoded !== 'string') {
    throw new Error('去转义仅支持 JSON 字符串，不支持对象、数组或其他类型')
  }
  return decoded
}

const hanPattern = /\p{Script=Han}/u

export function encodeChinese(text) {
  return Array.from(text, (char) => {
    if (!hanPattern.test(char)) return char
    return Array.from({ length: char.length }, (_, index) => (
      `\\u${char.charCodeAt(index).toString(16).padStart(4, '0')}`
    )).join('')
  }).join('')
}

const hasUnpairedSurrogate = (text) => {
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index)
    if (code >= 0xd800 && code <= 0xdbff) {
      const nextCode = text.charCodeAt(index + 1)
      if (Number.isNaN(nextCode) || nextCode < 0xdc00 || nextCode > 0xdfff) return true
      index += 1
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true
    }
  }
  return false
}

export function decodeUnicode(text) {
  const unicodePattern = /\\+u/g
  let match
  while ((match = unicodePattern.exec(text)) !== null) {
    const slashCount = match[0].length - 1
    if (slashCount % 2 === 0) continue
    const hex = text.slice(unicodePattern.lastIndex, unicodePattern.lastIndex + 4)
    if (!/^[0-9a-fA-F]{4}$/.test(hex)) {
      throw new Error('存在格式错误的 Unicode 转义，请使用 \\u 加四位十六进制字符')
    }
  }
  const decoded = text.replace(/\\+u([0-9a-fA-F]{4})/g, (matched, hex) => {
    const slashCount = matched.length - 5
    if (slashCount % 2 === 0) return matched
    return '\\'.repeat(slashCount - 1) + String.fromCharCode(Number.parseInt(hex, 16))
  })
  if (hasUnpairedSurrogate(decoded)) {
    throw new Error('Unicode 转义包含未配对的代理项，请检查后重试')
  }
  return decoded
}

export function convertChineseComma(text) {
  return text.replace(/，/g, ',')
}

export function trimContent(text) {
  return text.trim()
}

export function removeEmptyLines(text) {
  const newline = text.includes('\r\n') ? '\r\n' : text.includes('\r') ? '\r' : '\n'
  return text.split(/\r\n|\n|\r/).filter((line) => line.trim() !== '').join(newline)
}

export default function useTextAnalysis() {
  const monacoEditorRef = ref(null)
  const jsonData = ref('')
  const editorLanguage = ref('json')
  const originalText = ref('')
  const originalLanguage = ref('json')
  const isDiff = ref(false)
  const selectionOnly = ref(false)
  const formatting = ref(false)
  const cleanupOptions = ref(['null', 'emptyString', 'emptyArray', 'emptyObject'])
  const editorOptions = {
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    wordWrap: 'on',
  }

  const characterCount = computed(() => jsonData.value.length.toLocaleString())

  const getEditorValue = () => monacoEditorRef.value?.getValue() ?? jsonData.value
  const setEditorValue = (value) => {
    if (monacoEditorRef.value) {
      monacoEditorRef.value.setValue(value)
    } else {
      jsonData.value = value
    }
  }

  const applyTransformation = (transform) => {
    if (formatting.value) return
    const fullText = getEditorValue()
    if (!fullText) {
      window.$message?.warning('请先输入需要转换的内容')
      return false
    }
    const source = selectionOnly.value ? monacoEditorRef.value.getSelectionValue() : fullText
    if (selectionOnly.value && !source) {
      window.$message?.warning('请先在编辑区选择需要转换的内容')
      return false
    }
    try {
      const result = transform(source)
      if (selectionOnly.value) {
        monacoEditorRef.value.replaceSelection(result)
      } else {
        setEditorValue(result)
      }
      return true
    } catch (error) {
      console.error('文本转换失败', error)
      window.$message?.warning(error.message || '转换失败，请检查输入内容')
      return false
    }
  }

  const handleJsonToYaml = () => {
    if (applyTransformation(jsonToYaml) && !selectionOnly.value) {
      editorLanguage.value = 'yaml'
    }
  }

  const handleYamlToJson = () => {
    if (applyTransformation(yamlToJson) && !selectionOnly.value) {
      editorLanguage.value = 'json'
    }
  }

  const handleJsonToXml = () => {
    if (applyTransformation(jsonToXml) && !selectionOnly.value) {
      editorLanguage.value = 'xml'
    }
  }

  const handleXmlToJson = () => {
    if (applyTransformation(xmlToJson) && !selectionOnly.value) {
      editorLanguage.value = 'json'
    }
  }

  const handleJsonSort = (order) => {
    if (applyTransformation((text) => sortJsonData(text, order)) && !selectionOnly.value) {
      editorLanguage.value = 'json'
    }
  }

  const handleJsonToToml = () => {
    if (applyTransformation(jsonToToml) && !selectionOnly.value) {
      editorLanguage.value = 'ini'
    }
  }

  const handleJsonCleanup = () => {
    if (applyTransformation((text) => cleanJsonData(text, cleanupOptions.value)) && !selectionOnly.value) {
      editorLanguage.value = 'json'
    }
  }

  const handleFormat = async () => {
    if (formatting.value) return
    const source = getEditorValue()
    const isXml = editorLanguage.value === 'xml'
    if (!source) {
      window.$message?.warning(`请先输入 ${isXml ? 'XML' : 'JSON'} 内容`)
      return
    }
    if (isXml) {
      formatting.value = true
      try {
        setEditorValue(formatXmlDocument(source))
      } catch (error) {
        console.error('XML 格式化失败', error)
        window.$message?.warning(error.message || 'XML 格式化失败，请检查当前内容')
      } finally {
        formatting.value = false
      }
      return
    }
    let originalTokens
    try {
      originalTokens = minifyJsonText(source)
    } catch {
      window.$message?.warning('JSON 格式错误，请检查后重试')
      return
    }
    formatting.value = true
    try {
      const formatted = await monacoEditorRef.value.formatDocument()
      if (!formatted) {
        window.$message?.warning('当前内容暂不支持格式化')
      } else if (originalTokens !== minifyJsonText(getEditorValue())) {
        window.$message?.warning('格式化期间内容已变化，已保留当前内容')
      } else {
        editorLanguage.value = 'json'
      }
    } catch (error) {
      console.error('JSON 格式化失败', error)
      window.$message?.warning('JSON 格式化失败，请检查当前内容')
    } finally {
      formatting.value = false
    }
  }

  const handleCompact = () => {
    if (formatting.value) return
    const source = getEditorValue()
    const isXml = editorLanguage.value === 'xml'
    if (!source) {
      window.$message?.warning(`请先输入 ${isXml ? 'XML' : 'JSON'} 内容`)
      return
    }
    if (isXml) {
      try {
        setEditorValue(minifyXmlDocument(source))
      } catch (error) {
        console.error('XML 压缩失败', error)
        window.$message?.warning(error.message || 'XML 压缩失败，请检查当前内容')
      }
      return
    }
    try {
      setEditorValue(minifyJsonText(source))
      editorLanguage.value = 'json'
    } catch {
      window.$message?.warning('JSON 格式错误，请检查后重试')
    }
  }

  const handleFoldAll = () => monacoEditorRef.value?.foldAll()
  const handleUnfoldAll = () => monacoEditorRef.value?.unfoldAll()

  const handleToggleDiff = () => {
    if (formatting.value) return
    if (isDiff.value) {
      jsonData.value = getEditorValue()
      isDiff.value = false
    } else {
      originalText.value = getEditorValue()
      originalLanguage.value = editorLanguage.value
      isDiff.value = true
    }
  }

  const handleDownload = () => {
    const content = getEditorValue()
    if (!content) {
      window.$message?.warning('暂无可下载的内容')
      return
    }
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `text-analysis-${Date.now()}.txt`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    window.$message?.success('下载成功')
  }

  const handleClear = () => {
    if (formatting.value) return
    if (!getEditorValue()) {
      window.$message?.warning('编辑区已为空')
      return
    }
    window.$dialog?.confirm({
      title: '清空内容',
      type: 'warning',
      content: '确定清空当前编辑区内容吗？比对模式下的原始快照会保留。',
      confirm() {
        setEditorValue('')
      },
    })
  }

  return {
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
  }
}
