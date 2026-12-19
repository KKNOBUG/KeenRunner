<template>
  <div class="report-skeleton" aria-busy="true" aria-label="压测报告加载中">
    <!-- 概要：与真实 descriptions 同构的三列键值占位 -->
    <section class="rs-card">
      <div class="rs-desc-grid">
        <div v-for="index in 15" :key="`desc-${index}`" class="rs-desc-item">
          <n-skeleton height="10px" width="42%" />
          <n-skeleton height="10px" :width="valueWidth(index)" />
        </div>
      </div>
    </section>

    <!-- 全局指标卡 -->
    <div class="rs-stat-grid">
      <div v-for="index in 4" :key="`stat-${index}`" class="rs-stat-card">
        <n-skeleton height="10px" width="46%" />
        <n-skeleton height="24px" width="62%" />
      </div>
    </div>

    <!-- 指标曲线 -->
    <section class="rs-card">
      <n-skeleton height="320px" />
    </section>

    <!-- 判定与接口维度表 -->
    <section v-if="targetColumns.length" class="rs-card">
      <n-skeleton height="12px" width="96px" style="margin-bottom: var(--kc-space-3)" />
      <TableSkeleton :columns="targetColumns" :row-count="3" :scroll-x="900" />
    </section>
    <section v-if="apiColumns.length" class="rs-card">
      <n-skeleton height="12px" width="96px" style="margin-bottom: var(--kc-space-3)" />
      <TableSkeleton :columns="apiColumns" :row-count="5" :scroll-x="1060" />
    </section>
  </div>
</template>

<script setup>
import TableSkeleton from '@/components/table/TableSkeleton.vue'

defineOptions({ name: 'ReportDetailSkeleton' })

defineProps({
  /** 真实表格列定义，保证骨架列数与列宽一致 */
  targetColumns: { type: Array, default: () => [] },
  apiColumns: { type: Array, default: () => [] },
})

function valueWidth(index) {
  const widths = ['58%', '72%', '46%', '64%', '52%']
  return widths[(index - 1) % widths.length]
}
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.report-skeleton {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-4);
}

.rs-card {
  padding: var(--kc-space-3);
  border-radius: var(--kc-radius-sm);
  background: var(--n-color);
  box-shadow:
    0 1px 2px color-mix(in srgb, var(--n-text-color) 5%, transparent),
    0 12px 30px -26px color-mix(in srgb, var(--n-text-color) 40%, transparent);
}

.rs-desc-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--kc-space-3) var(--kc-space-5);
}

.rs-desc-item {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  min-width: 0;
  min-height: 18px;
}

.rs-stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--kc-space-2);
}

.rs-stat-card {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-2);
  padding: var(--kc-space-3);
  border-radius: var(--kc-radius-sm);
  background: var(--n-color);
  box-shadow:
    0 1px 2px color-mix(in srgb, var(--n-text-color) 5%, transparent),
    0 12px 30px -26px color-mix(in srgb, var(--n-text-color) 40%, transparent);
}

@media (max-width: 900px) {
  .rs-desc-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .rs-stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
