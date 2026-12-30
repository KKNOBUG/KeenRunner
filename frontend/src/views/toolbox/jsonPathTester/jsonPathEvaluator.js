import { parseJsonPath } from './jsonPathParser.js'

const MAX_MATCH_DETAILS = 50
const NOTHING = Symbol('Nothing')
const hasOwn = (value, key) => Object.prototype.hasOwnProperty.call(value, key)
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

const resolveJsonError = (error, text) => {
  const message = String(error?.message || '')
  const positionMatch = message.match(/position\s+(\d+)/i)
  if (positionMatch) {
    const position = Number(positionMatch[1])
    const before = text.slice(0, position)
    const lines = before.split('\n')
    return `JSON 第 ${lines.length} 行第 ${lines[lines.length - 1].length + 1} 列附近格式无效，请检查括号、引号、逗号与字面值`
  }
  if (/unexpected end/i.test(message)) return 'JSON 内容不完整，请检查括号、引号与逗号'
  if (/non-whitespace character after json/i.test(message)) return 'JSON 根值后存在多余内容，请只保留一个完整 JSON 值'
  return 'JSON 格式无效，请检查括号、引号、逗号与字面值'
}

const SHORT_CONTROL_ESCAPES = { 8: '\\b', 9: '\\t', 10: '\\n', 12: '\\f', 13: '\\r' }
const formatNormalizedName = (name) => {
  let body = ''
  for (let index = 0; index < name.length; index += 1) {
    const code = name.charCodeAt(index)
    if (code === 0x27) body += "\\'"
    else if (code === 0x5C) body += '\\\\'
    else if (SHORT_CONTROL_ESCAPES[code]) body += SHORT_CONTROL_ESCAPES[code]
    else if (code < 0x20) body += `\\u${code.toString(16).padStart(4, '0')}`
    else body += name[index]
  }
  return `'${body}'`
}

const appendName = (path, name) => `${path}[${formatNormalizedName(name)}]`

const getChildren = (node) => {
  if (Array.isArray(node.value)) {
    return node.value.map((value, index) => ({ value, path: `${node.path}[${index}]` }))
  }
  if (isObject(node.value)) {
    return Object.keys(node.value).map((key) => ({ value: node.value[key], path: appendName(node.path, key) }))
  }
  return []
}

const normalizeSliceIndex = (index, length) => index < 0 ? length + index : index

const selectSlice = (node, selector) => {
  if (!Array.isArray(node.value)) return []
  const length = node.value.length
  const step = selector.step ?? 1
  if (step === 0) return []
  const start = selector.start ?? (step > 0 ? 0 : length - 1)
  const end = selector.end ?? (step > 0 ? length : -length - 1)
  const normalizedStart = normalizeSliceIndex(start, length)
  const normalizedEnd = normalizeSliceIndex(end, length)
  const indexes = []

  if (step > 0) {
    const lower = Math.min(Math.max(normalizedStart, 0), length)
    const upper = Math.min(Math.max(normalizedEnd, 0), length)
    for (let index = lower; index < upper; index += step) indexes.push(index)
  } else {
    const upper = Math.min(Math.max(normalizedStart, -1), length - 1)
    const lower = Math.min(Math.max(normalizedEnd, -1), length - 1)
    for (let index = upper; index > lower; index += step) indexes.push(index)
  }
  return indexes.map((index) => ({ value: node.value[index], path: `${node.path}[${index}]` }))
}

const jsonEquals = (left, right) => {
  if (left === NOTHING || right === NOTHING) return left === right
  if (typeof left !== typeof right) return false
  if (left === null || right === null) return left === right
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false
    return left.every((item, index) => jsonEquals(item, right[index]))
  }
  if (isObject(left) || isObject(right)) {
    if (!isObject(left) || !isObject(right)) return false
    const leftKeys = Object.keys(left)
    const rightKeys = Object.keys(right)
    return leftKeys.length === rightKeys.length
      && leftKeys.every((key) => hasOwn(right, key) && jsonEquals(left[key], right[key]))
  }
  return left === right
}

const stringLessThan = (left, right) => {
  const leftPoints = Array.from(left, (character) => character.codePointAt(0))
  const rightPoints = Array.from(right, (character) => character.codePointAt(0))
  const length = Math.min(leftPoints.length, rightPoints.length)
  for (let index = 0; index < length; index += 1) {
    if (leftPoints[index] !== rightPoints[index]) return leftPoints[index] < rightPoints[index]
  }
  return leftPoints.length < rightPoints.length
}

const jsonLessThan = (left, right) => {
  if (left === NOTHING || right === NOTHING) return false
  if (typeof left === 'number' && typeof right === 'number') return left < right
  if (typeof left === 'string' && typeof right === 'string') return stringLessThan(left, right)
  return false
}

const compareValues = (left, right, operator) => {
  const equal = jsonEquals(left, right)
  if (operator === '==') return equal
  if (operator === '!=') return !equal
  if (operator === '<') return jsonLessThan(left, right)
  if (operator === '<=') return equal || jsonLessThan(left, right)
  if (operator === '>') return jsonLessThan(right, left)
  return equal || jsonLessThan(right, left)
}

