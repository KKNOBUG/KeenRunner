import { executeJsonPath } from './jsonPathEvaluator'

self.onmessage = (event) => {
  const { runId, payload } = event.data
  const result = executeJsonPath(payload)
  self.postMessage({ runId, result })
}
