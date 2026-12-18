<template>
  <SideLogo v-if="appStore.sidebarLogo" />
  <SideMenu />
</template>

<script setup>
import SideLogo from './components/SideLogo.vue'
import SideMenu from './components/SideMenu.vue'
import { useAppStore } from '@/store'

const appStore = useAppStore()
</script>
