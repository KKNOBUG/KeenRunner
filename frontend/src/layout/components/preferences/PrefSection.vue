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
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 柔和阴影替代描边：卡片在浅色/深色底上都能自然融入，避免一圈生硬灰线 */
.pref-section {
  padding: var(--kc-space-3);
  border-radius: var(--kc-radius-lg);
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
  margin-bottom: var(--kc-space-3);
}

.pref-section__title {
  margin: 0;
  font-size: var(--kc-fs-sm);
  font-weight: 600;
  line-height: 1.5;
  color: var(--n-text-color);
}

.pref-section__desc {
  margin: var(--kc-space-1) 0 0;
  font-size: var(--kc-fs-2xs);
  line-height: 1.7;
  color: var(--n-text-color-3);
  text-wrap: pretty;
}

.pref-section__body {
  min-width: 0;
}
</style>
