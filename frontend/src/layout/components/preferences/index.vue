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
            <PrefSection title="主题模式">
              <div class="mode-grid" role="radiogroup" aria-label="主题模式">
                <button
                    v-for="mode in THEME_MODE_OPTIONS"
                    :key="mode.key"
                    type="button"
                    class="mode-card"
                    :class="{ 'is-active': appStore.themeMode === mode.key }"
                    role="radio"
                    :aria-checked="appStore.themeMode === mode.key"
                    :title="mode.label"
                    @click="appStore.setThemeMode(mode.key)"
                >
                  <span class="mode-card__box">
                    <TheIcon :icon="mode.icon" :size="20" />
                  </span>
                  <span class="mode-card__label">{{ mode.label }}</span>
                </button>
              </div>
            </PrefSection>

            <PrefSection title="主题色调">
              <div class="swatch-scroll overlay-scroll" role="radiogroup" aria-label="主题色调">
                <div class="swatch-grid">
                  <button
                      v-for="preset in BRAND_PRESETS"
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
                    <span class="swatch__dot" />
                    <span class="swatch__label">{{ preset.label }}</span>
                  </button>
                </div>
              </div>
            </PrefSection>

            <PrefSection title="无障碍">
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
            <PrefSection title="布局模式">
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
            <PrefSection title="顶栏">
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
                    <span class="pref-row__desc">内容区独立滚动，顶栏始终常驻，无需切换</span>
                  </div>
                  <span class="pref-note">
                    <TheIcon icon="mdi:check-circle-outline" :size="13" />
                    常驻
                  </span>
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
            <PrefSection title="侧边栏">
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
            <PrefSection title="面包屑导航栏">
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
            <PrefSection title="标签栏">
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
                    <span class="pref-row__title">显示页签功能图标</span>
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
                    <span class="pref-row__title">显示页签关闭图标</span>
                    <span class="pref-row__desc">隐藏后仍可通过页签右键菜单关闭</span>
                  </div>
                  <n-switch
                      :value="appStore.tagsCloseIcon"
                      size="small"
                      :disabled="!appStore.showTags"
                      @update:value="(value) => appStore.setPreferences({ tagsCloseIcon: value })"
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
            <PrefSection title="底栏">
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
            <PrefSection title="水印">
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">页面水印</span>
                </div>
                <n-switch
                    :value="appStore.watermarkEnabled"
                    size="small"
                    @update:value="(value) => appStore.setPreferences({ watermarkEnabled: value })"
                />
              </div>
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">水印文案</span>
                </div>
                <n-input
                    class="pref-inline-input"
                    :value="appStore.watermarkText"
                    size="small"
                    maxlength="40"
                    clearable
                    placeholder="留空取「用户名 + 系统名称」"
                    :disabled="!appStore.watermarkEnabled"
                    @update:value="(value) => appStore.setPreferences({ watermarkText: value })"
                />
              </div>
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">水印字号</span>
                </div>
                <div class="pref-inline-slider">
                  <n-slider
                      :value="appStore.watermarkFontSize"
                      :min="10"
                      :max="30"
                      :step="1"
                      :disabled="!appStore.watermarkEnabled"
                      @update:value="(value) => appStore.setPreferences({ watermarkFontSize: value })"
                  />
                  <span class="pref-inline-slider__value">{{ appStore.watermarkFontSize }}px</span>
                </div>
              </div>
            </PrefSection>

            <PrefSection title="语言">
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">界面语言</span>
                </div>
                <n-radio-group
                    :value="appStore.locale"
                    size="small"
                    @update:value="handleLocaleChange"
                >
                  <n-radio-button v-for="item in localeOptions" :key="item.key" :value="item.key">
                    {{ item.label }}
                  </n-radio-button>
                </n-radio-group>
              </div>
            </PrefSection>

            <PrefSection title="智能悬浮球">
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">启用</span>
                </div>
                <span class="pref-note">
                  <TheIcon icon="mdi:check-circle-outline" :size="13" />
                  常驻
                </span>
              </div>
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">大小</span>
                </div>
                <div class="pref-inline-slider">
                  <n-slider
                      :value="appStore.assistantSize"
                      :min="ASSISTANT_SIZE_RANGE.min"
                      :max="ASSISTANT_SIZE_RANGE.max"
                      :step="1"
                      @update:value="(value) => appStore.setPreferences({ assistantSize: value })"
                  />
                  <span class="pref-inline-slider__value">{{ appStore.assistantSize }}px</span>
                </div>
              </div>
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">透明度</span>
                </div>
                <div class="pref-inline-slider">
                  <n-slider
                      :value="appStore.assistantOpacity"
                      :min="ASSISTANT_OPACITY_RANGE.min"
                      :max="ASSISTANT_OPACITY_RANGE.max"
                      :step="1"
                      @update:value="(value) => appStore.setPreferences({ assistantOpacity: value })"
                  />
                  <span class="pref-inline-slider__value">{{ appStore.assistantOpacity }}%</span>
                </div>
              </div>
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">停靠位置</span>
                </div>
                <n-radio-group
                    :value="appStore.assistantSide"
                    size="small"
                    @update:value="(value) => appStore.setPreferences({ assistantSide: value })"
                >
                  <n-radio-button v-for="item in ASSISTANT_SIDE_OPTIONS" :key="item.key" :value="item.key">
                    {{ item.label }}
                  </n-radio-button>
                </n-radio-group>
              </div>
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">垂直位置</span>
                </div>
                <div class="pref-inline-slider">
                  <n-slider
                      :value="appStore.assistantOffset"
                      :min="ASSISTANT_OFFSET_RANGE.min"
                      :max="ASSISTANT_OFFSET_RANGE.max"
                      :step="5"
                      @update:value="(value) => appStore.setPreferences({ assistantOffset: value })"
                  />
                  <span class="pref-inline-slider__value">{{ appStore.assistantOffset }}%</span>
                </div>
              </div>
              <div class="pref-row">
                <div class="pref-row__main">
                  <span class="pref-row__title">空闲渐隐</span>
                </div>
                <n-switch
                    :value="appStore.assistantIdleFade"
                    size="small"
                    @update:value="(value) => appStore.setPreferences({ assistantIdleFade: value })"
                />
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
              </dl>
            </PrefSection>
          </template>
        </div>

        <footer class="pref-foot">
          <n-button quaternary size="small" @click="handleReset">恢复默认</n-button>
          <div class="pref-foot__right">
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
import { useI18n } from 'vue-i18n'
import { router } from '~/src/router'
import TheIcon from '@/components/icon/TheIcon.vue'
import { useAppStore } from '@/store'
import {
  ASSISTANT_OFFSET_RANGE,
  ASSISTANT_OPACITY_RANGE,
  ASSISTANT_SIDE_OPTIONS,
  ASSISTANT_SIZE_RANGE,
  BRAND_PRESETS,
  BREADCRUMB_SEPARATORS,
  LAYOUT_PRESETS,
  TAGS_STYLE_OPTIONS,
  THEME_MODE_OPTIONS,
} from '~/settings/appearance'
import PrefSection from './PrefSection.vue'

