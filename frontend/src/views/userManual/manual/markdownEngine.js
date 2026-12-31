import MarkdownIt from 'markdown-it'
import yaml from 'js-yaml'
import hljs from 'highlight.js/lib/core'
import bashLang from 'highlight.js/lib/languages/bash'
import httpLang from 'highlight.js/lib/languages/http'
import javascriptLang from 'highlight.js/lib/languages/javascript'
import jsonLang from 'highlight.js/lib/languages/json'
import markdownLang from 'highlight.js/lib/languages/markdown'
import pythonLang from 'highlight.js/lib/languages/python'
import sqlLang from 'highlight.js/lib/languages/sql'
import xmlLang from 'highlight.js/lib/languages/xml'
import yamlLang from 'highlight.js/lib/languages/yaml'

const LANGUAGES = {
  bash: bashLang,
  http: httpLang,
  javascript: javascriptLang,
  json: jsonLang,
  markdown: markdownLang,
  python: pythonLang,
  sql: sqlLang,
  xml: xmlLang,
  yaml: yamlLang,
}

Object.entries(LANGUAGES).forEach(([name, loader]) => {
  if (!hljs.getLanguage(name)) hljs.registerLanguage(name, loader)
})

const FRONTMATTER_RE = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n([\s\S]*)$/
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function normalizeDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10)
  return String(value || '').trim()
}

export function parseManualSource(raw) {
  const text = String(raw || '').replace(/^﻿/, '')
  const match = text.match(FRONTMATTER_RE)
  if (!match) throw new Error('缺少文件顶部的 --- YAML frontmatter --- 元信息块')

  const metaRaw = yaml.load(match[1]) || {}
  if (typeof metaRaw !== 'object' || Array.isArray(metaRaw)) throw new Error('frontmatter 必须是键值对象')

  const title = String(metaRaw.title || '').trim()
  const category = String(metaRaw.category || '').trim()
  const summary = String(metaRaw.summary || '').trim()
  const version = String(metaRaw.version || '').trim()
  const updatedAt = normalizeDate(metaRaw.updatedAt)
  const order = Number(metaRaw.order)
  const keywordsRaw = metaRaw.keywords === undefined ? [] : metaRaw.keywords
  const relatedFiles = metaRaw.relatedFiles === undefined ? [] : metaRaw.relatedFiles
  const entryPath = String(metaRaw.entryPath || '').trim()

  if (!title) throw new Error('frontmatter.title 不能为空')
  if (!category) throw new Error('frontmatter.category 不能为空')
  if (!Number.isInteger(order) || order <= 0) throw new Error('frontmatter.order 必须是正整数')
  if (!summary) throw new Error('frontmatter.summary 不能为空')
  if (!DATE_RE.test(updatedAt) || Number.isNaN(Date.parse(`${updatedAt}T00:00:00Z`))) {
    throw new Error('frontmatter.updatedAt 必须是合法的 YYYY-MM-DD 日期')
  }
  if (!Array.isArray(keywordsRaw) || keywordsRaw.some(item => typeof item !== 'string' && typeof item !== 'number')) {
    throw new Error('frontmatter.keywords 必须是字符串或数字组成的数组')
  }
  const keywords = keywordsRaw.map(item => String(item))
  if (!Array.isArray(relatedFiles) || relatedFiles.some(item => typeof item !== 'string')) {
    throw new Error('frontmatter.relatedFiles 必须是字符串数组')
  }
  if (entryPath && (!entryPath.startsWith('/') || entryPath.startsWith('//'))) {
    throw new Error('frontmatter.entryPath 必须是以单个 / 开头的站内路径')
  }

  return {
    meta: { title, category, order, summary, version, updatedAt, keywords, relatedFiles, entryPath },
    body: match[2],
  }
}

