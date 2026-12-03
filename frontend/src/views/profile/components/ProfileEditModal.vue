<script setup>
import { reactive, ref, watch } from 'vue'
import { NButton, NForm, NFormItem, NInput, NModal, NSpace, NUpload } from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import api from '@/api'
import { useUserStore } from '@/store'

const props = defineProps({
  show: {
    type: Boolean,
    default: false,
  },
})
const emit = defineEmits(['update:show', 'saved'])

const userStore = useUserStore()

const formRef = ref(null)
const saving = ref(false)
const uploading = ref(false)
const form = reactive({
  alias: '',
  email: '',
  phone: '',
})

const rules = {
  alias: [{ required: true, message: '请输入真实姓名', trigger: ['input', 'blur'] }],
  email: [
    {
      validator: (rule, value) => {
        // 邮箱非必填：留空按未填写放行，填写时必须为合法邮箱
        if (!value) return true
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? true : new Error('邮箱格式不正确')
      },
      trigger: ['blur'],
    },
  ],
}

// 头像上传约束与后端 /user/upload_avatar 保持一致
const AVATAR_MAX_SIZE = 2 * 1024 * 1024
const AVATAR_TYPES = ['image/png', 'image/jpeg', 'image/gif']

/**
 * 头像即传即生效：上传接口落库并返回新路径后同步 userStore，顶部导航头像一并刷新；
 * 弹窗「取消」只放弃文本字段修改，不回滚已上传头像。
 */
async function handleAvatarUpload({ file, onFinish, onError }) {
  const rawFile = file.file
  if (!AVATAR_TYPES.includes(rawFile.type)) {
    window.$message?.error?.('头像仅支持PNG/JPG/GIF格式')
    onError()
    return
  }
  if (rawFile.size > AVATAR_MAX_SIZE) {
    window.$message?.error?.('头像文件不能超过2MB')
    onError()
    return
  }
  try {
    uploading.value = true
    const formData = new FormData()
    formData.append('file', rawFile)
    const res = await api.uploadAvatar(formData)
    userStore.setUserInfo({ avatar: res?.data?.avatar })
    window.$message?.success?.('头像已更新')
    onFinish()
  } catch (e) {
    // 失败提示由请求拦截器统一处理
    onError()
  } finally {
    uploading.value = false
  }
}

async function handleSave() {
  try {
    saving.value = true
    await formRef.value?.validate()
    const res = await api.selfUpdateUser({
      alias: form.alias,
      email: form.email,
      phone: form.phone,
    })
    userStore.setUserInfo({ alias: form.alias, email: form.email, phone: form.phone })
    window.$message?.success?.(res?.message || '保存成功')
    emit('saved')
    emit('update:show', false)
  } catch (e) {
    // 表单校验失败（e.errors）与后端错误（拦截器已提示）均不重复提示
  } finally {
    saving.value = false
  }
}

// 每次打开弹窗回填当前资料，避免沿用上次编辑残留
watch(
  () => props.show,
  (v) => {
    if (!v) return
    form.alias = userStore.alias || ''
    form.email = userStore.email || ''
    form.phone = userStore.phone || ''
  },
  { immediate: true }
)
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    class="profile-modal"
    style="width: 520px; max-width: calc(100vw - 32px)"
    title="编辑个人资料"
    @update:show="(v) => emit('update:show', v)"
  >
    <!-- 头像区：即传即生效，落库后同步全局 userStore -->
    <div class="avatar-section">
      <div class="avatar-preview">
        <img :src="userStore.avatar" alt="个人头像" />
      </div>
      <div class="avatar-meta">
        <div class="avatar-title">个人头像</div>
        <div class="avatar-desc">支持 PNG / JPG / GIF 格式，文件不超过 2MB，建议 200x200 像素</div>
        <NUpload
          accept=".png,.jpg,.jpeg,.gif"
          :show-file-list="false"
          :custom-request="handleAvatarUpload"
        >
          <NButton size="small" secondary :loading="uploading">
            <template #icon>
              <TheIcon icon="material-symbols:upload" :size="14" />
            </template>
            选择图片
          </NButton>
        </NUpload>
      </div>
    </div>

    <NForm ref="formRef" :model="form" :rules="rules" label-placement="top" class="profile-form">
      <NFormItem label="真实姓名" path="alias">
        <NInput v-model:value="form.alias" maxlength="32" show-count placeholder="请输入真实姓名" />
      </NFormItem>
      <NFormItem label="邮箱地址" path="email">
        <NInput v-model:value="form.email" maxlength="64" placeholder="请输入邮箱地址" />
      </NFormItem>
      <NFormItem label="手机号" path="phone">
        <NInput v-model:value="form.phone" maxlength="20" show-count placeholder="请输入手机号（可选）" />
      </NFormItem>
      <NFormItem label="用户名">
        <NInput :value="userStore.username" disabled placeholder="用户名不可修改" />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('update:show', false)">取消</NButton>
        <NButton type="primary" :loading="saving" @click="handleSave">
          <template #icon>
            <TheIcon icon="material-symbols:check-circle-outline" :size="15" />
          </template>
          保存修改
        </NButton>
      </NSpace>
    </template>
  </NModal>
</template>

<style scoped>
/* 圆角对齐环境配置模态框：模态 26px squircle、内卡 16px squircle */
:global(.profile-modal.n-card) {
  border-radius: 26px;
  corner-shape: squircle;
  overflow: hidden;
}

.avatar-section {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 18px 20px;
  border-radius: 16px;
  corner-shape: squircle;
  background: color-mix(in srgb, var(--n-border-color) 18%, transparent);
}

.avatar-preview {
  width: 84px;
  height: 84px;
  flex: none;
  border-radius: 50%;
  border: 2px dashed color-mix(in srgb, var(--primary-color, #f4511e) 45%, var(--n-border-color));
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: var(--primary-color, #f4511e);
  background: color-mix(in srgb, var(--primary-color, #f4511e) 8%, transparent);
}

.avatar-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}

.avatar-title {
  font-size: 14px;
  font-weight: 600;
}

.avatar-desc {
  font-size: 12px;
  opacity: 0.55;
}

.profile-form {
  margin-top: 16px;
}

.profile-form :deep(.n-form-item) {
  margin-bottom: 12px;
}

html.dark .avatar-section {
  background: rgba(255, 255, 255, 0.06);
}
</style>
