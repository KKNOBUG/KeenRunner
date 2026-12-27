<template>
  <section class="tool-catalog">
    <header class="catalog-header">
      <h2>数据处理</h2>
    </header>
    <div class="catalog-grid">
      <button
        v-for="tool in tools"
        :key="tool.id"
        type="button"
        class="tool-card kc-card kc-card--subtle kc-card--hover"
        @click="emit('select', tool.id)"
      >
        <span class="tool-content">
          <span class="tool-title">
            <span class="tool-icon" :class="`tool-icon--${tool.tone}`">
              <TheIcon :icon="tool.icon" :size="20" />
            </span>
            <strong>{{ tool.title }}</strong>
          </span>
          <span class="tool-description">{{ tool.description }}</span>
        </span>
        <TheIcon icon="material-symbols:chevron-right" :size="16" class="tool-arrow" />
      </button>
    </div>
  </section>
</template>

<script setup>
import TheIcon from '@/components/icon/TheIcon.vue'

defineOptions({ name: 'ToolCatalog' })
defineProps({
  tools: {
    type: Array,
    required: true,
  },
})

const emit = defineEmits(['select'])
</script>

<style lang="scss" scoped>
.tool-catalog {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-5);
}

.catalog-header h2 {
  margin: 0;
  color: var(--kc-text-1);
  font-size: var(--kc-fs-xl);
  font-weight: var(--kc-fw-semibold);
}

.catalog-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--kc-space-3);
}

.tool-card {
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: var(--kc-space-3);
  min-width: 0;
  padding: var(--kc-space-4);
  color: var(--kc-text-1);
  font-family: inherit;
  font-size: var(--kc-fs-sm);
  text-align: left;
}

.tool-card:focus-visible {
  border-color: color-mix(in srgb, var(--primary-color) 45%, var(--kc-border));
  outline: none;
}

.tool-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border: 1px solid currentColor;
  border-radius: var(--kc-radius-sm);
}

.tool-icon--info {
  color: var(--autotest-tone-info);
  background: color-mix(in srgb, var(--autotest-tone-info) 12%, transparent);
}

.tool-icon--success {
  color: var(--autotest-tone-success);
  background: color-mix(in srgb, var(--autotest-tone-success) 12%, transparent);
}

.tool-icon--warning {
  color: var(--autotest-tone-warning);
  background: color-mix(in srgb, var(--autotest-tone-warning) 12%, transparent);
}

.tool-icon--error {
  color: var(--autotest-tone-error);
  background: color-mix(in srgb, var(--autotest-tone-error) 12%, transparent);
}

.tool-icon--danger {
  color: var(--autotest-tone-danger);
  background: color-mix(in srgb, var(--autotest-tone-danger) 12%, transparent);
}

.tool-icon--unknown {
  color: var(--autotest-tone-unknown);
  background: color-mix(in srgb, var(--autotest-tone-unknown) 12%, transparent);
}

.tool-content {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: var(--kc-space-2);
  min-width: 0;
  padding-right: var(--kc-space-4);
}

.tool-title {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  min-width: 0;
}

.tool-content strong {
  font-size: var(--kc-fs-md);
  font-weight: var(--kc-fw-semibold);
}

.tool-description {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
  line-height: 1.6;
}

.tool-arrow {
  position: absolute;
  top: 50%;
  right: var(--kc-space-4);
  color: var(--kc-text-3);
  transform: translateY(-50%);
}

@media (max-width: 666px) {
  .catalog-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
