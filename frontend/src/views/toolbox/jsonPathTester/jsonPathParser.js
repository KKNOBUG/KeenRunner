const INTEGER_PATTERN = /^(?:0|-?[1-9]\d*)$/
const trimBlank = (value) => value.replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, '')
const NUMBER_PATTERN = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/
const FUNCTION_PATTERN = /^[a-z][a-z0-9_]*/
const COMPARISON_OPERATORS = ['==', '!=', '<=', '>=', '<', '>']

const FUNCTION_DEFINITIONS = {
  length: { parameters: ['value'], result: 'value' },
  count: { parameters: ['nodes'], result: 'value' },
  match: { parameters: ['value', 'value'], result: 'logical' },
  search: { parameters: ['value', 'value'], result: 'logical' },
  value: { parameters: ['nodes'], result: 'value' },
}

const hasLoneSurrogate = (value) => {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code >= 0xD800 && code <= 0xDBFF) {
      const next = value.charCodeAt(index + 1)
      if (!(next >= 0xDC00 && next <= 0xDFFF)) return true
      index += 1
    } else if (code >= 0xDC00 && code <= 0xDFFF) {
      return true
    }
  }
  return false
}

const isNameFirst = (character) => {
  if (!character) return false
  const codePoint = character.codePointAt(0)
  return /^[A-Za-z_]$/.test(character) || codePoint >= 0x80
}

const isNameCharacter = (character) => isNameFirst(character) || /^[0-9]$/.test(character || '')

class JsonPathParser {
  constructor(source) {
    this.source = String(source ?? '')
    this.index = 0
  }

  current(offset = 0) {
    return this.source[this.index + offset]
  }

  consume() {
    const value = this.current()
    this.index += value?.length || 0
    return value
  }

  skipWhitespace() {
    while (this.current() && ' \t\n\r'.includes(this.current())) this.index += 1
  }

  fail(message, position = this.index) {
    throw new Error(`${message}（位置 ${position + 1}）`)
  }

  parse() {
    if (!this.source) this.fail('请输入 JSONPath 表达式')
    const query = this.parseQuery('$')
    this.skipWhitespace()
    if (this.index < this.source.length) this.fail('存在无法识别的表达式内容')
    return query
  }

  parseQuery(root) {
    const start = this.index
    if (this.current() !== root) this.fail(`查询必须以 ${root} 开头`)
    this.consume()
    const segments = []
    while (this.index < this.source.length) {
      this.skipWhitespace()
      if (this.current() === '.') segments.push(this.parseDotSegment())
      else if (this.current() === '[') segments.push(this.parseBracketSegment('child'))
      else break
    }
    return { type: 'query', root, segments, raw: this.source.slice(start, this.index) }
  }

  parseDotSegment() {
    const start = this.index
    this.consume()
    const descendant = this.current() === '.'
    if (descendant) this.consume()
    let selectors
    if (this.current() === '[') return this.parseBracketSegment('descendant', start)
    if (this.current() === '*') {
      this.consume()
      selectors = [{ type: 'wildcard', raw: '*' }]
    } else {
      const nameStart = this.index
      if (!isNameFirst(this.current())) this.fail('点号后必须是成员名、通配符或括号选择器')
      while (isNameCharacter(this.current())) this.consume()
      const value = this.source.slice(nameStart, this.index)
      selectors = [{ type: 'name', value, raw: value }]
    }
    return { type: descendant ? 'descendant' : 'child', selectors, raw: this.source.slice(start, this.index) }
  }

  parseBracketSegment(kind, segmentStart = this.index) {
    this.consume()
    this.skipWhitespace()
    const selectors = []
    if (this.current() === ']') this.fail('括号选择器不能为空')
    while (this.index < this.source.length) {
      selectors.push(this.parseSelector())
      this.skipWhitespace()
      if (this.current() === ',') {
        this.consume()
        this.skipWhitespace()
        if (this.current() === ']') this.fail('逗号后缺少选择器')
        continue
      }
      if (this.current() !== ']') this.fail('选择器缺少右方括号或存在多余内容')
      this.consume()
      return { type: kind, selectors, raw: this.source.slice(segmentStart, this.index) }
    }
    this.fail('选择器缺少右方括号', segmentStart)
  }

  parseSelector() {
    const start = this.index
    if (this.current() === '*') {
      this.consume()
      return { type: 'wildcard', raw: '*' }
    }
    if (this.current() === '"' || this.current() === "'") {
      const literal = this.parseStringLiteral()
      return { type: 'name', value: literal.value, raw: literal.raw }
    }
    if (this.current() === '?') {
      this.consume()
      this.skipWhitespace()
      if ([']', ',', undefined].includes(this.current())) this.fail('过滤选择器缺少条件', start)
      const expression = this.parseLogicalOr()
      return { type: 'filter', expression, raw: this.source.slice(start, this.index) }
    }
    return this.parseIndexOrSlice(start)
  }

