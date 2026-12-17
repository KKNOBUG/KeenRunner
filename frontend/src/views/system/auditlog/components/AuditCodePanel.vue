<!-- AuditCodePanel — 审计详情弹窗内的单个报文区块：语法高亮 + 复制 + 全屏查看 -->
<template>
  <section class="audit-code-panel">
    <header class="audit-code-panel-header">
      <div class="audit-code-panel-title">
        <span>{{ label }}</span>
        <span class="audit-code-lang">{{ langLabel }}</span>
      </div>
      <NSpace :size="4">
        <NButton
            v-if="!empty"
            text
            size="tiny"
            class="audit-code-action"
            @click="emit('copy')"
        >
          <template #icon>
            <TheIcon icon="material-symbols:content-copy-outline" :size="14"/>
          </template>
          复制
        </NButton>
        <NButton
            v-if="!empty"
            text
            size="tiny"
            class="audit-code-action"
            @click="emit('expand')"
        >
          <template #icon>
            <TheIcon icon="material-symbols:open-in-full" :size="14"/>
          </template>
          查看全部
        </NButton>
      </NSpace>
    </header>
    <div v-if="empty" class="audit-code-empty">无内容</div>
    <pre v-else class="audit-code-view overlay-scroll"><code class="audit-code-text" v-html="highlighted"/></pre>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { NButton, NSpace } from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'

const props = defineProps({
  /** 区块标题，如「请求头」 */
  label: { type: String, default: '' },
  /** 展示文本（已格式化） */
  text: { type: String, default: '' },
  /** 识别出的内容类型：json | xml | text */
  lang: { type: String, default: 'text' },
})

const emit = defineEmits(['copy', 'expand'])

const LANG_LABEL = { json: 'JSON', xml: 'XML', text: 'TEXT' }

const langLabel = computed(() => LANG_LABEL[props.lang] || 'TEXT')
const empty = computed(() => !String(props.text || '').trim())

const escapeHtml = (s) =>
    String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const highlightJson = (jsonText) => {
  const token = /("(?:\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"\s*:)|("(?:\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*")|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false)\b|\b(null)\b|([{}[\],])/g
  return escapeHtml(jsonText).replace(token, (match, key, str, num, bool, nul, punct) => {
    if (key) return `<span class="tok-key">${key.replace(/^(".*")\s*:$/, '$1')}</span>:`
    if (str) return `<span class="tok-str">${match}</span>`
    if (num) return `<span class="tok-num">${match}</span>`
    if (bool) return `<span class="tok-bool">${match}</span>`
    if (nul) return `<span class="tok-null">${match}</span>`
    if (punct) return `<span class="tok-punct">${match}</span>`
    return match
  })
}

/** XML 属性着色：拼接时每段文本只转义一次，避免把已转义内容再次转义 */
const highlightXmlAttrs = (attrsRaw) => {
  const attrRe = /([\w:.-]+)(\s*=\s*)("(?:[^"]*)"|'(?:[^']*)')/g
  let out = ''
  let last = 0
  let m
  while ((m = attrRe.exec(attrsRaw))) {
    out += escapeHtml(attrsRaw.slice(last, m.index))
    out += `<span class="tok-xml-attr">${escapeHtml(m[1])}</span>${escapeHtml(m[2])}<span class="tok-str">${escapeHtml(m[3])}</span>`
    last = attrRe.lastIndex
  }
  return out + escapeHtml(attrsRaw.slice(last))
}

/** XML 着色：在原始文本上按标签切分，标签名、属性名/值、声明与注释分别上色 */
const highlightXml = (xmlText) => {
  const text = String(xmlText || '')
  const tagRe = /<\?[\s\S]*?\?>|<!--[\s\S]*?-->|<\/?[^>]*>/g
  let out = ''
  let last = 0
  let m
  while ((m = tagRe.exec(text))) {
    out += escapeHtml(text.slice(last, m.index))
    const tag = m[0]
    if (tag.startsWith('<?')) {
      out += `<span class="tok-xml-decl">${escapeHtml(tag)}</span>`
    } else if (tag.startsWith('<!--')) {
      out += `<span class="tok-comment">${escapeHtml(tag)}</span>`
    } else {
      const tm = /^(<\/?)([\w:.-]+)([\s\S]*?)(\/?>)$/.exec(tag)
      if (!tm) {
        out += escapeHtml(tag)
      } else {
        out += `<span class="tok-xml-punct">${escapeHtml(tm[1])}</span>`
        out += `<span class="tok-xml-tag">${escapeHtml(tm[2])}</span>`
        out += highlightXmlAttrs(tm[3])
        out += `<span class="tok-xml-punct">${escapeHtml(tm[4])}</span>`
      }
    }
    last = tagRe.lastIndex
  }
  return out + escapeHtml(text.slice(last))
}

const highlighted = computed(() => {
  const text = String(props.text || '')
  if (props.lang === 'json') return highlightJson(text)
  if (props.lang === 'xml') return highlightXml(text)
  return escapeHtml(text)
})
</script>

<style scoped>
.audit-code-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  height: 300px;
  box-sizing: border-box;
  border: 1px solid var(--n-border-color);
  border-radius: var(--kc-modal-card-radius);
  corner-shape: squircle;
  overflow: hidden;
  background: var(--n-color-embedded);
}

.audit-code-panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 10px 0 12px;
  height: 34px;
  flex: none;
  border-bottom: 1px solid var(--n-border-color);
  background: color-mix(in srgb, var(--n-border-color) 10%, transparent);
}

.audit-code-panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  font-size: 12px;
  font-weight: 600;
}

.audit-code-lang {
  font-size: 11px;
  font-weight: 400;
  color: var(--n-text-color-3);
}

.audit-code-action {
  font-size: 12px;
}

.audit-code-empty {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: var(--n-text-color-3);
}

/* 只读代码视图：等宽字体 + 横向滚动，选中可 Ctrl+C；语法色取自 Naive 主题变量以适配深浅色 */
.audit-code-view {
  flex: 1;
  min-height: 0;
  margin: 0;
  padding: 10px 12px;
  overflow: auto;
  font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
  font-size: 12px;
  line-height: 1.6;
  white-space: pre;
  color: var(--n-text-color);
}

.audit-code-text :deep(.tok-key) { color: var(--n-text-color); font-weight: 600; }
.audit-code-text :deep(.tok-str) { color: color-mix(in srgb, var(--info-color) 70%, var(--n-text-color) 30%); }
.audit-code-text :deep(.tok-num) { color: color-mix(in srgb, var(--primary-color) 70%, var(--n-text-color) 30%); }
.audit-code-text :deep(.tok-bool),
.audit-code-text :deep(.tok-xml-decl) { color: color-mix(in srgb, var(--warning-color) 80%, var(--n-text-color) 20%); }
.audit-code-text :deep(.tok-null),
.audit-code-text :deep(.tok-comment) { color: var(--n-text-color-3); font-style: italic; }
.audit-code-text :deep(.tok-punct),
.audit-code-text :deep(.tok-xml-punct) { color: var(--n-text-color-3); }
.audit-code-text :deep(.tok-xml-tag) { color: color-mix(in srgb, var(--success-color) 70%, var(--n-text-color) 30%); }
.audit-code-text :deep(.tok-xml-attr) { color: color-mix(in srgb, var(--info-color) 70%, var(--n-text-color) 30%); }
</style>