defineOptions({ name: 'PreferencesDrawer' })

const appStore = useAppStore()
const saving = ref(false)

/** 语言选项：取自 i18n 已注册的语言包，文案沿用各语言包里的 lang 字段 */
const { availableLocales, t } = useI18n()
const localeOptions = computed(() =>
  availableLocales.map((locale) => ({ key: locale, label: t('lang', 1, { locale }) })),
)

/** 切换语言后整页重载：菜单与路由文案在启动阶段注入，热切换会留下半新半旧的界面 */
function handleLocaleChange(locale) {
  if (locale === appStore.locale) return
  appStore.setLocale(locale)
  router.go()
}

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
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.pref-head {
  --pref-text-2: color-mix(in srgb, var(--n-text-color) 82%, transparent);
  --pref-text-3: color-mix(in srgb, var(--n-text-color) 62%, transparent);
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.pref-head__title {
  font-size: var(--kc-fs-lg);
  font-weight: 600;
  line-height: 1.4;
  color: var(--n-text-color);
}


/* 抽屉在 Naive 的 n-drawer-content 内，其作用域只保证 --n-text-color 可用；
   -2/-3 在该层未定义，深色模式下会退化成继承的黑色（主题模式图标因此看不见）。
   这里用主文字色按透明度派生一套本地令牌，两种主题下都成立。 */
.pref-shell {
  --pref-text-1: var(--n-text-color);
  --pref-text-2: color-mix(in srgb, var(--n-text-color) 82%, transparent);
  --pref-text-3: color-mix(in srgb, var(--n-text-color) 62%, transparent);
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
  margin: var(--kc-space-1) var(--kc-space-4) 0;
  padding: var(--kc-space-1);
  border-radius: var(--kc-radius-md);
  background: color-mix(in srgb, var(--n-text-color) 6%, transparent);
}

.pref-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--kc-space-1);
  height: 30px;
  padding: 0 var(--kc-space-1);
  border: 0;
  border-radius: var(--kc-radius-sm);
  background: transparent;
  color: var(--pref-text-3);
  font-size: var(--kc-fs-xs);
  cursor: pointer;
  transition: background-color var(--kc-dur-fast) ease, color var(--kc-dur-fast) ease, box-shadow var(--kc-dur-fast) ease;
}

