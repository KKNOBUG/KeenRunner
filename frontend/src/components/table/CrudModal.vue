<template>
  <n-modal
    v-model:show="show"
    class="kc-modal-squircle kc-modal--form"
    :style="{ width }"
    preset="card"
    :title="title"
    size="huge"
    :bordered="false"
    :mask-closable="maskClosable && !loading"
    :close-on-esc="!loading"
  >
    <slot />
    <template v-if="showFooter" #footer>
      <footer flex justify-end>
        <slot name="footer">
          <n-button :disabled="loading" @click="show = false">{{ t('common.buttons.cancel') }}</n-button>
          <n-button :loading="loading" :disabled="loading" ml-20 type="primary" @click="emit('save')">{{ t('common.buttons.save') }}</n-button>
        </slot>
      </footer>
    </template>
  </n-modal>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps({
  width: {
    type: String,
    default: '600px',
  },
  title: {
    type: String,
    default: '',
  },
  showFooter: {
    type: Boolean,
    default: true,
  },
  visible: {
    type: Boolean,
    required: true,
  },
  loading: {
    type: Boolean,
    default: false,
  },
  /** 点击遮罩空白是否关闭弹窗；默认 true 与既有页面一致，需要防误关的页面显式传 false */
  maskClosable: {
    type: Boolean,
    default: true,
  },
})

const emit = defineEmits(['update:visible', 'save'])
const show = computed({
  get() {
    return props.visible
  },
  set(v) {
    emit('update:visible', v)
  },
})
</script>
