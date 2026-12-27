const MAX_MATCH_DETAILS = 50
const MAX_HIGHLIGHTS = 2000

const advanceStringIndex = (text, index, unicode) => {
  if (!unicode || index + 1 >= text.length) return index + 1
  const first = text.charCodeAt(index)
  const second = text.charCodeAt(index + 1)
  const isSurrogatePair = first >= 0xD800 && first <= 0xDBFF && second >= 0xDC00 && second <= 0xDFFF
  return index + (isSurrogatePair ? 2 : 1)
}

const buildMatch = (match, namedGroupNames) => ({
  index: match.index,
  end: match.index + match[0].length,
  value: match[0],
  groups: match.slice(1).map((value, index) => ({
    number: index + 1,
    name: namedGroupNames[index + 1] || '',
    value: value ?? '',
    matched: value !== undefined,
  })),
})

export function executeRegex({ pattern, flags, text, namedGroupNames = {} }) {
  if (!pattern || !text) {
    return { matches: [], highlights: [], total: 0, highlightLimitReached: false, error: '' }
  }

  try {
    const regex = new RegExp(pattern, flags)
    const matches = []
    const highlights = []
    let total = 0
    let nonEmptyTotal = 0

    const collect = (match) => {
      total += 1
      if (matches.length < MAX_MATCH_DETAILS) matches.push(buildMatch(match, namedGroupNames))
      if (match[0]) {
        nonEmptyTotal += 1
        if (highlights.length < MAX_HIGHLIGHTS) {
          highlights.push({ index: match.index, end: match.index + match[0].length })
        }
      }
    }

    if (flags.includes('g')) {
      let match
      while ((match = regex.exec(text)) !== null) {
        collect(match)
        if (match[0] === '') {
          regex.lastIndex = advanceStringIndex(text, regex.lastIndex, flags.includes('u'))
        }
      }
    } else {
      const match = regex.exec(text)
      if (match) collect(match)
    }

    return { matches, highlights, total, highlightLimitReached: nonEmptyTotal > highlights.length, error: '' }
  } catch (error) {
    return { matches: [], highlights: [], total: 0, highlightLimitReached: false, error: error.message }
  }
}

self.onmessage = (event) => {
  const { runId, payload } = event.data
  const result = executeRegex(payload)
  self.postMessage({ runId, result })
}
