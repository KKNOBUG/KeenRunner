<template>
  <AppPage class="login-page" :show-footer="true" bg-cover :style="loginBackgroundStyle">
    <div
        class="m-auto max-w-1500 min-w-345 f-c-c bg-white bg-opacity-60 p-15 card-shadow kc-illustration-down"
        dark:bg-dark
    >
      <div class="login-illustration" hidden w-380 px-20 py-35 md:block>
        <icon-custom-front-page pt-10 text-300 color-primary></icon-custom-front-page>
      </div>

      <div w-320 flex-col px-20 py-35>
        <div class="login-brand">
          <icon-custom-logo-new class="login-brand__logo"/>
          <span class="login-brand__name">{{ $t('app_name') }}</span>
        </div>
        <div mt-30>
          <n-input
              v-model:value="loginInfo.username"
              autofocus
              class="h-50 items-center pl-10 text-16"
              placeholder="admin"
              :maxlength="20"
          />
        </div>
        <div mt-30>
          <n-input
              v-model:value="loginInfo.password"
              class="h-50 items-center pl-10 text-16"
              type="password"
              show-password-on="mousedown"
              placeholder="KFuser01@!"
              @keypress.enter="handleLogin"
          />
        </div>

        <div mt-20>
          <n-button
              h-50
              w-full
              rounded-5
              text-16
              type="primary"
              :loading="loading"
              @click="handleLogin"
          >
            {{ $t('views.login.text_login') }}
          </n-button>
        </div>
      </div>
    </div>
  </AppPage>
</template>

<script setup>
import { computed } from 'vue'
import {lStorage, setToken, setRefreshToken} from '@/utils'
import {clearPublicKeyCache, encryptPassword} from '@/utils/crypto'
import bgImg from '@/assets/images/login_bg.webp'
import bgImgDark from '@/assets/images/login_bg_dark.webp'
import api from '@/api'
import {addDynamicRoutes} from '@/router'
import {useI18n} from 'vue-i18n'
import {useRoute, useRouter} from "vue-router";
import {useAppStore, useUserStore, useTagsStore} from "@/store";

const appStore = useAppStore()
const router = useRouter()
const {query} = useRoute()
const {t} = useI18n({useScope: 'global'})

const loginInfo = ref({
  username: '',
  password: '',
})

/**
 * 登录页背景：浅色/深色各用一套同构插画（login_bg.webp / login_bg_dark.webp），
 * 深色图为浅色图的暗色版本，保留相同构图与六边形纹理，不叠加遮罩。
 */
const loginBackgroundStyle = computed(() => ({
  backgroundImage: `url(${appStore.isDark ? bgImgDark : bgImg})`,
}))

initLoginInfo()

function initLoginInfo() {
  const localLoginInfo = lStorage.get('loginInfo')
  if (!localLoginInfo?.username) return
  loginInfo.value.username = localLoginInfo.username
  // 历史版本曾把明文密码写入 localStorage，这里只保留账号并覆写旧记录
  if (localLoginInfo.password) {
    lStorage.set('loginInfo', {username: localLoginInfo.username})
  }
}

const loading = ref(false)

async function handleLogin() {
  const {username, password} = loginInfo.value
  if (!username || !password) {
    $message.warning(t('views.login.message_input_username_password'))
    return
  }
  // 超长密码不做截断（截断会改变用户输入导致永远登不上），直接提示修改
  if (password.length > 32) {
    $message.error(t('views.login.message_password_too_long'))
    return
  }
  try {
    loading.value = true
    $message.loading(t('views.login.message_login_success'))
    // 登录密码与后端口令哈希校验同理，传输前用传输公钥加密，避免请求体出现明文
    let encryptedPassword
    try {
      encryptedPassword = await encryptPassword(password)
    } catch (e) {
      console.error('密码加密异常：', e)
      $message.error(t('views.login.message_encrypt_failed'))
      return
    }
    const res = await api.login({username, password: encryptedPassword})
    $message.success(t('views.login.message_login_success'))
    lStorage.set('loginInfo', {username})

    // 登录成功后设置 token
    setToken(res.data.access_token)
    setRefreshToken(res.data.refresh_token)
    const userStore = useUserStore()
    userStore.setUserInfo(res.data)

    await addDynamicRoutes()
    // 重新登录统一进入工作台，并清空其他导航标签（工作台页签始终保留）
    useTagsStore().resetTags()
    await router.push('/')
  } catch (e) {
    // 后端报密文解密失败时清公钥缓存，下次登录重新拉取（应对密钥轮换）
    if (String(e?.message || '').includes('密文')) clearPublicKeyCache()
    console.error('登录异常：', e.error)
  } finally {
    loading.value = false
  }
}
</script>

<style>
/* 本文件 !important：登录插画为内联 SVG，需强压覆盖其填充色 */
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 登录页根容器：保证背景图铺满、居中，不随图片原始尺寸重复平铺 */
.login-page {
  background-position: center;
  background-repeat: no-repeat;
  background-size: cover;
}

/*
 * 深色卡片：card-shadow 是浅色投影（黑），在深底上几乎看不见，卡片会显得"贴"在背景上。
 * 改用 1px 内描边界定边界 + 柔和大范围外投影做悬浮感；都是 box-shadow，不占布局、不影响任何元素位置。
 */
html.dark .card-shadow {
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.07),
    0 24px 60px -28px var(--kc-shadow-login);
}

/*
 * 插画自带一块近白色的地面椭圆（#fafafa 内联填充）：浅色卡片上它和背景几乎同色、看不出边界，
 * 深色卡片上却会变成一块突兀的白盘，让插画看起来比浅色版更大。
 * 深色下把它置为透明；该 fill 是 SVG 内联样式，只能用 !important 覆盖（原因见下述规则）。
 */
html.dark .login-illustration #freepik--floor--inject-266 {
  fill: transparent !important;
}

/*
 * 品牌行：固定 50px 行高 + flex 居中 + line-height:1，
 * 深浅色下几何完全一致（不受字体行高与主题差异影响）。
 */
.login-brand {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--kc-space-2);
  height: 50px;
}

.login-brand__logo {
  font-size: 50px;
  line-height: 1;
  color: var(--primary-color);
}

.login-brand__name {
  font-size: var(--kc-fs-2xl);
  line-height: 1;
  font-weight: 400;
  color: #6a6a6a;
}

html.dark .login-brand__name {
  color: #e7e9ee;
}
</style>