.pref-tab:hover {
  color: var(--pref-text-2);
}

.pref-tab.is-active {
  color: var(--primary-color);
  background: color-mix(in srgb, var(--primary-color) 12%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--primary-color) 24%, transparent);
  font-weight: 500;
}

.pref-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-2);
  padding: var(--kc-space-3) var(--kc-space-4) var(--kc-space-4);
  background: color-mix(in srgb, var(--n-text-color) 3%, var(--n-color));
}

html.dark .pref-body {
  background: var(--n-color);
}

/* 错开入场：仅面板打开时播放，按区块递增延迟，减少整块同时淡入的机械感 */
.pref-shell.is-entering .pref-tabs {
  animation: pref-fade var(--kc-dur-slow) ease both;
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
  animation-delay: var(--kc-dur-fast);
}

.pref-shell.is-entering .pref-body > *:nth-child(4) {
  animation-delay: var(--kc-dur-base);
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
  gap: var(--kc-space-2);
}

.mode-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--kc-space-2);
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

/* 待选卡片：只画外框，图标居中；选中态用主题色描边 + 轻微描边加粗 */
.mode-card__box {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 56px;
  border: 1px solid color-mix(in srgb, var(--n-text-color) 14%, transparent);
  border-radius: var(--kc-radius-sm);
  color: var(--pref-text-2);
  background: var(--n-color);
  transition: border-color var(--kc-dur-fast) ease, color var(--kc-dur-fast) ease, box-shadow var(--kc-dur-fast) ease;
}

.mode-card:hover .mode-card__box {
  border-color: color-mix(in srgb, var(--primary-color) 45%, transparent);
  color: var(--n-text-color);
}

.mode-card.is-active .mode-card__box {
  border-color: var(--primary-color);
  box-shadow: inset 0 0 0 1px var(--primary-color);
  color: var(--n-text-color);
}

.mode-card__label {
  font-size: var(--kc-fs-xs);
  line-height: 1.4;
  color: var(--pref-text-2);
}

.mode-card.is-active .mode-card__label {
  color: var(--n-text-color);
  font-weight: 500;
}

/* 色板滚动区：固定 3 行高度（卡片 64px × 3 + 行距 8px × 2 = 208px），
   更多颜色通过滚动查看，避免“展开全部”这类额外交互，也不会把面板越拉越长 */
.swatch-scroll {
  max-height: 208px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding-right: var(--kc-space-1);
}

.swatch-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--kc-space-2);
}

.swatch {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--kc-space-1);
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
}

/* 色卡：白底方框 + 居中色块，选中态与主题模式一致用主题色描边 */
.swatch__dot {
  display: block;
  width: 100%;
  height: 44px;
  border: 1px solid color-mix(in srgb, var(--n-text-color) 14%, transparent);
  border-radius: var(--kc-radius-sm);
  background-color: var(--n-color);
  position: relative;
  transition: border-color var(--kc-dur-fast) ease, box-shadow var(--kc-dur-fast) ease;
}

/* 内部色块：22px 方片，居中显示（用伪元素而非背景，避免内联样式覆盖） */
.swatch__dot::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 22px;
  height: 22px;
  border-radius: var(--kc-radius-xs);
  transform: translate(-50%, -50%);
  background: var(--swatch);
  box-shadow: inset 0 0 0 1px var(--kc-border);
}

.swatch:hover .swatch__dot {
  border-color: color-mix(in srgb, var(--primary-color) 45%, transparent);
}

