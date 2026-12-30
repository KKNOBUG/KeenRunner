<!--
  AddStepPopover — 「添加步骤」菜单

  面板样式交给 NPopover 默认主题（背景 / 圆角 / 阴影），仅补充与条件步骤一致的左侧强调线。
-->
<template>
  <n-popover
      :show="show"
      trigger="click"
      placement="bottom"
      to="body"
      flip
      :width="330"
      :show-arrow="true"
      :content-style="popoverContentStyle"
      @update:show="handleShowUpdate"
  >
    <template #trigger>
      <n-button
          dashed
          size="small"
          class="add-step-trigger-btn"
          @click.stop="openPopover"
      >
        添加步骤
      </n-button>
    </template>
    <div class="add-step-menu-scroll overlay-scroll">
      <div class="add-step-menu">
        <section
            v-for="section in menuSections"
            :key="section.key"
            class="add-step-section"
        >
          <div class="add-step-section-title">{{ section.label }}</div>
          <div
              v-for="item in section.items"
              :key="item.key"
              class="add-step-item"
              :class="{ 'is-disabled': item.disabled }"
              @click="handleSelectItem(item)"
          >
            <TheIcon
                v-if="item.iconName"
                :icon="item.iconName"
                :size="16"
                class="add-step-item-icon"
                :class="item.iconClass"
            />
            <div class="add-step-item-body">
              <div class="add-step-item-title">{{ item.label }}</div>
              <div v-if="item.desc" class="add-step-item-desc">{{ item.desc }}</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  </n-popover>
</template>

<script setup>
import { computed, ref } from 'vue'
import { NButton, NPopover } from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import { STEP_TYPE_ICONS, STEP_TYPE_ICON_CLASSES, ADD_STEP_MENU_ICONS, ADD_STEP_MENU_ICON_CLASSES } from '../utils/stepIcons'


/** 步骤类型图标、菜单专属动作项图标与着色类集中在 utils/stepIcons.js 维护 */
const STEP_ICON = {...STEP_TYPE_ICONS, ...ADD_STEP_MENU_ICONS}
const STEP_ICON_CLASS = {...STEP_TYPE_ICON_CLASSES, ...ADD_STEP_MENU_ICON_CLASSES}

const props = defineProps({
  /** 当前用例属于「公共家族」（公共脚本/公共接口）时禁用「引用公共脚本/公共接口」与数据驱动 */
  isPublicFamilyCase: { type: Boolean, default: false },
  /** 当前用例为「公共接口」时仅可添加 HTTP/TCP 请求步骤 */
  isPublicApiCase: { type: Boolean, default: false },
})

const emit = defineEmits(['select'])

const show = ref(false)

/** 限制弹层高度并在视口内可滚动，避免底部步骤树区域裁切导致首项「用户变量」不可点 */
const popoverContentStyle = {
  maxHeight: 'min(400px, calc(100vh - 112px))',
  boxSizing: 'border-box',
}

const buildItem = (key, { label, desc, iconName, disabled } = {}) => {
  const labels = {
    user_variables: '用户变量',
    http: 'HTTP请求',
    tcp: 'TCP请求',
    code: '代码请求(Python)',
    database: '数据库请求',
    redis: 'Redis请求',
    file_transfer: '文件传输',
    assert: '断言',
    extract: '提取',
    wait: '等待控制',
    if: '条件分支',
    loop: '循环结构',
    quote_public_script: '引用公共脚本',
    quote_public_api: '引用公共接口',
    copy_steps: '复制指定脚本',
    batch_upload_datasource: '批量上传数据源',
    summary_download_datasource: '汇总下载数据源',
    template_download_datasource: '下载所有的模板',
  }
  return {
    key,
    label: label ?? labels[key] ?? key,
    desc: desc ?? '',
    iconName: iconName ?? STEP_ICON[key] ?? null,
    iconClass: STEP_ICON_CLASS[key] ?? '',
    disabled: !!disabled,
  }
}

