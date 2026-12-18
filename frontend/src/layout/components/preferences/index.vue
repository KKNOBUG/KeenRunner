<template>
  <n-drawer
      v-model:show="appStore.preferencesVisible"
      :width="drawerWidth"
      placement="right"
      :auto-focus="false"
      @update:show="handleShowUpdate"
  >
    <n-drawer-content
        closable
        :native-scrollbar="false"
        body-content-style="padding: 0; height: 100%;"
    >
      <template #header>
        <div class="pref-head">
          <span class="pref-head__title">偏好设置</span>
          <span class="pref-head__hint">实时生效 · 仅保存在本机</span>
        </div>
      </template>

      <div class="pref-shell" :class="{ 'is-entering': appStore.preferencesVisible }">
        <nav class="pref-tabs" role="tablist" aria-label="偏好设置分类">
          <button
              v-for="tab in TABS"
              :key="tab.key"
              type="button"
              role="tab"
              class="pref-tab"
              :class="{ 'is-active': activeTab === tab.key }"
              :aria-selected="activeTab === tab.key"
              @click="activeTab = tab.key"
          >
            <TheIcon :icon="tab.icon" :size="14" />
            <span>{{ tab.label }}</span>
          </button>
        </nav>

        <div class="pref-body overlay-scroll">
          <!-- ==================== 外观 ==================== -->
          <template v-if="activeTab === 'appearance'">
            <PrefSection title="主题模式" desc="深色模式使用深灰底与柔化文字，避免纯黑底上的发光感。">
              <div class="mode-grid" role="radiogroup" aria-label="主题模式">
                <button
                    v-for="mode in THEME_MODE_OPTIONS"
                    :key="mode.key"
                    type="button"
                    class="mode-card"
                    :class="{ 'is-active': appStore.themeMode === mode.key }"
                    role="radio"
                    :aria-checked="appStore.themeMode === mode.key"
                    @click="appStore.setThemeMode(mode.key)"
                >
                  <span class="mode-preview" :class="`is-${mode.key}`" aria-hidden="true">
                    <i class="mode-preview__bar" />
                    <i class="mode-preview__block" />
                  </span>
                  <span class="mode-card__label">
                    <TheIcon :icon="mode.icon" :size="13" />
                    {{ mode.label }}
                  </span>
                </button>
              </div>
            </PrefSection>

            <PrefSection title="主题色" desc="同步到按钮、选中态、链接与图表强调色；深色下自动提亮，保持可读。">
              <div class="swatch-grid" role="radiogroup" aria-label="主题色">
                <button
                    v-for="preset in visibleBrandPresets"
                    :key="preset.key"
                    type="button"
                    class="swatch"
                    :class="{ 'is-active': isPresetActive(preset) }"
                    :style="{ '--swatch': preset.color }"
                    :title="`${preset.label}（${preset.color}）`"
                    role="radio"
                    :aria-checked="isPresetActive(preset)"
                    @click="appStore.setPrimaryColor(preset.color)"
                >
                  <span class="swatch__dot">
                    <TheIcon v-if="isPresetActive(preset)" icon="mdi:check-bold" :size="13" />
                  </span>
                  <span class="swatch__label">{{ preset.label }}</span>
                </button>
              </div>
              <button
                  v-if="hiddenBrandPresetCount > 0"
                  type="button"
                  class="swatch-more"
                  @click="showAllBrandPresets = !showAllBrandPresets"
              >
                {{ showAllBrandPresets ? '收起' : `展开全部 ${BRAND_PRESETS.length} 色` }}
                <TheIcon :icon="showAllBrandPresets ? 'mdi:chevron-up' : 'mdi:chevron-down'" :size="12" />
              </button>
            </PrefSection>

            <PrefSection title="无障碍" desc="面向色觉障碍与视疲劳用户的显示优化，开关即时生效。">
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">灰色模式</span>
                  <span class="pref-row__desc">整站去色，仅保留明暗层次，便于色觉障碍用户识别结构</span>
                </div>
                <n-switch
                    :value="appStore.grayscale"
                    size="small"
                    @update:value="(value) => appStore.setPreferences({ grayscale: value })"
                />
              </div>
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">减少动效</span>
                  <span class="pref-row__desc">收敛过渡与入场动画，长时间停留更不易疲劳</span>
                </div>
                <n-switch
                    :value="appStore.reduceMotion"
                    size="small"
                    @update:value="(value) => appStore.setPreferences({ reduceMotion: value })"
                />
              </div>
            </PrefSection>
          </template>

          <!-- ==================== 布局 ==================== -->
          <template v-else-if="activeTab === 'layout'">
            <PrefSection title="布局模式" desc="布局切换会即时重排导航与内容区，不影响已打开的页签与页面状态。">
              <div class="layout-list" role="radiogroup" aria-label="布局模式">
                <button
                    v-for="preset in LAYOUT_PRESETS"
                    :key="preset.key"
                    type="button"
                    class="layout-card"
                    :class="{ 'is-active': appStore.layoutMode === preset.key }"
                    role="radio"
                    :aria-checked="appStore.layoutMode === preset.key"
                    @click="appStore.setLayoutMode(preset.key)"
                >
                  <span class="layout-mini" :class="`is-${preset.key}`" aria-hidden="true">
                    <i class="layout-mini__top" />
                    <i class="layout-mini__left" />
                    <i class="layout-mini__sub" />
                    <i class="layout-mini__main" />
                  </span>
                  <span class="layout-card__body">
                    <span class="layout-card__title">{{ preset.label }}</span>
                    <span class="layout-card__desc">{{ preset.desc }}</span>
                  </span>
                  <span v-if="appStore.layoutMode === preset.key" class="layout-card__check">
                    <TheIcon icon="mdi:check-bold" :size="12" />
                  </span>
                </button>
              </div>
            </PrefSection>

            <!-- ---------- 顶栏 ---------- -->
            <PrefSection title="顶栏" desc="承载面包屑与右侧工具区；水平布局下同时承载主导航。">
              <div class="pref-rows">
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">显示顶栏</span>
                    <span class="pref-row__desc">{{ isHorizontal ? '水平布局的导航位于顶栏，需保持显示' : '关闭后由右上角悬浮按钮兜底进入设置' }}</span>
                  </div>
                  <n-switch
                      :value="appStore.showHeader"
                      size="small"
                      :disabled="isHorizontal"
                      @update:value="(value) => appStore.setPreferences({ showHeader: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">固定顶栏</span>
                    <span class="pref-row__desc">内容滚动时顶栏常驻，长页面不必回顶</span>
                  </div>
                  <n-switch
                      :value="appStore.fixedHeader"
                      size="small"
                      :disabled="!appStore.showHeader"
                      @update:value="(value) => appStore.setPreferences({ fixedHeader: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">背景渐变</span>
                    <span class="pref-row__desc">在选定底色上做同色系渐变，层次更柔和</span>
                  </div>
                  <n-switch
                      :value="appStore.headerGradient"
                      size="small"
                      :disabled="!appStore.headerBgColor"
                      @update:value="(value) => appStore.setPreferences({ headerGradient: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">顶栏背景</span>
                    <span class="pref-row__desc">{{ appStore.headerBgColor || '跟随主题' }}</span>
                  </div>
                  <n-color-picker
                      class="pref-color"
                      :value="appStore.headerBgColor || fallbackSurfaceColor"
                      size="small"
                      :show-alpha="false"
                      :modes="['hex']"
                      @update:value="(value) => appStore.setPreferences({ headerBgColor: value || '' })"
                  />
                  <n-button text size="tiny" :disabled="!appStore.headerBgColor" @click="appStore.setPreferences({ headerBgColor: '' })">重置</n-button>
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">默认字体颜色</span>
                    <span class="pref-row__desc">{{ appStore.headerTextColor || '跟随主题' }}</span>
                  </div>
                  <n-color-picker
                      class="pref-color"
                      :value="appStore.headerTextColor || fallbackTextColor"
                      size="small"
                      :show-alpha="false"
                      :modes="['hex']"
                      @update:value="(value) => appStore.setPreferences({ headerTextColor: value || '' })"
                  />
                  <n-button text size="tiny" :disabled="!appStore.headerTextColor" @click="appStore.setPreferences({ headerTextColor: '' })">重置</n-button>
                </div>
              </div>
            </PrefSection>

            <!-- ---------- 侧边栏 ---------- -->
            <PrefSection title="侧边栏" desc="主导航区域；自定义深色底时请同时调整字体色，保证对比度。">
              <div class="pref-rows">
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">显示侧边栏</span>
                    <span class="pref-row__desc">{{ isHorizontal ? '水平布局使用顶部导航，不展示侧边栏' : '关闭后主导航不可见，请谨慎' }}</span>
                  </div>
                  <n-switch
                      :value="appStore.showSidebar"
                      size="small"
                      :disabled="isHorizontal"
                      @update:value="(value) => appStore.setPreferences({ showSidebar: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">折叠侧边栏</span>
                    <span class="pref-row__desc">只保留图标，为内容区让出宽度</span>
                  </div>
                  <n-switch
                      :value="appStore.collapsed"
                      size="small"
                      :disabled="!showSiderAvailable"
                      @update:value="(value) => appStore.setSidebarCollapsed(value)"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">显示 Logo</span>
                    <span class="pref-row__desc">关闭后侧栏顶部只保留菜单</span>
                  </div>
                  <n-switch
                      :value="appStore.sidebarLogo"
                      size="small"
                      :disabled="!showSiderAvailable"
                      @update:value="(value) => appStore.setPreferences({ sidebarLogo: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">手风琴菜单</span>
                    <span class="pref-row__desc">展开一个分组时自动收起其他分组</span>
                  </div>
                  <n-switch
                      :value="appStore.sidebarAccordion"
                      size="small"
                      :disabled="!showSiderAvailable"
                      @update:value="(value) => appStore.setPreferences({ sidebarAccordion: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">背景渐变</span>
                    <span class="pref-row__desc">在选定底色上做同色系渐变</span>
                  </div>
                  <n-switch
                      :value="appStore.sidebarGradient"
                      size="small"
                      :disabled="!appStore.sidebarBgColor"
                      @update:value="(value) => appStore.setPreferences({ sidebarGradient: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">侧边栏背景</span>
                    <span class="pref-row__desc">{{ appStore.sidebarBgColor || '跟随主题' }}</span>
                  </div>
                  <n-color-picker
                      class="pref-color"
                      :value="appStore.sidebarBgColor || fallbackSurfaceColor"
                      size="small"
                      :show-alpha="false"
                      :modes="['hex']"
                      @update:value="(value) => appStore.setPreferences({ sidebarBgColor: value || '' })"
                  />
                  <n-button text size="tiny" :disabled="!appStore.sidebarBgColor" @click="appStore.setPreferences({ sidebarBgColor: '' })">重置</n-button>
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">默认字体颜色</span>
                    <span class="pref-row__desc">{{ appStore.sidebarTextColor || '跟随主题' }}</span>
                  </div>
                  <n-color-picker
                      class="pref-color"
                      :value="appStore.sidebarTextColor || fallbackTextColor"
                      size="small"
                      :show-alpha="false"
                      :modes="['hex']"
                      @update:value="(value) => appStore.setPreferences({ sidebarTextColor: value || '' })"
                  />
                  <n-button text size="tiny" :disabled="!appStore.sidebarTextColor" @click="appStore.setPreferences({ sidebarTextColor: '' })">重置</n-button>
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">高亮背景色</span>
                    <span class="pref-row__desc">{{ appStore.sidebarActiveBgColor || '跟随主题（透明主色）' }}</span>
                  </div>
                  <n-color-picker
                      class="pref-color"
                      :value="appStore.sidebarActiveBgColor || appStore.primaryColor"
                      size="small"
                      :show-alpha="false"
                      :modes="['hex']"
                      @update:value="(value) => appStore.setPreferences({ sidebarActiveBgColor: value || '' })"
                  />
                  <n-button text size="tiny" :disabled="!appStore.sidebarActiveBgColor" @click="appStore.setPreferences({ sidebarActiveBgColor: '' })">重置</n-button>
                </div>
              </div>
            </PrefSection>

            <!-- ---------- 面包屑导航栏 ---------- -->
            <PrefSection title="面包屑导航栏" desc="展示当前页面所在层级，可直达上级；层级过深时建议关闭图标腾出空间。">
              <div class="pref-rows">
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">显示面包屑</span>
                    <span class="pref-row__desc">关闭后顶栏只保留工具区</span>
                  </div>
                  <n-switch
                      :value="appStore.showBreadcrumb"
                      size="small"
                      :disabled="!appStore.showHeader || isHorizontal"
                      @update:value="(value) => appStore.setPreferences({ showBreadcrumb: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">显示层级图标</span>
                    <span class="pref-row__desc">与左侧菜单图标保持一致，层级更易识别</span>
                  </div>
                  <n-switch
                      :value="appStore.breadcrumbIcon"
                      size="small"
                      :disabled="!appStore.showBreadcrumb"
                      @update:value="(value) => appStore.setPreferences({ breadcrumbIcon: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">链接分隔符</span>
                    <span class="pref-row__desc">常用 / 与 &gt;；窄栏建议用 ·</span>
                  </div>
                  <n-radio-group
                      :value="appStore.breadcrumbSeparator"
                      size="small"
                      :disabled="!appStore.showBreadcrumb"
                      @update:value="(value) => appStore.setPreferences({ breadcrumbSeparator: value })"
                  >
                    <n-radio-button v-for="sep in BREADCRUMB_SEPARATORS" :key="sep" :value="sep">
                      {{ sep }}
                    </n-radio-button>
                  </n-radio-group>
                </div>
              </div>
            </PrefSection>

            <!-- ---------- 标签栏 ---------- -->
            <PrefSection title="标签栏" desc="多页签快速切换；页签过多时可开启拖拽调序，把常用页移到顺手的位置。">
              <div class="pref-rows">
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">启用标签栏</span>
                    <span class="pref-row__desc">关闭后只保留单页浏览</span>
                  </div>
                  <n-switch
                      :value="appStore.showTags"
                      size="small"
                      @update:value="(value) => appStore.setPreferences({ showTags: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">显示页签图标</span>
                    <span class="pref-row__desc">与菜单图标一致，便于在多个页签间扫读</span>
                  </div>
                  <n-switch
                      :value="appStore.tagsIcon"
                      size="small"
                      :disabled="!appStore.showTags"
                      @update:value="(value) => appStore.setPreferences({ tagsIcon: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">拖拽调序</span>
                    <span class="pref-row__desc">拖动页签调整顺序，工作台始终固定在首位</span>
                  </div>
                  <n-switch
                      :value="appStore.tagsDraggable"
                      size="small"
                      :disabled="!appStore.showTags"
                      @update:value="(value) => appStore.setPreferences({ tagsDraggable: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">页签风格</span>
                    <span class="pref-row__desc">{{ tagsStyleHint }}</span>
                  </div>
                  <n-radio-group
                      :value="appStore.tagsStyle"
                      size="small"
                      :disabled="!appStore.showTags"
                      @update:value="(value) => appStore.setPreferences({ tagsStyle: value })"
                  >
                    <n-radio-button v-for="item in TAGS_STYLE_OPTIONS" :key="item.key" :value="item.key">
                      {{ item.label }}
                    </n-radio-button>
                  </n-radio-group>
                </div>
              </div>
            </PrefSection>

            <!-- ---------- 底栏 ---------- -->
            <PrefSection title="底栏" desc="版权与运行环境等收口信息；数据密集型页面可关闭以换取更多垂直空间。">
              <div class="pref-rows">
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">启用底栏</span>
                    <span class="pref-row__desc">显示版权、运行环境与内部提示</span>
                  </div>
                  <n-switch
                      :value="appStore.showFooter"
                      size="small"
                      @update:value="(value) => appStore.setPreferences({ showFooter: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">背景渐变</span>
                    <span class="pref-row__desc">在选定底色上做同色系渐变</span>
                  </div>
                  <n-switch
                      :value="appStore.footerGradient"
                      size="small"
                      :disabled="!appStore.footerBgColor"
                      @update:value="(value) => appStore.setPreferences({ footerGradient: value })"
                  />
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">底栏背景</span>
                    <span class="pref-row__desc">{{ appStore.footerBgColor || '跟随主题' }}</span>
                  </div>
                  <n-color-picker
                      class="pref-color"
                      :value="appStore.footerBgColor || fallbackSurfaceColor"
                      size="small"
                      :show-alpha="false"
                      :modes="['hex']"
                      @update:value="(value) => appStore.setPreferences({ footerBgColor: value || '' })"
                  />
                  <n-button text size="tiny" :disabled="!appStore.footerBgColor" @click="appStore.setPreferences({ footerBgColor: '' })">重置</n-button>
                </div>
                <div class="pref-row">
                  <div class="pref-row__main">
                    <span class="pref-row__title">字体颜色</span>
                    <span class="pref-row__desc">{{ appStore.footerTextColor || '跟随主题' }}</span>
                  </div>
                  <n-color-picker
                      class="pref-color"
                      :value="appStore.footerTextColor || fallbackTextColor"
                      size="small"
                      :show-alpha="false"
                      :modes="['hex']"
                      @update:value="(value) => appStore.setPreferences({ footerTextColor: value || '' })"
                  />
                  <n-button text size="tiny" :disabled="!appStore.footerTextColor" @click="appStore.setPreferences({ footerTextColor: '' })">重置</n-button>
                </div>
              </div>
            </PrefSection>
          </template>

          <!-- ==================== 通用 ==================== -->
          <template v-else-if="activeTab === 'general'">
            <PrefSection title="水印" desc="在内容区平铺轻量文字水印，用于内部系统的页面级防泄露标记。">
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">页面水印</span>
                  <span class="pref-row__desc">{{ watermarkHint }}</span>
                </div>
                <n-switch
                    :value="appStore.watermarkEnabled"
                    size="small"
                    @update:value="(value) => appStore.setPreferences({ watermarkEnabled: value })"
                />
              </div>
              <n-input
                  class="pref-watermark-input"
                  :value="appStore.watermarkText"
                  size="small"
                  maxlength="40"
                  clearable
                  placeholder="留空则使用「用户名 + 系统名称」"
                  :disabled="!appStore.watermarkEnabled"
                  @update:value="(value) => appStore.setPreferences({ watermarkText: value })"
              />
            </PrefSection>

            <PrefSection title="悬浮助手" desc="右下角常驻快捷入口，顶部栏或侧边栏隐藏时也能找回设置。">
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">显示悬浮助手</span>
                  <span class="pref-row__desc">提供偏好设置、主题切换、侧栏折叠与页面刷新</span>
                </div>
                <n-switch
                    :value="appStore.floatingAssistant"
                    size="small"
                    @update:value="(value) => appStore.setPreferences({ floatingAssistant: value })"
                />
              </div>
            </PrefSection>

            <PrefSection title="账号同步" desc="登录后偏好自动保存到账号，换设备或浏览器登录即恢复；未登录时仅保存在本机。">
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">保存状态</span>
                  <span class="pref-row__desc">{{ syncHint }}</span>
                </div>
                <span class="sync-state" :class="`state-${appStore.preferenceSyncState}`">
                  {{ syncStateLabel }}
                </span>
              </div>
              <div class="storage-line">
                <span class="storage-line__label">本机存储键</span>
                <code class="storage-line__value">{{ PREFERENCES_STORAGE_KEY }}</code>
              </div>
            </PrefSection>
          </template>

          <!-- ==================== 关于 ==================== -->
          <template v-else>
            <PrefSection title="当前配置">
              <div class="about-brand">
                <span class="about-brand__logo">
                  <TheIcon icon="mdi:palette-swatch-outline" :size="18" />
                </span>
                <div class="about-brand__body">
                  <span class="about-brand__name">{{ appTitle }}</span>
                  <span class="about-brand__desc">企业级测试管理平台 · 前端偏好设置</span>
                </div>
              </div>
              <dl class="about-list">
                <div class="about-row">
                  <dt>主题模式</dt>
                  <dd>{{ currentThemeModeLabel }}</dd>
                </div>
                <div class="about-row">
                  <dt>主题色</dt>
                  <dd class="about-row__value">
                    <span class="about-dot" :style="{ background: appStore.primaryColor }" />
                    {{ appStore.primaryColor }}
                  </dd>
                </div>
                <div class="about-row">
                  <dt>布局模式</dt>
                  <dd>{{ currentLayoutLabel }}</dd>
                </div>
                <div class="about-row">
                  <dt>偏好存储</dt>
                  <dd>浏览器本地</dd>
                </div>
              </dl>
            </PrefSection>
            <PrefSection title="设计说明" desc="界面遵循同一套视觉约束，保证多主题、多布局下依然稳定。">
              <ul class="about-notes">
                <li>深色模式以「越靠前的表面越亮」区分层级，避免纯黑底上的高对比发光。</li>
                <li>数值与时间统一等宽数字，变化时不产生横向跳动。</li>
                <li>弹层均带半透明遮罩，支持关闭按钮、Esc 与点击遮罩关闭。</li>
                <li>卡片以柔和阴影替代硬描边，切换底色时自然融入背景。</li>
              </ul>
            </PrefSection>
          </template>
        </div>

        <footer class="pref-foot">
          <n-button quaternary size="small" @click="handleReset">恢复默认</n-button>
          <div class="pref-foot__right">
            <span class="pref-foot__hint">{{ footerHint }}</span>
            <n-button
                type="primary"
                size="small"
                :loading="saving"
                :disabled="saving"
                @click="handleComplete"
            >完成</n-button>
          </div>
        </footer>
      </div>
    </n-drawer-content>
  </n-drawer>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useWindowSize } from '@vueuse/core'
