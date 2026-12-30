const MAX_MATCH_DETAILS = 50
const XML_NAMESPACE = 'http://www.w3.org/XML/1998/namespace'
const XMLNS_NAMESPACE = 'http://www.w3.org/2000/xmlns/'
const XHTML_NAMESPACE = 'http://www.w3.org/1999/xhtml'
const MOZILLA_PARSER_ERROR_NAMESPACE = 'http://www.mozilla.org/newlayout/xml/parsererror.xml'

const NODE_KINDS = {
  1: '元素',
  2: '属性',
  3: '文本',
  4: 'CDATA',
  7: '处理指令',
  8: '注释',
  9: '文档',
}

const resolveXmlError = (parserError) => {
  const message = parserError.textContent || ''
  if (/Excessive (?:node nesting|depth)|XML_PARSE_HUGE|huge input/i.test(message)) {
    return 'XML 嵌套层级或文档规模超过浏览器解析限制，请减少嵌套或拆分文档'
  }
  const line = message.match(/(?:line|Line Number)\s*(?:Number)?\s*(\d+)/i)?.[1]
  const column = message.match(/(?:column|Column)\s*(\d+)/i)?.[1]
  const location = line ? `第 ${line} 行${column ? `第 ${column} 列` : ''}附近` : ''
  return `XML ${location}格式无效，请检查标签闭合、属性引号、实体转义与根元素`
}

const hasUnsupportedXmlDeclaration = (source) => {
  let index = 0
  while (index < source.length) {
    if (source.startsWith('<!--', index)) {
      const end = source.indexOf('-->', index + 4)
      index = end < 0 ? source.length : end + 3
      continue
    }
    if (source.startsWith('<![CDATA[', index)) {
      const end = source.indexOf(']]>', index + 9)
      index = end < 0 ? source.length : end + 3
      continue
    }
    if (source.startsWith('<?', index)) {
      const end = source.indexOf('?>', index + 2)
      index = end < 0 ? source.length : end + 2
      continue
    }
    if (source.startsWith('<!DOCTYPE', index) || source.startsWith('<!ENTITY', index)) return true
    index += 1
  }
  return false
}

const isNativeParserError = (node) => {
  if (node.namespaceURI === MOZILLA_PARSER_ERROR_NAMESPACE) {
    return node === node.ownerDocument.documentElement && /XML Parsing Error:/.test(node.textContent || '')
  }
  if (node.namespaceURI !== XHTML_NAMESPACE) return false
  const children = Array.from(node.children)
  const hasErrorHeading = children.some((child) => (
    child.localName === 'h3' && child.textContent?.trim() === 'This page contains the following errors:'
  ))
  const hasSummaryHeading = children.some((child) => (
    child.localName === 'h3' && child.textContent?.trim() === 'Below is a rendering of the page up to the first error.'
  ))
  const hasErrorLocation = children.some((child) => (
    child.localName === 'div' && /error on line \d+ at column \d+:/i.test(child.textContent || '')
  ))
  return hasErrorHeading && hasSummaryHeading && hasErrorLocation
}

const hasVariableReference = (source) => {
  let quote = ''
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
    if (character === '$' && /[A-Za-z_]/.test(source[index + 1] || '')) return true
  }
  return false
}

const collectDescendantNamespaces = (doc) => {
  const namespaces = new Map()
  const elements = doc.getElementsByTagName('*')
  for (let index = 0; index < elements.length; index += 1) {
    const attributes = elements[index].attributes
    for (let attrIndex = 0; attrIndex < attributes.length; attrIndex += 1) {
      const attribute = attributes[attrIndex]
      if (attribute.namespaceURI === XMLNS_NAMESPACE && attribute.prefix === 'xmlns' && !namespaces.has(attribute.localName)) {
        namespaces.set(attribute.localName, attribute.value)
      }
    }
  }
  return namespaces
}

const resolveXPathError = (error) => {
  if (error?.code === 52 || error?.name === 'NamespaceError') {
    return '命名空间前缀未在 XML 中声明，或前缀绑定无效'
  }
  return '表达式无效，请检查 XPath 1.0 语法、函数参数与命名空间前缀'
}

const getSiblingPosition = (node, matches) => {
  let position = 1
  let sibling = node.previousSibling
  while (sibling) {
    if (matches(sibling)) position += 1
    sibling = sibling.previousSibling
  }
  return position
}

const getNodePath = (node) => {
  if (node.nodeType === 9) return '/'
  if (node.nodeType === 2) return `${getNodePath(node.ownerElement)}/@${node.name}`

  const parentPath = node.parentNode ? getNodePath(node.parentNode) : ''
  const basePath = node.parentNode?.nodeType === 9 ? '' : parentPath
  if (node.nodeType === 1) {
    if (node.parentNode?.nodeType === 9) return `/${node.nodeName}`
    const position = getSiblingPosition(node, (sibling) => (
      sibling.nodeType === 1 && sibling.namespaceURI === node.namespaceURI && sibling.localName === node.localName
    ))
    return `${parentPath}/${node.nodeName}[${position}]`
  }
  if (node.nodeType === 3 || node.nodeType === 4) {
    const position = getSiblingPosition(node, (sibling) => sibling.nodeType === 3 || sibling.nodeType === 4)
    return `${basePath}/text()[${position}]`
  }
  if (node.nodeType === 8) {
    const position = getSiblingPosition(node, (sibling) => sibling.nodeType === 8)
    return `${basePath}/comment()[${position}]`
  }
  if (node.nodeType === 7) {
    const position = getSiblingPosition(node, (sibling) => sibling.nodeType === 7)
    return `${basePath}/processing-instruction()[${position}]`
  }
  return parentPath || '/'
}

