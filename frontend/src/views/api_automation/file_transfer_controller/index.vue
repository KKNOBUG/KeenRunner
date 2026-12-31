<template>
  <n-card :bordered="false" class="step-editor-card">
    <template #header>
      <div class="file-transfer-title-row">
        <div class="panel-title">文件传输</div>
        <n-tooltip trigger="hover">
          <template #trigger>
            <n-button size="tiny" text type="primary" :loading="publicKeyLoading" @click="copyPublicKey">
              复制公钥
            </n-button>
          </template>
          将公钥加入目标服务器 ~/.ssh/authorized_keys 后，可在文件环境配置开启免密登录
        </n-tooltip>
      </div>
    </template>

    <n-form
        class="step-editor-form"
        :rules="formRules"
        label-placement="left"
        label-width="80px"
        size="small"
        :model="form"
    >
      <div class="file-transfer-request-row">
        <n-form-item label="步骤名称" path="step_name" required>
          <n-input v-model:value="form.step_name" placeholder="请输入步骤名称" clearable :disabled="props.readonly" />
        </n-form-item>
        <n-form-item label="所属应用" path="request_project_id" required>
          <n-select
              v-model:value="form.request_project_id"
              :disabled="props.readonly"
              :loading="props.projectLoading"
              :options="projectSelectOptions"
              filterable
              clearable
              placeholder="请选择所属应用"
          />
        </n-form-item>
        <n-form-item label="配置名称" path="request_config_mode" required>
          <n-select
              v-model:value="form.request_config_mode"
              :disabled="props.readonly || !form.request_project_id"
              :loading="configLoading"
              :options="configOptions"
              :render-label="renderConfigModeLabel"
              filterable
              clearable
              placeholder="请选择配置名称"
          />
        </n-form-item>
      </div>
      <n-form-item label="步骤描述" path="step_desc">
        <n-input
            v-model:value="form.step_desc"
            type="textarea"
            placeholder="请输入步骤描述"
            clearable
            :resizable="false"
            :autosize="{ minRows: 1, maxRows: 3 }"
            :disabled="props.readonly"
        />
      </n-form-item>
    </n-form>

    <n-card :bordered="false" size="small" class="file-transfer-operations-card">
      <div class="file-transfer-table-scroll">
      <div class="file-transfer-table-inner">
      <div class="file-transfer-layout-row">
        <span class="file-transfer-handle-spacer" aria-hidden="true"></span>
        <n-grid :cols="24" :x-gap="12" class="file-transfer-header file-transfer-grid">
          <n-gi :span="4"><n-text strong>操作类型</n-text></n-gi>
          <n-gi :span="10"><n-text strong>服务器文件路径</n-text></n-gi>
          <n-gi :span="8"><n-text strong>文件 / 变量</n-text></n-gi>
          <n-gi :span="2" />
        </n-grid>
      </div>

      <!-- 暂存上传按行 _key 回填结果，上传期间禁用拖拽 -->
      <VueDraggable
          v-model="form.operations"
          :disabled="props.readonly || hasUploading"
          handle=".file-transfer-drag-handle"
          :animation="150"
          easing="cubic-bezier(0.2, 0, 0, 1)"
          :force-fallback="true"
          :fallback-on-body="true"
          ghost-class="ft-row-drag-ghost"
          drag-class="ft-row-drag-fallback"
      >
        <div
            v-for="(operation, index) in form.operations"
            :key="operation._key"
            class="file-transfer-row file-transfer-layout-row"
        >
          <span
              class="file-transfer-drag-handle"
              :class="{ 'is-disabled': props.readonly || hasUploading }"
              title="拖拽调整执行顺序"
          >
            <TheIcon icon="mdi:drag" :size="18" />
          </span>
          <n-grid :cols="24" :x-gap="12" class="file-transfer-grid">
          <n-gi :span="4">
            <n-select
                v-model:value="operation.operation"
                :disabled="props.readonly || isRowUploading(operation)"
                :options="operationOptions"
                placeholder="请选择操作类型"
                @update:value="(value) => handleOperationChange(value, index)"
            />
          </n-gi>
          <n-gi :span="10">
            <n-input
                v-model:value="operation.remote_path"
                :disabled="props.readonly"
                :placeholder="operation.operation === 'host_download' ? '远程文件绝对路径（含文件名）' : '目标目录（以 / 结尾）或完整文件路径'"
                clearable
            />
          </n-gi>
          <n-gi :span="8">
            <n-button
                v-if="operation.operation === 'local_upload'"
                block
                class="file-transfer-upload-button"
                :disabled="props.readonly || hasUploading"
                :loading="isRowUploading(operation)"
                :title="resolveUploadButtonTip(operation)"
                @click="chooseFile(index)"
            >
              <template #icon>
                <TheIcon icon="material-symbols:upload-file" :size="18" />
              </template>
              <span class="file-transfer-file-name">{{ resolveLocalFileName(operation) }}</span>
            </n-button>
            <n-input
                v-else
                v-model:value="operation.variable_name"
                :disabled="props.readonly"
                :placeholder="operation.operation === 'host_download' ? '可选，填入变量名保存文件路径' : '必填，来源文件路径变量名'"
                clearable
            />
          </n-gi>
          <n-gi :span="2">
            <n-button
                v-if="!props.readonly"
                type="primary"
                tertiary
                block
                :disabled="isRowUploading(operation)"
                @click="removeOperation(index)"
            >
              删除
            </n-button>
          </n-gi>
          </n-grid>
        </div>
      </VueDraggable>

      <div v-if="!props.readonly" class="file-transfer-add-row file-transfer-layout-row">
        <span class="file-transfer-handle-spacer" aria-hidden="true"></span>
        <div class="file-transfer-grid">
          <n-button type="primary" dashed block @click="addOperation">添加</n-button>
        </div>
      </div>
      </div>
      </div>
    </n-card>
    <input ref="fileInputRef" type="file" multiple class="file-transfer-native-input" @change="handleFileChange" />
  </n-card>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import { NButton, NCard, NForm, NFormItem, NGi, NGrid, NInput, NSelect, NText, NTooltip, useMessage } from 'naive-ui'