import TheIcon from '@/components/icon/TheIcon.vue'
import { useAppStore } from '@/store'
import {
  BRAND_PRESETS,
  BREADCRUMB_SEPARATORS,
  LAYOUT_PRESETS,
  PREFERENCES_STORAGE_KEY,
  TAGS_STYLE_OPTIONS,
  THEME_MODE_OPTIONS,
} from '~/settings/appearance'
import PrefSection from './PrefSection.vue'

defineOptions({ name: 'PreferencesDrawer' })

const appStore = useAppStore()
const saving = ref(false)

/** 底部提示：明确“关闭抽屉即保存”，并区分同步失败/未登录两种情况 */
const footerHint = computed(() => {
    if (appStore.preferenceSyncState === 'offline') return '上次保存失败，下次关闭时会重试'
    if (!appStore.hasUnsavedPreferenceChanges) return '改动将在关闭后保存到账号'
    return '关闭后自动保存到账号'
})
const appTitle = import.meta.env.VITE_TITLE || 'Keen Runner'
const { width: windowWidth } = useWindowSize()
const drawerWidth = computed(() => Math.min(400, Math.max(320, windowWidth.value - 24)))

const TABS = [
  { key: 'appearance', label: '外观', icon: 'mdi:palette-outline' },
  { key: 'layout', label: '布局', icon: 'mdi:view-dashboard-outline' },
  { key: 'general', label: '通用', icon: 'mdi:tune-variant' },
  { key: 'about', label: '关于', icon: 'mdi:information-outline' },
]

