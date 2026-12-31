<template>
  <div ref="pageRef" class="user-manual-page">
    <NAlert v-if="manualLoadErrors.length" type="warning" title="部分章节文件格式异常未载入（请运行 check-manual 检查）" class="manual-load-alert">
      <div v-for="item in manualLoadErrors" :key="item" class="load-error-line">{{ item }}</div>
    </NAlert>

    <div v-if="manualChapters.length" class="manual-shell">
      <aside class="manual-sidebar kc-card">
        <label class="manual-search">
          <icon-mdi:magnify class="search-icon" />
          <input v-model="keyword" type="text" placeholder="搜索手册内容" aria-label="搜索手册内容">
          <button v-if="keyword" type="button" class="search-clear" title="清空" aria-label="清空搜索" @click="keyword = ''">
            <icon-mdi:close />
          </button>
        </label>

        <div v-if="isSearching" class="search-results">
          <div class="side-caption">
            {{ searchResult.total > searchResult.items.length
              ? `共 ${searchResult.total} 条匹配，显示前 ${searchResult.items.length} 条`
              : `找到 ${searchResult.total} 条结果` }}
          </div>
          <button
            v-for="item in searchResult.items"
            :key="`${item.chapter.slug}-${item.anchor || 'top'}`"
            type="button"
            class="search-result"
            @click="goToChapter(item.chapter.slug, item.anchor)"
          >
            <small>{{ item.chapter.categoryLabel }}</small>
            <strong>{{ item.chapter.meta.title }}</strong>
            <span>{{ item.excerpt }}</span>
          </button>
          <div v-if="!searchResult.items.length" class="side-empty">
            没有匹配内容，试试功能名称、字段名或报错关键词。
          </div>
        </div>

        <nav v-else class="chapter-nav" aria-label="手册章节">
          <section v-for="group in categoryGroups" :key="group.key" class="chapter-group">
            <button type="button" class="category-header" :aria-expanded="isCategoryExpanded(group.key)" @click="toggleCategory(group.key)">
              <icon-mdi:chevron-down v-if="isCategoryExpanded(group.key)" class="category-chevron" />
              <icon-mdi:chevron-right v-else class="category-chevron" />
              <span class="category-name">{{ group.label }}</span>
              <span class="category-count">{{ group.chapters.length }}</span>
            </button>
            <div v-show="isCategoryExpanded(group.key)" class="category-links">
              <button
                v-for="chapter in group.chapters"
                :key="chapter.slug"
                type="button"
                class="chapter-link"
                :class="{ active: chapter.slug === activeChapter?.slug }"
                :title="chapter.meta.title"
                @click="goToChapter(chapter.slug)"
              >
                <icon-mdi:book-open-outline class="chapter-icon" />
                <span>{{ chapter.meta.title }}</span>
              </button>
            </div>
          </section>
        </nav>
      </aside>

      <template v-if="activeChapter">
        <main class="manual-article kc-card">
          <nav class="manual-breadcrumb" aria-label="面包屑">
            <button type="button" class="breadcrumb-btn" @click="goToChapter(firstChapter.slug)">使用手册</button>
            <icon-mdi:chevron-right class="breadcrumb-sep" />
            <span>{{ activeChapter.categoryLabel }}</span>
            <icon-mdi:chevron-right class="breadcrumb-sep" />
            <strong>{{ activeChapter.meta.title }}</strong>
          </nav>

          <div class="article-meta">
            <span>{{ activeChapter.categoryLabel }}</span>
            <span v-if="activeChapter.meta.version">{{ activeChapter.meta.version }}</span>
            <span>更新于 {{ activeChapter.meta.updatedAt }}</span>
            <div class="meta-actions">
              <button v-if="fromPath" type="button" class="manual-btn meta-btn" @click="handleReturn">
                <icon-mdi:arrow-left />
                <span>返回原页面</span>
              </button>
              <button v-if="activeChapter.meta.entryPath" type="button" class="manual-btn meta-btn" @click="handleOpenFeature">
                <icon-mdi:open-in-new />
                <span>打开功能页</span>
              </button>
              <button type="button" class="manual-btn meta-btn" @click="handleCopyLink">
                <icon-mdi:link-variant />
                <span>复制链接</span>
              </button>
            </div>
          </div>

          <p class="article-summary">{{ activeChapter.meta.summary }}</p>
          <article ref="articleRef" class="markdown-body" @click="handleArticleClick" v-html="activeRendered.html" />

          <footer class="article-pagination">
            <button v-if="prevChapter" type="button" class="page-turn prev" :title="prevChapter.meta.title" @click="goToChapter(prevChapter.slug)">
              <icon-mdi:arrow-left class="turn-icon" />
              <span class="turn-text">上一篇 · {{ prevChapter.meta.title }}</span>
            </button>
            <span v-else />
            <button v-if="nextChapter" type="button" class="page-turn next" :title="nextChapter.meta.title" @click="goToChapter(nextChapter.slug)">
              <span class="turn-text">下一篇 · {{ nextChapter.meta.title }}</span>
              <icon-mdi:arrow-right class="turn-icon" />
            </button>
          </footer>
        </main>

        <aside v-if="activeRendered.toc.length" class="manual-outline kc-card">
          <div class="side-caption">本页目录</div>
          <button
            v-for="item in activeRendered.toc"
            :key="item.id"
            type="button"
            :class="{ sub: item.level === 3, active: item.id === activeHeadingId }"
            :title="item.title"
            @click="handleOutlineClick(item.id)"
          >
            {{ item.title }}
          </button>
        </aside>
      </template>

      <div v-else class="manual-not-found kc-card">
        <icon-mdi:file-question-outline :size="38" />
        <h2>没有找到这个章节</h2>
        <p>文档地址可能已经调整，请返回手册首页。</p>
        <NButton type="primary" @click="goToChapter(firstChapter.slug)">返回手册首页</NButton>
      </div>
    </div>

    <div v-else class="manual-not-found kc-card">
      <h2>手册内容尚未收录</h2>
      <p>请在 views/userManual/manual/ 对应分类目录下新增 .md 章节文件。</p>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { NAlert, NButton } from 'naive-ui'