const applySelector = (node, selector, rootNode) => {
  if (selector.type === 'name') {
    if (!isObject(node.value) || !hasOwn(node.value, selector.value)) return []
    return [{ value: node.value[selector.value], path: appendName(node.path, selector.value) }]
  }
  if (selector.type === 'wildcard') return getChildren(node)
  if (selector.type === 'index') {
    if (!Array.isArray(node.value)) return []
    const index = selector.value < 0 ? node.value.length + selector.value : selector.value
    if (index < 0 || index >= node.value.length) return []
    return [{ value: node.value[index], path: `${node.path}[${index}]` }]
  }
  if (selector.type === 'slice') return selectSlice(node, selector)
  return getChildren(node).filter((child) => evaluateLogical(selector.expression, rootNode, child))
}

const applySegment = (nodes, segment, rootNode) => {
  const result = []
  nodes.forEach((node) => {
    const targets = []
    if (segment.type === 'descendant') {
      const stack = [node]
      while (stack.length) {
        const current = stack.pop()
        targets.push(current)
        const children = getChildren(current)
        for (let index = children.length - 1; index >= 0; index -= 1) stack.push(children[index])
      }
    } else {
      targets.push(node)
    }
    targets.forEach((target) => {
      segment.selectors.forEach((selector) => result.push(...applySelector(target, selector, rootNode)))
    })
  })
  return result
}

const evaluateQuery = (query, rootNode, currentNode) => {
  let nodes = [query.root === '$' ? rootNode : currentNode]
  query.segments.forEach((segment) => {
    nodes = applySegment(nodes, segment, rootNode)
  })
  return nodes
}

const evaluateFunction = (expression, rootNode, currentNode) => {
  if (expression.name === 'count') return evaluateQuery(expression.args[0], rootNode, currentNode).length
  if (expression.name === 'value') {
    const nodes = evaluateQuery(expression.args[0], rootNode, currentNode)
    return nodes.length === 1 ? nodes[0].value : NOTHING
  }

  const values = expression.args.map((argument) => evaluateValue(argument, rootNode, currentNode))
  if (expression.name === 'length') {
    const value = values[0]
    if (typeof value === 'string') return Array.from(value).length
    if (Array.isArray(value)) return value.length
    if (isObject(value)) return Object.keys(value).length
    return NOTHING
  }
  if (expression.name === 'match' || expression.name === 'search') {
    const [value, pattern] = values
    if (typeof value !== 'string' || typeof pattern !== 'string') return false
    try {
      const source = expression.name === 'match' ? `^(?:${pattern})$` : pattern
      return new RegExp(source, 'u').test(value)
    } catch {
      return false
    }
  }
  return NOTHING
}

const evaluateValue = (expression, rootNode, currentNode) => {
  if (expression.type === 'literal') return expression.value
  if (expression.type === 'function') return evaluateFunction(expression, rootNode, currentNode)
  const nodes = evaluateQuery(expression, rootNode, currentNode)
  return nodes.length ? nodes[0].value : NOTHING
}

const evaluateLogical = (expression, rootNode, currentNode) => {
  if (expression.type === 'logical') {
    if (expression.operator === '&&') {
      return evaluateLogical(expression.left, rootNode, currentNode)
        && evaluateLogical(expression.right, rootNode, currentNode)
    }
    return evaluateLogical(expression.left, rootNode, currentNode)
      || evaluateLogical(expression.right, rootNode, currentNode)
  }
  if (expression.type === 'not') return !evaluateLogical(expression.expression, rootNode, currentNode)
  if (expression.type === 'parenthesis') return evaluateLogical(expression.expression, rootNode, currentNode)
  if (expression.type === 'comparison') {
    return compareValues(
      evaluateValue(expression.left, rootNode, currentNode),
      evaluateValue(expression.right, rootNode, currentNode),
      expression.operator,
    )
  }
  if (expression.expression.type === 'query') {
    return evaluateQuery(expression.expression, rootNode, currentNode).length > 0
  }
  return evaluateFunction(expression.expression, rootNode, currentNode) === true
}

export function queryJsonPath(data, source) {
  const ast = parseJsonPath(source)
  const rootNode = { value: data, path: '$' }
  return evaluateQuery(ast, rootNode, rootNode)
}

export function executeJsonPath({ path, text }) {
  if (!path || !text) return { matches: [], total: 0, error: '' }
  let data
  try {
    data = JSON.parse(text)
  } catch (error) {
    return { matches: [], total: 0, error: resolveJsonError(error, text) }
  }

  try {
    const nodes = queryJsonPath(data, path)
    return {
      matches: nodes.slice(0, MAX_MATCH_DETAILS).map((node) => ({ path: node.path, value: node.value })),
      total: nodes.length,
      error: '',
    }
  } catch (error) {
    return { matches: [], total: 0, error: String(error?.message || '表达式无效，请检查查询语法') }
  }
}