const serializeNode = (node) => {
  if (node.nodeType === 2) return `${node.name}=${JSON.stringify(node.value)}`
  if ([3, 4, 8].includes(node.nodeType)) return node.nodeValue || ''
  return new XMLSerializer().serializeToString(node)
}

const buildNodeMatch = (node) => ({
  path: getNodePath(node),
  kind: NODE_KINDS[node.nodeType] || '节点',
  value: serializeNode(node),
  valueType: 'xml',
})

const buildScalarMatch = (result) => {
  if (result.resultType === XPathResult.NUMBER_TYPE) {
    return { path: '表达式结果', kind: '数字', value: result.numberValue, valueType: 'number' }
  }
  if (result.resultType === XPathResult.STRING_TYPE) {
    return { path: '表达式结果', kind: '字符串', value: result.stringValue, valueType: 'string' }
  }
  return { path: '表达式结果', kind: '布尔值', value: result.booleanValue, valueType: 'boolean' }
}

const readResult = (result) => {
  if ([XPathResult.NUMBER_TYPE, XPathResult.STRING_TYPE, XPathResult.BOOLEAN_TYPE].includes(result.resultType)) {
    return { matches: [buildScalarMatch(result)], total: 1 }
  }

  const matches = []
  let total = 0
  if ([XPathResult.UNORDERED_NODE_ITERATOR_TYPE, XPathResult.ORDERED_NODE_ITERATOR_TYPE].includes(result.resultType)) {
    let node = result.iterateNext()
    while (node) {
      total += 1
      if (matches.length < MAX_MATCH_DETAILS) matches.push(buildNodeMatch(node))
      node = result.iterateNext()
    }
    return { matches, total }
  }

  for (let index = 0; index < result.snapshotLength; index += 1) {
    total += 1
    if (matches.length < MAX_MATCH_DETAILS) matches.push(buildNodeMatch(result.snapshotItem(index)))
  }
  return { matches, total }
}

export function executeXPath({ path, text }) {
  if (!path || !text) return { matches: [], total: 0, error: '', errorTarget: '', emptyHint: '' }
  if (hasUnsupportedXmlDeclaration(text)) {
    return {
      matches: [],
      total: 0,
      error: '不支持 DOCTYPE 或 ENTITY 声明，请移除后使用普通 XML 内容',
      errorTarget: 'xml',
      emptyHint: '',
    }
  }
  if (hasVariableReference(path)) {
    return {
      matches: [],
      total: 0,
      error: '当前工具不支持 XPath 变量引用（$ 变量），请替换为字面量值',
      errorTarget: 'expression',
      emptyHint: '',
    }
  }

  const document = new DOMParser().parseFromString(text, 'application/xml')
  const parserError = Array.from(document.getElementsByTagName('parsererror')).find(isNativeParserError)
  if (parserError) {
    return { matches: [], total: 0, error: resolveXmlError(parserError), errorTarget: 'xml', emptyHint: '' }
  }

  try {
    let descendantNamespaces = null
    const namespaceResolver = {
      lookupNamespaceURI(prefix) {
        if (prefix === 'xml') return XML_NAMESPACE
        const rootNamespace = document.documentElement?.lookupNamespaceURI(prefix)
        if (rootNamespace) return rootNamespace
        if (!descendantNamespaces) descendantNamespaces = collectDescendantNamespaces(document)
        return descendantNamespaces.get(prefix) || null
      },
    }
    const result = document.evaluate(path, document, namespaceResolver, XPathResult.ANY_TYPE, null)
    const parsed = readResult(result)
    let emptyHint = ''
    const isScalar = [XPathResult.NUMBER_TYPE, XPathResult.STRING_TYPE, XPathResult.BOOLEAN_TYPE].includes(result.resultType)
    const defaultNamespace = document.documentElement?.lookupNamespaceURI(null)
    if (!isScalar && parsed.total === 0 && defaultNamespace) {
      const unquotedPath = path.replace(/'[^']*'|"[^"]*"/g, '')
      if (!unquotedPath.includes(':')) {
        emptyHint = `文档声明了默认命名空间（${defaultNamespace}），无前缀名称不会匹配该命名空间下的元素；可使用 local-name() 或加前缀查询`
      }
    }
    return { ...parsed, error: '', errorTarget: '', emptyHint }
  } catch (error) {
    return { matches: [], total: 0, error: resolveXPathError(error), errorTarget: 'expression', emptyHint: '' }
  }
}