const activeTab = ref('appearance')
/** 色板多于两行时默认收起，避免偏好面板过长 */
const showAllBrandPresets = ref(false)
const visibleBrandPresets = computed(() =>
    showAllBrandPresets.value ? BRAND_PRESETS : BRAND_PRESETS.slice(0, 12),
)
const hiddenBrandPresetCount = computed(() => Math.max(0, BRAND_PRESETS.length - 12))

const isHorizontal = computed(() => appStore.layoutMode === 'horizontal')
const showSiderAvailable = computed(() => appStore.showSidebar && !isHorizontal.value)
/**
 * 颜色选择器在“跟随主题”时需要一个具体色值，否则渲染成空棋盘格。
 * 用当前主题的表面色/文字色做占位，文案仍标注“跟随主题”，重置按钮可恢复。
 */
const fallbackSurfaceColor = computed(() => (appStore.isDark ? '#18181C' : '#FFFFFF'))
const fallbackTextColor = computed(() => (appStore.isDark ? '#E5E7EB' : '#333639'))

const tagsStyleHint = computed(
    () => TAGS_STYLE_OPTIONS.find((item) => item.key === appStore.tagsStyle)?.desc || '',
)

/** 账号同步状态文案：把内部状态翻译成用户能理解的一句话（同步为默认行为，不再提供开关） */
const syncHint = computed(() => {
    const map = {
        syncing: '正在与账号同步…',
        synced: appStore.preferenceRemoteUpdatedTime
            ? `已保存到账号（账号侧更新于 ${appStore.preferenceRemoteUpdatedTime}）`
            : '已保存到账号',
        offline: '账号同步失败，当前改动仍已保存在本机，稍后会自动重试',
        idle: '尚未登录或尚未拉取账号偏好，当前改动仅保存在本机',
    }
    return map[appStore.preferenceSyncState] || map.idle
})

