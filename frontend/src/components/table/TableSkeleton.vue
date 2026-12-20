<template>
  <div class="table-skeleton-scroll overlay-scroll">
    <div
        class="table-skeleton"
        :style="{ minWidth: `${scrollX}px` }"
        aria-busy="true"
        aria-label="列表加载中"
    >
      <div class="table-skeleton__head" :style="{ gridTemplateColumns }">
        <span
            v-for="(column, index) in skeletonColumns"
            :key="`head-${index}`"
            class="table-skeleton__cell"
        >
          <i class="skeleton-block" :style="{ width: headerWidth(column, index) }" />
        </span>
      </div>
      <div
          v-for="row in rowCount"
          :key="`row-${row}`"
          class="table-skeleton__row"
          :style="{ gridTemplateColumns }"
      >
        <span
            v-for="(column, index) in skeletonColumns"
            :key="`cell-${row}-${index}`"
            class="table-skeleton__cell"
        >
          <i class="skeleton-block" :style="{ width: cellWidth(column, row, index) }" />
        </span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

defineOptions({ name: 'TableSkeleton' })

const props = defineProps({
  /** 与真实表格同一份列定义，保证骨架的列宽/列数与加载后的内容一致 */
  columns: { type: Array, required: true },
  rowCount: { type: Number, default: 8 },
  scrollX: { type: Number, default: 450 },
})

const BODY_WIDTHS = ['72%', '46%', '60%', '38%', '66%', '42%', '54%']

const skeletonColumns = computed(() =>
    props.columns.filter((column) => column.type !== 'selection' && column.type !== 'expand'),
)

const gridTemplateColumns = computed(() => {
  const tracks = skeletonColumns.value.map((column, index) => {
    if (typeof column.width === 'number' && column.width > 0) return `${column.width}px`
    // 未声明宽度的列按位置给出不同权重，避免所有列等宽、骨架显得过于机械
    return `minmax(0, ${index % 3 === 0 ? 1.4 : 1}fr)`
  })
  return tracks.length ? tracks.join(' ') : 'minmax(0, 1fr)'
})

function headerWidth(column) {
  return column.width && column.width <= 64 ? '58%' : '46%'
}

function cellWidth(column, row, index) {
  // 窄列（勾选、序号）用短块；其余列按行列偏移取不同宽度，模拟真实文本长度差异
  if (column.width && column.width <= 64) return '42%'
  return BODY_WIDTHS[(row + index) % BODY_WIDTHS.length]
}
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.table-skeleton-scroll {
  overflow-x: auto;
  border-radius: var(--kc-radius-sm);
}

.table-skeleton {
  --skeleton-base: color-mix(in srgb, var(--n-text-color) 7%, transparent);
  --skeleton-shine: color-mix(in srgb, var(--n-color) 80%, transparent);
  overflow: hidden;
  border-radius: var(--kc-radius-sm);
  background: var(--n-color);
  /* 与报告详情骨架、页面卡片一致：描边分层，不投影 */
  border: 1px solid var(--kc-border);
  box-shadow: none;
}

html.dark .table-skeleton {
  /* 深色下用更亮的扫光，避免高光比底色还暗 */
  --skeleton-base: color-mix(in srgb, var(--n-text-color) 6%, transparent);
  --skeleton-shine: color-mix(in srgb, var(--n-text-color) 13%, transparent);
  box-shadow: 0 1px 0 color-mix(in srgb, #ffffff 4%, transparent);
}

.table-skeleton__head,
.table-skeleton__row {
  display: grid;
  align-items: center;
  gap: var(--kc-space-4);
  padding: 0 var(--kc-space-4);
}

.table-skeleton__head {
  height: 44px;
  background: color-mix(in srgb, var(--n-text-color) 3%, var(--n-color));
}

.table-skeleton__row {
  height: 46px;
  box-shadow: inset 0 -1px 0 color-mix(in srgb, var(--n-text-color) 5%, transparent);
}

.table-skeleton__cell {
  display: flex;
  align-items: center;
  min-width: 0;
}

.skeleton-block {
  display: block;
  height: 12px;
  border-radius: var(--kc-radius-xs);
  background-color: var(--skeleton-base);
  background-image: linear-gradient(
      90deg,
      transparent 0%,
      var(--skeleton-shine) 45%,
      transparent 90%
  );
  background-size: 320% 100%;
  animation: table-skeleton-shimmer 1.5s ease-in-out infinite;
}

.table-skeleton__head .skeleton-block {
  height: 10px;
}

/* 减少动效时保留静态占位，停止扫光 */
html.reduce-motion .skeleton-block {
  animation: none;
}

@keyframes table-skeleton-shimmer {
  from {
    background-position: 100% 0;
  }
  to {
    background-position: -120% 0;
  }
}
</style>
