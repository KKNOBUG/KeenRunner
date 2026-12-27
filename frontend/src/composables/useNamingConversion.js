export const NAMING_FORMATS = [
  { key: 'lowerCamel', label: '小驼峰' },
  { key: 'upperCamel', label: '大驼峰' },
  { key: 'lowerSnake', label: '小写下划线' },
  { key: 'upperSnake', label: '大写下划线' },
  { key: 'lowerKebab', label: '小写短横线' },
  { key: 'upperKebab', label: '大写短横线' },
  { key: 'package', label: '包名（小写点号）' },
  { key: 'reversePackage', label: '反转包名（词序反转）' },
  { key: 'capitalizedWords', label: '首字母大写空格字符串' },
]

export function splitNamingWords(input) {
  return String(input ?? '')
    .split(/[\s_\-.]+/)
    .flatMap((segment) => segment
      .replace(/([a-z\d])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .split(/\s+/))
    .filter(Boolean)
}

export function convertNaming(input) {
  const source = String(input ?? '')
  if (!source.trim()) throw new Error('请输入原始字符串')

  const words = splitNamingWords(source)
  if (!words.length) throw new Error('未识别到可转换的词语，请检查输入内容')

  const lowerWords = words.map((word) => word.toLowerCase())
  const upperWords = words.map((word) => word.toUpperCase())
  const capitalize = (word) => `${word.charAt(0).toUpperCase()}${word.slice(1)}`
  const capitalizedWords = lowerWords.map(capitalize)
  const values = {
    lowerCamel: lowerWords
      .map((word, index) => (index === 0 ? word : capitalize(word)))
      .join(''),
    upperCamel: capitalizedWords.join(''),
    lowerSnake: lowerWords.join('_'),
    upperSnake: upperWords.join('_'),
    lowerKebab: lowerWords.join('-'),
    upperKebab: upperWords.join('-'),
    package: lowerWords.join('.'),
    reversePackage: [...lowerWords].reverse().join('.'),
    capitalizedWords: capitalizedWords.join(' '),
  }

  return {
    source,
    words,
    results: NAMING_FORMATS.map(({ key, label }) => ({
      key,
      label,
      value: values[key],
    })),
  }
}

export default function useNamingConversion() {
  const rawInput = ref('')
  const sourceInput = ref('')
  const resultItems = ref([])
  const errorMessage = ref('')

  const handleConvert = () => {
    errorMessage.value = ''
    try {
      const converted = convertNaming(rawInput.value)
      sourceInput.value = converted.source
      resultItems.value = converted.results
    } catch (error) {
      sourceInput.value = ''
      resultItems.value = []
      errorMessage.value = error.message || '转换失败，请检查输入内容'
    }
  }

  const handleClear = () => {
    rawInput.value = ''
    sourceInput.value = ''
    resultItems.value = []
    errorMessage.value = ''
  }

  return {
    rawInput,
    sourceInput,
    resultItems,
    errorMessage,
    handleConvert,
    handleClear,
  }
}
