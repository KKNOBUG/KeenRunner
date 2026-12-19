<!-- AuditCodePanel — 审计详情弹窗内的单个报文区块：Monaco 只读查看 + 复制 + 全屏查看 -->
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
    <div v-else class="audit-code-editor-wrap">
      <MonacoEditor
          :value="text"
          :lang="monacoLang"
          :read-only="true"
          :options="editorOptions"
      />
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { NButton, NSpace } from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import MonacoEditor from '@/components/monaco/index.vue'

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
/** Monaco 语言标识：纯文本使用内置 plaintext，其余沿用识别出的 json/xml */
const monacoLang = computed(() => (props.lang === 'json' || props.lang === 'xml' ? props.lang : 'plaintext'))

/** 只读查看配置与 HTTP/TCP 步骤页一致：主题由 Monaco 组件统一跟随明暗模式，这里只控制展示细节 */
const editorOptions = {
  readOnly: true,
  automaticLayout: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: 'on',
  folding: true,
  lineNumbers: 'on',
  renderLineHighlight: 'line',
  fontSize: 12,
  tabSize: 4,
}
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.audit-code-panel {
  display: flex;
  flex-direction: column;
  min-width: 0;
  /* 高度跟随详情窗口变量（在 auditlog/index.vue 的 ！！！！！ 标记处调整） */
  height: var(--audit-detail-panel-height, 300px);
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
  gap: var(--kc-space-2);
  padding: 0 var(--kc-space-2) 0 var(--kc-space-3);
  height: 34px;
  flex: none;
  border-bottom: 1px solid var(--n-border-color);
  background: color-mix(in srgb, var(--n-border-color) 10%, transparent);
}

.audit-code-panel-title {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  min-width: 0;
  font-size: var(--kc-fs-xs);
  font-weight: 600;
}

.audit-code-lang {
  font-size: var(--kc-fs-2xs);
  font-weight: 400;
  color: var(--n-text-color-3);
}

.audit-code-action {
  font-size: var(--kc-fs-xs);
}

.audit-code-empty {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  font-size: var(--kc-fs-xs);
  color: var(--n-text-color-3);
}

.audit-code-editor-wrap {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
</style>