import { copyTextToClipboard } from '@/utils/common/common'
import {
  MANUAL_BASE_PATH,
  getCategoryGroups,
  manualLoadErrors,
  getChapterBySlug,
  manualChapters,
  renderChapterContent,
  searchChapters,
} from './useManualData'

defineOptions({ name: '使用手册' })

const route = useRoute()
const router = useRouter()

const pageRef = ref(null)
const articleRef = ref(null)
const keyword = ref('')
const activeHeadingId = ref('')
const expandedCategories = ref(new Set())

const fromPath = computed(() => {
  const value = route.query.from
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return ''
  return value === MANUAL_BASE_PATH || value.startsWith(`${MANUAL_BASE_PATH}?`) ? '' : value
})

const firstChapter = manualChapters[0]
const categoryGroups = computed(() => getCategoryGroups(manualChapters))
const isSearching = computed(() => Boolean(keyword.value.trim()))
const searchResult = computed(() => searchChapters(keyword.value))

const activeChapter = computed(() => {
  const slug = String(route.query.slug || '')
  return slug ? getChapterBySlug(slug) : null
})
const activeIndex = computed(() => manualChapters.findIndex(item => item.slug === activeChapter.value?.slug))
const prevChapter = computed(() => (activeIndex.value > 0 ? manualChapters[activeIndex.value - 1] : null))
const nextChapter = computed(() => (activeIndex.value >= 0 ? manualChapters[activeIndex.value + 1] || null : null))
const activeRendered = computed(() => renderChapterContent(activeChapter.value))

function isCategoryExpanded(key) {
  return expandedCategories.value.has(key)
}

function ensureCategoryExpanded(key) {
  if (key && !expandedCategories.value.has(key)) {
    expandedCategories.value = new Set([...expandedCategories.value, key])
  }
}

function toggleCategory(key) {
  const next = new Set(expandedCategories.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  expandedCategories.value = next
}

watch(() => activeChapter.value?.meta.category, key => ensureCategoryExpanded(key), { immediate: true })

function scrollToHeading(id) {
  const headings = articleRef.value?.querySelectorAll('h2[id], h3[id]') || []
  const target = Array.from(headings).find(el => el.id === id)
  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'start' })
    activeHeadingId.value = id
  }
}

function goToChapter(slug, hash = '') {
  if (!slug) return
  keyword.value = ''
  const query = { slug }
  if (fromPath.value) query.from = fromPath.value
  const nextHash = hash ? `#${hash}` : ''
  const isSameLocation = String(route.query.slug || '') === slug && (route.hash || '') === nextHash
  if (isSameLocation) {
    if (hash) scrollToHeading(hash)
    else {
      pageRef.value?.scrollTo({ top: 0, behavior: 'smooth' })
      updateActiveHeading()
    }
    return
  }
  router.push({ path: MANUAL_BASE_PATH, query, hash: nextHash })
}

