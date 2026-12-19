<template>
  <div flex items-center>
    <label
        v-if="!isNullOrWhitespace(label)"
        class="query-bar-item__label"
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

/** 查询控件统一宽度：全站 220px（与令牌 --kc-query-field-w 一致） */
const DEFAULT_FIELD_WIDTH = 220

const props = defineProps({
  label: {
    type: String,
    default: '',
  },
  /**
   * 标签宽度：统一 90px。
   * 80px 放不下 5 个字的标签（如「开发负责人：」），会导致同一查询条里
   * 有些行标签偏窄、控件起始位置不齐。页面不要再单独传 label-width。
   */
  labelWidth: {
    type: Number,
    default: 90,
  },
  /** 控件宽度（px）：不传时用默认 220；个别特殊控件可显式覆盖 */
  contentWidth: {
    type: Number,
    default: undefined,
  },
})

/** 宽度优先级：显式 contentWidth > 默认 220 */
const fieldWidth = computed(() => props.contentWidth ?? DEFAULT_FIELD_WIDTH)
</script>

<style>
/*
 * 注意：本组件的样式块是「非 scoped」的（没有 data-v 属性），
 * 所以这里**不能写 :deep()**——:deep 只在 scoped 样式里被编译，写在普通 style 里是无效选择器，
 * 整条规则会被浏览器丢弃（历史上查询控件的宽度/字号覆盖就是这样悄悄失效的）。
 * 统一用普通后代选择器。
 */

/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */

/* 标签宽度由 QueryBarItem 的 labelWidth 决定（默认 90），这里只保底不参与收缩 */
.query-bar-item__label {
  flex-shrink: 0;
  font-size: var(--kc-fs-md);
}

/* 控件宽度由 QueryBarItem 统一给：默认 220px（--kc-query-field-w），日期范围 340px */
.query-bar-item__field {
  width: var(--kc-query-field-w);
  flex-shrink: 0;
}

/*
 * 控件铺满格宽：日期范围的 Naive 内部还有一层 .n-input，两层都要撑满，
 * 否则 field 是 340 而内部输入只有 200，右侧会空一大块并把后面的条件挤到下一行。
 */
.query-bar-item__field .n-input,
.query-bar-item__field .n-base-selection,
.query-bar-item__field .n-date-picker,
.query-bar-item__field .n-date-picker .n-input {
  width: 100%;
}

/* 与 label（14px）视觉对齐：略低于默认 medium（约 34px），接近 small */
.query-bar-item__field .n-input,
.query-bar-item__field .n-base-selection {
  --n-height: 28px;
  --n-font-size: var(--kc-fs-md);
}

/*
 * 日期范围要在和其它条件相同的 220px 里放下两个日期：
 * 隐藏日历/清除图标、收窄内边距与分隔符、字号降一档（12px），
 * 这样 "2026-12-20" 与 "2026-12-20 00:00" 都不会被截断。
 */
.query-bar-item__field .n-date-picker .n-input {
  --n-font-size: var(--kc-fs-xs);
}

.query-bar-item__field .n-date-picker .n-base-suffix,
.query-bar-item__field .n-date-picker .n-base-clear {
  display: none;
}

.query-bar-item__field .n-date-picker .n-input-wrapper {
  padding-left: 6px;
  padding-right: 0;
}

.query-bar-item__field .n-date-picker .n-input__separator {
  margin: 0 2px;
}
</style>
