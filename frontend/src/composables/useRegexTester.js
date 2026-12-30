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

const collectNamedGroupNames = (ast) => {
  const names = {}
  const visit = (node) => {
    if (!node) return
    if (node.type === 'group' && node.kind === 'named') names[node.number] = node.name
    if (node.child) visit(node.child)
    node.elements?.forEach(visit)
    node.alternatives?.forEach(visit)
  }
  visit(ast)
  return names
}

export default function useRegexTester() {
  const pattern = ref(DEFAULT_PATTERN)
  const testText = ref(DEFAULT_REGEX_TEST_TEXT)
  const flags = ref(Object.fromEntries(REGEX_FLAGS.map((flag) => [flag.key, flag.default])))
  const matches = ref([])
  const highlights = ref([])
  const totalMatches = ref(0)
  const matchError = ref('')
  const isMatching = ref(false)
  const highlightLimitReached = ref(false)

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
      ast = parseRegex(pattern.value, activeFlags.value)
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

  const namedGroupNames = computed(() => collectNamedGroupNames(diagramResult.value.ast))
  const remainingMatchCount = computed(() => Math.max(0, totalMatches.value - matches.value.length))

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
    highlightLimitReached.value = false
  }

  const runMatch = (currentRunId) => {
    if (currentRunId !== runId) return
    stopWorker()
    matchError.value = ''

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
      matchError.value = '匹配超过 1 秒，已终止。请简化表达式、缩短测试文本或检查灾难性回溯。'
    }, MATCH_TIMEOUT)

    worker.onmessage = (event) => {
      if (event.data.runId !== runId) return
      stopWorker()
      const result = event.data.result
      matches.value = result.matches
      highlights.value = result.highlights
      totalMatches.value = result.total
      highlightLimitReached.value = result.highlightLimitReached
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
    isMatching.value = Boolean(pattern.value && testText.value)
    if (!pattern.value || !testText.value) clearResults()
    debounceTimer = setTimeout(() => runMatch(currentRunId), 120)
  }

  watch([pattern, testText, activeFlags], scheduleMatch, { immediate: true })

  const handleToggleFlag = (key) => {
    flags.value[key] = !flags.value[key]
  }

  const handleApplyTemplate = (template) => {
    pattern.value = template.pattern
  }

  onBeforeUnmount(() => {
    runId += 1
    stopWorker()
    if (debounceTimer) clearTimeout(debounceTimer)
  })

  return {
    pattern,
    testText,
    flags,
    matches,
    totalMatches,
    matchError,
    isMatching,
    activeFlags,
    diagramResult,
    remainingMatchCount,
    highlightLimitReached,
    highlightSegments,
    handleToggleFlag,
    handleApplyTemplate,
  }
}