const syncStateLabel = computed(() => {
    const map = { syncing: '同步中', synced: '已同步', offline: '待重试', idle: '本机' }
    return map[appStore.preferenceSyncState] || '本机'
})

const watermarkHint = computed(() => {
  if (!appStore.watermarkEnabled) return '关闭时内容区不渲染任何水印'
  return appStore.watermarkText ? '已使用自定义水印文案' : '使用默认文案：用户名 + 系统名称'
})

const currentThemeModeLabel = computed(
  () => THEME_MODE_OPTIONS.find((item) => item.key === appStore.themeMode)?.label || '-',
)

const currentLayoutLabel = computed(
  () => LAYOUT_PRESETS.find((item) => item.key === appStore.layoutMode)?.label || '-',
)

/** 主题色比较忽略大小写，避免历史存储的大小写差异导致选中态丢失 */
function isPresetActive(preset) {
  return String(appStore.primaryColor || '').toLowerCase() === preset.color.toLowerCase()
}

/** 抽屉关闭（完成 / × / 遮罩 / Esc）统一入口：先立即关闭抽屉，再在后台保存一次变更 */
async function closeWithSave() {
  if (saving.value) return
  // 先关闭：v-model 回写 preferencesVisible=false，Naive 走关闭动画；保存失败也不影响关闭
  appStore.closePreferences()
  saving.value = true
  try {
    const saved = await appStore.savePreferencesOnClose()
    if (saved) window.$message?.success('偏好设置已保存')
    else if (appStore.preferenceSyncState === 'offline') window.$message?.warning('账号同步失败，已保存在本机')
  } catch (e) {
    console.error('[偏好设置] 关闭保存失败', e)
  } finally {
    saving.value = false
  }
}

