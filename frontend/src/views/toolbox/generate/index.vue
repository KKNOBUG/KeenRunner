<template>
  <AppPage>
    <div class="generate-layout">
      <n-card class="config-card">
        <template #header>
          <strong>生成配置</strong>
        </template>
        <template #header-extra>
          <span class="selection-summary">已选 {{ selectedCount }} 项</span>
        </template>

        <n-form
          ref="formRef"
          :model="model"
          :rules="rules"
          label-placement="top"
          require-mark-placement="right-hanging"
        >
          <div class="form-section-title">基础设置</div>
          <div class="basic-settings">
            <n-form-item label="生成数量" path="number">
              <n-input-number
                v-model:value="model.number"
                :min="1"
                :max="100"
                :precision="0"
                placeholder="1～100"
              />
            </n-form-item>
            <n-form-item label="年龄范围" path="age">
              <n-input
                v-model:value="model.age"
                pair
                separator="至"
                type="number"
                clearable
                :disabled="model.personOption.length === 0"
                :placeholder="agePlaceholders"
              />
            </n-form-item>
          </div>

          <div class="form-section-title option-section-title">
            <span>人员信息</span>
            <n-space :size="4">
              <n-button text type="primary" size="small" @click="selectOptions('personOption', personOptions)">全选</n-button>
              <n-button text size="small" @click="selectOptions('personOption', [])">清空</n-button>
            </n-space>
          </div>
          <n-form-item path="personOption" :show-feedback="false">
            <n-checkbox-group v-model:value="model.personOption" class="option-grid">
              <n-checkbox v-for="option in personOptions" :key="option" :value="option" :label="option" />
            </n-checkbox-group>
          </n-form-item>

          <div class="form-section-title option-section-title">
            <span>时间信息</span>
            <n-space :size="4">
              <n-button text type="primary" size="small" @click="selectOptions('datetimeOption', datetimeOptions)">全选</n-button>
              <n-button text size="small" @click="selectOptions('datetimeOption', [])">清空</n-button>
            </n-space>
          </div>
          <n-form-item path="datetimeOption" :show-feedback="false">
            <n-checkbox-group v-model:value="model.datetimeOption" class="option-grid">
              <n-checkbox v-for="option in datetimeOptions" :key="option" :value="option" :label="option" />
            </n-checkbox-group>
          </n-form-item>

          <div class="form-section-title option-section-title">
            <span>随机数据</span>
            <n-space :size="4">
              <n-button text type="primary" size="small" @click="selectOptions('randomOption', randomOptions)">全选</n-button>
              <n-button text size="small" @click="selectOptions('randomOption', [])">清空</n-button>
            </n-space>
          </div>
          <n-form-item path="randomOption" :show-feedback="false">
            <n-checkbox-group v-model:value="model.randomOption" class="option-grid">
              <n-checkbox v-for="option in randomOptions" :key="option" :value="option" :label="option" />
            </n-checkbox-group>
          </n-form-item>

          <div class="form-tip">人员与随机数据按生成数量输出；时间信息按所选类型各输出一组完整格式。</div>
          <div class="form-actions">
            <n-button :disabled="generating" @click="handleReset">重置</n-button>
            <n-button type="primary" :loading="generating" @click="handleGenerate">生成数据</n-button>
          </div>
        </n-form>
      </n-card>

      <n-card class="result-card">
        <template #header>
          <div class="result-heading">
            <strong>生成结果</strong>
            <span v-if="hasResult" class="result-summary">{{ resultSummary }}</span>
          </div>
        </template>
        <template #header-extra>
          <n-space :size="8">
            <n-button size="small" secondary :disabled="!hasResult" @click="handleCopyResult">复制</n-button>
            <n-button size="small" secondary :disabled="!hasResult" @click="handleDownloadResult">下载 JSON</n-button>
          </n-space>
        </template>

        <div v-if="hasResult" class="result-editor">
          <monaco-editor
            :key="resultVersion"
            :value="resultText"
            lang="json"
            :read-only="true"
            :options="editorOptions"
            class="result-monaco"
          />
        </div>
        <div v-else class="result-empty">
          <n-empty description="完成左侧配置后，点击“生成数据”查看结果" />
        </div>
      </n-card>
    </div>
  </AppPage>
</template>

<script setup>
import AppPage from '@/components/page/AppPage.vue'
import api from '@/api'
import commonFunction from '@/utils/common/commonFunction'

defineOptions({ name: '虚拟数据生成' })

const personOptions = [
  '中文姓名',
  '英文姓名',
  '年龄',
  '性别',
  '证件号码',
  '银行卡号',
  '手机号码',
  '电子邮箱',
  '国家',
  '省份',
  '城市',
  '区县',
  '家庭住址',
  '公司名称',
  '公司地址',
  '工作职位',
  '出生年月(Ymd)',
  '出生年月(Y-m-d)',
]
const datetimeOptions = ['现在', '历史', '未来']
const randomOptions = ['UUID', '时间戳', '流水号', '随机数', '随机整数', '随机小数', '随机字符串']
const agePlaceholders = ['最小年龄', '最大年龄']
const editorOptions = {
  minimap: { enabled: false },
  renderLineHighlight: 'none',
  scrollBeyondLastLine: false,
  wordWrap: 'on',
}

