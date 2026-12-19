<template>
  <div flex items-center>
    <label
        v-if="!isNullOrWhitespace(label)"
        w-80
        flex-shrink-0
        text-14
        :style="{ width: labelWidth + 'px' }"
    >
      {{ label }}
    </label>
    <div
        class="query-bar-item__field"
        :style="{ '--kc-query-field-w': `${fieldWidth}px` }">
      <slot />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { isNullOrWhitespace } from '@/utils'

/** 日期范围等宽控件固定 340px；更宽的（如带秒的时间范围）用 :content-width 覆盖 */
const WIDE_FIELD_WIDTH = 340
const DEFAULT_FIELD_WIDTH = 220

const props = defineProps({
  label: {
    type: String,
    default: '',
  },
  labelWidth: {
    type: Number,
    default: 80,
  },
  /** 控件宽度（px）：不传时按 wide 推导（默认 220 / wide 340）；显式传则优先 */
  contentWidth: {
    type: Number,
    default: undefined,
  },
  /** 日期范围等需要更宽控件时置 true，使用 --kc-query-field-w-wide（300px） */
  wide: {
    type: Boolean,
    default: false,
  },
})

/** 宽度优先级：显式 contentWidth > wide（340）> 默认（220） */
const fieldWidth = computed(() => props.contentWidth ?? (props.wide ? WIDE_FIELD_WIDTH : DEFAULT_FIELD_WIDTH))
</script>

<style>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 与 label（14px）视觉对齐：略低于默认 medium（约 34px），接近 small */
/*
 * 控件宽度由 QueryBarItem 统一给：默认 200px（令牌 --kc-query-field-w）。
 * 页面不要再给查询控件写 width，否则同一条查询条里输入框与下拉框会一宽一窄。
 */
.query-bar-item__field {
  width: var(--kc-query-field-w);
  flex-shrink: 0;
}

/* 控件本身铺满这个宽度，避免 Naive 默认宽度把格子里留出空白 */
.query-bar-item__field :deep(.n-input),
.query-bar-item__field :deep(.n-base-selection),
.query-bar-item__field :deep(.n-date-picker) {
  width: 100%;
}

.query-bar-item__field :deep(.n-input) {
  --n-height: 14px;
  --n-font-size: var(--kc-fs-md);
}

.query-bar-item__field :deep(.n-base-selection) {
  --n-height: 14px;
  --n-font-size: var(--kc-fs-md);
}
</style>
