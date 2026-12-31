import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { MANUAL_CATEGORIES, MANUAL_CATEGORY_MAP } from '../src/views/userManual/manual/categories.js'
import { createMarkdownRenderer, parseManualSource } from '../src/views/userManual/manual/markdownEngine.js'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = path.resolve(SCRIPT_DIR, '..')
const REPO_ROOT = path.resolve(FRONTEND_DIR, '..')
const DEFAULT_MANUAL_DIR = path.join(FRONTEND_DIR, 'src/views/userManual/manual')
const CATEGORY_INDEX = new Map(MANUAL_CATEGORIES.map((item, index) => [item.key, index]))

const args = process.argv.slice(2)
function readOption(name) {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}

const manualDir = path.resolve(readOption('--dir') || DEFAULT_MANUAL_DIR)
const errors = []
function addError(fileLabel, message) {
  errors.push(`${fileLabel}: ${message}`)
}

function collectMarkdownFiles(dir) {
  if (!fs.existsSync(dir)) return []
  const result = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^\d{2}-[a-z0-9-]+$/.test(entry.name)) continue
    const subDir = path.join(dir, entry.name)
    for (const file of fs.readdirSync(subDir, { withFileTypes: true })) {
      if (file.isFile() && file.name.endsWith('.md') && file.name !== 'README.md') {
        result.push(path.join(subDir, file.name))
      }
    }
  }
  return result.sort()
}

const files = collectMarkdownFiles(manualDir)
const chapters = []
const slugMap = new Map()

for (const absPath of files) {
  const relLabel = path.relative(manualDir, absPath)
  const dirName = path.basename(path.dirname(absPath))
  const fileName = path.basename(absPath)
  if (!/^\d{2}-[a-z0-9-]+\.md$/.test(fileName)) {
    addError(relLabel, '文件名须为 NN-英文短横线.md（两位数字开头）')
  }

  let parsed
  try {
    parsed = parseManualSource(fs.readFileSync(absPath, 'utf8'))
  } catch (err) {
    addError(relLabel, err.message)
    continue
  }

  const { meta, body } = parsed
  if (!MANUAL_CATEGORY_MAP[meta.category]) {
    addError(relLabel, `未知分类 key：${meta.category}（可选：${MANUAL_CATEGORIES.map(c => c.key).join(', ')}）`)
  }
  if (/^#[ \t]+\S/m.test(body.replace(/```[\s\S]*?```/g, ''))) {
    addError(relLabel, '正文请勿使用一级标题 #，页面已展示文档标题，请从 ## 开始')
  }

  const slug = fileName.replace(/\.md$/, '')
  if (slugMap.has(slug)) {
    addError(relLabel, `文件名 slug 与 ${slugMap.get(slug)} 重复，全文文件名去 .md 后必须全局唯一`)
  } else {
    slugMap.set(slug, relLabel)
  }

  chapters.push({ absPath, dirAbs: path.dirname(absPath), relLabel, slug, meta, body, toc: [], plainText: '' })
}

const renderForAnalysis = createMarkdownRenderer()
for (const chapter of chapters) {
  const rendered = renderForAnalysis(chapter.body)
  chapter.toc = rendered.toc
  chapter.plainText = rendered.plainText
  chapter.searchText = `${chapter.meta.title} ${chapter.meta.summary} ${chapter.meta.keywords.join(' ')} ${rendered.plainText}`.toLowerCase()
}

const ordersByCategory = new Map()
let crossLinkCount = 0
let imageCount = 0

