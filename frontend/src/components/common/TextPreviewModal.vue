<!-- TextPreviewModal — 文本/JSON 只读查看弹框：monaco 只读展示 + 一键复制（任务列表排期明细、执行记录结果摘要共用） -->
<template>
  <NModal
      :show="show"
      preset="card"
      class="kc-modal-squircle"
      :title="title"
      :mask-closable="true"
      :close-on-esc="true"
      :style="modalStyle"
      :content-class="fillHeight ? 'text-preview-content-fill' : undefined"
      @update:show="(v) => emit('update:show', v)"
  >
    <MonacoEditor
        :value="content"
        :lang="lang"
        theme="vs"
        :read-only="true"
        :options="editorOptions"
        :style="fillHeight ? 'flex: 1; min-height: 0; height: 100%' : 'height: 48vh'"
    />
    <template #footer>
      <div class="text-preview-modal-footer">
        <NButton size="small" type="primary" @click="handleCopy">复制</NButton>
      </div>
    </template>
  </NModal>
</template>

<script setup>
import { computed } from 'vue'
import { NButton, NModal } from 'naive-ui'
import MonacoEditor from '@/components/monaco/index.vue'
import { copyTextToClipboard } from '@/utils'

const props = defineProps({
  show: { type: Boolean, default: false },
  title: { type: String, default: '' },
  /** 展示文本（调用方负责格式化，如 toPrettyJson） */
  content: { type: String, default: '' },
  /** monaco 语言标识：json | plaintext */
  lang: { type: String, default: 'json' },
  width: { type: String, default: 'min(720px, 92vw)' },
  /** 传入固定高度（如 800px）时弹窗按该高度显示，编辑区自动撑满剩余空间 */
  height: { type: String, default: '' },
  fillHeight: { type: Boolean, default: false },
})

const emit = defineEmits(['update:show'])

const modalStyle = computed(() => (props.height ? { width: props.width, height: props.height } : { width: props.width }))

// 只读查看：跟随 ReportDetailDrawer 详情展示的编辑器配置
const editorOptions = {
  automaticLayout: true,
  minimap: { enabled: false },
  scrollBeyondLastLine: false,
  wordWrap: 'on',
  formatOnPaste: true,
}

const handleCopy = () => copyTextToClipboard(props.content)
</script>

<style scoped>
.text-preview-modal-footer {
  display: flex;
  justify-content: flex-end;
}

/* 固定高度模式下内容区竖向弹性布局，让 Monaco 填满弹窗主体 */
:global(.text-preview-content-fill) {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
</style>