  parseIndexOrSlice(start) {
    let end = this.index
    while (end < this.source.length && ![',', ']'].includes(this.source[end])) end += 1
    const raw = trimBlank(this.source.slice(this.index, end))
    this.index = end
    if (!raw) this.fail('选择器不能为空', start)

    if (raw.includes(':')) {
      const parts = raw.split(':').map((part) => trimBlank(part))
      if (parts.length < 2 || parts.length > 3) this.fail('数组切片最多包含起点、终点和步长', start)
      const values = parts.map((part, index) => {
        if (!part) return null
        if (!INTEGER_PATTERN.test(part)) this.fail('切片参数必须是十进制整数', start + raw.indexOf(part))
        const value = Number(part)
        if (!Number.isSafeInteger(value)) this.fail('整数超出安全范围', start)
        return value
      })
      return { type: 'slice', start: values[0], end: values[1], step: values[2], raw }
    }

    if (!INTEGER_PATTERN.test(raw)) this.fail('索引必须是十进制整数且不能有前导零', start)
    const value = Number(raw)
    if (!Number.isSafeInteger(value)) this.fail('整数超出安全范围', start)
    return { type: 'index', value, raw }
  }

  parseStringLiteral() {
    const start = this.index
    const quote = this.consume()
    let value = ''
    while (this.index < this.source.length) {
      const character = this.consume()
      if (character === quote) {
        if (hasLoneSurrogate(value)) this.fail('字符串包含不完整的 Unicode 代理项', start)
        return { type: 'literal', value, raw: this.source.slice(start, this.index) }
      }
      if (character.charCodeAt(0) <= 0x1F) this.fail('字符串不能直接包含控制字符')
      if (character !== '\\') {
        value += character
        continue
      }

      const escapeStart = this.index - 1
      const escaped = this.consume()
      const controls = { b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', '\\': '\\', '/': '/' }
      if (Object.prototype.hasOwnProperty.call(controls, escaped)) {
        value += controls[escaped]
      } else if (escaped === quote) {
        value += quote
      } else if (escaped === 'u') {
        const digits = this.source.slice(this.index, this.index + 4)
        if (!/^[0-9A-Fa-f]{4}$/.test(digits)) this.fail('Unicode 转义必须包含四位十六进制数字', escapeStart)
        this.index += 4
        const code = parseInt(digits, 16)
        if (code >= 0xD800 && code <= 0xDBFF) {
          const following = this.source.slice(this.index, this.index + 6)
          if (!/^\\u[0-9A-Fa-f]{4}$/.test(following)) this.fail('高代理项后必须紧跟低代理项', escapeStart)
          const low = parseInt(following.slice(2), 16)
          if (low < 0xDC00 || low > 0xDFFF) this.fail('高代理项后必须紧跟低代理项', escapeStart)
          this.index += 6
          value += String.fromCharCode(code, low)
        } else if (code >= 0xDC00 && code <= 0xDFFF) {
          this.fail('字符串不能包含单独的低代理项', escapeStart)
        } else {
          value += String.fromCharCode(code)
        }
      } else {
        this.fail('字符串包含不支持的转义', escapeStart)
      }
    }
    this.fail('字符串缺少结束引号', start)
  }

  parseLogicalOr() {
    let expression = this.parseLogicalAnd()
    while (true) {
      this.skipWhitespace()
      if (this.source.slice(this.index, this.index + 2) !== '||') return expression
      this.index += 2
      expression = { type: 'logical', operator: '||', left: expression, right: this.parseLogicalAnd() }
    }
  }

  parseLogicalAnd() {
    let expression = this.parseBasicExpression()
    while (true) {
      this.skipWhitespace()
      if (this.source.slice(this.index, this.index + 2) !== '&&') return expression
      this.index += 2
      expression = { type: 'logical', operator: '&&', left: expression, right: this.parseBasicExpression() }
    }
  }

  parseBasicExpression() {
    this.skipWhitespace()
    if (this.current() === '!' && this.current(1) !== '=') {
      this.consume()
      this.skipWhitespace()
      let target
      if (this.current() === '(') {
        this.consume()
        const expression = this.parseLogicalOr()
        this.skipWhitespace()
        if (this.current() !== ')') this.fail('过滤条件缺少右括号')
        this.consume()
        target = { type: 'parenthesis', expression }
      } else if (['@', '$'].includes(this.current())) {
        target = { type: 'test', expression: this.parseQuery(this.current()) }
      } else if (FUNCTION_PATTERN.test(this.source.slice(this.index))) {
        const fn = this.parseFunction()
        if (FUNCTION_DEFINITIONS[fn.name].result === 'value') this.fail(`${fn.name} 函数的结果不能作为布尔条件取反`)
        target = { type: 'test', expression: fn }
      } else {
        this.fail('! 后只能跟括号表达式、查询或逻辑类型函数')
      }
      this.skipWhitespace()
      if (COMPARISON_OPERATORS.some((item) => this.source.startsWith(item, this.index))) {
        this.fail('! 取反结果不能直接参与值比较，请先用括号包住整个比较条件')
      }
      return { type: 'not', expression: target }
    }
    if (this.current() === '(') {
      this.consume()
      const expression = this.parseLogicalOr()
      this.skipWhitespace()
      if (this.current() !== ')') this.fail('过滤条件缺少右括号')
      this.consume()
      return { type: 'parenthesis', expression }
    }

    const left = this.parseComparable()
    this.skipWhitespace()
    const operator = COMPARISON_OPERATORS.find((item) => this.source.startsWith(item, this.index))
    if (!operator) {
      if (left.type === 'query') return { type: 'test', expression: left }
      if (left.type === 'function') {
        if (FUNCTION_DEFINITIONS[left.name].result === 'value') this.fail(`${left.name} 函数的结果不能单独作为布尔条件`)
        return { type: 'test', expression: left }
      }
      this.fail('字面量不能单独作为过滤条件')
    }
    this.index += operator.length
    const right = this.parseComparable()
    this.assertComparisonOperand(left)
    this.assertComparisonOperand(right)
    return { type: 'comparison', operator, left, right }
  }

  assertComparisonOperand(operand) {
    if (operand.type === 'function' && FUNCTION_DEFINITIONS[operand.name].result !== 'value') {
      this.fail(`${operand.name} 函数返回逻辑结果，不能参与值比较`)
    }
  }

  parseComparable() {
    this.skipWhitespace()
    const start = this.index
    if (['@', '$'].includes(this.current())) {
      const query = this.parseQuery(this.current())
      this.assertSingularQuery(query)
      return query
    }
    if (['"', "'"].includes(this.current())) return this.parseStringLiteral()
    if (this.source.startsWith('true', this.index)) {
      this.index += 4
      return { type: 'literal', value: true, raw: 'true' }
    }
    if (this.source.startsWith('false', this.index)) {
      this.index += 5
      return { type: 'literal', value: false, raw: 'false' }
    }
    if (this.source.startsWith('null', this.index)) {
      this.index += 4
      return { type: 'literal', value: null, raw: 'null' }
    }

    const numberMatch = this.source.slice(this.index).match(NUMBER_PATTERN)
    if (numberMatch) {
      this.index += numberMatch[0].length
      const value = Number(numberMatch[0])
      if (!Number.isFinite(value)) this.fail('数字字面量超出可表示范围', start)
      return { type: 'literal', value, raw: numberMatch[0] }
    }
    if (FUNCTION_PATTERN.test(this.source.slice(this.index))) return this.parseFunction()
    this.fail('缺少查询、字面量或函数表达式', start)
  }

  parseFunction() {
    const start = this.index
    const name = this.source.slice(this.index).match(FUNCTION_PATTERN)[0]
    this.index += name.length
    if (this.current() !== '(') this.fail('无法识别该表达式', start)
    if (!FUNCTION_DEFINITIONS[name]) this.fail(`不支持函数 ${name}`, start)
    this.consume()
    this.skipWhitespace()
    const args = []
    if (this.current() !== ')') {
      while (this.index < this.source.length) {
        args.push(this.parseFunctionArgument())
        this.skipWhitespace()
        if (this.current() === ',') {
          this.consume()
          this.skipWhitespace()
          continue
        }
        break
      }
    }
    if (this.current() !== ')') this.fail(`${name} 函数缺少右括号`, start)
    this.consume()

    const definition = FUNCTION_DEFINITIONS[name]
    if (args.length !== definition.parameters.length) {
      this.fail(`${name} 函数需要 ${definition.parameters.length} 个参数`, start)
    }
    args.forEach((argument, index) => {
      if (definition.parameters[index] === 'nodes') this.assertNodesArgument(argument, name)
      else this.assertValueArgument(argument, name)
    })
    return { type: 'function', name, args, raw: this.source.slice(start, this.index) }
  }

  parseFunctionArgument() {
    this.skipWhitespace()
    if (['@', '$'].includes(this.current())) return this.parseQuery(this.current())
    if (['"', "'", '-'].includes(this.current()) || /^[0-9tfn]/.test(this.current() || '')) {
      return this.parseComparable()
    }
    if (FUNCTION_PATTERN.test(this.source.slice(this.index))) return this.parseFunction()
    this.fail('函数参数必须是字面量、查询或标准函数')
  }

  assertSingularQuery(query) {
    const singular = query.segments.every((segment) => (
      segment.type === 'child'
      && segment.selectors.length === 1
      && ['name', 'index'].includes(segment.selectors[0].type)
    ))
    if (!singular) this.fail('值比较和值参数只能使用由成员名、数组索引组成的单值查询')
  }

  assertValueArgument(argument, functionName) {
    if (argument.type === 'query') {
      this.assertSingularQuery(argument)
      return
    }
    if (argument.type === 'literal') return
    if (argument.type === 'function' && FUNCTION_DEFINITIONS[argument.name].result === 'value') return
    this.fail(`${functionName} 函数的该参数必须产生单个值或不存在`)
  }

  assertNodesArgument(argument, functionName) {
    if (argument.type !== 'query') this.fail(`${functionName} 函数的参数必须是节点查询`)
  }
}

export function parseJsonPath(source) {
  return new JsonPathParser(source).parse()
}