import { VueDraggable } from 'vue-draggable-plus'
import TheIcon from '@/components/icon/TheIcon.vue'
import { useStepEditorForm } from '@/composables/step-editor'
import { buildConfigModeOptions, renderConfigModeLabel } from '@/composables/step-editor/configModeSelect'
import { copyTextToClipboard } from '@/utils/common/common'
import api from '@/api'

defineOptions({ name: 'ApiFileTransferEditor' })

const props = defineProps({
  config: { type: Object, default: () => ({}) },
  step: { type: Object, default: () => ({}) },
  projectOptions: { type: Array, default: () => [] },
  projectLoading: { type: Boolean, default: false },
  readonly: { type: Boolean, default: false },
})

const emit = defineEmits(['update:config'])
const message = useMessage()
const fileInputRef = ref(null)
const pendingUploadKey = ref(null)
const uploadingRowKeys = ref(new Set())
const hasUploading = computed(() => uploadingRowKeys.value.size > 0)
const isRowUploading = (row) => !!row?._key && uploadingRowKeys.value.has(row._key)
const configLoading = ref(false)
const configPairs = ref([])
const publicKey = ref('')
const publicKeyLoading = ref(false)
let operationSeed = 0

const FILE_TRANSFER_MAX_SIZE = 20 * 1024 * 1024

const formRules = {
  step_name: [{ required: true, message: '请输入步骤名称', trigger: 'blur' }],
  request_project_id: [{ required: true, message: '请选择所属应用', trigger: ['blur', 'change'] }],
  request_config_mode: [{ required: true, message: '请选择配置名称', trigger: ['blur', 'change'] }],
}

const operationOptions = [
  { label: '本地文件上传', value: 'local_upload' },
  { label: '主机文件下载', value: 'host_download' },
  { label: '主机文件中转', value: 'host_transfer' },
]

const toOperationPayload = (item = {}) => {
  const operation = item.operation || 'local_upload'
  const isUpload = operation === 'local_upload'
  const rawFile = isUpload && item.local_file ? item.local_file : null
  return {
    operation,
    remote_path: item.remote_path || '',
    variable_name: isUpload ? null : (String(item.variable_name || '').trim() || null),
    local_file: rawFile
        ? {
          original_name: rawFile.original_name || '',
          storage_path: rawFile.storage_path || '',
          size: rawFile.size ?? null,
        }
        : null,
  }
}