function extractInlineText(inlineToken) {
  if (!inlineToken || !inlineToken.children) return ''
  return inlineToken.children.map(child => {
    if (child.type === 'text' || child.type === 'code_inline') return child.content
    if (child.type === 'image') return extractInlineText(child) || child.content || ''
    if (child.type === 'softbreak' || child.type === 'hardbreak') return ' '
    return child.children ? extractInlineText(child) : ''
  }).join('')
}

function slugifyHeading(text) {
  return text
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'section'
}

export function createMarkdownRenderer({ resolveLink, resolveImage } = {}) {
  const md = new MarkdownIt({
    html: false,
    linkify: true,
    typographer: false,
    highlight: (code, lang) => {
      const escaped = md.utils.escapeHtml(code)
      if (lang && hljs.getLanguage(lang)) {
        return `<pre class="hljs"><code class="language-${md.utils.escapeHtml(lang)}">${hljs.highlight(code, { language: lang, ignoreIllegals: true }).value}</code></pre>`
      }
      return `<pre class="hljs"><code>${escaped}</code></pre>`
    },
  })

  md.renderer.rules.image = (tokens, idx) => {
    const token = tokens[idx]
    const src = token.attrGet('src') || ''
    const alt = md.renderer.renderInlineAsText(token.children || [], md.options, {})
    const title = token.attrGet('title')
    const titleAttr = title ? ` title="${md.utils.escapeHtml(title)}"` : ''
    return `<a href="${md.utils.escapeHtml(src)}" class="manual-image-link" target="_blank" rel="noopener noreferrer"><img src="${md.utils.escapeHtml(src)}" alt="${md.utils.escapeHtml(alt)}"${titleAttr}></a>`
  }

  md.core.ruler.push('manual_enhance', (state) => {
    const env = state.env
    const toc = []
    const slugCount = new Map()
    const plainParts = []
    const linkResolver = env.resolveLink || resolveLink
    const imageResolver = env.resolveImage || resolveImage

    const visitInline = (nodes) => {
      nodes.forEach((child) => {
        if (child.type === 'link_open') {
          const href = child.attrGet('href') || ''
          if (/^https?:\/\//i.test(href)) {
            child.attrSet('target', '_blank')
            child.attrSet('rel', 'noopener noreferrer')
          } else if (linkResolver && !/^[a-z]+:/i.test(href) && !href.startsWith('#') && href.split('#')[0].endsWith('.md')) {
            child.attrSet('href', linkResolver(href))
            child.attrSet('data-manual-link', 'internal')
          }
        } else if (child.type === 'image' && imageResolver) {
          child.attrSet('src', imageResolver(child.attrGet('src') || ''))
        }
        if (child.children) visitInline(child.children)
      })
    }

    for (let i = 0; i < state.tokens.length; i += 1) {
      const token = state.tokens[i]
      if (token.type === 'heading_open' && (token.tag === 'h2' || token.tag === 'h3')) {
        const inline = state.tokens[i + 1]
        const title = extractInlineText(inline).trim()
        const baseSlug = slugifyHeading(title)
        const seen = slugCount.get(baseSlug) || 0
        slugCount.set(baseSlug, seen + 1)
        const id = seen ? `${baseSlug}-${seen + 1}` : baseSlug
        token.attrSet('id', id)
        toc.push({ id, title: title.replace(/[`*_]/g, ''), level: Number(token.tag.slice(1)) })
        plainParts.push(title)
      } else if (token.type === 'inline') {
        visitInline(token.children || [])
        plainParts.push(extractInlineText(token))
      } else if (token.type === 'fence' || token.type === 'code_block') {
        plainParts.push(token.content)
      }
    }

    env.toc = toc
    env.plainText = plainParts.join(' ').replace(/\s+/g, ' ').trim()
  })

  return function renderManual(body) {
    const env = { resolveLink, resolveImage }
    const tokens = md.parse(body, env)
    const html = md.renderer.render(tokens, md.options, env)
    return { html, toc: env.toc || [], plainText: env.plainText || '' }
  }
}
