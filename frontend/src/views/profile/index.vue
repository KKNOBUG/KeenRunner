<script setup>
import { computed, onMounted, ref } from 'vue'
import { NButton, NCard } from 'naive-ui'
import CommonPage from '@/components/page/CommonPage.vue'
import TheIcon from '@/components/icon/TheIcon.vue'
import { useUserStore } from '@/store'
import { useProfile } from '@/composables'
import ProfileEditModal from './components/ProfileEditModal.vue'
import PasswordChangeModal from './components/PasswordChangeModal.vue'

const userStore = useUserStore()
const {
  primaryRoleName,
  stateText,
  joinDate,
  joinDays,
  apiCount,
  moduleCount,
  roleCount,
  roleSummary,
} = useProfile()

const showEditModal = ref(false)
const showPasswordModal = ref(false)

const infoItems = computed(() => [
  { label: '邮箱', value: userStore.email, icon: 'material-symbols:mail-outline' },
  { label: '手机号', value: userStore.phone, icon: 'material-symbols:call-outline' },
  { label: '注册时间', value: userStore.createdTime, icon: 'material-symbols:calendar-month-outline' },
  { label: '最后登录', value: userStore.lastLogin, icon: 'material-symbols:schedule-outline' },
])

const statCards = computed(() => [
  {
    label: '我的权限',
    value: apiCount.value,
    suffix: '项可操作接口',
    icon: 'material-symbols:link-rounded',
    tone: 'green',
  },
  {
    label: '我的模块',
    value: moduleCount.value,
    suffix: '个可访问模块',
    icon: 'material-symbols:grid-view-outline-rounded',
    tone: 'blue',
  },
  {
    label: '我的角色',
    value: roleCount.value,
    suffix: roleSummary.value,
    icon: 'material-symbols:shield-person-outline-rounded',
    tone: 'purple',
  },
  {
    label: '我的加入',
    value: joinDays.value ?? '—',
    suffix: `天, 注册于 ${joinDate.value}`,
    icon: 'material-symbols:calendar-today-outline-rounded',
    tone: 'cyan',
  },
])

onMounted(() => {
  // 刷新用户信息：登录响应中的 last_login 为更新前快照，roles/created_time 由 get_userinfo 提供
  userStore.getUserInfo()
})
</script>

<template>
  <CommonPage :show-header="false">
    <div class="profile-page">
      <!-- 页头 -->
      <header class="profile-header">
        <div class="profile-title">
          <div class="profile-title-icon">
            <TheIcon icon="material-symbols:person-rounded" :size="22" />
          </div>
          <div class="profile-title-text">
            <h1>个人中心</h1>
            <p>查看你的账户信息、角色与平台权限</p>
          </div>
        </div>
        <div class="profile-actions">
          <NButton secondary @click="showEditModal = true">
            <template #icon>
              <TheIcon icon="material-symbols:edit-outline" :size="15" />
            </template>
            编辑资料
          </NButton>
          <NButton type="primary" @click="showPasswordModal = true">
            <template #icon>
              <TheIcon icon="material-symbols:lock-outline" :size="15" />
            </template>
            修改密码
          </NButton>
        </div>
      </header>

      <div class="profile-body">
        <!-- 身份与账户信息卡 -->
        <NCard class="profile-card identity-card" content-style="padding: var(--kc-space-6) 36px;">
          <div class="identity-side">
            <!-- 头像与顶部导航栏同口径：始终展示 avatar 字段图片（getter 内置默认头像回落） -->
            <div class="identity-avatar">
              <img :src="userStore.avatar" alt="用户头像" />
            </div>
            <div class="identity-name">{{ userStore.alias || userStore.username }}</div>
            <div class="identity-sub">@{{ userStore.username }} · ID {{ userStore.userId }}</div>
            <div class="identity-tags">
              <span class="tag tag-role">
                <TheIcon icon="material-symbols:shield-person-outline-rounded" :size="13" />
                {{ primaryRoleName }}
              </span>
              <span class="tag tag-state">
                <i class="tag-dot" />
                {{ stateText }}
              </span>
            </div>
          </div>

          <div class="identity-divider" />

          <div class="info-grid">
            <div v-for="item in infoItems" :key="item.label" class="info-item">
              <div class="info-icon">
                <TheIcon :icon="item.icon" :size="18" />
              </div>
              <div class="info-text">
                <span class="info-label">{{ item.label }}</span>
                <span class="info-value" :title="item.value">{{ item.value || '—' }}</span>
              </div>
            </div>
          </div>
        </NCard>

        <!-- 统计卡片组 -->
        <div class="stats-grid">
          <NCard
            v-for="card in statCards"
            :key="card.label"
            class="profile-card stat-card"
            content-style="padding: var(--kc-space-5) var(--kc-space-5);"
          >
            <div class="stat-icon" :class="`stat-icon-${card.tone}`">
              <TheIcon :icon="card.icon" :size="20" />
            </div>
            <div class="stat-label">{{ card.label }}</div>
            <div class="stat-line">
              <span class="stat-value">{{ card.value }}</span>
              <span class="stat-suffix" :title="card.suffix">{{ card.suffix }}</span>
            </div>
            <TheIcon :icon="card.icon" :size="72" class="stat-deco" :class="`stat-deco-${card.tone}`" />
          </NCard>
        </div>
      </div>
    </div>

    <ProfileEditModal v-model:show="showEditModal" />
    <PasswordChangeModal v-model:show="showPasswordModal" />
  </CommonPage>
</template>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.profile-page {
  padding: 2px;
}

/* ==================== 页头 ==================== */
.profile-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--kc-space-3);
  margin-bottom: var(--kc-space-4);
}

