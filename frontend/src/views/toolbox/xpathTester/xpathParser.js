const NODE_TEST_PATTERN = /^(?:node|text|comment|processing-instruction)\s*\(/
const LOCATION_START_PATTERN = /^(?:[A-Za-z_]|@|\*|\/|\.\.?)/

class XPathParser {
  constructor(source) {
    this.source = String(source ?? '').trim()
  }

  fail(message, position = 0) {
    throw new Error(`${message}（位置 ${position + 1}）`)
  }

  parse() {
    if (!this.source) this.fail('请输入 XPath 表达式')
    this.assertBalanced(this.source)
    const branches = this.splitTopLevel(this.source, '|').map((branch) => this.parseBranch(branch.trim()))
    return { type: 'xpath', raw: this.source, branches }
  }

  assertBalanced(source) {
    const stack = []
    let quote = ''
    const pairs = { ')': '(', ']': '[' }
    for (let index = 0; index < source.length; index += 1) {
      const character = source[index]
      if (quote) {
        if (character === quote) quote = ''
        continue
      }
      if (character === '"' || character === "'") {
        quote = character
        continue
      }
      if (character === '(' || character === '[') stack.push({ character, index })
      if (character === ')' || character === ']') {
        const opening = stack.pop()
        if (!opening || opening.character !== pairs[character]) this.fail('括号不匹配', index)
      }
    }
    if (quote) this.fail('字符串缺少结束引号', source.length - 1)
    if (stack.length) this.fail('括号缺少结束符', stack[stack.length - 1].index)
  }

  splitTopLevel(source, delimiter) {
    const parts = []
    let start = 0
    let quote = ''
    let parentheses = 0
    let brackets = 0
    for (let index = 0; index < source.length; index += 1) {
      const character = source[index]
      if (quote) {
        if (character === quote) quote = ''
        continue
      }
      if (character === '"' || character === "'") {
        quote = character
        continue
      }
      if (character === '(') parentheses += 1
      if (character === ')') parentheses -= 1
      if (character === '[') brackets += 1
      if (character === ']') brackets -= 1
      if (character === delimiter && parentheses === 0 && brackets === 0) {
        const part = source.slice(start, index)
        if (!part.trim()) this.fail('运算符两侧缺少表达式', index)
        parts.push(part)
        start = index + 1
      }
    }
    const last = source.slice(start)
    if (!last.trim()) this.fail('运算符后缺少表达式', source.length - 1)
    parts.push(last)
    return parts
  }

  parseBranch(source) {
    if (!this.isLocationPath(source)) return { type: 'expression', raw: source }
    const steps = []
    let start = source.startsWith('/') ? 1 : 0
    let relation = source.startsWith('//') ? 'descendant' : source.startsWith('/') ? 'child' : 'context'
    if (source.startsWith('//')) start = 2
    let quote = ''
    let parentheses = 0
    let brackets = 0

    for (let index = start; index <= source.length; index += 1) {
      const character = source[index]
      if (quote) {
        if (character === quote) quote = ''
        continue
      }
      if (character === '"' || character === "'") {
        quote = character
        continue
      }
      if (character === '(') parentheses += 1
      if (character === ')') parentheses -= 1
      if (character === '[') brackets += 1
      if (character === ']') brackets -= 1
      const atEnd = index === source.length
      const isSeparator = character === '/' && parentheses === 0 && brackets === 0
      if (!atEnd && !isSeparator) continue

      const raw = source.slice(start, index)
      if (raw) steps.push(this.parseStep(raw, relation))
      else if (steps.length || !atEnd) this.fail('路径分隔符后缺少步骤', index)
      if (isSeparator) {
        relation = source[index + 1] === '/' ? 'descendant' : 'child'
        if (relation === 'descendant') index += 1
        start = index + 1
      }
    }

    return {
      type: 'path',
      raw: source,
      absolute: source.startsWith('/'),
      steps,
    }
  }

  isLocationPath(source) {
    if (!LOCATION_START_PATTERN.test(source)) return false
    if (this.hasTopLevelValueOperator(source)) return false
    const functionMatch = source.match(/^([A-Za-z_][\w.-]*(?::[A-Za-z_][\w.-]*)?)\s*\(/)
    if (!functionMatch || NODE_TEST_PATTERN.test(source)) return true
    return functionMatch[1] === 'id' && this.isIdPathContinuation(source)
  }

  isIdPathContinuation(source) {
    let quote = ''
    let depth = 0
    for (let index = source.indexOf('('); index < source.length; index += 1) {
      const character = source[index]
      if (quote) {
        if (character === quote) quote = ''
        continue
      }
      if (character === '"' || character === "'") {
        quote = character
        continue
      }
      if (character === '(') depth += 1
      if (character === ')') {
        depth -= 1
        if (depth === 0) {
          const rest = source.slice(index + 1).trimStart()
          return rest.startsWith('/') || rest.startsWith('[')
        }
      }
    }
    return false
  }

  hasTopLevelValueOperator(source) {
    let quote = ''
    let parentheses = 0
    let brackets = 0
    for (let index = 0; index < source.length; index += 1) {
      const character = source[index]
      if (quote) {
        if (character === quote) quote = ''
        continue
      }
      if (character === '"' || character === "'") {
        quote = character
        continue
      }
      if (character === '(') {
        parentheses += 1
        continue
      }
      if (character === ')') {
        parentheses -= 1
        continue
      }
      if (character === '[') {
        brackets += 1
        continue
      }
      if (character === ']') {
        brackets -= 1
        continue
      }
      if (parentheses > 0 || brackets > 0) continue
      if (character === '<' || character === '>' || character === '=' || character === '+') return true
      if (/[A-Za-z_]/.test(character)) {
        let end = index + 1
        while (/[\w.-]/.test(source[end] || '')) end += 1
        const word = source.slice(index, end)
        if (['and', 'or', 'div', 'mod'].includes(word)) {
          const previous = source.slice(0, index).trimEnd().slice(-1)
          if (previous && !['/', '@', ':', '('].includes(previous)) return true
        }
        index = end - 1
        continue
      }
      if (character === '-') {
        const previousCharacter = source[index - 1] || ''
        const nextCharacter = source[index + 1] || ''
        if (/\s/.test(previousCharacter) || /\s/.test(nextCharacter) || nextCharacter === '(') return true
      }
    }
    return false
  }

  parseStep(raw, relation) {
    let baseEnd = raw.length
    let quote = ''
    let parentheses = 0
    for (let index = 0; index < raw.length; index += 1) {
      const character = raw[index]
      if (quote) {
        if (character === quote) quote = ''
        continue
      }
      if (character === '"' || character === "'") {
        quote = character
        continue
      }
      if (character === '(') parentheses += 1
      if (character === ')') parentheses -= 1
      if (character === '[' && parentheses === 0) {
        baseEnd = index
        break
      }
    }

    const base = raw.slice(0, baseEnd).trim()
    if (!base) this.fail('路径步骤缺少节点测试')
    const predicates = []
    let cursor = baseEnd
    while (cursor < raw.length) {
      while (/\s/.test(raw[cursor] || '')) cursor += 1
      if (raw[cursor] !== '[') this.fail('谓词后存在无法识别的内容', cursor)
      const end = this.findPredicateEnd(raw, cursor)
      const expression = raw.slice(cursor + 1, end).trim()
      if (!expression) this.fail('谓词不能为空', cursor)
      predicates.push(expression)
      cursor = end + 1
    }

    const axisMatch = base.match(/^([A-Za-z-]+)::/)
    const axis = base.startsWith('@') ? 'attribute' : axisMatch?.[1] || 'child'
    return { raw, relation, base, axis, predicates }
  }

  findPredicateEnd(source, start) {
    let quote = ''
    let depth = 0
    for (let index = start; index < source.length; index += 1) {
      const character = source[index]
      if (quote) {
        if (character === quote) quote = ''
        continue
      }
      if (character === '"' || character === "'") {
        quote = character
        continue
      }
      if (character === '[') depth += 1
      if (character === ']') {
        depth -= 1
        if (depth === 0) return index
      }
    }
    this.fail('谓词缺少右方括号', start)
  }
}

export function parseXPath(source) {
  return new XPathParser(source).parse()
}
