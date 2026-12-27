import { parseRegex } from '@/views/toolbox/regexTester/regexParser'
import { buildRailroadDiagram } from '@/views/toolbox/regexTester/railroadDiagram'
import { DEFAULT_REGEX_TEST_TEXT, REGEX_FLAGS } from '@/views/toolbox/regexTester/regexData'

const DEFAULT_PATTERN = 'https?:\\/\\/[\\w\\-]+(\\.[\\w\\-]+)+[\\w\\-.,@?^=%&:/~+#]*'
const MAX_PATTERN_LENGTH = 2000
const MAX_TEST_TEXT_LENGTH = 100000
const MATCH_TIMEOUT = 1000

const resolveErrorMessage = (error) => {
  const message = String(error?.message || error || '')
  if (/[一-龥]/.test(message)) return message
  if (/unterminated group/i.test(message)) return '分组缺少右括号'
  if (/unterminated character class/i.test(message)) return '字符集合缺少右方括号'
  if (/nothing to repeat/i.test(message)) return '量词前缺少可重复的表达式'
  if (/numbers out of order/i.test(message)) return '量词上限不能小于下限'
  if (/invalid named capture referenced/i.test(message)) return '反向引用指向了不存在的命名组'
  if (/invalid group/i.test(message)) return '分组语法无效'
  if (/invalid property/i.test(message)) return 'Unicode 属性无效'
  return '表达式无效，请检查括号、字符集合、转义和量词'
}

const collectCaptureInfo = (ast) => {
  const info = { count: 0, names: {} }
  const visit = (node) => {
    if (!node) return
    if (node.type === 'group' && (node.kind === 'capturing' || node.kind === 'named')) {
      info.count = Math.max(info.count, node.number)
      if (node.kind === 'named') info.names[node.number] = node.name
    }
    if (node.child) visit(node.child)
    node.elements?.forEach(visit)
    node.alternatives?.forEach(visit)
  }
  visit(ast)
  return info
}

const findMissingCaptureReference = (value, info) => {
  const names = Object.values(info.names)
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== '$') continue
    const next = value[index + 1]
    if (next === '$') {
      index += 1
      continue
    }
    if (/^[1-9]$/.test(next || '')) {
      const first = Number(next)
      const following = value[index + 2]
      let number = first
      let token = `$${next}`
      if (/^\d$/.test(following || '')) {
        const pair = Number(`${next}${following}`)
        if (pair <= info.count || first > info.count) {
          number = pair
          token = `$${pair}`
          index += 1
        }
      }
      if (number > info.count) return { number, token }
      continue
    }
    if (next === '<') {
      const end = value.indexOf('>', index + 2)
      if (end === -1) continue
      const name = value.slice(index + 2, end)
      if (!names.includes(name)) return { name, token: `$<${name}>` }
      index = end
    }
  }
  return null
}

