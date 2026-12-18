<template>
  <section class="pref-section">
    <header class="pref-section__head">
      <h3 class="pref-section__title">{{ title }}</h3>
      <p v-if="desc" class="pref-section__desc">{{ desc }}</p>
    </header>
    <div class="pref-section__body">
      <slot />
    </div>
  </section>
</template>

<script setup>
defineOptions({ name: 'PrefSection' })

defineProps({
  title: { type: String, required: true },
  desc: { type: String, default: '' },
})
</script>

<style scoped>
/* 柔和阴影替代描边：卡片在浅色/深色底上都能自然融入，避免一圈生硬灰线 */
.pref-section {
  padding: 14px;
  border-radius: 14px;
  background: var(--n-color);
  box-shadow:
    0 1px 2px color-mix(in srgb, var(--n-text-color) 6%, transparent),
    0 12px 32px -26px color-mix(in srgb, var(--n-text-color) 45%, transparent);
}

html.dark .pref-section {
  /* 深色下用“越靠前越亮”的表面层级，阴影几乎不可见 */
  background: var(--n-color-embedded);
  box-shadow: 0 1px 0 color-mix(in srgb, #ffffff 4%, transparent);
}

.pref-section__head {
  margin-bottom: 12px;
}

.pref-section__title {
  margin: 0;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--n-text-color);
}

.pref-section__desc {
  margin: 4px 0 0;
  font-size: 11px;
  line-height: 1.7;
  color: var(--n-text-color-3);
  text-wrap: pretty;
}

.pref-section__body {
  min-width: 0;
}
</style>
