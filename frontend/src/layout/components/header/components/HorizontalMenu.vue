<template>
  <div class="horizontal-nav">
    <router-link class="horizontal-brand" to="/" title="返回工作台">
      <icon-custom-logo-new class="horizontal-brand__icon" />
      <span class="horizontal-brand__title">{{ title }}</span>
    </router-link>
    <n-menu
        class="horizontal-menu"
        mode="horizontal"
        responsive
        :options="menuOptions"
        :value="activeKey"
        @update:value="handleMenuSelect"
    />
  </div>
</template>

<script setup>
import { useMenuOptions } from '../../sidebar/useMenuOptions'

defineOptions({ name: 'HorizontalMenu' })

const title = import.meta.env.VITE_TITLE || 'Keen Runner'
const { menuOptions, activeKey, handleMenuSelect } = useMenuOptions()
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.horizontal-nav {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
  flex: 1;
  min-width: 0;
  height: 100%;
}

.horizontal-brand {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-2);
  flex-shrink: 0;
  margin-right: var(--kc-space-2);
  min-width: 0;
}

.horizontal-brand__icon {
  flex-shrink: 0;
  font-size: var(--kc-fs-2xl);
  color: var(--primary-color);
}

.horizontal-brand__title {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--kc-fs-lg);
  font-weight: 700;
  line-height: 1.2;
  color: var(--primary-color);
}

.horizontal-menu {
  flex: 1;
  min-width: 0;
  --n-item-height: 40px;
}

@media (max-width: 900px) {
  .horizontal-brand__title {
    display: none;
  }
}
</style>