watch(() => [route.query.slug, route.hash], async ([slug, hash], oldValue) => {
  // 组件被 KeepAlive 缓存离开手册时，全局路由 query 变化也会触发本 watcher，必须限定仍在手册路由内
  if (route.path !== MANUAL_BASE_PATH) return
  if (!slug && firstChapter) {
    router.replace({ path: MANUAL_BASE_PATH, query: { ...(fromPath.value ? { from: fromPath.value } : {}), slug: firstChapter.slug } })
    return
  }
  const slugChanged = slug !== oldValue?.[0]
  await nextTick()
  if (hash) {
    scrollToHeading(decodeURIComponent(String(hash).replace(/^#/, '')))
  } else if (slugChanged && pageRef.value) {
    pageRef.value.scrollTo({ top: 0, behavior: 'auto' })
    updateActiveHeading()
  }
}, { immediate: true })

function updateActiveHeading() {
  const container = pageRef.value
  if (!container || !activeRendered.value.toc.length) return
  const containerTop = container.getBoundingClientRect().top
  const headings = Array.from(container.querySelectorAll('.markdown-body h2[id], .markdown-body h3[id]'))
  let current = activeRendered.value.toc[0].id
  for (const heading of headings) {
    if (heading.getBoundingClientRect().top - containerTop <= 48) current = heading.id
    else break
  }
  activeHeadingId.value = current
}

let rafId = 0
function handleScroll() {
  cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(updateActiveHeading)
}

function handleOutlineClick(id) {
  scrollToHeading(id)
  const query = { ...route.query, slug: activeChapter.value?.slug }
  router.replace({ path: MANUAL_BASE_PATH, query, hash: `#${id}` })
}

function handleArticleClick(event) {
  const anchor = event.target?.closest?.('a[href]')
  if (!anchor) return
  if (anchor.getAttribute('data-manual-link') === 'internal') {
    event.preventDefault()
    const url = new URL(anchor.getAttribute('href'), window.location.origin)
    const slug = url.searchParams.get('slug')
    const hash = decodeURIComponent(url.hash.replace(/^#/, ''))
    if (slug) goToChapter(slug, hash)
  }
}

function handleReturn() {
  if (fromPath.value) router.push(fromPath.value)
}

function handleOpenFeature() {
  const path = activeChapter.value?.meta.entryPath
  if (path) router.push(path)
}

async function handleCopyLink() {
  const ok = await copyTextToClipboard(window.location.href, '章节链接已复制')
  if (!ok) window.$message?.warning('复制失败，请从浏览器地址栏复制')
}

onMounted(() => {
  pageRef.value?.addEventListener('scroll', handleScroll, { passive: true })
  nextTick(updateActiveHeading)
})

onBeforeUnmount(() => {
  pageRef.value?.removeEventListener('scroll', handleScroll)
  cancelAnimationFrame(rafId)
})
</script>

<style lang="scss" scoped>
.user-manual-page {
  height: 100%;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: var(--kc-space-4) var(--kc-space-4) 40px;
  color: var(--kc-text-1);
  background: var(--kc-surface-subtle);
  overflow-wrap: anywhere;
}

.manual-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  font-size: var(--kc-fs-sm);
  color: var(--kc-text-2);
  background: var(--kc-surface);
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
  cursor: pointer;
  transition: border-color var(--kc-dur-fast), color var(--kc-dur-fast);
}

.manual-btn:hover {
  color: var(--primary-color);
  border-color: color-mix(in srgb, var(--primary-color) 45%, var(--kc-border));
}

.manual-load-alert {
  margin-bottom: var(--kc-space-4);
}

.load-error-line {
  line-height: 1.7;
}

.manual-shell {
  display: grid;
  grid-template-columns: 220px minmax(0, 1fr) 190px;
  align-items: start;
  gap: var(--kc-space-3);
}

.manual-sidebar,
.manual-outline {
  /* 吸顶基准对齐滚动容器内容区上缘（容器已带 padding-top），保证左右栏与正文卡片初始顶部一致 */
  position: sticky;
  top: 0;
  max-height: calc(100vh - var(--app-header-height, 60px) - var(--app-tags-height, 50px) - 90px);
  overflow-y: auto;
}

.manual-sidebar {
  padding: var(--kc-space-3);
}

.manual-outline {
  padding: var(--kc-space-4) var(--kc-space-3);
}

.manual-search {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  height: 36px;
  padding: 0 10px;
  color: var(--kc-text-3);
  background: var(--kc-surface);
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
}

.manual-search:focus-within {
  border-color: color-mix(in srgb, var(--primary-color) 55%, var(--kc-border));
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--primary-color) 12%, transparent);
}

.manual-search input {
  width: 100%;
  min-width: 0;
  font-size: var(--kc-fs-sm);
  color: var(--kc-text-1);
  background: transparent;
  border: 0;
  outline: 0;
}

.manual-search input::placeholder {
  color: var(--kc-text-3);
}

.search-icon {
  flex: none;
  font-size: 16px;
}

.search-clear {
  display: inline-flex;
  padding: 2px;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}

.side-caption {
  padding: 0 var(--kc-space-2) var(--kc-space-2);
  font-size: var(--kc-fs-xs);
  font-weight: 600;
  color: var(--kc-text-3);
}

.chapter-group {
  margin-top: var(--kc-space-3);
}

.category-header {
  display: flex;
  align-items: center;
  width: 100%;
  gap: 4px;
  padding: 4px var(--kc-space-1);
  font-size: var(--kc-fs-xs);
  font-weight: 600;
  text-align: left;
  color: var(--kc-text-2);
  background: transparent;
  border: 0;
  border-radius: var(--kc-radius-xs);
  cursor: pointer;
}

.category-header:hover {
  background: var(--kc-surface-subtle);
  color: var(--kc-text-1);
}

.category-chevron {
  flex: none;
  font-size: 15px;
}

.category-name {
  flex: 1;
  min-width: 0;
}

.category-count {
  font-weight: 400;
  color: var(--kc-text-3);
}

.category-links {
  margin-top: 2px;
}

.chapter-link {
  display: flex;
  align-items: center;
  width: 100%;
  gap: var(--kc-space-2);
  padding: 8px 10px;
  margin: 2px 0;
  font-size: var(--kc-fs-sm);
  text-align: left;
  color: var(--kc-text-2);
  background: transparent;
  border: 0;
  border-radius: var(--kc-radius-sm);
  cursor: pointer;
  transition: background-color var(--kc-dur-fast), color var(--kc-dur-fast);
}

.chapter-link span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chapter-icon {
  flex: none;
  font-size: 15px;
}

.chapter-link:hover {
  color: var(--kc-text-1);
  background: var(--kc-surface-subtle);
}

.chapter-link.active {
  font-weight: 600;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 12%, var(--kc-surface));
}

.search-results {
  margin-top: var(--kc-space-4);
}

.search-result {
  display: block;
  width: 100%;
  padding: 9px 10px;
  margin-bottom: var(--kc-space-1);
  text-align: left;
  background: transparent;
  border: 0;
  border-radius: var(--kc-radius-sm);
  cursor: pointer;
}

.search-result:hover {
  background: var(--kc-surface-subtle);
}

.search-result small {
  display: block;
  margin-bottom: 3px;
  font-size: var(--kc-fs-2xs);
  color: var(--primary-color);
}

.search-result strong {
  display: block;
  font-size: var(--kc-fs-sm);
  color: var(--kc-text-1);
}

.search-result span {
  display: block;
  margin-top: var(--kc-space-1);
  font-size: var(--kc-fs-xs);
  line-height: 1.5;
  color: var(--kc-text-3);
}

.side-empty {
  padding: var(--kc-space-4) 10px;
  font-size: var(--kc-fs-sm);
  line-height: 1.6;
  color: var(--kc-text-3);
}

.manual-article {
  min-width: 0;
  min-height: 720px;
  padding: var(--kc-space-5);
}

.manual-breadcrumb {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
  margin-bottom: var(--kc-space-4);
  font-size: var(--kc-fs-xs);
  color: var(--kc-text-3);
}

.breadcrumb-btn {
  padding: 2px 3px;
  font-size: inherit;
  color: var(--primary-color);
  background: transparent;
  border: 0;
  cursor: pointer;
}

.breadcrumb-sep {
  flex: none;
  font-size: 14px;
  color: var(--kc-text-3);
}

.manual-breadcrumb strong {
  overflow: hidden;
  font-weight: 500;
  color: var(--kc-text-2);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.article-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kc-space-2);
  font-size: var(--kc-fs-xs);
  color: var(--kc-text-3);
}

