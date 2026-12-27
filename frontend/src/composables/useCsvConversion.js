import { JsonNumber, JsonObject, JsonParser, serializeJsonValue } from './useTextAnalysis.js'

const stripBom = (text) => String(text ?? '').replace(/^\uFEFF/, '')

const serializeCsvField = (value) => {
  let text
  if (value instanceof JsonNumber) {
    text = value.raw
  } else if (value === null) {
    text = ''
  } else if (typeof value === 'string') {
    text = value
  } else if (typeof value === 'boolean') {
    text = String(value)
  } else if (value instanceof JsonObject || Array.isArray(value)) {
    text = serializeJsonValue(value)
  } else {
    throw new Error('JSON 中存在无法转换为 CSV 单元格的值')
  }
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const serializeCsvRows = (rows) => rows.map((row) => (
  row.map(serializeCsvField).join(',')
)).join('\r\n')

export function jsonToCsv(text) {
  const source = stripBom(text)
  if (!source.trim()) {
    throw new Error('请输入 JSON 内容')
  }
  const root = new JsonParser(source).parse()
  if (!Array.isArray(root)) {
    throw new Error('JSON 根节点必须是数组，才能转换为 CSV')
  }
  if (root.length === 0) return ''

  if (root[0] instanceof JsonObject) {
    const headers = []
    const headerSet = new Set()
    root.forEach((item, index) => {
      if (!(item instanceof JsonObject)) {
        throw new Error(`JSON 对象数组的第 ${index + 1} 项不是对象，数组元素类型必须一致`)
      }
      for (const [key] of item.entries) {
        if (!headerSet.has(key)) {
          headerSet.add(key)
          headers.push(key)
        }
      }
    })
    const rows = root.map((item) => {
      const values = new Map(item.entries)
      return headers.map((header) => values.has(header) ? values.get(header) : '')
    })
    return serializeCsvRows([headers, ...rows])
  }

  if (Array.isArray(root[0])) {
    const columnCount = root[0].length
    root.forEach((item, index) => {
      if (!Array.isArray(item)) {
        throw new Error(`JSON 数组数组的第 ${index + 1} 项不是数组，数组元素类型必须一致`)
      }
      if (item.length !== columnCount) {
        throw new Error(`JSON 数组数组的第 ${index + 1} 行列数不一致：应为 ${columnCount} 列，实际为 ${item.length} 列`)
      }
    })
    return serializeCsvRows(root)
  }

  root.forEach((item, index) => {
    const isPrimitive = item === null
      || item instanceof JsonNumber
      || typeof item === 'string'
      || typeof item === 'boolean'
    if (!isPrimitive) {
      throw new Error(`JSON 原始类型数组的第 ${index + 1} 项必须是字符串、数字、布尔值或 null`)
    }
  })
  return serializeCsvRows([['value'], ...root.map((item) => [item])])
}

class CsvParser {
  constructor(text) {
    this.text = text
    this.index = 0
  }

  fail(message) {
    const lines = this.text.slice(0, this.index).split(/\r\n|\r|\n/)
    const line = lines.length
    const column = lines[lines.length - 1].length + 1
    throw new Error(`${message}（第 ${line} 行，第 ${column} 列）`)
  }

  consumeNewline() {
    if (this.text[this.index] === '\r') {
      this.index += 1
      if (this.text[this.index] === '\n') this.index += 1
      return true
    }
    if (this.text[this.index] === '\n') {
      this.index += 1
      return true
    }
    return false
  }

  parse() {
    const rows = []
    while (this.index < this.text.length) {
      rows.push(this.parseRecord())
    }
    return rows
  }

  parseRecord() {
    const fields = []
    while (true) {
      fields.push(this.parseField())
      if (this.text[this.index] === ',') {
        this.index += 1
        continue
      }
      if (this.index >= this.text.length || this.consumeNewline()) break
      this.fail('CSV 字段后存在多余内容')
    }
    return fields
  }

  parseField() {
    if (this.text[this.index] === '"') return this.parseQuotedField()
    const start = this.index
    while (this.index < this.text.length && !/[,\r\n]/.test(this.text[this.index])) {
      if (this.text[this.index] === '"') {
        this.fail('CSV 未加引号的字段中不能包含双引号')
      }
      this.index += 1
    }
    return this.text.slice(start, this.index)
  }

  parseQuotedField() {
    this.index += 1
    let value = ''
    while (this.index < this.text.length) {
      const char = this.text[this.index]
      if (char !== '"') {
        value += char
        this.index += 1
        continue
      }
      if (this.text[this.index + 1] === '"') {
        value += '"'
        this.index += 2
        continue
      }
      this.index += 1
      if (this.index < this.text.length && !/[,\r\n]/.test(this.text[this.index])) {
        this.fail('CSV 闭合引号后存在多余字符')
      }
      return value
    }
    this.fail('CSV 字段存在未闭合的双引号')
  }
}

export function csvToJson(text) {
  const source = stripBom(text)
  if (!source) {
    throw new Error('请输入 CSV 内容')
  }
  const rows = new CsvParser(source).parse()
  const headers = rows[0]
  const headerIndexes = new Map()
  headers.forEach((header, index) => {
    if (headerIndexes.has(header)) {
      const previousIndex = headerIndexes.get(header)
      const headerName = header ? `“${header}”` : '空字段'
      throw new Error(`CSV 表头${headerName}重复：第 ${previousIndex + 1} 列与第 ${index + 1} 列`)
    }
    headerIndexes.set(header, index)
  })

  const result = rows.slice(1).map((row, rowIndex) => {
    if (row.length !== headers.length) {
      throw new Error(`CSV 第 ${rowIndex + 2} 条记录列数不一致：表头为 ${headers.length} 列，当前为 ${row.length} 列`)
    }
    return new JsonObject(headers.map((header, columnIndex) => [header, row[columnIndex]]))
  })
  return serializeJsonValue(result)
}
