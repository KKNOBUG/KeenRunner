const ALLOWED_TAGS = new Set([
  'A', 'BLOCKQUOTE', 'BR', 'CODE', 'DEL', 'EM', 'H2', 'H3', 'H4', 'HR',
  'I', 'IMG', 'LI', 'OL', 'P', 'PRE', 'S', 'SPAN', 'STRONG', 'TABLE',
  'TBODY', 'TD', 'TH', 'THEAD', 'TR', 'UL',
])
const DROP_CONTENT_TAGS = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG', 'MATH'])
const ALLOWED_ATTRS = new Set([
  'alt', 'class', 'colspan', 'data-manual-link', 'href', 'id', 'rel',
  'rowspan', 'src', 'target', 'title',
])

function isSafeHref(href) {
  if (!href) return false
  const trimmed = href.trim()
  if (trimmed.startsWith('//')) return false
  if (trimmed.startsWith('/') || trimmed.startsWith('?') || trimmed.startsWith('#')) return true
  try {
    const url = new URL(trimmed, window.location.origin)
    return ['http:', 'https:', 'mailto:'].includes(url.protocol)
  } catch {
    return false
  }
}

function sanitizeClassList(value, tagName) {
  return value.split(/\s+/).filter(cls => {
    if (cls.startsWith('hljs-') && tagName === 'SPAN') return true
    if (tagName === 'PRE' && cls === 'hljs') return true
    if (tagName === 'CODE' && (cls === 'hljs' || /^language-[a-z0-9+-]+$/i.test(cls))) return true
    if (tagName === 'A' && cls === 'manual-image-link') return true
    return false
  }).join(' ')
}

export function sanitizeManualHtml(html) {
  const doc = new DOMParser().parseFromString(String(html || ''), 'text/html')
  const elements = Array.from(doc.body.querySelectorAll('*'))

  for (const el of elements) {
    if (DROP_CONTENT_TAGS.has(el.tagName)) {
      el.remove()
      continue
    }
    if (!ALLOWED_TAGS.has(el.tagName)) {
      el.replaceWith(...el.childNodes)
      continue
    }
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase()
      if (name.startsWith('on') || !ALLOWED_ATTRS.has(name)) {
        el.removeAttribute(attr.name)
        continue
      }
      if (name === 'class') {
        const clean = sanitizeClassList(attr.value, el.tagName)
        if (clean) el.setAttribute('class', clean)
        else el.removeAttribute('class')
      }
    }
    if (el.tagName === 'A') {
      const href = el.getAttribute('href') || ''
      if (!isSafeHref(href)) el.removeAttribute('href')
      if (el.getAttribute('target') === '_blank') el.setAttribute('rel', 'noopener noreferrer')
      if (el.getAttribute('data-manual-link') === 'internal') el.removeAttribute('target')
    }
    if (el.tagName === 'IMG') {
      const src = el.getAttribute('src') || ''
      if (!src || /^javascript:/i.test(src.trim())) el.removeAttribute('src')
    }
  }

  return doc.body.innerHTML
}
