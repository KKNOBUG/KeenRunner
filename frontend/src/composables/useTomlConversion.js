import { JsonNumber, JsonObject, serializeJsonValue } from './useTextAnalysis.js'

class TomlParser {
  constructor(text) {
    this.text = text
    this.index = 0
    this.root = new JsonObject([])
    this.currentTable = this.root
    this.tableHeaders = new Set()
  }

  fail(message = 'TOML 格式错误') {
    const before = this.text.slice(0, this.index)
    const line = (before.match(/\n/g) || []).length + 1
    const column = this.index - before.lastIndexOf('\n')
    throw new Error(`${message}（第 ${line} 行，第 ${column} 列）`)
  }

  skipInlineSpaces() {
    while (this.index < this.text.length && /[ \t]/.test(this.text[this.index])) {
      this.index += 1
    }
  }

  skipComment() {
    if (this.text[this.index] !== '#') return
    while (this.index < this.text.length && this.text[this.index] !== '\n') {
      this.index += 1
    }
  }

  skipDocumentSpace() {
    while (this.index < this.text.length) {
      this.skipInlineSpaces()
      if (this.text[this.index] === '#') {
        this.skipComment()
      }
      if (this.text[this.index] === '\n') {
        this.index += 1
        continue
      }
      if (this.text[this.index] === '\r') {
        this.index += 1
        continue
      }
      break
    }
  }

  finishLine() {
    this.skipInlineSpaces()
    this.skipComment()
    if (this.index >= this.text.length) return
    if (this.text[this.index] === '\r') this.index += 1
    if (this.text[this.index] === '\n') {
      this.index += 1
      return
    }
    this.fail('TOML 键值后存在多余内容')
  }

  consume(expected) {
    if (this.text[this.index] !== expected) return false
    this.index += 1
    return true
  }

  expect(expected) {
    if (!this.consume(expected)) this.fail(`此处应为 ${expected}`)
  }

  parse() {
    while (this.index < this.text.length) {
      this.skipDocumentSpace()
      if (this.index >= this.text.length) break
      if (this.text[this.index] === '[') {
        this.parseTableHeader()
      } else {
        this.parseAssignment()
      }
    }
    return this.root
  }

  parseTableHeader() {
    this.index += 1
    if (this.text[this.index] === '[') {
      this.fail('暂不支持 TOML 数组表 [[...]]')
    }
    this.skipInlineSpaces()
    const path = this.parseKeyPath()
    this.skipInlineSpaces()
    this.expect(']')
    const key = JSON.stringify(path)
    if (this.tableHeaders.has(key)) {
      this.fail(`TOML 表 ${path.join('.')} 重复定义`)
    }
    this.tableHeaders.add(key)
    this.currentTable = this.ensurePath(this.root, path)
    this.finishLine()
  }

  parseAssignment() {
    const path = this.parseKeyPath()
    this.skipInlineSpaces()
    this.expect('=')
    this.skipInlineSpaces()
    const value = this.parseValue()
    this.addEntry(this.currentTable, path, value)
    this.finishLine()
  }

  parseKeyPath() {
    const path = [this.parseKey()]
    this.skipInlineSpaces()
    while (this.consume('.')) {
      this.skipInlineSpaces()
      path.push(this.parseKey())
      this.skipInlineSpaces()
    }
    return path
  }

  parseKey() {
    this.skipInlineSpaces()
    const char = this.text[this.index]
    if (char === '"') return this.parseBasicString()
    if (char === "'") return this.parseLiteralString()
    const start = this.index
    while (this.index < this.text.length && /[A-Za-z0-9_-]/.test(this.text[this.index])) {
      this.index += 1
    }
    if (start === this.index) this.fail('TOML 键格式错误')
    return this.text.slice(start, this.index)
  }

  parseBasicString() {
    if (this.text.startsWith('"""', this.index)) {
      this.fail('暂不支持 TOML 多行字符串')
    }
    const start = this.index
    this.index += 1
    while (this.index < this.text.length) {
      const char = this.text[this.index]
      if (char === '"') {
        this.index += 1
        try {
          return JSON.parse(this.text.slice(start, this.index))
        } catch {
          this.fail('TOML 基本字符串格式错误')
        }
      }
      if (char === '\\') {
        this.index += 2
      } else {
        if (this.text.charCodeAt(this.index) <= 0x1f) {
          this.fail('TOML 字符串包含未转义控制字符')
        }
        this.index += 1
      }
    }
    this.fail('TOML 基本字符串未闭合')
  }

  parseLiteralString() {
    if (this.text.startsWith("'''", this.index)) {
      this.fail('暂不支持 TOML 多行字符串')
    }
    this.index += 1
    const start = this.index
    while (this.index < this.text.length && this.text[this.index] !== "'") {
      if (this.text.charCodeAt(this.index) <= 0x1f) {
        this.fail('TOML 字面字符串包含控制字符')
      }
      this.index += 1
    }
    if (this.index >= this.text.length) this.fail('TOML 字面字符串未闭合')
    const value = this.text.slice(start, this.index)
    this.index += 1
    return value
  }