const createDefaultModel = () => ({
  number: 10,
  age: [18, 65],
  personOption: ['中文姓名', '性别', '年龄', '手机号码'],
  datetimeOption: ['现在'],
  randomOption: ['UUID'],
})

const formRef = ref(null)
const model = ref(createDefaultModel())
const generating = ref(false)
const resultData = ref(null)
const resultText = ref('')
const resultVersion = ref(0)

const selectedCount = computed(() => (
  model.value.personOption.length + model.value.datetimeOption.length + model.value.randomOption.length
))
const hasResult = computed(() => resultData.value !== null)
const resultSummary = computed(() => `${Object.keys(resultData.value || {}).length} 组结果`)

const validateAge = (rule, value, callback) => {
  if (model.value.personOption.length === 0) {
    callback()
    return
  }
  if (!Array.isArray(value) || value.length !== 2 || value.some((item) => item === null || item === '')) {
    callback(new Error('请输入完整的年龄范围'))
    return
  }
  const [minAge, maxAge] = value.map(Number)
  if (!Number.isInteger(minAge) || !Number.isInteger(maxAge) || minAge < 1 || maxAge < 1) {
    callback(new Error('年龄必须为大于 0 的整数'))
    return
  }
  if (minAge > 100 || maxAge > 150) {
    callback(new Error('最小年龄不能超过 100，最大年龄不能超过 150'))
    return
  }
  if (maxAge < minAge) {
    callback(new Error('最大年龄不能小于最小年龄'))
    return
  }
  callback()
}

const rules = {
  number: {
    type: 'integer',
    required: true,
    min: 1,
    max: 100,
    message: '请输入 1～100 的整数',
    trigger: ['blur', 'change'],
  },
  age: {
    validator: validateAge,
    trigger: ['blur', 'change'],
  },
}

const selectOptions = (field, options) => {
  model.value[field] = [...options]
}

const handleReset = () => {
  model.value = createDefaultModel()
  resultData.value = null
  resultText.value = ''
  formRef.value?.restoreValidation()
}

const handleGenerate = async () => {
  if (generating.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }
  if (selectedCount.value === 0) {
    window.$message?.warning('请至少选择一项生成内容')
    return
  }

  generating.value = true
  resultData.value = null
  resultText.value = ''
  try {
    const { age, ...rest } = model.value
    const [minAge, maxAge] = model.value.personOption.length > 0 ? age : [18, 65]
    const response = await api.generateInfo({
      ...rest,
      minAge,
      maxAge,
    })
    resultData.value = response.data || {}
    resultText.value = JSON.stringify(resultData.value, null, 2)
    resultVersion.value += 1
  } catch (error) {
    console.error('生成虚拟数据失败', error)
  } finally {
    generating.value = false
  }
}

const handleCopyResult = () => {
  commonFunction()
    .copyText(resultText.value, '复制成功')
    .catch((error) => console.error('复制生成结果失败', error))
}

const handleDownloadResult = () => {
  const blob = new Blob([resultText.value], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `virtual-data-${Date.now()}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
  window.$message?.success('下载成功')
}
</script>

<style lang="scss" scoped>
.generate-layout {
  display: grid;
  grid-template-columns: minmax(420px, 0.9fr) minmax(0, 1.1fr);
  gap: var(--kc-space-4);
  align-items: stretch;
}

.config-card,
.result-card {
  min-width: 0;
}

.selection-summary,
.result-summary,
.form-tip {
  color: var(--kc-text-3);
  font-size: var(--kc-fs-xs);
  font-weight: var(--kc-fw-regular);
}

.basic-settings {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-4);
}

.basic-settings :deep(.n-input-number) {
  width: 100%;
}

.option-section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-2);
}

.option-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-3) var(--kc-space-4);
  width: 100%;
}

.option-grid :deep(.n-checkbox) {
  align-items: flex-start;
}

.option-grid :deep(.n-checkbox__label) {
  line-height: 1.5;
}

.form-tip {
  margin-top: var(--kc-space-2);
  line-height: 1.6;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: var(--kc-space-3);
  margin-top: var(--kc-space-5);
}

.result-heading {
  display: flex;
  align-items: baseline;
  gap: var(--kc-space-2);
}

.result-card :deep(.n-card__content) {
  display: flex;
  min-height: 620px;
}

.result-editor {
  flex: 1;
  min-width: 0;
  min-height: 620px;
  overflow: hidden;
  border: 1px solid var(--kc-border);
  border-radius: var(--kc-radius-sm);
}

.result-monaco {
  height: 100%;
  min-height: 620px;
}

.result-empty {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  min-height: 620px;
}

@media (max-width: 1199px) {
  .generate-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .result-card :deep(.n-card__content),
  .result-editor,
  .result-monaco,
  .result-empty {
    min-height: 480px;
  }
}

@media (max-width: 666px) {
  .basic-settings,
  .option-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .result-heading {
    align-items: flex-start;
    flex-direction: column;
    gap: var(--kc-space-1);
  }

  .result-card :deep(.n-card__content),
  .result-editor,
  .result-monaco,
  .result-empty {
    min-height: 400px;
  }
}
</style>
