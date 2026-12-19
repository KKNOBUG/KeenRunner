<template>
  <AppPage :show-footer="false">
    <div flex-1>
      <!--   信息栏   -->
      <n-card rounded-10>
        <div flex flex-wrap items-center justify-between gap-10>
          <div flex items-center>
            <img rounded-full width="80" :src="userStore.avatar"/>
            <div ml-10>
              <p text-20 font-semibold>
                {{ $t('views.workbench.text_hello', {timer: currentTimePeriod(regards=true), alias: userStore.alias, username: userStore.username}) }}
              </p>
              <p mt-5 text-14 op-60>{{ $t('views.workbench.text_welcome', {welcome: welcomeMessage}) }}</p>
              <p mt-5 text-14 op-60>{{ $t('views.workbench.text_last_login', {lastLogin: userStore.lastLogin}) }}</p>
            </div>
          </div>
          <div class="statistic-container">
            <n-space :size="20" :wrap="false">
              <n-card v-for="item in statisticData" :key="item.id" class="statistic-card">
                <n-statistic v-bind="item"></n-statistic>
              </n-card>
            </n-space>
          </div>
        </div>
      </n-card>

      <!--   项目栏：真实项目卡片，无数据时给可操作的空状态（不再铺 12 张假卡片）   -->
      <n-card
          :title="$t('views.workbench.label_project')"
          size="small"
          :segmented="true"
          mt-15
          rounded-10>
        <template #header-extra>
          <n-button text type="primary" @click="goProjects">{{ $t('views.workbench.label_view_all') }}</n-button>
        </template>
        <n-spin :show="projectLoading">
          <div v-if="projectList.length" class="project-grid">
            <n-card
                v-for="item in projectList"
                :key="item.project_id"
                class="project-card"
                size="small"
                :bordered="true"
                @click="goProjects">
              <div class="project-card__head">
                <span class="project-card__name" :title="item.project_name">{{ item.project_name || '-' }}</span>
                <span v-if="item.project_state" :class="toneTagClass(stateTone(item.project_state))">
                  {{ item.project_state }}
                </span>
              </div>
              <p class="project-card__desc" :title="item.project_desc || ''">
                {{ item.project_desc || $t('views.workbench.text_no_desc') }}
              </p>
              <div class="project-card__meta">
                <span v-if="item.project_phase">{{ item.project_phase }}</span>
                <span>{{ formatDateTime(item.updated_time) || '-' }}</span>
              </div>
            </n-card>
          </div>
          <n-empty v-else :description="$t('views.workbench.text_empty_project')" class="project-empty">
            <template #extra>
              <p class="project-empty__hint">{{ $t('views.workbench.text_empty_project_hint') }}</p>
              <n-button size="small" type="primary" secondary @click="goProjects">
                {{ $t('views.workbench.text_go_project') }}
              </n-button>
            </template>
          </n-empty>
        </n-spin>
      </n-card>
    </div>
  </AppPage>
</template>

<script setup>
defineOptions({ name: 'Workbench' })
import {onMounted, ref} from 'vue'
import {useRouter} from 'vue-router'
import {useUserStore} from '@/store'
import {useI18n} from 'vue-i18n'
import {currentTimePeriod, formatDateTime} from '@/utils'
import {toneTagClass} from '@/utils/common/toneTag'
import {useApiPermission} from '@/composables'
import api from '@/api'

const {t} = useI18n({useScope: 'global'})
const router = useRouter()
const {hasApiPermission} = useApiPermission()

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

/** 无查询权限时不发请求，直接展示空状态，避免每次进工作台都弹 403 */
async function loadProjects() {
  if (!hasApiPermission('post', '/autotest/project/search')) return
  projectLoading.value = true
  try {
    // 后端 page_size 下限为 10，先取一页再本地截断到 6，避免触发参数校验
    const res = await api.getProjectList({page: 1, page_size: 10, state: 0})
    projectList.value = (res?.data || []).slice(0, PROJECT_CARD_LIMIT)
  } catch (_) {
    projectList.value = []
  } finally {
    projectLoading.value = false
  }
}

onMounted(loadProjects)

// 生成 1 到 101 之间的随机数字字符串
const randomNumber = Math.floor(Math.random() * 101) + 1
const randomNumberStr = randomNumber.toString()

// 拼接字符串
const welcomeMessage = computed(() => {
  return t(`welcome.${randomNumberStr}`)
})

const statisticData = computed(() => [
  {
    id: 0,
    label: t('views.workbench.label_number_of_items'),
    value: '2',
  },
  {
    id: 1,
    label: t('views.workbench.label_number_of_apis'),
    value: '107',
  },
  {
    id: 2,
    label: t('views.workbench.label_number_of_ui_cases'),
    value: '288',
  },
  {
    id: 3,
    label: t('views.workbench.label_number_of_api_cases'),
    value: '25',
  },
  {
    id: 4,
    label: t('views.workbench.label_number_of_tasks'),
    value: '25',
  },
])

const userStore = useUserStore()
</script>

<style scoped>
.statistic-container {
  max-width: 55%; /* 设置最大宽度 */
  overflow-x: auto; /* 超出宽度时显示横向滚动条 */
}

/* 窄屏：统计卡片换行到问候语下方，避免挤压标题成一字一行 */
@media (max-width: 900px) {
  .statistic-container {
    max-width: 100%;
  }
}

/*
 * 卡片悬浮反馈：只改描边与底色，不用投影。
 * 旧写法 hover:card-shadow 是写死的黑色投影（0 5px 12px 4px #00000017）——浅色下是一圈发亮的光晕，
 * 深色下黑投影压黑底等于没有反馈；改用「描边提亮 + 底色抬起」后深浅色表现一致。
 */
.statistic-card {
  width: 150px;
  padding: 8px;
  border: 1px solid var(--n-border-color);
  border-radius: 12px;
  background-color: var(--n-color-embedded);
  transition: border-color 0.2s, background-color 0.2s, transform 0.2s;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.statistic-card:hover {
  border-color: color-mix(in srgb, var(--primary-color) 45%, var(--n-border-color));
  background-color: var(--n-color);
  transform: translateY(-1px);
}

/* 项目卡片：等宽栅格自适应，最高两行；内容三级层次（名称/描述/元信息） */
.project-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: 12px;
}

.project-card {
  border: 1px solid var(--n-border-color);
  border-radius: 12px;
  background-color: var(--n-color-embedded);
  transition: border-color 0.2s, background-color 0.2s, transform 0.2s;
}

.project-card:hover {
  border-color: color-mix(in srgb, var(--primary-color) 45%, var(--n-border-color));
  background-color: var(--n-color);
  transform: translateY(-1px);
}

.project-card__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.project-card__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--n-text-color);
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* 描述固定两行，超出省略：保证同排卡片等高、不因文案长短跳动 */
.project-card__desc {
  display: -webkit-box;
  overflow: hidden;
  height: 40px;
  margin: 6px 0 10px;
  font-size: 12px;
  line-height: 20px;
  color: var(--n-text-color-3);
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.project-card__meta {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--n-text-color-3);
}

.project-empty {
  padding: 24px 0;
}

.project-empty__hint {
  margin-bottom: 12px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--n-text-color-3);
}
</style>