  parseValue() {
    this.skipInlineSpaces()
    const char = this.text[this.index]
    if (char === '"') return this.parseBasicString()
    if (char === "'") return this.parseLiteralString()
    if (char === '[') return this.parseArray()
    if (char === '{') return this.parseInlineTable()
    return this.parseScalar()
  }

  parseArray() {
    this.index += 1
    const values = []
    while (this.index < this.text.length) {
      this.skipDocumentSpace()
      if (this.consume(']')) return values
      values.push(this.parseValue())
      this.skipDocumentSpace()
      if (this.consume(']')) return values
      this.expect(',')
    }
    this.fail('TOML 数组未闭合')
  }

  parseInlineTable() {
    this.index += 1
    const result = new JsonObject([])
    this.skipInlineSpaces()
    if (this.consume('}')) return result
    while (this.index < this.text.length) {
      const path = this.parseKeyPath()
      this.skipInlineSpaces()
      this.expect('=')
      this.skipInlineSpaces()
      const value = this.parseValue()
      this.addEntry(result, path, value)
      this.skipInlineSpaces()
      if (this.consume('}')) return result
      this.expect(',')
      this.skipInlineSpaces()
    }
    this.fail('TOML 内联表未闭合')
  }

  ensurePath(parent, path) {
    let current = parent
    for (const key of path) {
      let child = current.entries.find(([entryKey]) => entryKey === key)?.[1]
      if (!child) {
        child = new JsonObject([])
        current.entries.push([key, child])
      }
      if (!(child instanceof JsonObject)) {
        this.fail(`TOML 路径 ${path.join('.')} 与已有值冲突`)
      }
      current = child
    }
    return current
  }

  addEntry(parent, path, value) {
    const keys = path.slice(0, -1)
    const lastKey = path[path.length - 1]
    const table = this.ensurePath(parent, keys)
    if (table.entries.some(([key]) => key === lastKey)) {
      this.fail(`TOML 键 ${path.join('.')} 重复定义`)
    }
    table.entries.push([lastKey, value])
  }

  parseScalar() {
    const start = this.index
    while (this.index < this.text.length && !/[\s,\]}#]/.test(this.text[this.index])) {
      this.index += 1
    }
    const token = this.text.slice(start, this.index)
    if (!token) this.fail('TOML 值格式错误')
    if (token === 'true') return true
    if (token === 'false') return false
    if (token === 'inf' || token === '+inf' || token === '-inf' || token === 'nan' || token === '+nan' || token === '-nan') {
      this.fail('TOML 的 inf 和 nan 无法表示为 JSON 数字')
    }
    if (/^\d{4}-\d{2}-\d{2}(?:[Tt ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:[Zz]|[+-]\d{2}:\d{2})?)?$/.test(token)) {
      return token
    }
    return this.parseNumber(token)
  }

  parseNumber(token) {
    const normalized = token.replace(/_/g, '')
    const sign = normalized[0] === '-' ? '-' : ''
    const digits = /^[+-]/.test(normalized) ? normalized.slice(1) : normalized
    try {
      if (/^0[xX][0-9a-fA-F]+$/.test(digits)
        || /^0[oO][0-7]+$/.test(digits)
        || /^0[bB][01]+$/.test(digits)) {
        return new JsonNumber(sign + BigInt(digits).toString())
      }
      if (/^\d+$/.test(digits)) {
        if (/^0+$/.test(digits)) return new JsonNumber(sign === '-' ? '-0' : '0')
        return new JsonNumber(sign + BigInt(digits).toString())
      }
    } catch {
      this.fail(`TOML 数字 ${token} 格式错误`)
    }

    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized)) {
      this.fail(`TOML 值 ${token} 无法识别`)
    }
    const [rawMantissa, exponent] = normalized.toLowerCase().split('e')
    const floatSign = rawMantissa[0] === '-' ? '-' : ''
    let mantissa = /^[+-]/.test(rawMantissa) ? rawMantissa.slice(1) : rawMantissa
    if (mantissa.startsWith('.')) mantissa = `0${mantissa}`
    if (mantissa.endsWith('.')) mantissa = `${mantissa}0`
    const [integerPart, fractionPart] = mantissa.split('.')
    const normalizedInteger = integerPart.replace(/^0+(?=\d)/, '')
    return new JsonNumber(
      floatSign
      + (fractionPart === undefined ? normalizedInteger : `${normalizedInteger}.${fractionPart}`)
      + (exponent === undefined ? '' : `e${exponent}`),
    )
  }
}

export function tomlToJson(text) {
  if (!String(text).trim()) {
    throw new Error('请输入 TOML 内容')
  }
  return serializeJsonValue(new TomlParser(String(text)).parse())
}
