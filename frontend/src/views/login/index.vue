<template>
  <AppPage :show-footer="true" bg-cover :style="{ backgroundImage: `url(${bgImg})` }">
    <div
        style="transform: translateY(25px)"
        class="m-auto max-w-1500 min-w-345 f-c-c rounded-10 bg-white bg-opacity-60 p-15 card-shadow"
        dark:bg-dark
    >
      <div hidden w-380 px-20 py-35 md:block>
        <icon-custom-front-page pt-10 text-300 color-primary></icon-custom-front-page>
      </div>

      <div w-320 flex-col px-20 py-35>
        <h5 f-c-c text-24 font-normal color="#6a6a6a">
          <icon-custom-logo-new mr-10 text-50 color-primary/>
          {{ $t('app_name') }}
        </h5>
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
import {lStorage, setToken} from '@/utils'
import {clearPublicKeyCache, encryptPassword} from '@/utils/crypto'
import bgImg from '@/assets/images/login_bg.webp'
import api from '@/api'
import {addDynamicRoutes} from '@/router'
import {useI18n} from 'vue-i18n'
import {useRoute, useRouter} from "vue-router";
import {useUserStore, useTagsStore} from "@/store";

const router = useRouter()
const {query} = useRoute()
const {t} = useI18n({useScope: 'global'})

const loginInfo = ref({
  username: '',
  password: '',
})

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
    // debugger
    setToken(res.data.access_token)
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
