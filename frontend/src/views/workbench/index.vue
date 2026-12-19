<template>
  <AppPage :show-footer="false">
    <div flex-1 class="cockpit">
      <!-- ==================== 顶部：问候 + KPI ==================== -->
      <section class="cockpit-hero kc-card">
        <div class="cockpit-hero__greeting">
          <img rounded-full width="64" :src="userStore.avatar" alt="" />
          <div ml-10>
            <p text-18 font-semibold>
              {{ $t('views.workbench.text_hello', {timer: currentTimePeriod(regards=true), alias: userStore.alias, username: userStore.username}) }}
            </p>
            <p mt-5 text-14 op-60>{{ $t('views.workbench.text_welcome', {welcome: welcomeMessage}) }}</p>
            <p mt-5 text-14 op-60>{{ $t('views.workbench.text_last_login', {lastLogin: userStore.lastLogin}) }}</p>
          </div>
        </div>
        <div class="kpi-grid">
          <div v-for="item in kpis" :key="item.key" class="kpi kc-card kc-card--subtle" @click="item.to && router.push(item.to)">
            <span class="kpi__label">{{ item.label }}</span>
            <span class="kpi__value" :class="item.tone ? `kpi__value--${item.tone}` : ''">{{ item.value }}</span>
            <span v-if="item.hint" class="kpi__hint">{{ item.hint }}</span>
          </div>
        </div>
      </section>

      <!-- ==================== 中部：执行趋势 + 最近执行 ==================== -->
      <div class="cockpit-row">
        <section class="cockpit-panel kc-card">
          <header class="cockpit-panel__head">
            <span class="kc-title-section">{{ $t('views.workbench.label_trend') }}</span>
            <span class="kc-text-secondary">{{ $t('views.workbench.text_trend_hint') }}</span>
          </header>
          <div class="trend">
            <div v-for="day in trend" :key="day.date" class="trend__col" :title="`${day.date}：${day.total}`">
              <span class="trend__count">{{ day.total || '' }}</span>
              <div class="trend__bar-wrap">
                <div class="trend__bar" :class="{ 'trend__bar--fail': day.failed > 0 }" :style="{ height: barHeight(day.total) }" />
              </div>
              <span class="trend__label">{{ day.label }}</span>
            </div>
          </div>
        </section>

        <section class="cockpit-panel kc-card">
          <header class="cockpit-panel__head">
            <span class="kc-title-section">{{ $t('views.workbench.label_recent_runs') }}</span>
            <NButton text type="primary" size="tiny" @click="router.push('/autotest/report')">
              {{ $t('views.workbench.label_view_all') }}
            </NButton>
          </header>
          <ul v-if="recentRuns.length" class="run-list">
            <li v-for="run in recentRuns" :key="run.report_code" class="run-item" @click="router.push('/autotest/report')">
              <span :class="toneTagClass(run.ok ? 'success' : 'error')">{{ run.ok ? $t('views.workbench.text_pass') : $t('views.workbench.text_fail') }}</span>
              <span class="run-item__name kc-ellipsis" :title="run.caseName">{{ run.caseName }}</span>
              <span class="run-item__meta">{{ run.elapsed }}s</span>
              <span class="run-item__time">{{ run.time }}</span>
            </li>
          </ul>
          <NEmpty v-else :description="$t('views.workbench.text_empty_run')" class="panel-empty" />
        </section>
      </div>

      <!-- ==================== 下部：失败待办 + 快捷入口 ==================== -->
      <div class="cockpit-row">
        <section class="cockpit-panel kc-card">
          <header class="cockpit-panel__head">
            <span class="kc-title-section">{{ $t('views.workbench.label_todo') }}</span>
            <span class="kc-text-secondary">{{ $t('views.workbench.text_todo_hint', {count: failedTotal}) }}</span>
          </header>
          <ul v-if="failedRuns.length" class="run-list">
            <li v-for="run in failedRuns" :key="run.report_code" class="run-item run-item--fail" @click="router.push('/autotest/report')">
              <span :class="toneTagClass('error')">{{ $t('views.workbench.text_fail') }}</span>
              <span class="run-item__name kc-ellipsis" :title="run.caseName">{{ run.caseName }}</span>
              <span class="run-item__time">{{ run.time }}</span>
            </li>
          </ul>
          <NEmpty v-else :description="$t('views.workbench.text_empty_todo')" class="panel-empty" />
        </section>

        <section class="cockpit-panel kc-card">
          <header class="cockpit-panel__head">
            <span class="kc-title-section">{{ $t('views.workbench.label_shortcut') }}</span>
          </header>
          <div class="shortcut-grid">
            <button v-for="item in shortcuts" :key="item.path" class="shortcut kc-card kc-card--subtle kc-card--hover" @click="router.push(item.path)">
              <TheIcon :icon="item.icon" :size="18" />
              <span>{{ item.label }}</span>
            </button>
          </div>
        </section>
      </div>

      <!-- ==================== 项目卡 ==================== -->
      <section class="cockpit-panel kc-card">
        <header class="cockpit-panel__head">
          <span class="kc-title-section">{{ $t('views.workbench.label_project') }}</span>
          <NButton text type="primary" size="tiny" @click="goProjects">{{ $t('views.workbench.label_view_all') }}</NButton>
        </header>
        <NSpin :show="projectLoading">
          <div v-if="projectList.length" class="project-grid">
            <div
                v-for="item in projectList"
                :key="item.project_id"
                class="project-card kc-card kc-card--subtle kc-card--hover"
                @click="goProjects">
              <div class="project-card__head">
                <span class="project-card__name kc-title-section kc-ellipsis" :title="item.project_name">{{ item.project_name || '-' }}</span>
                <span v-if="item.project_state" :class="toneTagClass(stateTone(item.project_state))">
                  {{ item.project_state }}
                </span>
              </div>
              <p class="project-card__desc kc-text-secondary kc-clamp-2" :title="item.project_desc || ''">
                {{ item.project_desc || $t('views.workbench.text_no_desc') }}
              </p>
              <div class="project-card__meta kc-text-secondary">
                <span v-if="item.project_phase">{{ item.project_phase }}</span>
                <span>{{ formatDateTime(item.updated_time) || '-' }}</span>
              </div>
            </div>
          </div>
          <NEmpty v-else :description="$t('views.workbench.text_empty_project')" class="panel-empty">
            <template #extra>
              <p class="project-empty__hint">{{ $t('views.workbench.text_empty_project_hint') }}</p>
              <NButton size="small" type="primary" secondary @click="goProjects">
                {{ $t('views.workbench.text_go_project') }}
              </NButton>
            </template>
          </NEmpty>
        </NSpin>
      </section>
    </div>
  </AppPage>