.swatch.is-active .swatch__dot {
  border-color: var(--primary-color);
  box-shadow: inset 0 0 0 1px var(--primary-color);
}

.swatch__label {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--kc-fs-2xs);
  line-height: 1.3;
  color: var(--pref-text-2);
}

.swatch.is-active .swatch__label {
  color: var(--n-text-color);
  font-weight: 500;
}

/* 只读状态标记：替代会让用户以为“可以关掉”的无效开关 */
.pref-note {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-1);
  flex-shrink: 0;
  font-size: var(--kc-fs-2xs);
  color: var(--autotest-tone-success);
}

.pref-color {
  flex: 0 0 84px;
  width: 84px;
}

.pref-rows {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-3);
}

.pref-row {
  display: flex;
  align-items: center;
  gap: var(--kc-space-3);
  min-width: 0;
}

.pref-row + .pref-row {
  margin-top: var(--kc-space-3);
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
  font-size: var(--kc-fs-xs);
  font-weight: 500;
  line-height: 1.4;
  color: var(--n-text-color);
}

.pref-row__desc {
  font-size: var(--kc-fs-2xs);
  line-height: 1.6;
  color: var(--pref-text-3);
  text-wrap: pretty;
}

/* 与行标题同排的输入框：固定宽度，避免长输入把标题挤成多行 */
.pref-inline-input {
  flex: 0 0 168px;
  width: 168px;
}

.pref-inline-slider {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  flex: 0 0 168px;
  width: 168px;
}

.pref-inline-slider__value {
  flex-shrink: 0;
  min-width: 32px;
  font-size: var(--kc-fs-2xs);
  text-align: right;
  font-variant-numeric: tabular-nums;
  color: var(--pref-text-3);
}

.layout-list {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-2);
}

.layout-card {
  display: flex;
  align-items: center;
  gap: var(--kc-space-3);
  width: 100%;
  padding: var(--kc-space-2);
  border: 1px solid transparent;
  border-radius: var(--kc-radius-md);
  background: color-mix(in srgb, var(--n-text-color) 4%, transparent);
  text-align: left;
  cursor: pointer;
  transition: background-color var(--kc-dur-fast) ease, border-color var(--kc-dur-fast) ease;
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
  border-radius: var(--kc-radius-sm);
  background: var(--n-color);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--n-text-color) 9%, transparent);
}

.layout-mini i {
  position: absolute;
  display: block;
  border-radius: var(--kc-radius-xs);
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
  gap: var(--kc-space-1);
  flex: 1;
  min-width: 0;
}

.layout-card__title {
  font-size: var(--kc-fs-xs);
  font-weight: 600;
  line-height: 1.4;
  color: var(--n-text-color);
}

.layout-card.is-active .layout-card__title {
  color: var(--primary-color);
}

.layout-card__desc {
  font-size: var(--kc-fs-2xs);
  line-height: 1.6;
  color: var(--pref-text-3);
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

.about-brand {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
  padding-bottom: var(--kc-space-3);
}

.about-brand__logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  border-radius: var(--kc-radius-md);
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
  font-size: var(--kc-fs-sm);
  font-weight: 600;
  color: var(--n-text-color);
}

.about-list {
  display: flex;
  flex-direction: column;
  gap: var(--kc-space-2);
  margin: 0;
}

.about-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--kc-space-3);
  font-size: var(--kc-fs-xs);
}

.about-row dt {
  color: var(--pref-text-3);
}

.about-row dd {
  margin: 0;
  color: var(--pref-text-2);
  font-variant-numeric: tabular-nums;
}

.about-row__value {
  display: inline-flex;
  align-items: center;
  gap: var(--kc-space-1);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.about-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  box-shadow: 0 0 0 2px var(--n-color);
}

.pref-foot__right {
  display: flex;
  align-items: center;
  gap: var(--kc-space-2);
}

.pref-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-shrink: 0;
  padding: var(--kc-space-3) var(--kc-space-4);
  background: var(--n-color);
  box-shadow: 0 -10px 28px -26px color-mix(in srgb, var(--n-text-color) 55%, transparent);
}

html.dark .pref-foot {
  background: var(--n-color);
  box-shadow: 0 -1px 0 color-mix(in srgb, #ffffff 6%, transparent);
}

:deep(.n-drawer-header) {
  padding-bottom: var(--kc-space-2);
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
