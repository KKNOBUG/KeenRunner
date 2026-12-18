<template>
  <div class="header-left" flex items-center min-w-0 flex-1>
    <MenuCollapse v-if="showCollapse" />
    <BreadCrumb v-if="showBreadcrumb" ml-15 hidden sm:block />
    <slot name="nav" />
  </div>
  <div class="header-tools" ml-auto flex items-center flex-shrink-0>
    <Languages />
    <ThemeMode />
    <GithubSite />
    <FullScreen />
    <PreferencesButton />
    <UserAvatar />
  </div>
</template>

<script setup>
import BreadCrumb from './components/BreadCrumb.vue'
import MenuCollapse from './components/MenuCollapse.vue'
import FullScreen from './components/FullScreen.vue'
import UserAvatar from './components/UserAvatar.vue'
import GithubSite from './components/GithubSite.vue'
import ThemeMode from './components/ThemeMode.vue'
import Languages from './components/Languages.vue'
import PreferencesButton from './components/PreferencesButton.vue'

defineOptions({ name: 'AppHeader' })

defineProps({
  /** 垂直/双列布局显示折叠按钮；水平布局的导航在顶部菜单里，无需折叠 */
  showCollapse: { type: Boolean, default: true },
  showBreadcrumb: { type: Boolean, default: true },
})
</script>

<style scoped>
.header-left {
  min-width: 0;
}

.header-tools {
  gap: 0;
}
</style>