.article-meta > span:not(:last-of-type)::after {
  content: '·';
  margin-left: var(--kc-space-2);
}

.meta-actions {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  margin-left: auto;
}

.meta-btn {
  padding: 5px 9px;
  font-size: var(--kc-fs-xs);
}

.article-summary {
  padding: var(--kc-space-3) var(--kc-space-4);
  margin: var(--kc-space-4) 0 28px;
  line-height: 1.7;
  color: var(--kc-text-1);
  background: color-mix(in srgb, var(--primary-color) 9%, var(--kc-surface));
  border-left: 3px solid color-mix(in srgb, var(--primary-color) 55%, transparent);
  border-radius: var(--kc-radius-sm);
}

.manual-outline .side-caption {
  padding-bottom: var(--kc-space-2);
}

.manual-outline button {
  display: block;
  width: 100%;
  padding: 6px 8px;
  font-size: var(--kc-fs-xs);
  line-height: 1.4;
  text-align: left;
  color: var(--kc-text-2);
  background: transparent;
  border: 0;
  border-radius: var(--kc-radius-sm);
  cursor: pointer;
  transition: background-color var(--kc-dur-fast), color var(--kc-dur-fast);
}

.manual-outline button:hover {
  color: var(--kc-text-1);
  background: var(--kc-surface-subtle);
}

