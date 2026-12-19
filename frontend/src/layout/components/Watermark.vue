<template>
  <div
      v-if="appStore.watermarkEnabled"
      class="app-watermark"
      aria-hidden="true"
      :style="watermarkStyle"
  />
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watchEffect } from 'vue'
import { useAppStore, useUserStore } from '@/store'

defineOptions({ name: 'AppWatermark' })

const appStore = useAppStore()
const userStore = useUserStore()
const appTitle = import.meta.env.VITE_TITLE || 'Keen Runner'

const backgroundImage = ref('')
const tileWidth = ref(260)
const tileHeight = ref(150)

const watermarkText = computed(() => {
  const custom = String(appStore.watermarkText || '').trim()
  if (custom) return custom
  const owner = String(userStore.username || '').trim()
  return [owner, appTitle].filter(Boolean).join(' · ')
})

const watermarkStyle = computed(() => ({
  backgroundImage: backgroundImage.value,
  backgroundSize: `${tileWidth.value}px ${tileHeight.value}px`,
}))

let canvas = null

/** 用离屏 canvas 生成平铺水印：随主题、文案和设备像素比重绘，避免大图性能开销 */
watchEffect(() => {
  if (!appStore.watermarkEnabled || typeof document === 'undefined') return
  const text = watermarkText.value
  if (!text) return

  if (!canvas) canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const dpr = Math.min(window.devicePixelRatio || 1, 2)
  // 字号由偏好控制（10~30），瓦片尺寸随字号自适应，避免大字号被裁切
  const fontSize = Math.min(30, Math.max(10, Number(appStore.watermarkFontSize) || 12))
  const fontFamily = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.font = `500 ${fontSize}px ${fontFamily}`
  const textWidth = ctx.measureText(text).width
  const width = Math.max(200, Math.ceil(textWidth * 1.15) + fontSize * 4)
  const height = Math.max(110, Math.round(fontSize * 8.5))

  canvas.width = Math.ceil(width * dpr)
  canvas.height = Math.ceil(height * dpr)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.scale(dpr, dpr)
  ctx.translate(width / 2, height / 2)
  ctx.rotate(-Math.PI / 9)
  ctx.font = `500 ${fontSize}px ${fontFamily}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = appStore.isDark ? 'rgba(255, 255, 255, 0.075)' : 'rgba(15, 23, 42, 0.05)'
  ctx.fillText(text, 0, 0)

  tileWidth.value = width
  tileHeight.value = height
  backgroundImage.value = `url(${canvas.toDataURL('image/png')})`
})

onBeforeUnmount(() => {
  canvas = null
})
</script>

<style scoped>
/* 覆盖内容区但不拦截交互：抽屉/弹窗的遮罩在更高层级，不受影响 */
.app-watermark {
  position: absolute;
  inset: 0;
  z-index: var(--kc-z-base);
  pointer-events: none;
  background-repeat: repeat;
}
</style>