</template>

<script setup>
defineOptions({ name: 'Workbench' })
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { NButton, NEmpty, NSpin } from 'naive-ui'
import { useUserStore } from '@/store'
import { useI18n } from 'vue-i18n'
import { currentTimePeriod, formatDateTime } from '@/utils'
import { toneTagClass } from '@/utils/common/toneTag'
import { useApiPermission } from '@/composables'
import api from '@/api'
import TheIcon from '@/components/icon/TheIcon.vue'

const { t } = useI18n({ useScope: 'global' })
const router = useRouter()
const { hasApiPermission } = useApiPermission()
const userStore = useUserStore()

// ==================== 项目卡 ====================
/** 项目卡片：只展示最近更新的 6 个，避免工作台首屏被列表淹没 */
const PROJECT_CARD_LIMIT = 6
const projectList = ref([])
const projectLoading = ref(false)

/** 应用状态 → 语义色调：规划中灰、开发/测试中蓝、已上线绿、维护/下线红（与项目管理列表同口径） */
const PROJECT_STATE_TONE = {
  规划中: 'unknown',
  开发中: 'info',
  测试中: 'info',
  已上线: 'success',
  维护中: 'error',
  已下线: 'error',
}

function stateTone(state) {
  const s = String(state ?? '').trim()
  if (PROJECT_STATE_TONE[s]) return PROJECT_STATE_TONE[s]
  if (s.includes('上线')) return 'success'
  if (s.includes('开发') || s.includes('测试')) return 'info'
  if (s.includes('下线') || s.includes('维护')) return 'error'
  return 'unknown'
}

