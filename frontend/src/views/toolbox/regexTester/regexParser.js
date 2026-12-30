const CHARACTER_TYPES = new Set(['d', 'D', 'w', 'W', 's', 'S'])
const CONTROL_ESCAPES = new Set(['n', 'r', 't', 'v', 'f'])

const mergeLiterals = (elements) => {
  const merged = []
  for (const element of elements) {
    const previous = merged[merged.length - 1]
    if (previous?.type === 'literal' && element.type === 'literal') {
      previous.value += element.value
      previous.raw += element.raw
    } else {
      merged.push(element)
    }
  }
  return merged
}

const scanCapturingGroups = (source) => {
  let total = 0
  let named = 0
  let inClass = false
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (char === '\\') {
      index += 1
      continue
    }
    if (char === '[') inClass = true
    if (char === ']') inClass = false
    if (inClass || char !== '(') continue
    if (source[index + 1] !== '?') total += 1
    else if (source[index + 2] === '<' && !['=', '!'].includes(source[index + 3])) {
      total += 1
      named += 1
    }
  }
  return { total, named }
}

const decodeGroupName = (rawName) => rawName.replace(/\\u(?:\{([0-9A-Fa-f]+)\}|([0-9A-Fa-f]{4}))/g, (match, braceDigits, plainDigits) => {
  const codePoint = parseInt(braceDigits || plainDigits, 16)
  if (codePoint > 0x10FFFF) throw new Error('命名组名称的 Unicode 码点超出范围')
  return String.fromCodePoint(codePoint)
})

class RegexParser {
  constructor(source, flags = '') {
    this.source = String(source ?? '')
    this.index = 0
    this.captureCount = 0
    const groupCounts = scanCapturingGroups(this.source)
    this.captureTotal = groupCounts.total
    this.hasNamedGroups = groupCounts.named > 0
    this.unicode = flags.includes('u')
  }

  fail(message, position = this.index) {
    throw new Error(`${message}（位置 ${position + 1}）`)
  }

  current(offset = 0) {
    return this.source[this.index + offset]
  }

  consume() {
    const value = this.current()
    this.index += 1
    return value
  }

  parse() {
    const body = this.parseAlternation()
    if (this.index < this.source.length) {
      this.fail(this.current() === ')' ? '存在多余的右括号' : '无法识别该字符')
    }
    return body
  }

  parseAlternation() {
    const alternatives = [this.parseSequence()]
    while (this.current() === '|') {
      this.consume()
      alternatives.push(this.parseSequence())
    }
    return alternatives.length === 1
      ? alternatives[0]
      : { type: 'alternation', alternatives }
  }

  parseSequence() {
    const elements = []
    while (this.index < this.source.length && !['|', ')'].includes(this.current())) {
      const atom = this.parseAtom()
      elements.push(this.parseQuantifier(atom))
    }
    return { type: 'sequence', elements: mergeLiterals(elements) }
  }

  parseAtom() {
    const start = this.index
    const char = this.consume()
    switch (char) {
      case '.':
        return { type: 'dot' }
      case '^':
        return { type: 'assertion', kind: 'start' }
      case '$':
        return { type: 'assertion', kind: 'end' }
      case '[':
        return this.parseCharacterClass(start)
      case '(':
        return this.parseGroup(start)
      case '\\':
        return this.parseEscape(false, start)
      case '*':
      case '+':
      case '?':
        this.fail('量词前缺少可重复的表达式', start)
        break
      default:
        return { type: 'literal', value: char, raw: char }
    }
  }