export default function useRegexTester() {
  const pattern = ref(DEFAULT_PATTERN)
  const testText = ref(DEFAULT_REGEX_TEST_TEXT)
  const replacement = ref('')
  const emptyReplacementRequested = ref(false)
  const flags = ref(Object.fromEntries(REGEX_FLAGS.map((flag) => [flag.key, flag.default])))
  const matches = ref([])
  const highlights = ref([])
  const totalMatches = ref(0)
  const replacementResult = ref('')
  const matchError = ref('')
  const isMatching = ref(false)
  const isTimedOut = ref(false)

  let worker = null
  let timeoutTimer = null
  let debounceTimer = null
  let runId = 0

  const activeFlags = computed(() => REGEX_FLAGS
    .map((flag) => flags.value[flag.key] ? flag.key : '')
    .join(''))

  const diagramResult = computed(() => {
    if (!pattern.value) return { ast: null, svg: '', error: '', nativeError: false }
    if (pattern.value.length > MAX_PATTERN_LENGTH) {
      return { ast: null, svg: '', error: `表达式不能超过 ${MAX_PATTERN_LENGTH} 个字符`, nativeError: true }
    }

    let ast = null
    let parserError = ''
    try {
      ast = parseRegex(pattern.value)
    } catch (error) {
      parserError = resolveErrorMessage(error)
    }

    try {
      new RegExp(pattern.value, activeFlags.value)
    } catch (error) {
      return { ast: null, svg: '', error: resolveErrorMessage(error), nativeError: true }
    }

    if (parserError) return { ast: null, svg: '', error: parserError, nativeError: false }
    return {
      ast,
      svg: buildRailroadDiagram(ast, { flags: activeFlags.value }),
      error: '',
      nativeError: false,
    }
  })

  const captureInfo = computed(() => collectCaptureInfo(diagramResult.value.ast))
  const namedGroupNames = computed(() => captureInfo.value.names)
  const remainingMatchCount = computed(() => Math.max(0, totalMatches.value - matches.value.length))
  const highlightLimitReached = computed(() => totalMatches.value > highlights.value.length)
  const hasReplacementPreview = computed(() => Boolean(
    (replacement.value || emptyReplacementRequested.value)
      && pattern.value && testText.value && !matchError.value && !isTimedOut.value,
  ))
  const replacementGuidance = computed(() => {
    if (!replacement.value || !diagramResult.value.ast) return ''
    const missing = findMissingCaptureReference(replacement.value, captureInfo.value)
    if (!missing) return ''
    if (missing.name) {
      const hasNamedGroups = Object.keys(captureInfo.value.names).length > 0
      return hasNamedGroups
        ? `当前表达式没有命名组“${missing.name}”，${missing.token} 会替换为空字符串。`
        : `当前表达式没有命名捕获组，${missing.token} 会按普通文本保留。`
    }
    if (captureInfo.value.count === 0) {
      return `当前表达式没有捕获组，${missing.token} 会按普通文本保留。可改用 $&，或用 (\\d+) 创建第 1 组。`
    }
    return `当前表达式只有 ${captureInfo.value.count} 个捕获组，${missing.token} 会按普通文本保留。`
  })

  const highlightSegments = computed(() => {
    if (!testText.value) return []
    const ranges = highlights.value
      .filter((range) => range.end > range.index)
      .sort((a, b) => a.index - b.index)
    if (!ranges.length) return [{ text: testText.value, tone: -1 }]

    const segments = []
    let cursor = 0
    ranges.forEach((range, index) => {
      if (range.index < cursor) return
      if (range.index > cursor) {
        segments.push({ text: testText.value.slice(cursor, range.index), tone: -1 })
      }
      segments.push({ text: testText.value.slice(range.index, range.end), tone: index % 2 })
      cursor = range.end
    })
    if (cursor < testText.value.length) {
      segments.push({ text: testText.value.slice(cursor), tone: -1 })
    }
    return segments
  })

  const stopWorker = () => {
    if (timeoutTimer) clearTimeout(timeoutTimer)
    timeoutTimer = null
    if (worker) worker.terminate()
    worker = null
  }

  const clearResults = () => {
    matches.value = []
    highlights.value = []
    totalMatches.value = 0
    replacementResult.value = ''
  }

  const runMatch = (currentRunId) => {
    if (currentRunId !== runId) return
    stopWorker()
    matchError.value = ''
    isTimedOut.value = false

    if (!pattern.value || !testText.value) {
      clearResults()
      isMatching.value = false
      return
    }
    if (pattern.value.length > MAX_PATTERN_LENGTH || testText.value.length > MAX_TEST_TEXT_LENGTH) {
      clearResults()
      matchError.value = testText.value.length > MAX_TEST_TEXT_LENGTH
        ? `测试文本不能超过 ${MAX_TEST_TEXT_LENGTH} 个字符`
        : `表达式不能超过 ${MAX_PATTERN_LENGTH} 个字符`
      isMatching.value = false
      return
    }

    isMatching.value = true
    worker = new Worker(new URL('../views/toolbox/regexTester/regexWorker.js', import.meta.url), {
      type: 'module',
    })

    timeoutTimer = setTimeout(() => {
      if (currentRunId !== runId) return
      stopWorker()
      clearResults()
      isMatching.value = false
      isTimedOut.value = true
      matchError.value = '匹配超过 1 秒，已终止。请简化表达式、缩短测试文本或检查灾难性回溯。'
    }, MATCH_TIMEOUT)

    worker.onmessage = (event) => {
      if (event.data.runId !== runId) return
      stopWorker()
      const result = event.data.result
      matches.value = result.matches
      highlights.value = result.highlights
      totalMatches.value = result.total
      replacementResult.value = result.replacement
      matchError.value = result.error
        ? diagramResult.value.error || resolveErrorMessage(result.error)
        : ''
      isMatching.value = false
    }

    worker.onerror = (error) => {
      if (currentRunId !== runId) return
      console.error(error)
      stopWorker()
      clearResults()
      matchError.value = '暂时无法完成匹配，请修改表达式后重试'
      isMatching.value = false
    }

    worker.postMessage({
      runId: currentRunId,
      payload: {
        pattern: pattern.value,
        flags: activeFlags.value,
        text: testText.value,
        replacement: replacement.value,
        includeReplacement: Boolean(replacement.value || emptyReplacementRequested.value),
        namedGroupNames: namedGroupNames.value,
      },
    })
  }

  const scheduleMatch = () => {
    runId += 1
    const currentRunId = runId
    stopWorker()
    if (debounceTimer) clearTimeout(debounceTimer)
    matchError.value = ''
    isTimedOut.value = false
    isMatching.value = Boolean(pattern.value && testText.value)
    if (!isMatching.value) clearResults()
    debounceTimer = setTimeout(() => runMatch(currentRunId), 120)
  }

  watch([pattern, testText, replacement, activeFlags], scheduleMatch, { immediate: true })

  const handleToggleFlag = (key) => {
    flags.value[key] = !flags.value[key]
  }

  const handleApplyTemplate = (template) => {
    pattern.value = template.pattern
  }

  const handlePreviewEmptyReplacement = () => {
    emptyReplacementRequested.value = true
    scheduleMatch()
  }

  onBeforeUnmount(() => {
    runId += 1
    stopWorker()
    if (debounceTimer) clearTimeout(debounceTimer)
  })

  return {
    pattern,
    testText,
    replacement,
    flags,
    matches,
    totalMatches,
    replacementResult,
    matchError,
    isMatching,
    isTimedOut,
    activeFlags,
    diagramResult,
    remainingMatchCount,
    highlightLimitReached,
    hasReplacementPreview,
    replacementGuidance,
    highlightSegments,
    handleToggleFlag,
    handleApplyTemplate,
    handlePreviewEmptyReplacement,
  }
}
