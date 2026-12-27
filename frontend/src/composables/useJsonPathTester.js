import { parseJsonPath } from '@/views/toolbox/jsonPathTester/jsonPathParser'
import { buildPathDiagram } from '@/views/toolbox/jsonPathTester/pathDiagram'
import { DEFAULT_JSON_PATH, DEFAULT_JSON_TEXT } from '@/views/toolbox/jsonPathTester/jsonPathData'

const MAX_PATH_LENGTH = 2000
const MAX_JSON_TEXT_LENGTH = 100000
const QUERY_TIMEOUT = 1000

export default function useJsonPathTester() {
  const path = ref(DEFAULT_JSON_PATH)
  const jsonText = ref(DEFAULT_JSON_TEXT)
  const matches = ref([])
  const totalMatches = ref(0)
  const queryError = ref('')
  const isQuerying = ref(false)

  let worker = null
  let timeoutTimer = null
  let debounceTimer = null
  let runId = 0

  const diagramResult = computed(() => {
    if (!path.value) return { ast: null, svg: '', error: '' }
    if (path.value.length > MAX_PATH_LENGTH) {
      return { ast: null, svg: '', error: `表达式不能超过 ${MAX_PATH_LENGTH} 个字符` }
    }
    try {
      const ast = parseJsonPath(path.value)
      return { ast, svg: buildPathDiagram(ast), error: '' }
    } catch (error) {
      return { ast: null, svg: '', error: String(error?.message || '表达式无效，请检查查询语法') }
    }
  })

  const remainingMatchCount = computed(() => Math.max(0, totalMatches.value - matches.value.length))

  const stopWorker = () => {
    if (timeoutTimer) clearTimeout(timeoutTimer)
    timeoutTimer = null
    if (worker) worker.terminate()
    worker = null
  }

  const clearResults = () => {
    matches.value = []
    totalMatches.value = 0
  }

  const runQuery = (currentRunId) => {
    if (currentRunId !== runId) return
    stopWorker()
    queryError.value = ''

    if (!path.value || !jsonText.value) {
      clearResults()
      isQuerying.value = false
      return
    }
    if (path.value.length > MAX_PATH_LENGTH || jsonText.value.length > MAX_JSON_TEXT_LENGTH) {
      clearResults()
      queryError.value = jsonText.value.length > MAX_JSON_TEXT_LENGTH
        ? `JSON 内容不能超过 ${MAX_JSON_TEXT_LENGTH} 个字符`
        : `表达式不能超过 ${MAX_PATH_LENGTH} 个字符`
      isQuerying.value = false
      return
    }

    isQuerying.value = true
    worker = new Worker(new URL('../views/toolbox/jsonPathTester/jsonPathWorker.js', import.meta.url), {
      type: 'module',
    })
    timeoutTimer = setTimeout(() => {
      if (currentRunId !== runId) return
      stopWorker()
      clearResults()
      isQuerying.value = false
      queryError.value = '解析超过 1 秒，已终止。请简化表达式、缩短 JSON 内容或减少递归与过滤器组合。'
    }, QUERY_TIMEOUT)

    worker.onmessage = (event) => {
      if (event.data.runId !== runId) return
      stopWorker()
      const result = event.data.result
      matches.value = result.matches
      totalMatches.value = result.total
      queryError.value = diagramResult.value.error ? '' : result.error
      isQuerying.value = false
    }
    worker.onerror = (error) => {
      if (currentRunId !== runId) return
      console.error(error)
      stopWorker()
      clearResults()
      queryError.value = '暂时无法完成解析，请修改表达式或 JSON 内容后重试'
      isQuerying.value = false
    }
    worker.postMessage({
      runId: currentRunId,
      payload: { path: path.value, text: jsonText.value },
    })
  }

  const scheduleQuery = () => {
    runId += 1
    const currentRunId = runId
    stopWorker()
    if (debounceTimer) clearTimeout(debounceTimer)
    queryError.value = ''
    isQuerying.value = Boolean(path.value && jsonText.value)
    debounceTimer = setTimeout(() => runQuery(currentRunId), 120)
  }

  watch([path, jsonText], scheduleQuery, { immediate: true })

  const handleApplyTemplate = (template) => {
    path.value = template.path
  }

  onBeforeUnmount(() => {
    runId += 1
    stopWorker()
    if (debounceTimer) clearTimeout(debounceTimer)
  })

  return {
    path,
    jsonText,
    matches,
    totalMatches,
    queryError,
    isQuerying,
    diagramResult,
    remainingMatchCount,
    handleApplyTemplate,
  }
}