  parseGroup(start) {
    let kind = 'capturing'
    let name = ''
    let number = 0

    if (this.current() === '?') {
      this.consume()
      const marker = this.consume()
      if (marker === ':') {
        kind = 'nonCapturing'
      } else if (marker === '=') {
        kind = 'lookahead'
      } else if (marker === '!') {
        kind = 'negativeLookahead'
      } else if (marker === '<') {
        const lookbehindMarker = this.current()
        if (lookbehindMarker === '=' || lookbehindMarker === '!') {
          this.consume()
          kind = lookbehindMarker === '=' ? 'lookbehind' : 'negativeLookbehind'
        } else {
          kind = 'named'
          const nameStart = this.index
          while (this.index < this.source.length && this.current() !== '>') {
            this.consume()
          }
          if (this.current() !== '>') this.fail('命名捕获组缺少右尖括号', start)
          const rawName = this.source.slice(nameStart, this.index)
          this.consume()
          if (!rawName) this.fail('命名捕获组名称不能为空', nameStart)
          name = decodeGroupName(rawName)
        }
      } else {
        this.fail('不支持该分组标记', start)
      }
    }

    if (kind === 'capturing' || kind === 'named') {
      this.captureCount += 1
      number = this.captureCount
    }

    const child = this.parseAlternation()
    if (this.current() !== ')') this.fail('分组缺少右括号', start)
    this.consume()
    return { type: 'group', kind, name, number, child }
  }

  parseCharacterClass(start) {
    const negated = this.current() === '^'
    if (negated) this.consume()
    const items = []

    while (this.index < this.source.length && this.current() !== ']') {
      const first = this.parseClassAtom()
      if (this.current() === '-' && this.current(1) && this.current(1) !== ']') {
        const rangeStart = this.index
        this.consume()
        const last = this.parseClassAtom()
        if (first.type === 'classChar' && last.type === 'classChar') {
          items.push({ type: 'range', from: first, to: last })
        } else {
          items.push(first, { type: 'classChar', value: '-', raw: '-' }, last)
        }
        if (this.index === rangeStart) this.fail('字符范围解析未完成', rangeStart)
      } else {
        items.push(first)
      }
    }

    if (this.current() !== ']') this.fail('字符集合缺少右方括号', start)
    this.consume()
    return { type: 'characterClass', negated, items, raw: this.source.slice(start, this.index) }
  }

  parseClassAtom() {
    const start = this.index
    if (this.current() === '\\') {
      this.consume()
      const escaped = this.parseEscape(true, start)
      if (escaped.type === 'assertion') {
        return { type: 'classChar', value: escaped.kind === 'start' ? '^' : '$', raw: escaped.raw }
      }
      if (escaped.type === 'characterType' || escaped.type === 'unicodeProperty') return escaped
      return {
        type: 'classChar',
        value: escaped.value ?? escaped.raw,
        raw: escaped.raw,
      }
    }
    const char = this.consume()
    return { type: 'classChar', value: char, raw: char }
  }