.manual-outline button.sub {
  padding-left: var(--kc-space-4);
  font-size: var(--kc-fs-2xs);
  color: var(--kc-text-3);
}

.manual-outline button.active {
  font-weight: 600;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 12%, var(--kc-surface));
}

.article-pagination {
  display: flex;
  align-items: stretch;
  justify-content: space-between;
  gap: var(--kc-space-4);
  padding-top: var(--kc-space-5);
  margin-top: 40px;
  border-top: 1px solid var(--kc-border);
}

.page-turn {
  display: inline-flex;
  align-items: center;
  max-width: 48%;
  gap: 6px;
  padding: var(--kc-space-2) var(--kc-space-3);
  font-size: var(--kc-fs-sm);
  font-weight: 500;
  text-align: left;
  color: var(--primary-color);
  background: transparent;
  border: 0;
  border-radius: var(--kc-radius-sm);
  cursor: pointer;
  transition: background-color var(--kc-dur-fast) ease;
}

.page-turn:hover {
  background: color-mix(in srgb, var(--primary-color) 10%, var(--kc-surface));
}

.page-turn.next {
  margin-left: auto;
  text-align: right;
}

.turn-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.turn-icon {
  flex: none;
  color: var(--primary-color);
}

.manual-not-found {
  grid-column: 2 / 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 420px;
  padding: var(--kc-space-6);
  color: var(--kc-text-3);
}

.manual-not-found h2 {
  margin: var(--kc-space-3) 0 0;
  color: var(--kc-text-1);
}

.manual-not-found p {
  margin: var(--kc-space-2) 0 var(--kc-space-4);
}

@media (max-width: 1360px) {
  .manual-shell {
    grid-template-columns: 210px minmax(0, 1fr);
  }

  .manual-outline {
    display: none;
  }
}

@media (max-width: 960px) {
  .user-manual-page {
    padding: var(--kc-space-4) var(--kc-space-3) var(--kc-space-5);
  }

  .manual-shell {
    display: block;
  }

  .manual-sidebar {
    position: static;
    max-height: none;
    margin-bottom: var(--kc-space-3);
  }

  .category-links {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 180px), 1fr));
    gap: 0 var(--kc-space-2);
  }

  .manual-article {
    padding: var(--kc-space-4);
    min-height: auto;
  }

  .manual-not-found {
    grid-column: auto;
  }
}

@media (max-width: 666px) {
  .meta-actions {
    width: 100%;
    margin-left: 0;
    flex-wrap: wrap;
  }

  .page-turn {
    max-width: 100%;
    padding: var(--kc-space-2);
  }

  .article-pagination {
    flex-direction: column;
  }

  .page-turn.next {
    margin-left: 0;
    text-align: left;
  }
}
</style>

<style lang="scss">
.user-manual-page .markdown-body {
  font-size: var(--kc-fs-md);
  line-height: 1.85;
  color: var(--kc-text-2);
}

.user-manual-page .markdown-body strong {
  font-weight: 600;
  color: var(--kc-text-1);
}