/**
 * 抽屉显隐回写（Naive 的 v-model 事件）：
 * - 打开时同步 store；
 * - 关闭（× / 遮罩 / Esc）时由 v-model 直接置 false，这里补一次保存。
 * 不能只写 store 而不回写：否则关闭请求永远无法传播到 :show 上，表现为“关不掉”。
 */
function handleShowUpdate(show) {
  appStore.preferencesVisible = show
  if (!show) appStore.savePreferencesOnClose()
}

function handleComplete() {
  closeWithSave()
}

function handleReset() {
  window.$dialog?.warning({
    title: '恢复默认偏好',
    content: '将重置主题模式、品牌色、布局与显示区域，操作不可撤销。',
    positiveText: '恢复默认',
    negativeText: '取消',
    maskClosable: false,
    closeOnEsc: false,
    onPositiveClick: () => {
      appStore.resetPreferences()
      window.$message?.success('已恢复默认偏好')
    },
  })
}
</script>

<style scoped>
.pref-head {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pref-head__title {
  font-size: 15px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--n-text-color);
}

.pref-head__hint {
  font-size: 11px;
  line-height: 1.5;
  color: var(--n-text-color-3);
}

.pref-shell {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
}

/* 分段标签：轨道与活动块同心圆角（11 - 3 = 8） */
.pref-tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 2px;
  flex-shrink: 0;
  margin: 4px 16px 0;
  padding: 3px;
  border-radius: 11px;
  background: color-mix(in srgb, var(--n-text-color) 6%, transparent);
}