  parseEscape(inClass, start) {
    if (this.index >= this.source.length) this.fail('表达式不能以单独的转义符结尾', start)
    const char = this.consume()
    const raw = `\\${char}`

    if (!inClass && char === 'b') return { type: 'assertion', kind: 'wordBoundary', raw }
    if (!inClass && char === 'B') return { type: 'assertion', kind: 'nonWordBoundary', raw }
    if (inClass && char === 'b') return { type: 'literal', value: '\b', raw }

    if (CHARACTER_TYPES.has(char)) return { type: 'characterType', name: char, raw }

    if (this.unicode && (char === 'p' || char === 'P') && this.current() === '{') {
      this.consume()
      const propertyStart = this.index
      while (this.index < this.source.length && this.current() !== '}') this.consume()
      if (this.current() !== '}') this.fail('Unicode 属性转义缺少右花括号', start)
      const property = this.source.slice(propertyStart, this.index)
      this.consume()
      return { type: 'unicodeProperty', negated: char === 'P', property, raw: `${raw}{${property}}` }
    }

    if (!inClass && char === 'k' && this.current() === '<' && this.hasNamedGroups) {
      this.consume()
      const nameStart = this.index
      while (this.index < this.source.length && this.current() !== '>') this.consume()
      if (this.current() !== '>') this.fail('命名反向引用缺少右尖括号', start)
      const rawName = this.source.slice(nameStart, this.index)
      this.consume()
      if (!rawName) this.fail('命名反向引用名称不能为空', nameStart)
      return { type: 'backreference', name: decodeGroupName(rawName), raw: `\\k<${rawName}>` }
    }

    if (/^[0-9]$/.test(char)) {
      if (!inClass && char !== '0') {
        const followingDigits = this.source.slice(this.index).match(/^\d*/)[0]
        const digits = `${char}${followingDigits}`
        if (Number(digits) <= this.captureTotal) {
          this.index += followingDigits.length
          return { type: 'backreference', number: Number(digits), raw: `\\${digits}` }
        }
      }
      return this.parseLegacyNumericEscape(char, start)
    }

    if (CONTROL_ESCAPES.has(char)) {
      const values = { n: '\n', r: '\r', t: '\t', v: '\v', f: '\f' }
      return { type: 'literal', value: values[char], raw }
    }

    if (char === 'x') {
      const digits = this.source.slice(this.index, this.index + 2)
      if (/^[0-9A-Fa-f]{2}$/.test(digits)) {
        this.index += 2
        return { type: 'literal', value: String.fromCharCode(parseInt(digits, 16)), raw: `${raw}${digits}` }
      }
    }

    if (char === 'u') {
      if (this.unicode && this.current() === '{') {
        const end = this.source.indexOf('}', this.index + 1)
        const digits = end === -1 ? '' : this.source.slice(this.index + 1, end)
        if (/^[0-9A-Fa-f]+$/.test(digits)) {
          const codePoint = parseInt(digits, 16)
          if (codePoint > 0x10FFFF) this.fail('Unicode 码点超出范围', start)
          this.index = end + 1
          return { type: 'literal', value: String.fromCodePoint(codePoint), raw: `${raw}{${digits}}` }
        }
      }
      const digits = this.source.slice(this.index, this.index + 4)
      if (/^[0-9A-Fa-f]{4}$/.test(digits)) {
        this.index += 4
        return { type: 'literal', value: String.fromCharCode(parseInt(digits, 16)), raw: `${raw}${digits}` }
      }
    }

    if (char === 'c' && /^[A-Za-z]$/.test(this.current() || '')) {
      const letter = this.consume()
      const value = String.fromCharCode(letter.toUpperCase().charCodeAt(0) % 32)
      return { type: 'literal', value, raw: `${raw}${letter}` }
    }

    return { type: 'literal', value: char, raw }
  }

  parseLegacyNumericEscape(firstDigit, start) {
    if (this.unicode) {
      if (firstDigit === '0' && !/^[0-9]$/.test(this.current() || '')) {
        return { type: 'literal', value: '\0', raw: '\\0' }
      }
      this.fail('Unicode 模式下数字转义必须指向已存在的捕获组', start)
    }
    if (['8', '9'].includes(firstDigit)) {
      return { type: 'literal', value: firstDigit, raw: `\\${firstDigit}` }
    }

    const maxDigits = Number(firstDigit) <= 3 ? 3 : 2
    let digits = firstDigit
    while (digits.length < maxDigits && /^[0-7]$/.test(this.current() || '')) {
      digits += this.consume()
    }
    return {
      type: 'literal',
      value: String.fromCharCode(parseInt(digits, 8)),
      raw: `\\${digits}`,
    }
  }

  parseQuantifier(child) {
    let min = null
    let max = null

    if (this.current() === '*') {
      this.consume()
      min = 0
      max = Infinity
    } else if (this.current() === '+') {
      this.consume()
      min = 1
      max = Infinity
    } else if (this.current() === '?') {
      this.consume()
      min = 0
      max = 1
    } else if (this.current() === '{') {
      const match = this.source.slice(this.index).match(/^\{(\d+)(?:,(\d*))?\}/)
      if (!match) return child
      this.index += match[0].length
      min = Number(match[1])
      max = match[0].includes(',') ? (match[2] ? Number(match[2]) : Infinity) : min
      if (max < min) this.fail('量词上限不能小于下限')
    } else {
      return child
    }

    const greedy = this.current() !== '?'
    if (!greedy) this.consume()
    return { type: 'quantifier', child, min, max, greedy }
  }
}

export function parseRegex(source, flags = '') {
  return new RegexParser(source, flags).parse()
}
