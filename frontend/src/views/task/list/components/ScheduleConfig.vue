<script setup>
/**
 * 定时设置折叠卡片（结构化定时表达式 task_schedule_expr）
 * 周期模式：仅执行一次(默认)/永久有效；
 * 仅执行一次：触发日期(每月1~31号多选)×触发时间；永久有效：周期类型(日/周/月)×(触发星期/触发日期)×触发时间(最多3个)；
 * 执行预览(近10次)调用后端 /autotest/task/get_schedule_preview，与落库契约同源。
 * 卡片壳与折叠交互对齐用例编辑器 .step-editor-card（参考 database_controller 请求配置项）。
 */
import { computed, ref, watch } from 'vue'
import { NButton, NCard, NCollapseTransition, NRadio, NRadioGroup, NTimePicker } from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import api from '@/api'
import {
  CYCLE_DAY,
  CYCLE_MONTH,
  CYCLE_WEEK,
  PERIODIC_ONLY_ONCE,
  PERIODIC_UNBOUNDED,
  WEEK_LABELS,
  buildSchedulePayload,
  createEmptyScheduleState,
  formatFireTime,
  formatScheduleSummary,
} from '@/utils/common/schedule'

const props = defineProps({
  /** 编辑状态：{ periodic, cycle, monthDays, weeks, times } */
  modelValue: { type: Object, default: () => createEmptyScheduleState() },
  /** 展开/收起 */
  open: { type: Boolean, default: true },
})

const emit = defineEmits(['update:modelValue', 'update:open'])

const state = computed(() => props.modelValue || createEmptyScheduleState())
const isUnbounded = computed(() => state.value.periodic === PERIODIC_UNBOUNDED)
const showMonthDays = computed(
  () => state.value.periodic === PERIODIC_ONLY_ONCE || (isUnbounded.value && state.value.cycle === CYCLE_MONTH),
)
const showWeeks = computed(() => isUnbounded.value && state.value.cycle === CYCLE_WEEK)

/** 收起态右侧摘要：详细摘要（任务列表「定时配置」列仅显示模式标签） */
const summary = computed(() => {
  const payload = buildSchedulePayload(state.value)
  return payload ? formatScheduleSummary(payload.periodic, payload.schedule) : ''
})

function updateState(patch) {
  emit('update:modelValue', { ...state.value, ...patch })
}

function toggleOpen() {
  emit('update:open', !props.open)
}

function setPeriodic(v) {
  const patch = { periodic: v }
  if (v && !(state.value.times || []).length) patch.times = ['']
  updateState(patch)
}

function setCycle(v) {
  updateState({ cycle: v })
}

function toggleIn(field, value) {
  const list = [...(state.value[field] || [])]
  const idx = list.indexOf(value)
  if (idx >= 0) list.splice(idx, 1)
  else list.push(value)
  updateState({ [field]: list })
}

/** 触发日期：全选 / 取消 / 反选 */
function selectAllMonthDays() {
  updateState({ monthDays: Array.from({ length: 31 }, (_, i) => i + 1) })
}

function clearMonthDays() {
  updateState({ monthDays: [] })
}

/** 反选：1~31 号中未选中的日期 */
function invertMonthDays() {
  const selected = new Set(state.value.monthDays || [])
  updateState({ monthDays: Array.from({ length: 31 }, (_, i) => i + 1).filter((d) => !selected.has(d)) })
}

function setTime(idx, v) {
  const times = [...(state.value.times || [])]
  times[idx] = v || ''
  updateState({ times })
}

function removeTime(idx) {
  const times = [...(state.value.times || [])]
  if (times.length <= 1) return
  times.splice(idx, 1)
  updateState({ times })
}

function addTime() {
  const times = [...(state.value.times || [])]
  if (times.length >= 3) return
  times.push('')
  updateState({ times })
}

function handleClear() {
  emit('update:modelValue', createEmptyScheduleState())
  previewTimes.value = []
}

// ==================== 执行预览(近10次) ====================

const previewTimes = ref([])
let previewTimer = null
let latestPreviewSig = null

const payloadSignature = computed(() => JSON.stringify(buildSchedulePayload(state.value) || null))

watch(payloadSignature, (sig) => {
  // 连续点选/微调触发时间不立即请求：800ms 防抖合并连续变更，降低 schedule_preview 调用频率
  clearTimeout(previewTimer)
  previewTimer = setTimeout(() => fetchPreview(sig), 800)
})

async function fetchPreview(sig) {
  latestPreviewSig = sig
  const payload = sig ? JSON.parse(sig) : null
  if (!payload) {
    previewTimes.value = []
    return
  }
  try {
    const res = await api.previewTaskSchedule({
      task_periodic_expr: payload.periodic,
      task_schedule_expr: payload.schedule,
    })
    // 响应返回前配置又发生变化时丢弃旧响应，避免预览回跳
    if (sig !== latestPreviewSig) return
    previewTimes.value = Array.isArray(res?.data) ? res.data.slice(0, 10) : []
  } catch (e) {
    if (sig !== latestPreviewSig) return
    previewTimes.value = []
  }
}