.user-manual-page .markdown-body h2 {
  padding-bottom: var(--kc-space-2);
  margin: 36px 0 var(--kc-space-3);
  font-size: 20px;
  line-height: 1.4;
  color: var(--kc-text-1);
  border-bottom: 1px solid var(--kc-border);
  scroll-margin-top: var(--kc-space-4);
}

.user-manual-page .markdown-body h3 {
  margin: 26px 0 var(--kc-space-2);
  font-size: var(--kc-fs-lg);
  line-height: 1.45;
  color: var(--kc-text-1);
  scroll-margin-top: var(--kc-space-4);
}

.user-manual-page .markdown-body h4 {
  margin: var(--kc-space-4) 0 var(--kc-space-2);
  font-size: var(--kc-fs-md);
  color: var(--kc-text-1);
}

.user-manual-page .markdown-body p {
  margin: 10px 0;
}

.user-manual-page .markdown-body ul,
.user-manual-page .markdown-body ol {
  margin: 10px 0;
  padding-left: 22px;
}

.user-manual-page .markdown-body ul {
  list-style: disc;
}

.user-manual-page .markdown-body ol {
  list-style: decimal;
}

.user-manual-page .markdown-body ul ul {
  list-style: circle;
}

.user-manual-page .markdown-body li {
  margin: 6px 0;
  padding-left: 2px;
}

.user-manual-page .markdown-body li > p {
  margin: 4px 0;
}

.user-manual-page .markdown-body li > ul,
.user-manual-page .markdown-body li > ol {
  margin: 4px 0 2px;
}

.user-manual-page .markdown-body a {
  color: var(--primary-color);
  text-decoration: none;
}

.user-manual-page .markdown-body a:hover {
  text-decoration: underline;
}

.user-manual-page .markdown-body blockquote {
  padding: var(--kc-space-3) var(--kc-space-4);
  margin: 18px 0;
  background: color-mix(in srgb, var(--primary-color) 7%, var(--kc-surface));
  border-left: 4px solid color-mix(in srgb, var(--primary-color) 55%, transparent);
  border-radius: 0 var(--kc-radius-sm) var(--kc-radius-sm) 0;
}

.user-manual-page .markdown-body blockquote p {
  margin: 0;
}

.user-manual-page .markdown-body pre {
  padding: 14px 16px;
  margin: 14px 0;
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.6;
  color: #e6edf3;
  background: #17212b;
  border-radius: var(--kc-radius-sm);
}

.user-manual-page .markdown-body code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

.user-manual-page .markdown-body :not(pre) > code {
  padding: 2px 5px;
  font-size: 0.92em;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 8%, var(--kc-surface-subtle));
  border-radius: var(--kc-radius-xs);
  overflow-wrap: anywhere;
}

.user-manual-page .markdown-body table {
  display: block;
  width: 100%;
  margin: 14px 0;
  overflow-x: auto;
  border-collapse: collapse;
}

.user-manual-page .markdown-body th,
.user-manual-page .markdown-body td {
  min-width: 110px;
  padding: 8px 12px;
  text-align: left;
  border: 1px solid var(--kc-border);
}

.user-manual-page .markdown-body th {
  color: var(--kc-text-1);
  background: var(--kc-surface-subtle);
}

.user-manual-page .markdown-body a.manual-image-link {
  display: block;
  cursor: zoom-in;
}

.user-manual-page .markdown-body img {
  display: block;
  max-width: 100%;
  height: auto;
  margin: 16px auto 8px;
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
}

.user-manual-page .markdown-body hr {
  margin: var(--kc-space-5) 0;
  border: 0;
  border-top: 1px solid var(--kc-border);
}

.user-manual-page .hljs-keyword,
.user-manual-page .hljs-selector-tag,
.user-manual-page .hljs-built_in {
  color: #ff7b72;
}

.user-manual-page .hljs-string,
.user-manual-page .hljs-attr,
.user-manual-page .hljs-template-string {
  color: #a5d6ff;
}

.user-manual-page .hljs-comment,
.user-manual-page .hljs-quote {
  color: #8b949e;
}

.user-manual-page .hljs-number,
.user-manual-page .hljs-literal {
  color: #79c0ff;
}

.user-manual-page .hljs-title,
.user-manual-page .hljs-title.function_ {
  color: #d2a8ff;
}

.user-manual-page .hljs-title.class_,
.user-manual-page .hljs-type {
  color: #ffa657;
}

.user-manual-page .hljs-meta {
  color: #79c0ff;
}
</style>