.pref-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 30px;
  padding: 0 6px;
  border: 0;
  border-radius: 8px;
  background: transparent;
  color: var(--n-text-color-3);
  font-size: 12px;
  cursor: pointer;
  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.pref-tab:hover {
  color: var(--n-text-color-2);
}

.pref-tab.is-active {
  color: var(--n-text-color);
  background: var(--n-color);
  box-shadow: 0 1px 2px color-mix(in srgb, var(--n-text-color) 8%, transparent);
}

html.dark .pref-tab.is-active {
  background: var(--n-color-embedded);
}

.pref-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px 18px;
  background: color-mix(in srgb, var(--n-text-color) 3%, var(--n-color));
}

html.dark .pref-body {
  background: var(--n-color);
}

/* 错开入场：仅面板打开时播放，按区块递增延迟，减少整块同时淡入的机械感 */
.pref-shell.is-entering .pref-tabs {
  animation: pref-fade 0.24s ease both;
}

.pref-shell.is-entering .pref-body > * {
  animation: pref-rise 0.36s cubic-bezier(0.22, 0.61, 0.36, 1) both;
}

.pref-shell.is-entering .pref-body > *:nth-child(1) {
  animation-delay: 0.04s;
}

.pref-shell.is-entering .pref-body > *:nth-child(2) {
  animation-delay: 0.09s;
}

