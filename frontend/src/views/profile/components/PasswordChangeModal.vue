<script setup>
import { reactive, ref, watch } from 'vue'
import { NButton, NForm, NFormItem, NInput, NModal, NSpace } from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import api from '@/api'
import { useUserStore } from '@/store'

const props = defineProps({
  show: {
    type: Boolean,
    default: false,
  },
})
const emit = defineEmits(['update:show'])

const userStore = useUserStore()

const formRef = ref(null)
const saving = ref(false)
const form = reactive({
  old_password: '',
  new_password: '',
  confirm_password: '',
})

function validateNewPassword(rule, value) {
  // 与后端 UpdatePassword 复杂度同口径：8-20位且同时包含字母和数字
  if (!value) return true
  if (value.length < 8 || value.length > 20) return new Error('新密码长度需为8-20位')
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return new Error('新密码必须同时包含字母和数字')
  if (value === form.old_password) return new Error('新密码不能与原密码相同')
  return true
}

function validateConfirm(rule, value) {
  if (!value) return true
  if (value !== form.new_password) return new Error('两次输入的密码不一致')
  return true
}

const rules = {
  old_password: [{ required: true, message: '请输入当前使用的密码', trigger: ['input', 'blur'] }],
  new_password: [
    { required: true, message: '请输入新密码', trigger: ['input', 'blur'] },
    { validator: validateNewPassword, trigger: ['input', 'blur'] },
  ],
  confirm_password: [
    { required: true, message: '请再次输入新密码以确认', trigger: ['input', 'blur'] },
    { validator: validateConfirm, trigger: ['input', 'blur'] },
  ],
}

// 密码要求提示（与前端校验、后端 schema 保持同一口径）
const passwordTips = [
  '长度为 8-20 个字符',
  '必须包含字母和数字',
  '不能与原密码相同',
]

async function handleSave() {
  try {
    saving.value = true
    await formRef.value?.validate()
    await api.updatePassword({
      old_password: form.old_password,
      new_password: form.new_password,
    })
    emit('update:show', false)
    window.$message?.success?.('密码已更新，请使用新密码重新登录')
    // 后端已吊销全部 Token，主动退出引导重新登录，避免后续请求被动触发 401
    setTimeout(() => userStore.logout(), 800)
  } catch (e) {
    // 表单校验失败（e.errors）与后端错误（拦截器已提示）均不重复提示
  } finally {
    saving.value = false
  }
}

// 弹窗关闭后清空表单，避免残留敏感输入
watch(
  () => props.show,
  (v) => {
    if (v) return
    form.old_password = ''
    form.new_password = ''
    form.confirm_password = ''
  }
)
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="password-modal"
    style="width: 520px; max-width: calc(100vw - 32px)"
    title="修改密码"
    @update:show="(v) => emit('update:show', v)"
  >
    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" class="password-form">
      <NFormItem label="原密码" path="old_password">
        <NInput
          v-model:value="form.old_password"
          type="password"
          show-password-on="mousedown"
          maxlength="32"
          placeholder="请输入当前使用的密码"
        />
      </NFormItem>
      <NFormItem label="新密码" path="new_password">
        <NInput
          v-model:value="form.new_password"
          type="password"
          show-password-on="mousedown"
          maxlength="20"
          placeholder="请输入新密码（8-20 位，包含字母和数字）"
        />
      </NFormItem>
      <NFormItem label="确认新密码" path="confirm_password">
        <NInput
          v-model:value="form.confirm_password"
          type="password"
          show-password-on="mousedown"
          maxlength="20"
          placeholder="请再次输入新密码以确认"
        />
      </NFormItem>
    </NForm>

    <div class="password-tips">
      <div class="tips-title">
        <TheIcon icon="material-symbols:info-outline" :size="15" />
        密码要求
      </div>
      <ul class="tips-list">
        <li v-for="tip in passwordTips" :key="tip">
          <TheIcon icon="material-symbols:check-circle-outline" :size="13" />
          {{ tip }}
        </li>
      </ul>
    </div>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="handleSave">
          <template #icon>
            <TheIcon icon="material-symbols:check-circle-outline" :size="15" />
          </template>
          确认修改
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
/* 圆角对齐环境配置模态框：模态 26px squircle、内卡 16px squircle */
:global(.password-modal.n-card) {
  border-radius: 26px;
  corner-shape: squircle;
  overflow: hidden;
}

.password-form :deep(.n-form-item) {
  margin-bottom: 12px;
}

.password-tips {
  margin-top: 4px;
  padding: 14px 18px;
  border-radius: 16px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--n-border-color) 18%, transparent);
}

.tips-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--primary-color, #f4511e);
}

.tips-list {
  margin: 10px 0 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.tips-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  opacity: 0.65;
}

html.dark .password-tips {
  background: rgba(255, 255, 255, 0.06);
}
</style>