const goProjects = () => router.push('/program/project')

// ==================== 驾驶舱数据 ====================
/** 口径说明：全部来自已实现接口的 total / 列表，不做任何假数据 */
const counts = ref({ project: 0, case: 0, report: 0, failed: 0, weekRuns: 0, weekFailed: 0 })
const recentRuns = ref([])
const failedRuns = ref([])
const failedTotal = ref(0)
const trend = ref([])

/** 报告 state 为布尔：true=通过、false=失败（与测试报告列表同口径） */
const isOk = (row) => row?.case_state !== false

/** 近 7 天（含今天）的日期键，用于趋势聚合 */
function last7Days() {
  const days = []
  const today = new Date()
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    days.push({ key, label: `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, total: 0, failed: 0 })
  }
  return days
}

/** 时间戳 → MD HH:mm（工作台只做"最近"判断，不展示秒） */
function shortTime(value) {
  if (!value) return '-'
  const text = String(value).replace('T', ' ').slice(5, 16)
  return text || '-'
}

/** 用例 id → 名称：报告行只带回 case_id，名称从用例列表补一次 */
async function loadCaseNames() {
  if (!hasApiPermission('post', '/autotest/case/search')) return new Map()
  try {
    const res = await api.getApiTestcaseList({ page: 1, page_size: 200 })
    return new Map((res?.data || []).map((c) => [c.case_id, c.case_name]))
  } catch (_) {
    return new Map()
  }
}

async function loadReports() {
  if (!hasApiPermission('post', '/autotest/report/search')) return
  const names = await loadCaseNames()
  try {
    const res = await api.getApiReportList({ page: 1, page_size: 200 })
    const rows = res?.data || []
    counts.value.report = res?.total ?? rows.length

    const days = last7Days()
    const byKey = new Map(days.map((d) => [d.key, d]))
    rows.forEach((row) => {
      const key = String(row.case_st_time || '').slice(0, 10)
      const day = byKey.get(key)
      if (!day) return
      day.total += 1
      if (!isOk(row)) day.failed += 1
    })
    trend.value = days

    const toRun = (row) => ({
      report_code: row.report_code,
      ok: isOk(row),
      caseName: names.get(row.case_id) || `#${row.case_id ?? '-'}`,
      elapsed: row.case_elapsed ?? '-',
      time: shortTime(row.case_st_time),
      rawTime: row.case_st_time,
    })
    recentRuns.value = rows.slice(0, 8).map(toRun)
    counts.value.weekRuns = rows.filter((row) => byKey.has(String(row.case_st_time || '').slice(0, 10))).length
    counts.value.weekFailed = days.reduce((sum, d) => sum + d.failed, 0)
  } catch (_) {
    trend.value = last7Days()
  }
}

async function loadFailed() {
  if (!hasApiPermission('post', '/autotest/report/search')) return
  try {
    const res = await api.getApiReportList({ page: 1, page_size: 5, case_state: false })
    failedTotal.value = res?.total ?? 0
    counts.value.failed = res?.total ?? 0
    const names = await loadCaseNames()
    failedRuns.value = (res?.data || []).slice(0, 5).map((row) => ({
      report_code: row.report_code,
      caseName: names.get(row.case_id) || `#${row.case_id ?? '-'}`,
      time: shortTime(row.case_st_time),
    }))
  } catch (_) {
    failedRuns.value = []
  }
}