fetchPreview(payloadSignature.value)
</script>

<template>
  <NCard :bordered="false" class="step-editor-card schedule-card" :class="{ 'is-collapsed': !open }">
    <template #header>
      <div class="card-header-row">
        <div
          class="panel-title panel-title-wrap"
          role="button"
          tabindex="0"
          @click="toggleOpen"
          @keydown.enter.prevent="toggleOpen"
        >
          <TheIcon
            class="panel-collapse-icon"
            :icon="open ? 'material-symbols:expand-more' : 'material-symbols:chevron-right'"
            :size="20"
          />
          定时设置
          <span class="schedule-hint">（非必输）</span>
        </div>
        <div class="card-header-actions">
          <span v-if="!open" class="schedule-summary" :title="summary">{{ summary || '未配置定时' }}</span>
          <NButton text size="tiny" @click="handleClear">清空</NButton>
          <NButton text size="tiny" class="collapse-tiny-btn" @click="toggleOpen">
            <template #icon>
              <TheIcon :icon="open ? 'material-symbols:expand-less' : 'material-symbols:expand-more'" :size="18" />
            </template>
            {{ open ? '收起' : '展开' }}
          </NButton>
        </div>
      </div>
    </template>

    <NCollapseTransition :show="open">
      <div class="schedule-body">
        <div class="schedule-row">
          <label class="schedule-label is-required">周期模式</label>
          <div class="schedule-mode">
            <NRadioGroup :value="state.periodic" @update:value="setPeriodic">
              <NRadio :value="PERIODIC_ONLY_ONCE">执行1次(每个触发时间单次有效)</NRadio>
              <NRadio :value="PERIODIC_UNBOUNDED">执行N次(每个触发时间永久有效)</NRadio>
            </NRadioGroup>
          </div>
        </div>

        <div v-if="isUnbounded" class="schedule-row">
          <label class="schedule-label is-required">周期类型</label>
          <NRadioGroup :value="state.cycle" @update:value="setCycle">
            <NRadio :value="CYCLE_DAY">日</NRadio>
            <NRadio :value="CYCLE_WEEK">周</NRadio>
            <NRadio :value="CYCLE_MONTH">月</NRadio>
          </NRadioGroup>
        </div>

        <div v-if="showMonthDays" class="schedule-row">
          <label class="schedule-label is-required">触发日期</label>
          <div class="chip-grid">
            <button
              v-for="d in 31"
              :key="d"
              type="button"
              class="chip"
              :class="{ active: (state.monthDays || []).includes(d) }"
              @click="toggleIn('monthDays', d)"
            >
              {{ d }}号
            </button>
            <button type="button" class="chip chip--action" @click="selectAllMonthDays">
              <TheIcon icon="material-symbols:select-check-box" :size="13" />
              全选
            </button>
            <button type="button" class="chip chip--action" @click="invertMonthDays">
              <TheIcon icon="material-symbols:difference" :size="13" />
              反选
            </button>
            <button type="button" class="chip chip--action" @click="clearMonthDays">
              <TheIcon icon="ic:sharp-check-box-outline-blank" :size="13" />
              取消
            </button>
          </div>
        </div>

        <div v-if="showWeeks" class="schedule-row">
          <label class="schedule-label is-required">触发星期</label>
          <div class="chip-line">
            <button
              v-for="w in 7"
              :key="w"
              type="button"
              class="chip"
              :class="{ active: (state.weeks || []).includes(w) }"
              @click="toggleIn('weeks', w)"
            >
              {{ WEEK_LABELS[w] }}
            </button>
          </div>
        </div>

        <div v-if="state.periodic" class="schedule-row">
          <label class="schedule-label is-required">触发时间</label>
          <div class="time-list">
            <div v-for="(t, idx) in state.times" :key="idx" class="time-item">
              <NTimePicker
                  :formatted-value="t || null"
                  value-format="HH:mm:ss"
                  format="HH:mm:ss"
                  size="small"
                  class="kc-field-w-xs"
                  placeholder="点击选择"
                  @update:formatted-value="(v) => setTime(idx, v || '')"
              />
              <span class="time-actions">
                <button
                  v-if="(state.times || []).length > 1"
                  type="button"
                  class="icon-btn icon-btn--del"
                  title="删除该时间"
                  @click="removeTime(idx)"
                >
                  <TheIcon icon="material-symbols:cancel" :size="16" />
                </button>
                <button
                  v-if="idx === (state.times || []).length - 1"
                  type="button"
                  class="icon-btn icon-btn--add"
                  :title="(state.times || []).length >= 3 ? '最多3个触发时间' : '新增时间'"
                  :disabled="(state.times || []).length >= 3"
                  @click="addTime"
                >
                  <TheIcon icon="material-symbols:add-circle" :size="16" />
                </button>
              </span>
            </div>
          </div>
        </div>

        <div class="schedule-row">
          <label class="schedule-label">执行预览</label>
          <div v-if="previewTimes.length" class="preview-wrap">
            <div class="preview-grid">
              <span v-for="(t, i) in previewTimes" :key="i" class="preview-chip">{{ formatFireTime(t) }}</span>
            </div>
            <div class="preview-tip">近10次执行时间</div>
          </div>
          <span v-else class="preview-empty">暂无可预览的执行时间</span>
        </div>
      </div>
    </NCollapseTransition>
  </NCard>