const menuSections = computed(() => {
  const isPublic = props.isPublicFamilyCase
  // 公共接口：有且仅允许 1 个 HTTP/TCP 请求步骤，其余类型一律禁用
  const onlyHttpTcp = props.isPublicApiCase
  return [
    {
      key: 'basic',
      label: '基础步骤',
      items: [
        buildItem('user_variables', {
          desc: '创建全局变量，支持调用内置函数',
          disabled: onlyHttpTcp,
        }),
        buildItem('tcp', {
          desc: '发送 TCP 协议请求，验证或提取数据',
        }),
        buildItem('http', {
          desc: '发送 HTTP 协议请求，验证或提取数据',
        }),
        buildItem('code', {
          desc: '运行自定义的Python脚本，实现复杂的逻辑扩展',
          disabled: onlyHttpTcp,
        }),
        buildItem('database', {
          desc: '执行 SQL 语句，验证数据的状态与完整性',
          disabled: onlyHttpTcp,
        }),
        buildItem('redis', {
          desc: '执行 Redis 命令，验证数据的状态与完整性',
          disabled: onlyHttpTcp,
        }),
        buildItem('file_transfer', {
          desc: '通过 SFTP 上传、下载或中转文件',
          disabled: onlyHttpTcp,
        }),
        buildItem('assert', {
          desc: '对变量池或响应数据进行断言校验',
          disabled: onlyHttpTcp,
        }),
        buildItem('extract', {
          desc: '从变量池提取数据写入会话变量',
          disabled: onlyHttpTcp,
        }),
      ],
    },
    {
      key: 'reuse',
      label: '复用步骤',
      items: [
        buildItem('quote_public_script', {
          desc: '复用经过调试的公共脚本',
          disabled: isPublic,
        }),
        buildItem('quote_public_api', {
          desc: '复用经过调试的公共接口',
          disabled: isPublic,
        }),
        buildItem('copy_steps', {
          desc: '复制经过调试的接口或脚本',
          disabled: onlyHttpTcp,
        }),
      ],
    },
    {
      key: 'control',
      label: '控制步骤',
      items: [
        buildItem('wait', {
          desc: '等待指定时间，再继续执行后续的步骤',
          disabled: onlyHttpTcp,
        }),
        buildItem('if', {
          desc: '根据条件判断结果，选择不同的执行路径',
          disabled: onlyHttpTcp,
        }),
        buildItem('loop', {
          desc: '重复执行一组步骤，直到满足退出条件',
          disabled: onlyHttpTcp,
        }),
      ],
    },
    {
      key: 'data_driven',
      label: '数据驱动',
      items: [
        buildItem('batch_upload_datasource', {
          desc: '为多个请求步骤上传数据源文件',
          disabled: isPublic,
        }),
        buildItem('summary_download_datasource', {
          desc: '下载所有请求步骤的数据源文件',
          disabled: isPublic,
        }),
        buildItem('template_download_datasource', {
          desc: '下载所有请求步骤的默认数据模板',
          disabled: isPublic,
        }),
      ],
    },
  ]
})

const openPopover = () => {
  show.value = true
}

const handleShowUpdate = (v) => {
  show.value = v
}

const handleSelectItem = (item) => {
  if (item.disabled) return
  emit('select', item.key)
  show.value = false
}
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
.add-step-trigger-btn {
  font-size: var(--kc-fs-sm);
  border-radius: var(--kc-radius-sm);
  width: 99%;
}

.add-step-menu-scroll {
  /* 添加步骤菜单：限高滚动，滚动条规格见 global.scss（.overlay-scroll 供 scrollbarHint 快速命中） */
  max-height: min(400px, calc(100vh - 112px));
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
}

.add-step-menu {
  width: 100%;
}

.add-step-section + .add-step-section {
  margin-top: var(--kc-space-2);
}

.add-step-section-title {
  padding: 1px 1px;
  border-radius: var(--kc-radius-md);
  font-size: var(--kc-fs-2xs);
  font-weight: 500;
  line-height: 1.15;
}

.add-step-item {
  display: flex;
  align-items: flex-start;
  gap: var(--kc-space-2);
  padding: var(--kc-space-2);
  margin-bottom: 1px;
  cursor: pointer;
}

.add-step-item:hover:not(.is-disabled) .add-step-item-title {
  color: var(--primary-color, #F4511E);
}

.add-step-item.is-disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.add-step-item-icon {
  flex-shrink: 0;
  margin-top: 2px;
}

.add-step-item-body {
  flex: 1;
  min-width: 0;
}

.add-step-item-title {
  font-size: var(--kc-fs-xs);
  line-height: 1.15;
  transition: color var(--kc-dur-fast);
}

.add-step-item-desc {
  margin-top: var(--kc-space-1);
  font-size: var(--kc-fs-2xs);
  color: var(--n-text-color-3, #999);
  line-height: 1.15;
  word-break: break-word;
}
</style>
