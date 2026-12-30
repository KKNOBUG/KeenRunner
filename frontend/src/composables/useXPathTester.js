import { parseXPath } from '@/views/toolbox/xpathTester/xpathParser'
import { buildXPathDiagram } from '@/views/toolbox/xpathTester/xpathDiagram'
import { executeXPath } from '@/views/toolbox/xpathTester/xpathEvaluator'
import { DEFAULT_XML_TEXT, DEFAULT_XPATH } from '@/views/toolbox/xpathTester/xpathData'

const MAX_PATH_LENGTH = 2000
const MAX_XML_TEXT_LENGTH = 100000
const QUERY_DEBOUNCE = 120

export default function useXPathTester() {
  const path = ref(DEFAULT_XPATH)
  const xmlText = ref(DEFAULT_XML_TEXT)
  const matches = ref([])
  const totalMatches = ref(0)
  const queryError = ref('')
  const expressionError = ref('')
  const emptyHint = ref('')
  const isQuerying = ref(false)

  let debounceTimer = null
  let runId = 0

  const diagramResult = computed(() => {
    if (!path.value) return { ast: null, svg: '', error: '' }
    if (path.value.length > MAX_PATH_LENGTH) {
      return { ast: null, svg: '', error: `表达式不能超过 ${MAX_PATH_LENGTH} 个字符` }
    }
    try {
      const ast = parseXPath(path.value)
      return { ast, svg: buildXPathDiagram(ast), error: '' }
    } catch (error) {
      return { ast: null, svg: '', error: String(error?.message || '语法图暂无法生成') }
    }
  })

  const remainingMatchCount = computed(() => Math.max(0, totalMatches.value - matches.value.length))

  const clearResults = () => {
    matches.value = []
    totalMatches.value = 0
    emptyHint.value = ''
  }

  const runQuery = (currentRunId) => {
    if (currentRunId !== runId) return
    queryError.value = ''
    expressionError.value = ''

    if (!path.value || !xmlText.value) {
      clearResults()
      isQuerying.value = false
      return
    }
    if (path.value.length > MAX_PATH_LENGTH || xmlText.value.length > MAX_XML_TEXT_LENGTH) {
      clearResults()
      queryError.value = xmlText.value.length > MAX_XML_TEXT_LENGTH
        ? `XML 内容不能超过 ${MAX_XML_TEXT_LENGTH} 个字符`
        : ''
      expressionError.value = path.value.length > MAX_PATH_LENGTH
        ? `表达式不能超过 ${MAX_PATH_LENGTH} 个字符`
        : ''
      isQuerying.value = false
      return
    }

    try {
      const result = executeXPath({ path: path.value, text: xmlText.value })
      if (currentRunId !== runId) return
      matches.value = result.matches
      totalMatches.value = result.total
      emptyHint.value = result.emptyHint || ''
      queryError.value = result.errorTarget === 'xml' ? result.error : ''
      expressionError.value = result.errorTarget === 'expression' ? result.error : ''
    } catch (error) {
      console.error(error)
      clearResults()
      queryError.value = '暂时无法完成解析，请修改表达式或 XML 内容后重试'
    }
    isQuerying.value = false
  }

  const scheduleQuery = () => {
    runId += 1
    const currentRunId = runId
    if (debounceTimer) clearTimeout(debounceTimer)
    queryError.value = ''
    expressionError.value = ''
    isQuerying.value = Boolean(path.value && xmlText.value)
    if (!path.value || !xmlText.value) clearResults()
    debounceTimer = setTimeout(() => runQuery(currentRunId), QUERY_DEBOUNCE)
  }

  watch([path, xmlText], scheduleQuery, { immediate: true })

  const handleApplyTemplate = (template) => {
    path.value = template.path
  }

  onBeforeUnmount(() => {
    runId += 1
    if (debounceTimer) clearTimeout(debounceTimer)
  })

  return {
    path,
    xmlText,
    matches,
    totalMatches,
    queryError,
    expressionError,
    emptyHint,
    isQuerying,
    diagramResult,
    remainingMatchCount,
    handleApplyTemplate,
  }
}
