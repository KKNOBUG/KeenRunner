<template>
  <span
      v-if="method"
      class="step-method-text"
      :class="`tone-${tone}`"
      :title="`请求方式：${method}`"
  >
    {{ method }}
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { HTTP_METHOD_TONES } from '@/utils/common/httpMethodColors'

defineOptions({ name: 'StepMethodText' })

const props = defineProps({
  /** 步骤树节点（mapBackendStep 后的前端节点） */
  step: { type: Object, required: true },
})

const method = computed(() => {
  if (props.step?.type !== 'http') return ''
  const raw = props.step.config?.method || props.step.original?.request_method || ''
  return String(raw).trim().toUpperCase() || 'GET'
})

const tone = computed(() => HTTP_METHOD_TONES[method.value] || 'unknown')
</script>

<style scoped>
/* 只取语义色文字，不加边框与底色，避免在窄步骤树里额外占宽 */
.step-method-text {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  font-size: var(--kc-fs-2xs);
  font-weight: var(--kc-fw-semibold);
  line-height: 1;
  letter-spacing: 0.3px;
}

.step-method-text.tone-success {
  color: var(--autotest-tone-success);
}

.step-method-text.tone-warning {
  color: var(--autotest-tone-warning);
}

.step-method-text.tone-danger {
  color: var(--autotest-tone-danger);
}

.step-method-text.tone-info {
  color: var(--autotest-tone-info);
}

.step-method-text.tone-unknown {
  color: var(--autotest-tone-unknown);
}
</style>
