<template>
  <TableSkeleton
      v-if="showSkeleton"
      :columns="tableColumns"
      :row-count="skeletonRows"
      :scroll-x="scrollX"
  />
  <n-data-table
      v-else
      :loading="loading"
      :columns="tableColumns"
      :data="data"
      :scroll-x="scrollX"
      v-bind="$attrs"
  >
    <template v-for="(_, name) in $slots" #[name]="slotProps">
      <slot :name="name" v-bind="slotProps || {}" />
    </template>
  </n-data-table>
</template>

<script setup>
import { computed } from 'vue'
import TableSkeleton from '@/components/table/TableSkeleton.vue'
import { withResizableColumns } from '@/utils/common/tableResizable'

/**
 * 直接使用 n-data-table 的列表页共用的骨架屏外壳：
 * 首屏/空数据加载时用同构骨架，已有数据时保留原生表格与 loading 遮罩。
 * 其余属性（pagination/remote/row-key/事件/插槽）通过 attrs 原样透传。
 */
defineOptions({ name: 'SkeletonDataTable', inheritAttrs: false })

const props = defineProps({
  loading: { type: Boolean, default: false },
  data: { type: Array, default: () => [] },
  columns: { type: Array, required: true },
  scrollX: { type: Number, default: 450 },
  skeletonRows: { type: Number, default: 8 },
})

const showSkeleton = computed(
  () => props.loading && props.data.length === 0,
)

/** 与 CrudTable 同口径：字段列可拖拽，序号/操作列保持固定 */
const tableColumns = computed(() => withResizableColumns(props.columns))
</script>