const createOperation = (item = {}) => {
  const payload = toOperationPayload(item)
  return {
    _key: `file-operation-${++operationSeed}`,
    ...payload,
    variable_name: payload.variable_name || '',
  }
}

const buildConfig = (f) => ({
  step_name: f.step_name ?? '',
  step_desc: f.step_desc ?? '',
  request_project_id: f.request_project_id ?? null,
  request_config_mode: f.request_config_mode ?? null,
  operations: (Array.isArray(f.operations) ? f.operations : []).map(toOperationPayload),
})

const { form, isExternalUpdate } = useStepEditorForm({
  props,
  emit,
  defaults: () => ({
    step_name: '文件传输',
    step_desc: '',
    request_project_id: null,
    request_config_mode: null,
    operations: [],
  }),
  hydrate: (p) => {
    const cfg = p.config || {}
    return {
      step_name: cfg.step_name ?? '文件传输',
      step_desc: cfg.step_desc ?? '',
      request_project_id: cfg.request_project_id ?? null,
      request_config_mode: cfg.request_config_mode ?? null,
      operations: (Array.isArray(cfg.operations) ? cfg.operations : []).map(createOperation),
    }
  },
  buildConfig,
  watchFields: (f) => [f.step_name, f.step_desc, f.request_project_id, f.request_config_mode, f.operations],
})

const projectSelectOptions = computed(() => props.projectOptions || [])
const configOptions = computed(() => buildConfigModeOptions(configPairs.value, form.request_config_mode))

watch(
    () => form.request_project_id,
    async (pid, oldPid) => {
      if (!isExternalUpdate() && oldPid !== undefined && pid !== oldPid) form.request_config_mode = null
      configPairs.value = []
      if (!pid) return
      configLoading.value = true
      try {
        const res = await api.getEnvConfigNameList({ project_id: pid, env_type: 'file' })
        if (form.request_project_id !== pid) return
        configPairs.value = Array.isArray(res?.data) ? res.data : []
      } catch (e) {
        console.error('加载文件配置名称失败', e)
      } finally {
        if (form.request_project_id === pid) configLoading.value = false
      }
    },
    { immediate: true },
)

const addOperation = () => {
  form.operations.push(createOperation())
}

const removeOperation = (index) => {
  if (isRowUploading(form.operations[index])) return
  form.operations.splice(index, 1)
}



const handleOperationChange = (value, index) => {
  const operation = form.operations[index]
  if (!operation) return
  operation.operation = value
  operation.variable_name = ''
  if (value !== 'local_upload') operation.local_file = null
}

const chooseFile = async (index) => {
  if (hasUploading.value) {
    message.warning('当前有文件正在上传，请等待完成后再操作')
    return
  }
  const row = form.operations[index]
  if (!row) return
  pendingUploadKey.value = row._key
  await nextTick()
  fileInputRef.value?.click?.()
}

const handleFileChange = async (event) => {
  const input = event.target
  const targetKey = pendingUploadKey.value
  const files = Array.from(input.files || [])
  input.value = ''
  pendingUploadKey.value = null
  if (!targetKey || !files.length || props.readonly || hasUploading.value) return

  const index = form.operations.findIndex((item) => item._key === targetKey)
  const row = index >= 0 ? form.operations[index] : null
  if (!row || row.operation !== 'local_upload') return

  const oversize = files.find((file) => file.size > FILE_TRANSFER_MAX_SIZE)
  if (oversize) {
    message.error(`文件「${oversize.name}」大小不能超过20M`)
    return
  }

  const baseRemotePath = row.remote_path || ''
  if (files.length > 1 && !baseRemotePath.trim().endsWith('/')) {
    message.error('一次选择多个文件时，服务器文件路径必须是目录（以 / 结尾），否则多个文件会互相覆盖')
    return
  }

  const formData = new FormData()
  files.forEach((file) => formData.append('files', file))
  uploadingRowKeys.value = new Set([...uploadingRowKeys.value, targetKey])
  try {
    const res = await api.uploadFileTransferStepFiles(formData)
    const uploadedList = Array.isArray(res?.data) ? res.data : []
    if (!uploadedList.length) return
    const currentIndex = form.operations.findIndex((item) => item._key === targetKey)
    if (currentIndex < 0) {
      message.warning('文件已暂存，但对应操作行已被删除，本次结果未挂载到步骤')
      return
    }
    const replacementRows = uploadedList.map((localFile) => createOperation({
      operation: 'local_upload',
      remote_path: baseRemotePath,
      local_file: localFile,
    }))
    form.operations.splice(currentIndex, 1, ...replacementRows)
    message.success(uploadedList.length > 1 ? `已暂存${uploadedList.length}个文件` : '文件暂存成功')
  } catch (e) {
    console.error('批量暂存文件失败', e)
  } finally {
    const nextKeys = new Set(uploadingRowKeys.value)
    nextKeys.delete(targetKey)
    uploadingRowKeys.value = nextKeys
  }
}