async function loadCounts() {
  const safe = async (fn) => {
    try {
      const res = await fn()
      return res?.total ?? (res?.data?.length || 0)
    } catch (_) {
      return 0
    }
  }
  // page_size 有下限（10），这里取最小合法页再读 total，避免参数校验失败导致统计恒为 0
  const [project, cases] = await Promise.all([
    hasApiPermission('post', '/autotest/project/search')
        ? safe(() => api.getProjectList({ page: 1, page_size: 10, state: 0 }))
        : 0,
    hasApiPermission('post', '/autotest/case/search')
        ? safe(() => api.getApiTestcaseList({ page: 1, page_size: 10 }))
        : 0,
  ])
  counts.value.project = project
  counts.value.case = cases
}

async function loadProjects() {
  if (!hasApiPermission('post', '/autotest/project/search')) return
  projectLoading.value = true
  try {
    // 后端 page_size 下限为 10，先取一页再本地截断到 6，避免触发参数校验
    const res = await api.getProjectList({ page: 1, page_size: 10, state: 0 })
    projectList.value = (res?.data || []).slice(0, PROJECT_CARD_LIMIT)
  } catch (_) {
    projectList.value = []
  } finally {
    projectLoading.value = false
  }
}

onMounted(async () => {
  await Promise.all([loadProjects(), loadCounts(), loadReports(), loadFailed()])
})

/** KPI：数量全部为真实统计，点击跳到对应页面 */
const kpis = computed(() => [
  { key: 'project', label: t('views.workbench.label_number_of_items'), value: counts.value.project, to: '/program/project' },
  { key: 'case', label: t('views.workbench.label_number_of_cases'), value: counts.value.case, to: '/autotest/testcase' },
  { key: 'report', label: t('views.workbench.label_number_of_reports'), value: counts.value.report, to: '/autotest/report' },
  {
    key: 'week',
    label: t('views.workbench.label_week_runs'),
    value: counts.value.weekRuns,
    hint: counts.value.weekFailed ? t('views.workbench.text_week_failed', { count: counts.value.weekFailed }) : '',
    tone: counts.value.weekFailed ? 'error' : '',
    to: '/autotest/report',
  },
])

/** 趋势柱高：以 7 天内最大值为 100%；当天为 0 时不画柱（只留日期），避免出现"伪基线" */
const barHeight = (total) => {
  if (!total) return '0'
  const max = Math.max(1, ...trend.value.map((d) => d.total))
  return `${Math.max(8, Math.round((total / max) * 100))}%`
}

/** 快捷入口：按接口权限显隐，无权限的入口不出现，避免点进去 403 */
const shortcuts = computed(() =>
    [
      { path: '/autotest/testcase', icon: 'material-symbols:fact-check-outline', label: t('views.workbench.shortcut_cases'), perm: 'post' },
      { path: '/autotest/report', icon: 'material-symbols:assessment-outline', label: t('views.workbench.shortcut_reports') },
      { path: '/task/record', icon: 'material-symbols:history', label: t('views.workbench.shortcut_records') },
      { path: '/performance/scene', icon: 'material-symbols:speed', label: t('views.workbench.shortcut_perf') },
      { path: '/program/environment', icon: 'material-symbols:settings-suggest-outline', label: t('views.workbench.shortcut_env') },
      { path: '/program/tags', icon: 'material-symbols:label-outline', label: t('views.workbench.shortcut_tags') },
    ].filter((item) => !item.perm || hasApiPermissionBar(item.path)),
)

/** 快捷入口只按路由可达性过滤：菜单未下发时路由不存在，点进去会 404，这里以路由存在为判据 */
function hasApiPermissionBar(path) {
  return router.getRoutes().some((r) => r.path === path)
}

const welcomeMessage = computed(() => {
  const randomNumber = Math.floor(Math.random() * 101) + 1
  return t(`welcome.${randomNumber}`)
})
</script>

<style scoped>
/* 驾驶舱：纵向三段布局，全部使用 .kc-card 原语（描边分层、无投影） */
.cockpit {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
}