.profile-title {
  display: flex;
  align-items: center;
  gap: var(--kc-space-3);
}

.profile-title-icon {
  width: 42px;
  height: 42px;
  border-radius: var(--kc-radius-md);
  corner-shape: squircle;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary-color, #f4511e);
  background: color-mix(in srgb, var(--primary-color, #f4511e) 12%, transparent);
}

.profile-title-text h1 {
  margin: 0;
  font-size: var(--kc-fs-xl);
  font-weight: 700;
}

.profile-title-text p {
  margin: 2px 0 0;
  font-size: var(--kc-fs-sm);
  opacity: 0.6;
}

.profile-actions {
  display: flex;
  gap: var(--kc-space-2);
}

/* ==================== 卡片通用（圆角对齐环境配置模态框内卡 16px squircle） ==================== */
.profile-card {
  border-radius: var(--kc-radius-lg);
  corner-shape: squircle;
  overflow: hidden;
  box-shadow: 0 2px 10px color-mix(in srgb, var(--n-border-color) 18%, transparent);
}

.profile-body {
  display: flex;
  align-items: stretch;
  gap: var(--kc-space-4);
}

/* ==================== 身份与账户信息卡 ==================== */
.identity-card {
  flex: 1.25;
  min-width: 0;
}

.identity-card :deep(.n-card__content) {
  display: flex;
  align-items: center;
  gap: 36px;
  height: 100%;
}

.identity-side {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  min-width: 190px;
}

.identity-avatar {
  width: 112px;
  height: 112px;
  border-radius: 50%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: color-mix(in srgb, var(--n-border-color) 20%, transparent);
}

.identity-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.identity-name {
  margin-top: var(--kc-space-4);
  font-size: var(--kc-fs-xl);
  font-weight: 700;
}

.identity-sub {
  margin-top: var(--kc-space-1);
  font-size: var(--kc-fs-sm);
  opacity: 0.55;
}

.identity-tags {
  margin-top: var(--kc-space-3);
  display: flex;
  gap: var(--kc-space-2);
}

.tag {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-1);
  padding: var(--kc-space-1) var(--kc-space-3);
  border-radius: var(--kc-radius-pill);
  font-size: var(--kc-fs-xs);
  font-weight: 600;
  color: var(--autotest-tone-success);
  background: color-mix(in srgb, var(--autotest-tone-success) 14%, transparent);
}

.tag-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--autotest-tone-success);
}

.identity-divider {
  width: 1px;
  align-self: stretch;
  background: var(--n-border-color);
}

.info-grid {
  flex: 1;
  min-width: 0;
  display: grid;
  /* 邮箱/手机号/注册时间/最后登录四项竖向单列排列 */
  grid-template-columns: 1fr;
  gap: var(--kc-space-4);
  align-content: center;
}

.info-item {
  display: flex;
  align-items: center;
  gap: var(--kc-space-3);
  min-width: 0;
}

.info-icon {
  width: 38px;
  height: 38px;
  flex: none;
  border-radius: var(--kc-radius-md);
  corner-shape: squircle;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--primary-color, #f4511e);
  background: color-mix(in srgb, var(--primary-color, #f4511e) 10%, transparent);
}

.info-text {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-1);
  min-width: 0;
}

.info-label {
  font-size: var(--kc-fs-xs);
  opacity: 0.55;
}

.info-value {
  font-size: var(--kc-fs-md);
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ==================== 统计卡片 ==================== */
.stats-grid {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--kc-space-4);
}

.stat-card {
  position: relative;
}

.stat-icon {
  width: 40px;
  height: 40px;
  border-radius: var(--kc-radius-md);
  corner-shape: squircle;
  display: flex;
  align-items: center;
  justify-content: center;
}

.stat-icon-green {
  color: var(--autotest-tone-success);
  background: color-mix(in srgb, var(--autotest-tone-success) 12%, transparent);
}

.stat-icon-blue {
  color: var(--autotest-tone-info);
  background: color-mix(in srgb, var(--autotest-tone-info) 12%, transparent);
}

.stat-icon-purple {
  color: #8b5cf6;
  background: rgba(139, 92, 246, 0.12);
}

.stat-icon-cyan {
  color: #0891b2;
  background: rgba(6, 182, 212, 0.12);
}

.stat-label {
  margin-top: var(--kc-space-3);
  font-size: var(--kc-fs-sm);
  opacity: 0.6;
}

.stat-line {
  margin-top: var(--kc-space-1);
  display: flex;
  align-items: baseline;
  gap: var(--kc-space-2);
  min-width: 0;
}

.stat-value {
  font-size: var(--kc-fs-2xl);
  font-weight: 700;
  line-height: 1.1;
}

.stat-suffix {
  font-size: var(--kc-fs-xs);
  opacity: 0.55;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 右下角装饰图形：大号低透明图标，贴近参考图的淡色点缀 */
.stat-deco {
  position: absolute;
  right: -10px;
  bottom: -12px;
  opacity: 0.07;
  transform: rotate(-12deg);
  pointer-events: none;
}

.stat-deco-green { color: var(--autotest-tone-success); }
.stat-deco-blue { color: var(--autotest-tone-info); }
.stat-deco-purple { color: #8b5cf6; }
.stat-deco-cyan { color: #0891b2; }

/* ==================== 暗色与响应式 ==================== */

@media (max-width: 1200px) {
  .profile-body {
    flex-direction: column;
  }
}

@media (max-width: 720px) {
  .identity-card :deep(.n-card__content) {
    flex-direction: column;
  }

  .identity-divider {
    display: none;
  }

  .stats-grid {
    grid-template-columns: 1fr;
  }
}
</style>