const copyPublicKey = async () => {
  try {
    if (!publicKey.value) {
      publicKeyLoading.value = true
      try {
        const res = await api.getFileTransferPublicKey()
        publicKey.value = res?.data?.public_key || ''
      } finally {
        publicKeyLoading.value = false
      }
    }
    if (!publicKey.value) {
      message.warning('暂无可复制的公钥')
      return
    }
    await copyTextToClipboard(publicKey.value, '公钥已复制')
  } catch (e) {
    console.error('复制文件传输公钥失败', e)
  }
}

const resolveUploadButtonTip = (operation) => {
  if (!operation.local_file?.original_name) return '选择本地文件（单个不超过20M）'
  return `${resolveLocalFileName(operation)}（点击可重新选择上传）`
}

const resolveLocalFileName = (operation) => {
  if (!operation.local_file?.original_name) return '选择文件'
  return `${operation.local_file.original_name}（${formatSize(operation.local_file.size)}）`
}

const formatSize = (size) => {
  const n = Number(size || 0)
  if (n < 1024) return `${n}B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)}KB`
  return `${(n / 1024 / 1024).toFixed(1)}MB`
}
defineExpose({ isUploading: () => hasUploading.value })

</script>

<style scoped>
.file-transfer-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-2);
  width: 100%;
}

.file-transfer-request-row {
  display: grid;
  grid-template-columns: 4fr 2.5fr 3.5fr;
  gap: var(--kc-space-3);
  align-items: start;
  width: 100%;
}

.file-transfer-request-row :deep(.n-form-item) {
  min-width: 0;
}

.file-transfer-operations-card {
  margin-top: var(--kc-space-3);
}

.file-transfer-layout-row {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
}

.file-transfer-grid {
  flex: 1;
  min-width: 0;
}

.file-transfer-drag-handle,
.file-transfer-handle-spacer {
  flex: 0 0 20px;
  width: 20px;
}

.file-transfer-drag-handle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 24px;
  color: var(--kc-text-3);
  cursor: grab;
  user-select: none;
  touch-action: none;
}

.file-transfer-drag-handle:hover:not(.is-disabled) {
  color: var(--primary-color);
}

.file-transfer-drag-handle:active:not(.is-disabled) {
  cursor: grabbing;
}

.file-transfer-drag-handle.is-disabled {
  cursor: not-allowed;
  opacity: 0.4;
}

/* 与 KeyValueEditor 表头按钮行同高，使表头文字到首行间距与行间距一致 */
.file-transfer-header {
  min-height: 34px;
}

.file-transfer-row {
  margin-top: var(--step-editor-gap);
  border-radius: var(--kc-radius-sm);
}

.file-transfer-add-row {
  margin-top: var(--kc-space-5);
}

.file-transfer-upload-button {
  min-width: 0;
  justify-content: flex-start;
}

.file-transfer-file-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-transfer-native-input {
  display: none;
}

.file-transfer-table-scroll {
  width: 100%;
  overflow-x: auto;
}

/* 窄右栏下保留四列表头与控件对齐，由卡片内横向滚动承接而不压扁控件 */
@container (max-width: 680px) {
  .file-transfer-table-inner {
    min-width: 640px;
  }
}

</style>

<style>
/* fallback 拖影挂载在 body 下，使用非 scoped 类名 */
.ft-row-drag-ghost {
  opacity: 0.4;
}

.ft-row-drag-fallback {
  margin-top: 0 !important;
  opacity: 0.96;
  background: var(--kc-surface);
  border-radius: var(--kc-radius-sm);
  box-shadow: var(--kc-shadow-pop);
  cursor: grabbing;
}
</style>
