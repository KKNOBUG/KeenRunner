<template>
  <AppPage :show-footer="false">
    <div flex-1 class="cockpit">
      <!-- ==================== 顶部：问候 + 指标（与项目卡同一骨架） ==================== -->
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
          <div
              v-for="item in kpis"
              :key="item.key"
              class="project-card kc-card kc-card--subtle kc-card--hover"
              @click="item.to && router.push(item.to)">
            <div class="project-card__head">
              <span class="project-card__name kc-title-section kc-ellipsis" :title="item.label">{{ item.label }}</span>
              <span v-if="item.badge" :class="toneTagClass(item.tone)">{{ item.badge }}</span>
            </div>
            <p class="kpi__desc">
              <span class="kpi__value" :class="item.tone ? `kpi__value--${item.tone}` : ''">{{ item.value }}</span>
            </p>
            <div class="project-card__meta kc-text-secondary">
              <span>{{ item.meta }}</span>
            </div>
          </div>
        </div>
      </section>

      <!-- ==================== 中部：最近执行 + 快捷入口 ==================== -->
      <div class="cockpit-row">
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

        <section class="cockpit-panel kc-card">
          <header class="cockpit-panel__head">
            <span class="kc-title-section">{{ $t('views.workbench.label_shortcut') }}</span>
          </header>
          <div class="shortcut-grid">
            <button
                v-for="item in shortcuts"
                :key="item.path"
                class="shortcut kc-card kc-card--subtle kc-card--hover"
                @click="router.push(item.path)">
              <TheIcon :icon="item.icon" :size="18" />
              <span>{{ item.label }}</span>
            </button>
          </div>
        </section>
      </div>

      <!-- ==================== 底部：项目卡 ==================== -->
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
/** 口径说明：全部来自已实现接口的 total，不做任何假数据 */
const counts = ref({ project: 0, case: 0, report: 0, failed: 0 })
const recentRuns = ref([])

/** 报告 state 为布尔：true=通过、false=失败（与测试报告列表同口径） */
const isOk = (row) => row?.case_state !== false

/** 时间戳 → MM-DD HH:mm */
function shortTime(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(5, 16) || '-'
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

/** 最近执行：取报告第一页（按时间倒序），只展示 8 条 */
async function loadRecentRuns() {
  if (!hasApiPermission('post', '/autotest/report/search')) return
  try {
    const res = await api.getApiReportList({ page: 1, page_size: 8 })
    const rows = res?.data || []
    const names = await loadCaseNames()
    recentRuns.value = rows.slice(0, 8).map((row) => ({
      report_code: row.report_code,
      ok: isOk(row),
      caseName: names.get(row.case_id) || `#${row.case_id ?? '-'}`,
      elapsed: row.case_elapsed ?? '-',
      time: shortTime(row.case_st_time),
    }))
  } catch (_) {
    recentRuns.value = []
  }
}

/** 指标：项目 / 用例 / 报告 / 失败报告，均为真实 total */
async function loadCounts() {
  const safe = async (fn) => {
    try {
      const res = await fn()
      return res?.total ?? (res?.data?.length || 0)
    } catch (_) {
      return 0
    }
  }
  const [project, cases, reports, failed] = await Promise.all([
    hasApiPermission('post', '/autotest/project/search')
        ? safe(() => api.getProjectList({ page: 1, page_size: 10, state: 0 }))
        : 0,
    hasApiPermission('post', '/autotest/case/search')
        ? safe(() => api.getApiTestcaseList({ page: 1, page_size: 10 }))
        : 0,
    hasApiPermission('post', '/autotest/report/search')
        ? safe(() => api.getApiReportList({ page: 1, page_size: 10 }))
        : 0,
    hasApiPermission('post', '/autotest/report/search')
        ? safe(() => api.getApiReportList({ page: 1, page_size: 10, case_state: false }))
        : 0,
  ])
  counts.value = { project, case: cases, report: reports, failed }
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
  await Promise.all([loadProjects(), loadCounts(), loadRecentRuns()])
})

/** 指标卡：与项目卡同一骨架（head/描述行/meta 行），点击跳到对应页面 */
const kpis = computed(() => [
  {
    key: 'project',
    label: t('views.workbench.label_number_of_items'),
    value: counts.value.project,
    meta: t('views.workbench.meta_project'),
    to: '/program/project',
  },
  {
    key: 'case',
    label: t('views.workbench.label_number_of_cases'),
    value: counts.value.case,
    meta: t('views.workbench.meta_case'),
    to: '/autotest/testcase',
  },
  {
    key: 'report',
    label: t('views.workbench.label_number_of_reports'),
    value: counts.value.report,
    meta: t('views.workbench.meta_report'),
    to: '/autotest/report',
  },
  {
    key: 'failed',
    label: t('views.workbench.label_number_of_failed'),
    value: counts.value.failed,
    meta: t('views.workbench.meta_failed'),
    tone: counts.value.failed ? 'error' : '',
    badge: counts.value.failed ? t('views.workbench.text_fail') : '',
    to: '/autotest/report',
  },
])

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
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: var(--kc-space-3);
  flex: 1;
  min-width: 260px;
}

/* 指标卡沿用 .project-card 骨架（同内边距/描边/圆角/悬浮），这里只调整数值行 */
.kpi__desc {
  display: flex;
  align-items: center;
  height: 40px;
  margin: var(--kc-space-1) 0 var(--kc-space-3);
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
