import { ref, watch } from 'vue'
import {
  JsonNumber,
  JsonObject,
  JsonParser,
  serializeJsonValue,
} from './useTextAnalysis.js'

export const OBJECT_STRATEGY_OPTIONS = [
  { label: '深度合并', value: 'deep' },
  { label: '后者覆盖', value: 'overwrite' },
  { label: '保留前者', value: 'preserve' },
]

export const ARRAY_STRATEGY_OPTIONS = [
  { label: '顺序合并', value: 'concat' },
  { label: '结构去重', value: 'unique' },
]

const OBJECT_STRATEGIES = new Set(OBJECT_STRATEGY_OPTIONS.map((option) => option.value))
const ARRAY_STRATEGIES = new Set(ARRAY_STRATEGY_OPTIONS.map((option) => option.value))

const compareEntries = ([leftKey], [rightKey]) => {
  if (leftKey < rightKey) return -1
  if (leftKey > rightKey) return 1
  return 0
}

const getStructureKey = (value) => {
  if (value instanceof JsonNumber) return `number:${value.raw}`
  if (value === null) return 'null'
  if (typeof value === 'string') return `string:${JSON.stringify(value)}`
  if (typeof value === 'boolean') return `boolean:${value}`
  if (Array.isArray(value)) {
    return `array:[${value.map((item) => getStructureKey(item)).join(',')}]`
  }
  if (value instanceof JsonObject) {
    const entries = [...value.entries].sort(compareEntries)
    return `object:{${entries.map(([key, item]) => (
      `${JSON.stringify(key)}:${getStructureKey(item)}`
    )).join(',')}}`
  }
  throw new Error('JSON 包含不支持的数据类型')
}

const mergeArrays = (left, right, arrayStrategy) => {
  const values = [...left, ...right]
  if (arrayStrategy !== 'unique') return values

  const structures = new Set()
  return values.filter((item) => {
    const structure = getStructureKey(item)
    if (structures.has(structure)) return false
    structures.add(structure)
    return true
  })
}

const mergeObjects = (left, right, options) => {
  const entries = left.entries.map(([key, value]) => [key, value])
  const entryIndexes = new Map(entries.map(([key], index) => [key, index]))

  for (const [key, rightValue] of right.entries) {
    if (!entryIndexes.has(key)) {
      entryIndexes.set(key, entries.length)
      entries.push([key, rightValue])
      continue
    }

    const entryIndex = entryIndexes.get(key)
    if (options.objectStrategy === 'preserve') continue
    if (options.objectStrategy === 'overwrite') {
      entries[entryIndex][1] = rightValue
      continue
    }
    entries[entryIndex][1] = mergeValues(entries[entryIndex][1], rightValue, options)
  }

  return new JsonObject(entries)
}

function mergeValues(left, right, options) {
  if (left instanceof JsonObject && right instanceof JsonObject) {
    return mergeObjects(left, right, options)
  }
  if (options.objectStrategy === 'deep' && Array.isArray(left) && Array.isArray(right)) {
    return mergeArrays(left, right, options.arrayStrategy)
  }
  return right
}

export function mergeJsonTexts(texts, options = {}) {
  if (!Array.isArray(texts)) throw new Error('JSON 输入必须是数组')

  const objectStrategy = options.objectStrategy ?? 'deep'
  const arrayStrategy = options.arrayStrategy ?? 'concat'
  if (!OBJECT_STRATEGIES.has(objectStrategy)) throw new Error('不支持的对象合并策略')
  if (!ARRAY_STRATEGIES.has(arrayStrategy)) throw new Error('不支持的数组合并策略')

  const sources = texts
    .map((text, index) => ({ text: String(text ?? ''), index }))
    .filter(({ text }) => text.trim())
  if (sources.length < 2) {
    throw new Error('空输入已忽略，至少需要 2 个非空 JSON')
  }

  const values = sources.map(({ text, index }) => {
    try {
      return new JsonParser(text).parse()
    } catch (error) {
      throw new Error(`第 ${index + 1} 个 JSON 解析失败：${error.message}`)
    }
  })

  const result = values.slice(1).reduce((merged, value) => (
    mergeValues(merged, value, { objectStrategy, arrayStrategy })
  ), values[0])
  return serializeJsonValue(result)
}

const EXAMPLE_INPUTS = [
  `{
  "service": "keen-runner",
  "enabled": true,
  "config": {
    "retry": 2,
    "timeout": 3000
  },
  "tags": ["api", "smoke"],
  "requestId": 9007199254740993123456789
}`,
  `{
  "config": {
    "timeout": 5000,
    "headers": {
      "x-source": "example"
    }
  },
  "tags": ["smoke", "regression"],
  "owner": "tester"
}`,
]

export default function useJsonMerge() {
  const jsonInputs = ref(['', ''])
  const objectStrategy = ref('deep')
  const arrayStrategy = ref('concat')
  const resultText = ref('')
  const errorMessage = ref('')

  const clearResult = () => {
    resultText.value = ''
    errorMessage.value = ''
  }

  watch([jsonInputs, objectStrategy, arrayStrategy], clearResult, { deep: true })

  const handleAddInput = () => {
    jsonInputs.value.push('')
  }

  const handleRemoveInput = (index) => {
    if (jsonInputs.value.length <= 1) return
    jsonInputs.value.splice(index, 1)
  }

  const handleMerge = () => {
    clearResult()
    try {
      resultText.value = mergeJsonTexts(jsonInputs.value, {
        objectStrategy: objectStrategy.value,
        arrayStrategy: arrayStrategy.value,
      })
    } catch (error) {
      errorMessage.value = error.message || '合并失败，请检查输入内容'
    }
  }

  const handleFillExample = () => {
    jsonInputs.value = [...EXAMPLE_INPUTS]
    objectStrategy.value = 'deep'
    arrayStrategy.value = 'unique'
    clearResult()
  }

  const handleClear = () => {
    jsonInputs.value = ['', '']
    objectStrategy.value = 'deep'
    arrayStrategy.value = 'concat'
    clearResult()
  }

  return {
    jsonInputs,
    objectStrategy,
    arrayStrategy,
    resultText,
    errorMessage,
    handleAddInput,
    handleRemoveInput,
    handleMerge,
    handleFillExample,
    handleClear,
  }
}