</template>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.schedule-card :deep(.n-card__content) {
  padding: var(--kc-space-3) var(--kc-space-4);
}

.schedule-hint {
  font-size: var(--step-editor-meta-size, 12px);
  font-weight: 400;
  color: var(--n-text-color-3);
}

.schedule-summary {
  max-width: 420px;
  font-size: var(--step-editor-meta-size, 12px);
  color: var(--n-text-color-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.schedule-body {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
}

.schedule-row {
  display: flex;
  align-items: flex-start;
  gap: var(--kc-space-3);
}

.schedule-label {
  flex: 0 0 64px;
  font-size: var(--step-editor-font-size, 13px);
  color: var(--n-text-color-1);
  line-height: 28px;
  white-space: nowrap;
}

.schedule-label.is-required::before {
  content: '*';
  color: var(--error-color, #d03050);
  margin-right: 2px;
}

/* 触发日期：每行 5 个，31号 自然单独一行；选中色统一系统主题主色 */
.chip-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--kc-space-2);
  flex: 1;
  min-width: 0;
}

.chip-line {
  display: flex;
  flex-wrap: wrap;
  gap: var(--kc-space-2);
  flex: 1;
  min-width: 0;
}

.chip {
  height: 28px;
  padding: 0 var(--kc-space-2);
  border: 1px solid var(--n-border-color);
  border-radius: var(--kc-radius-xs);
  background: var(--n-color);
  color: var(--n-text-color-2);
  font-size: var(--kc-fs-xs);
  cursor: pointer;
  transition: all var(--kc-dur-fast);
}

.chip:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.chip.active {
  border-color: var(--primary-color);
  background: var(--primary-color);
  color: #fff;
}

/* 触发日期选中样式与执行预览一致：主题主色浅底（跟随系统换肤） */
.chip-grid .chip:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

.chip-grid .chip.active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 8%, transparent);
  color: var(--primary-color);
}

/* 周期模式单选组：min-height 与 label 行高平齐保证水平对齐 */
.schedule-mode {
  display: flex;
  align-items: center;
  min-height: 28px;
}

/* 全选/反选/取消：与日期 chip 同款样式，以 icon 区分于纯文字日期选项；
   inline-flex 后 UA 的 text-align 居中失效，需 justify-content 补回水平居中 */
.chip--action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
  color: var(--n-text-color-3);
}

.chip--action:hover {
  border-color: var(--primary-color);
  color: var(--primary-color);
}

/* 触发时间：横向排列、每行 5 个；新增/删除按钮悬停对应时间项时再显示 */
.time-list {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--kc-space-2);
  flex: 1;
  min-width: 0;
}

.time-item {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-1);
}

.time-actions {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-1);
  visibility: hidden;
}

.time-item:hover .time-actions {
  visibility: visible;
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
}

.icon-btn--del {
  color: var(--error-color, #d03050);
}

.icon-btn--add {
  color: var(--primary-color);
}

.icon-btn--add:disabled {
  color: var(--n-text-color-3);
  cursor: not-allowed;
}

.preview-wrap {
  flex: 1;
  min-width: 0;
}

.preview-grid {
  display: grid;
  grid-template-columns: repeat(5, max-content);
  gap: var(--kc-space-2) var(--kc-space-2);
}

.preview-chip {
  padding: var(--kc-space-1) var(--kc-space-2);
  border-radius: var(--kc-radius-xs);
  background: color-mix(in srgb, var(--primary-color) 8%, transparent);
  color: var(--primary-color);
  font-size: var(--kc-fs-xs);
  font-variant-numeric: tabular-nums;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  white-space: nowrap;
}

.preview-tip {
  margin-top: var(--kc-space-1);
  font-size: var(--kc-fs-xs);
  color: var(--n-text-color-3);
}

.preview-empty {
  font-size: var(--kc-fs-xs);
  color: var(--n-text-color-3);
  line-height: 28px;
}
</style>