for (const chapter of chapters) {
  if (ordersByCategory.has(`${chapter.meta.category}:${chapter.meta.order}`)) {
    addError(chapter.relLabel, `分类 ${chapter.meta.category} 内 order=${chapter.meta.order} 重复`)
  }
  ordersByCategory.set(`${chapter.meta.category}:${chapter.meta.order}`, true)

  for (const related of chapter.meta.relatedFiles) {
    if (!fs.existsSync(path.resolve(REPO_ROOT, related))) {
      addError(chapter.relLabel, `relatedFiles 指向的源码路径不存在：${related}`)
    }
  }

  const renderCheck = createMarkdownRenderer({
    resolveLink: (href) => {
      crossLinkCount += 1
      const raw = href.split('#')[0].split('?')[0]
      const hashIndex = href.indexOf('#')
      const hash = hashIndex >= 0 ? decodeURIComponent(href.slice(hashIndex + 1)) : ''
      if (!raw.endsWith('.md')) {
        addError(chapter.relLabel, `跨章链接必须使用相对 .md 路径：${href}`)
        return href
      }
      const targetAbs = path.resolve(chapter.dirAbs, decodeURIComponent(raw))
      if (!fs.existsSync(targetAbs) || path.relative(manualDir, targetAbs).startsWith('..')) {
        addError(chapter.relLabel, `跨章链接目标文件不存在或越出目录：${href}`)
        return href
      }
      const targetChapter = chapters.find(item => item.absPath === targetAbs)
      if (!targetChapter) {
        addError(chapter.relLabel, `跨章链接目标不是有效手册章节：${href}`)
        return href
      }
      if (hash && !targetChapter.toc.some(item => item.id === hash)) {
        addError(chapter.relLabel, `跨章锚点 #${hash} 在目标章节《${targetChapter.meta.title}》目录中不存在`)
      }
      return `?slug=${targetChapter.slug}${hash ? `#${hash}` : ''}`
    },
    resolveImage: (src) => {
      imageCount += 1
      if (/^https?:\/\//i.test(src)) {
        addError(chapter.relLabel, `手册图片禁止外链，请保存到本章分类目录的 images/ 下：${src}`)
        return src
      }
      const targetAbs = path.resolve(chapter.dirAbs, decodeURIComponent(src))
      if (!targetAbs.startsWith(`${manualDir}${path.sep}`)) {
        addError(chapter.relLabel, `图片路径越出手册目录：${src}`)
        return src
      }
      if (!fs.existsSync(targetAbs) || !fs.statSync(targetAbs).isFile() || fs.statSync(targetAbs).size === 0) {
        addError(chapter.relLabel, `图片文件不存在或为空：${src}`)
        return src
      }
      return src
    },
  })
  renderCheck(chapter.body)
}

if (args.includes('--impact')) {
  const inlineFiles = readOption('--impact-files')
  let changedFiles = inlineFiles ? inlineFiles.split(',').map(s => s.trim()).filter(Boolean) : []
  if (!changedFiles.length) {
    changedFiles = execSync('git diff --name-only HEAD', { cwd: REPO_ROOT, encoding: 'utf8' })
      .split('\n').map(s => s.trim()).filter(Boolean)
  }
  const matched = chapters.filter(ch => ch.meta.relatedFiles.some(rel => changedFiles.includes(rel)))
  console.log('\n=== 关联手册影响提醒 ===')
  if (!matched.length) {
    console.log('未命中 frontmatter.relatedFiles 中记录的章节（仍建议按功能语义人工确认）。')
  } else {
    matched.forEach(ch => console.log(`- 《${ch.meta.title}》（${ch.relLabel}）`))
  }
}

const sorted = [...chapters].sort((a, b) => {
  const diff = (CATEGORY_INDEX.get(a.meta.category) ?? 999) - (CATEGORY_INDEX.get(b.meta.category) ?? 999)
  return diff !== 0 ? diff : a.meta.order - b.meta.order
})

console.log(`手册目录：${manualDir}`)
MANUAL_CATEGORIES.forEach((category) => {
  const list = sorted.filter(ch => ch.meta.category === category.key)
  if (list.length) console.log(`  [${category.label}] ${list.length} 篇`)
})
console.log(`合计 ${chapters.length} 篇，跨章引用 ${crossLinkCount} 处，图片引用 ${imageCount} 处。`)

if (errors.length) {
  console.error(`\n检查未通过，共 ${errors.length} 个问题：`)
  errors.forEach(item => console.error(`  ✗ ${item}`))
  process.exit(1)
}
console.log('手册完整性检查通过。')

// 后续日常维护只需记住检查命令：
// cd frontend
// # 提交前检查 frontmatter、死链与配图
// node --experimental-default-type=module scripts/check-manual.mjs
// # 按本次 git 改动反查受影响的章节
// node --experimental-default-type=module scripts/check-manual.mjs --impact