.pref-shell.is-entering .pref-body > *:nth-child(3) {
  animation-delay: 0.14s;
}

.pref-shell.is-entering .pref-body > *:nth-child(4) {
  animation-delay: 0.19s;
}

html.reduce-motion .pref-shell.is-entering .pref-tabs,
html.reduce-motion .pref-shell.is-entering .pref-body > * {
  animation: none;
}

@keyframes pref-fade {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

@keyframes pref-rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.mode-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.mode-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 8px;
  border: 1px solid transparent;
  border-radius: 10px;
  background: color-mix(in srgb, var(--n-text-color) 4%, transparent);
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.mode-card:hover {
  background: color-mix(in srgb, var(--n-text-color) 7%, transparent);
}

.mode-card.is-active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 8%, transparent);
}

.mode-preview {
  position: relative;
  display: block;
  height: 44px;
  border-radius: 6px;
  overflow: hidden;
  background: #f5f6f8;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, #000 6%, transparent);
}

.mode-preview__bar {
  position: absolute;
  left: 5px;
  right: 5px;
  top: 5px;
  height: 5px;
  border-radius: 2px;
  background: #d9dce1;
}

.mode-preview__block {
  position: absolute;
  left: 5px;
  right: 5px;
  top: 14px;
  bottom: 5px;
  border-radius: 3px;
  background: #ffffff;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.mode-preview.is-dark {
  background: #17181c;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
}

.mode-preview.is-dark .mode-preview__bar {
  background: #2b2d33;
}

.mode-preview.is-dark .mode-preview__block {
  background: #23252b;
  box-shadow: none;
}

.mode-preview.is-auto {
  background: linear-gradient(90deg, #f5f6f8 0 50%, #17181c 50% 100%);
}

.mode-preview.is-auto .mode-preview__bar {
  background: linear-gradient(90deg, #d9dce1 0 50%, #2b2d33 50% 100%);
}

.mode-preview.is-auto .mode-preview__block {
  background: linear-gradient(90deg, #ffffff 0 50%, #23252b 50% 100%);
}

.mode-card__label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-size: 12px;
  line-height: 1.4;
  color: var(--n-text-color-2);
}

.mode-card.is-active .mode-card__label {
  color: var(--primary-color);
}

.swatch-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 4px;
}

.swatch-more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  padding: 2px 0;
  border: 0;
  background: transparent;
  color: var(--n-text-color-3);
  font-size: 11px;
  cursor: pointer;
}

.swatch-more:hover {
  color: var(--primary-color);
}

.swatch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 6px 0;
  border: 0;
  border-radius: 9px;
  background: transparent;
  cursor: pointer;
  transition: background-color 0.16s ease;
}

.swatch:hover {
  background: color-mix(in srgb, var(--n-text-color) 5%, transparent);
}

.swatch__dot {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  color: #fff;
  background: var(--swatch);
  box-shadow: 0 0 0 2px var(--n-color), 0 2px 6px color-mix(in srgb, var(--swatch) 32%, transparent);
  transition: box-shadow 0.16s ease, transform 0.16s ease;
}

.swatch:hover .swatch__dot {
  transform: translateY(-1px);
}

.swatch.is-active .swatch__dot {
  box-shadow: 0 0 0 2px var(--n-color), 0 0 0 4px var(--swatch);
}

.swatch__label {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10px;
  line-height: 1.3;
  color: var(--n-text-color-3);
}

.swatch.is-active .swatch__label {
  color: var(--n-text-color);
}

.pref-color {
  flex: 0 0 84px;
  width: 84px;
}