.cockpit-row {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: var(--kc-space-3);
}

@media (max-width: 1100px) {
  .cockpit-row {
    grid-template-columns: minmax(0, 1fr);
  }
}

/* ---------- 顶部 ---------- */
.cockpit-hero {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-4);
  padding: var(--kc-space-4);
}

.cockpit-hero__greeting {
  display: flex;
  align-items: center;
  min-width: 260px;
}

.kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: var(--kc-space-2);
  flex: 1;
  min-width: 260px;
  max-width: 640px;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: var(--kc-space-2) var(--kc-space-3);
  cursor: pointer;
}

.kpi__label {
  font-size: var(--kc-fs-xs);
  color: var(--n-text-color-3);
}

.kpi__value {
  font-size: var(--kc-fs-2xl);
  font-weight: var(--kc-fw-semibold);
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.kpi__value--error {
  color: var(--autotest-tone-error);
}

.kpi__hint {
  font-size: var(--kc-fs-2xs);
  color: var(--autotest-tone-error);
}

/* ---------- 面板 ---------- */
.cockpit-panel {
  padding: var(--kc-space-3) var(--kc-space-4);
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.cockpit-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-2);
  margin-bottom: var(--kc-space-3);
}

.panel-empty {
  padding: var(--kc-space-4) 0;
}

/* ---------- 趋势 ---------- */
.trend {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: var(--kc-space-2);
  height: 140px;
}

.trend__col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--kc-space-1);
  flex: 1;
  min-width: 0;
  height: 100%;
}

.trend__count {
  font-size: var(--kc-fs-2xs);
  color: var(--n-text-color-3);
  font-variant-numeric: tabular-nums;
}

.trend__bar-wrap {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
}

.trend__bar {
  width: 100%;
  max-width: 28px;
  margin: 0 auto;
  border-radius: var(--kc-radius-xs) var(--kc-radius-xs) 0 0;
  background: color-mix(in srgb, var(--primary-color) 55%, transparent);
  transition: height var(--kc-dur-base) ease;
}

.trend__bar--fail {
  background: color-mix(in srgb, var(--autotest-tone-error) 55%, transparent);
}

.trend__label {
  font-size: var(--kc-fs-2xs);
  color: var(--n-text-color-3);
}

/* ---------- 列表 ---------- */
.run-list {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.run-item {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  padding: var(--kc-space-1) var(--kc-space-2);
  border-radius: var(--kc-radius-xs);
  cursor: pointer;
  transition: background-color var(--kc-dur-hover) ease;
}

.run-item:hover {
  background: var(--kc-surface-subtle);
}

.run-item__name {
  flex: 1;
  min-width: 0;
  font-size: var(--kc-fs-sm);
}

.run-item__meta,
.run-item__time {
  font-size: var(--kc-fs-xs);
  color: var(--n-text-color-3);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* ---------- 快捷入口 ---------- */
.shortcut-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(128px, 1fr));
  gap: var(--kc-space-2);
}

.shortcut {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  padding: var(--kc-space-2) var(--kc-space-3);
  font-size: var(--kc-fs-sm);
  color: var(--n-text-color);
  cursor: pointer;
  text-align: left;
  font-family: inherit;
}

/* ---------- 项目卡 ---------- */
.project-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--kc-space-3);
}

.project-card {
  padding: var(--kc-space-3) var(--kc-space-4);
  cursor: pointer;
}

.project-card__head {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
}

.project-card__name {
  flex: 1;
  min-width: 0;
}

/* 描述固定两行高度：保证同排卡片等高，不因文案长短跳动 */
.project-card__desc {
  height: 40px;
  margin: var(--kc-space-1) 0 var(--kc-space-3);
  line-height: 20px;
}

.project-card__meta {
  display: flex;
  justify-content: space-between;
  gap: var(--kc-space-2);
}

.project-empty__hint {
  margin-bottom: var(--kc-space-3);
}
</style>
