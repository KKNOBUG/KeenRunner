import { MANUAL_CATEGORIES, MANUAL_CATEGORY_MAP } from './manual/categories'
import { createMarkdownRenderer, parseManualSource } from './manual/markdownEngine'
import { sanitizeManualHtml } from './manual/sanitizeManualHtml'

export const MANUAL_BASE_PATH = '/user-manual'

const rawModules = import.meta.glob('./manual/*/*.md', { as: 'raw', eager: true })
const imageModules = import.meta.glob('./manual/**/images/*.{png,jpg,jpeg,webp,gif,svg}', { eager: true })

const categoryIndex = new Map(MANUAL_CATEGORIES.map((item, index) => [item.key, index]))
const renderCache = new Map()

function resolveRelativeKey(fromDirKey, relPath) {
  const parts = fromDirKey.split('/')
  for (const seg of String(relPath || '').split('/')) {
    if (!seg || seg === '.') continue
    if (seg === '..') parts.pop()
    else parts.push(seg)
  }
  return parts.join('/')
}

const chapterMap = new Map()
export const manualLoadErrors = []

export const manualChapters = Object.entries(rawModules)
  .filter(([key]) => !key.endsWith('/README.md'))
  .map(([key, raw]) => {
    try {
      const slug = key.split('/').pop().replace(/\.md$/, '')
      const parsed = parseManualSource(raw)
      const chapter = {
        key,
        dirKey: key.slice(0, key.lastIndexOf('/')),
        slug,
        meta: parsed.meta,
        categoryLabel: MANUAL_CATEGORY_MAP[parsed.meta.category]?.label || parsed.meta.category,
        body: parsed.body,
      }
      chapterMap.set(key, chapter)
      return chapter
    } catch (err) {
      manualLoadErrors.push(`${key.replace('./manual/', '')}：${err.message}`)
      return null
    }
  })
  .filter(Boolean)
  .sort((a, b) => {
    const diff = (categoryIndex.get(a.meta.category) ?? 999) - (categoryIndex.get(b.meta.category) ?? 999)
    return diff !== 0 ? diff : a.meta.order - b.meta.order
  })

const chapterBySlug = new Map(manualChapters.map(ch => [ch.slug, ch]))

const analysisRenderer = createMarkdownRenderer()
for (const chapter of manualChapters) {
  const { plainText } = analysisRenderer(chapter.body)
  chapter.plainText = plainText
  chapter._titleLower = chapter.meta.title.toLowerCase()
  chapter._summaryLower = chapter.meta.summary.toLowerCase()
  chapter._keywordsLower = chapter.meta.keywords.map(item => item.toLowerCase())
  chapter._searchCorpus = `${chapter.meta.title} ${chapter.meta.summary} ${chapter.meta.keywords.join(' ')} ${plainText}`.toLowerCase()
}

function buildChapterHref(targetChapter, hash = '') {
  return `${MANUAL_BASE_PATH}?slug=${encodeURIComponent(targetChapter.slug)}${hash ? `#${hash}` : ''}`
}

export function getChapterBySlug(slug) {
  return chapterBySlug.get(slug) || null
}

export function getCategoryGroups(chapters) {
  return MANUAL_CATEGORIES
    .map(category => ({
      ...category,
      chapters: chapters.filter(item => item.meta.category === category.key),
    }))
    .filter(group => group.chapters.length > 0)
}

export function renderChapterContent(chapter) {
  if (!chapter) return { html: '', toc: [] }
  if (renderCache.has(chapter.slug)) return renderCache.get(chapter.slug)

  const renderer = createMarkdownRenderer({
    resolveLink: (href) => {
      const hashIndex = href.indexOf('#')
      const rawPath = hashIndex >= 0 ? href.slice(0, hashIndex) : href
      const hash = hashIndex >= 0 ? href.slice(hashIndex + 1) : ''
      const targetKey = resolveRelativeKey(chapter.dirKey, rawPath)
      const targetChapter = chapterMap.get(targetKey)
      if (!targetChapter) return href
      return buildChapterHref(targetChapter, hash)
    },
    resolveImage: (src) => {
      const targetKey = resolveRelativeKey(chapter.dirKey, src)
      const asset = imageModules[targetKey]
      return (typeof asset === 'string' ? asset : asset?.default) || src
    },
  })
  const rendered = renderer(chapter.body)
  const result = { html: sanitizeManualHtml(rendered.html), toc: rendered.toc }
  renderCache.set(chapter.slug, result)
  return result
}

function getChapterTocTitles(chapter) {
  if (!chapter._tocCache) chapter._tocCache = renderChapterContent(chapter).toc
  return chapter._tocCache
}

export function searchChapters(keyword) {
  const query = keyword.trim().toLowerCase()
  if (!query) return { items: [], total: 0 }

  const matches = []
  for (const chapter of manualChapters) {
    const pos = chapter._searchCorpus.indexOf(query)
    if (pos < 0) continue
    const titleScore = chapter._titleLower.includes(query) ? 100 : 0
    const keywordScore = chapter._keywordsLower.some(item => item.includes(query)) ? 50 : 0
    const score = titleScore + keywordScore + Math.max(1, 30 - pos / 100)
    const contentIdx = chapter.plainText.toLowerCase().indexOf(query)
    let excerpt = chapter.meta.summary
    if (contentIdx >= 0) {
      const start = Math.max(0, contentIdx - 35)
      excerpt = `${start > 0 ? '…' : ''}${chapter.plainText.slice(start, start + 90)}${chapter.plainText.length > start + 90 ? '…' : ''}`
    }
    const tocTitles = getChapterTocTitles(chapter)
    const anchorHit = tocTitles.find(item => item.title.toLowerCase().includes(query))
    matches.push({ chapter, score, excerpt, anchor: anchorHit ? anchorHit.id : '' })
  }

  matches.sort((a, b) => b.score - a.score)
  return { items: matches.slice(0, 12), total: matches.length }
}