.pref-rows {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pref-row {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.pref-row + .pref-row {
  margin-top: 14px;
}

.pref-rows .pref-row + .pref-row {
  margin-top: 0;
}

.pref-row__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.pref-row__title {
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  color: var(--n-text-color);
}

.pref-row__desc {
  font-size: 11px;
  line-height: 1.6;
  color: var(--n-text-color-3);
  text-wrap: pretty;
}

.pref-watermark-input {
  margin-top: 12px;
}

.layout-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.layout-card {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px;
  border: 1px solid transparent;
  border-radius: 11px;
  background: color-mix(in srgb, var(--n-text-color) 4%, transparent);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.16s ease, border-color 0.16s ease;
}

.layout-card:hover {
  background: color-mix(in srgb, var(--n-text-color) 7%, transparent);
}

.layout-card.is-active {
  border-color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 7%, transparent);
}

.layout-mini {
  position: relative;
  flex-shrink: 0;
  width: 48px;
  height: 36px;
  border-radius: 7px;
  background: var(--n-color);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--n-text-color) 9%, transparent);
}

.layout-mini i {
  position: absolute;
  display: block;
  border-radius: 2px;
  background: color-mix(in srgb, var(--primary-color) 26%, transparent);
}

.layout-mini__top {
  left: 3px;
  right: 3px;
  top: 3px;
  height: 6px;
}

.layout-mini__left {
  left: 3px;
  top: 11px;
  bottom: 3px;
  width: 12px;
}

.layout-mini__main {
  left: 17px;
  top: 11px;
  right: 3px;
  bottom: 3px;
  background: color-mix(in srgb, var(--n-text-color) 8%, transparent);
}

.layout-mini__sub {
  display: none;
}

.layout-mini.is-double .layout-mini__left {
  width: 8px;
}

.layout-mini.is-double .layout-mini__sub {
  display: block;
  left: 13px;
  top: 11px;
  bottom: 3px;
  width: 10px;
}

.layout-mini.is-double .layout-mini__main {
  left: 25px;
}

.layout-mini.is-horizontal .layout-mini__top {
  height: 10px;
}

.layout-mini.is-horizontal .layout-mini__left {
  display: none;
}

.layout-mini.is-horizontal .layout-mini__main {
  left: 3px;
}

.layout-card__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.layout-card__title {
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--n-text-color);
}

.layout-card.is-active .layout-card__title {
  color: var(--primary-color);
}

.layout-card__desc {
  font-size: 11px;
  line-height: 1.6;
  color: var(--n-text-color-3);
}

.layout-card__check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  color: #fff;
  background: var(--primary-color);
}

.sync-state {
  flex-shrink: 0;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 18px;
  color: var(--n-text-color-3);
  background: color-mix(in srgb, var(--n-text-color) 6%, transparent);
}

.sync-state.state-synced {
  color: var(--autotest-tone-success);
  background: color-mix(in srgb, var(--autotest-tone-success) 12%, transparent);
}

.sync-state.state-offline {
  color: var(--autotest-tone-warning);
  background: color-mix(in srgb, var(--autotest-tone-warning) 14%, transparent);
}

.sync-state.state-syncing {
  color: var(--autotest-tone-info);
  background: color-mix(in srgb, var(--autotest-tone-info) 12%, transparent);
}

.storage-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.storage-line__label {
  flex-shrink: 0;
  font-size: 11px;
  color: var(--n-text-color-3);
}

.storage-line__value {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  padding: 2px 6px;
  border-radius: 5px;
  background: color-mix(in srgb, var(--n-text-color) 6%, transparent);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: var(--n-text-color-2);
  font-variant-numeric: tabular-nums;
}

.about-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 12px;
}

.about-brand__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 10%, transparent);
}

.about-brand__body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.about-brand__name {
  font-size: 13px;
  font-weight: 600;
  color: var(--n-text-color);
}

.about-brand__desc {
  font-size: 11px;
  color: var(--n-text-color-3);
}

.about-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
}

.about-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12px;
}

.about-row dt {
  color: var(--n-text-color-3);
}

.about-row dd {
  margin: 0;
  color: var(--n-text-color-2);
  font-variant-numeric: tabular-nums;
}

.about-row__value {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.about-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  box-shadow: 0 0 0 2px var(--n-color);
}

.about-notes {
  margin: 0;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 11px;
  line-height: 1.7;
  color: var(--n-text-color-3);
}

.pref-foot__right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pref-foot__hint {
  font-size: 11px;
  color: var(--n-text-color-3);
}

.pref-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  padding: 12px 16px;
  background: var(--n-color);
  box-shadow: 0 -10px 28px -26px color-mix(in srgb, var(--n-text-color) 55%, transparent);
}

html.dark .pref-foot {
  background: var(--n-color);
  box-shadow: 0 -1px 0 color-mix(in srgb, #ffffff 6%, transparent);
}

:deep(.n-drawer-header) {
  padding-bottom: 10px;
}

:deep(.n-drawer-body) {
  flex: 1;
  min-height: 0;
}

:deep(.n-drawer-body-content-wrapper) {
  height: 100%;
}

.pref-body > * {
  flex-shrink: 0;
}
</style>
