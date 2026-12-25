<template>
  <div
      v-if="stepDefinitions[step.type]?.allowChildren && isStepExpanded(step.id)"
      class="step-children"
      :class="[`tone-${step.type}`, { 'has-branch-sections': step.type === 'if' && step.config?.branch_items?.length }]"
      @dragover.prevent.stop="handleDragOverInChildrenArea($event, step.id)"
      @dragleave.stop="handleDragLeaveInChildrenArea($event, step.id)"
  >
    <!-- 条件分支: 按分支分组渲染 -->
    <template v-if="step.type === 'if' && step.config?.branch_items?.length">
      <div
          v-for="(branch, bi) in step.config.branch_items"
          :key="'branch-' + bi"
          class="branch-group"
          :class="[`tone-${branch.branch_type}`, `branch-depth-${Math.min(depth, 3)}`]"
      >
        <div class="branch-group-header">
          <span class="branch-tag" :class="`tag-${branch.branch_type}`">
            {{ branch.branch_type.toUpperCase() }}
          </span>
          <span
              v-if="branch.branch_type !== 'else' && branch.branch_conditions"
              class="branch-condition-summary"
              :title="`${branch.branch_conditions.condition_expr} ${branch.branch_conditions.condition_compare} ${branch.branch_conditions.condition_value}`"
          >
            {{ branch.branch_conditions.condition_expr }} {{ branch.branch_conditions.condition_compare }} {{ branch.branch_conditions.condition_value }}
          </span>
          <span v-if="branch.branch_type === 'else'" class="branch-else-hint">上述条件均未命中时执行</span>
          <span v-if="isBranchCollapsed(step.id, bi)" class="branch-collapsed-count">
            {{ getBranchChildren(bi).length }} 个步骤
          </span>
          <span
              class="branch-collapse-btn"
              :title="isBranchCollapsed(step.id, bi) ? '展开该分支' : '折叠该分支'"
              @click.stop="toggleBranchCollapse(step.id, bi, $event)"
          >
            <TheIcon
                :icon="stepExpandIcon(!isBranchCollapsed(step.id, bi))"
                :size="12"
            />
          </span>
        </div>
        <div v-if="!isBranchCollapsed(step.id, bi)" class="branch-group-body">
          <template v-for="(child, childIndex) in getBranchChildren(bi)" :key="child.id">
            <div class="step-insert-indicator" :style="insertIndicatorStyle(child.id, 'before')"></div>
            <div
                class="step-item"
                :class="{
                  'is-selected': selectedKeys.includes(child.id),
                  'is-skipped': !!child.step_is_skipped,
                  'is-skip-inherited': isStepSkipInherited(child.id),
                  'is-container': isStepNodeExpandable(child),
                  'is-drag-target': dragState.draggingId && stepDefinitions[child.type]?.allowChildren,
                  'is-drag-over': dragState.dragOverId === child.id && stepDefinitions[child.type]?.allowChildren
                }"
                draggable="true"
                @click.stop="handleSelect([child.id])"
                @dragstart.stop="handleDragStart($event, child.id, step.id, getGlobalChildIndex(child.id))"
                @dragover.prevent.stop="handleDragOverOnChild($event, child.id, step.id, getGlobalChildIndex(child.id))"
                @dragleave.stop="handleDragLeaveOnChild($event, child.id)"
                @drop.stop="handleDrop($event, child.id, step.id, getGlobalChildIndex(child.id))"
            >
              <div class="step-item-child">
                <span class="step-name" :title="child.name">
                  <span v-if="isStepNodeExpandable(child)" class="step-twist" role="button"
                      :title="isStepNodeExpanded(child) ? '折叠' : '展开'"
                      :aria-expanded="isStepNodeExpanded(child)"
                      @click.stop="toggleStepNodeExpand(child, $event)">
                    <TheIcon :icon="stepTwistIcon(isStepNodeExpanded(child))" :size="13"/>
                  </span>
                  <span v-else class="step-twist is-placeholder" aria-hidden="true"></span>
                  <TheIcon :icon="getStepIcon(child.type)" :size="16" class="step-icon" :class="getStepIconClass(child.type)"/>
                  <StepMethodText :step="child"/>
                  <span class="step-name-text">{{ getStepDisplayName(child.name, child.id) }}</span>
                  <span v-if="getCollapsedChildCount(child)" class="step-collapsed-count">{{ getCollapsedChildCount(child) }} 步</span>
                  <span class="step-number">#{{ getStepNumber(child.id) }}</span>
                  <span class="step-actions">
                    <n-button text size="tiny" class="action-btn"
                        :title="child.step_is_skipped ? '取消注释(恢复执行)' : '注释(跳过执行)'"
                        @click.stop="toggleSkipStep(child.id, $event)">
                      <template #icon><TheIcon :icon="stepSkipIcon(child.step_is_skipped)" :size="14"/></template>
                    </n-button>
                    <n-button text size="tiny" class="action-btn" title="复制当前步骤" @click.stop="handleCopyStep(child.id)">
                      <template #icon><TheIcon :icon="STEP_TREE_ACTION_ICONS.copy" :size="14"/></template>
                    </n-button>
                    <n-popconfirm @positive-click="handleDeleteStep(child.id)" @click.stop>
                      <template #trigger>
                        <n-button text size="tiny" type="error" class="action-btn" title="删除当前步骤">
                          <template #icon><TheIcon :icon="STEP_TREE_ACTION_ICONS.remove" :size="14"/></template>
                        </n-button>
                      </template>
                      确认删除该步骤?
                    </n-popconfirm>
                  </span>
                </span>
                <!-- 引用步骤：展示公共脚本内的步骤（只读、递归子级，不参与保存；默认展开） -->
                <div v-if="isQuoteStepType(child.type) && isQuoteExpanded(child.id)" class="quote-inner-steps">
                  <div class="quote-inner-list">
                    <div
                        v-for="(item, idx) in getQuoteStepsFlattened(quoteStepsMap[child.id] || [])"
                        :key="'quote-' + child.id + '-' + idx + '-' + (item.step.id || '')"
                        class="step-item quote-inner-item"
                        :class="{
                          'is-selected': selectedKeys.includes(getQuoteInnerKey(child.id, idx)),
                          'is-skipped': !!item.step.step_is_skipped || !!child.step_is_skipped,
                        }"
                        :style="{ marginLeft: (item.depth * 20) + 'px' }"
                        @click.stop="handleSelect([getQuoteInnerKey(child.id, idx)])"
                    >
                      <span class="step-name" :title="item.step.name || '步骤'">
                        <span class="step-twist is-placeholder" aria-hidden="true"></span>
                        <TheIcon
                            :icon="getStepIcon(item.step.type)"
                            :size="16"
                            class="step-icon"
                            :class="getStepIconClass(item.step.type)"
                        />
                        <StepMethodText :step="item.step"/>
                        <span class="step-name-text">{{ item.step.name || '步骤' }}</span>
                        <span class="step-number">#{{ idx + 1 }}</span>
                      </span>
                    </div>
                    <div v-if="!getQuoteStepsFlattened(quoteStepsMap[child.id] || []).length" class="quote-inner-empty">暂无步骤</div>
                  </div>
                </div>
                <RecursiveStepChildren v-if="stepDefinitions[child.type]?.allowChildren" :step="child" :depth="depth + 1"/>
              </div>
            </div>
            <div class="step-insert-indicator" :style="insertIndicatorStyle(child.id, 'after')"></div>
          </template>
          <!-- 分支为空时的拖拽区域 -->
          <div
              v-if="getBranchChildren(bi).length === 0 && dragState.draggingId"
              class="step-drop-zone branch-drop-zone"
              :class="{ 'is-drag-over': dragState.dragOverId === step.id }"
              @drop.stop="handleDrop($event, step.id, step.id, getBranchInsertIndex(bi), bi)"
          >
            <div class="step-drop-zone-hint">拖拽步骤到此分支</div>
          </div>
          <div class="step-add-btn">
            <AddStepPopover :is-public-family-case="isPublicFamilyCase" @select="(key) => handleAddStepToBranch(key, step.id, bi)"/>
          </div>
        </div>
      </div>
    </template>

    <!-- 非条件分支(LOOP等): 原有平铺渲染 -->
    <template v-else>
      <div
          v-if="(!step.children || step.children.length === 0) && dragState.draggingId"
          class="step-drop-zone"
          :class="{ 'is-drag-over': dragState.dragOverId === step.id }"
          @drop.stop="handleDrop($event, step.id, step.id, 0)"
      >
        <div class="step-drop-zone-hint">拖拽步骤到这里</div>
      </div>

      <template v-for="(child, childIndex) in (step.children || [])" :key="child.id">
        <div class="step-insert-indicator" :style="insertIndicatorStyle(child.id, 'before')"></div>
        <div
            class="step-item"
            :class="{
              'is-selected': selectedKeys.includes(child.id),
              'is-skipped': !!child.step_is_skipped,
              'is-skip-inherited': isStepSkipInherited(child.id),
              'is-container': isStepNodeExpandable(child),
              'is-drag-target': dragState.draggingId && stepDefinitions[child.type]?.allowChildren,
              'is-drag-over': dragState.dragOverId === child.id && stepDefinitions[child.type]?.allowChildren
            }"
            draggable="true"
            @click.stop="handleSelect([child.id])"
            @dragstart.stop="handleDragStart($event, child.id, step.id, childIndex)"
            @dragover.prevent.stop="handleDragOverOnChild($event, child.id, step.id, childIndex)"
            @dragleave.stop="handleDragLeaveOnChild($event, child.id)"
            @drop.stop="handleDrop($event, child.id, step.id, childIndex)"
        >
          <div class="step-item-child">
            <span class="step-name" :title="child.name">
              <span v-if="isStepNodeExpandable(child)" class="step-twist" role="button"
                  :title="isStepNodeExpanded(child) ? '折叠' : '展开'"
                  :aria-expanded="isStepNodeExpanded(child)"
                  @click.stop="toggleStepNodeExpand(child, $event)">
                <TheIcon :icon="stepTwistIcon(isStepNodeExpanded(child))" :size="13"/>
              </span>
              <span v-else class="step-twist is-placeholder" aria-hidden="true"></span>
              <TheIcon :icon="getStepIcon(child.type)" :size="16" class="step-icon" :class="getStepIconClass(child.type)"/>
              <StepMethodText :step="child"/>
              <span class="step-name-text">{{ getStepDisplayName(child.name, child.id) }}</span>
              <span v-if="getCollapsedChildCount(child)" class="step-collapsed-count">{{ getCollapsedChildCount(child) }} 步</span>
              <span class="step-number">#{{ getStepNumber(child.id) }}</span>
              <span class="step-actions">
                <n-button text size="tiny" class="action-btn"
                    :title="child.step_is_skipped ? '取消注释(恢复执行)' : '注释(跳过执行)'"
                    @click.stop="toggleSkipStep(child.id, $event)">
                  <template #icon><TheIcon :icon="stepSkipIcon(child.step_is_skipped)" :size="14"/></template>
                </n-button>
                <n-button text size="tiny" class="action-btn" title="复制当前步骤" @click.stop="handleCopyStep(child.id)">
                  <template #icon><TheIcon :icon="STEP_TREE_ACTION_ICONS.copy" :size="14"/></template>
                </n-button>
                <n-popconfirm @positive-click="handleDeleteStep(child.id)" @click.stop>
                  <template #trigger>
                    <n-button text size="tiny" type="error" class="action-btn" title="删除当前步骤">
                      <template #icon><TheIcon :icon="STEP_TREE_ACTION_ICONS.remove" :size="14"/></template>
                    </n-button>
                  </template>
                  确认删除该步骤?
                </n-popconfirm>
              </span>
            </span>
            <!-- 引用步骤：展示公共脚本内的步骤（只读、递归子级，不参与保存；默认展开） -->
            <div v-if="isQuoteStepType(child.type) && isQuoteExpanded(child.id)" class="quote-inner-steps">
              <div class="quote-inner-list">
                <div
                    v-for="(item, idx) in getQuoteStepsFlattened(quoteStepsMap[child.id] || [])"
                    :key="'quote-' + child.id + '-' + idx + '-' + (item.step.id || '')"
                    class="step-item quote-inner-item"
                    :class="{
                      'is-selected': selectedKeys.includes(getQuoteInnerKey(child.id, idx)),
                      'is-skipped': !!item.step.step_is_skipped || !!child.step_is_skipped,
                    }"
                    :style="{ marginLeft: (item.depth * 20) + 'px' }"
                    @click.stop="handleSelect([getQuoteInnerKey(child.id, idx)])"
                >
                  <span class="step-name" :title="item.step.name || '步骤'">
                    <span class="step-twist is-placeholder" aria-hidden="true"></span>
                    <TheIcon
                        :icon="getStepIcon(item.step.type)"
                        :size="16"
                        class="step-icon"
                        :class="getStepIconClass(item.step.type)"
                    />
                    <StepMethodText :step="item.step"/>
                    <span class="step-name-text">{{ item.step.name || '步骤' }}</span>
                    <span class="step-number">#{{ idx + 1 }}</span>
                  </span>
                </div>
                <div v-if="!getQuoteStepsFlattened(quoteStepsMap[child.id] || []).length" class="quote-inner-empty">暂无步骤</div>
              </div>
            </div>
            <RecursiveStepChildren v-if="stepDefinitions[child.type]?.allowChildren" :step="child" :depth="depth + 1"/>
          </div>
        </div>
        <div class="step-insert-indicator" :style="insertIndicatorStyle(child.id, 'after')"></div>
      </template>
      <div class="step-insert-indicator" :style="insertIndicatorStyle(null, 'after', true)"></div>
      <div class="step-add-btn">
        <AddStepPopover :is-public-family-case="isPublicFamilyCase" @select="(key) => handleAddStep(key, step.id)"/>
      </div>
    </template>
  </div>
</template>

<script setup>
import { inject } from 'vue'
import { NButton, NPopconfirm } from 'naive-ui'
import TheIcon from '@/components/icon/TheIcon.vue'
import AddStepPopover from './AddStepPopover.vue'
import StepMethodText from './StepMethodText.vue'
import { isQuoteStepType } from '@/composables/step-editor'
import { STEP_TREE_ACTION_ICONS, stepExpandIcon, stepTwistIcon, stepSkipIcon } from '../utils/stepIcons'

defineOptions({ name: 'RecursiveStepChildren' })

const props = defineProps({
  step: { type: Object, required: true },
  /** 当前子树层级（根级调用为 1，每递归一层 +1），用于分支组的深度样式 */
  depth: { type: Number, default: 1 }
})

const {
  stepDefinitions,
  isStepExpanded,
  isBranchCollapsed,
  toggleBranchCollapse,
  isQuoteExpanded,
  isStepNodeExpandable,
  isStepNodeExpanded,
  toggleStepNodeExpand,
  getCollapsedChildCount,
  quoteStepsMap,
  getQuoteStepsFlattened,
  getQuoteInnerKey,
  selectedKeys,
  getStepIcon,
  getStepIconClass,
  getStepDisplayName,
  getStepNumber,
  handleSelect,
  handleDragStart,
  handleDragOverInChildrenArea,
  handleDragLeaveInChildrenArea,
  handleDragOverOnChild,
  handleDragLeaveOnChild,
  handleDrop,
  handleCopyStep,
  handleDeleteStep,
  toggleSkipStep,
  isStepSkipInherited,
  isPublicFamilyCase,
  handleAddStep,
  handleAddStepToBranch,
  dragState,
} = inject('stepTreeContext')

const getBranchChildren = (branchIndex) => {
  return (props.step.children || []).filter(c => (c.branch_index ?? 0) === branchIndex)
}

const getGlobalChildIndex = (childId) => {
  return (props.step.children || []).findIndex(c => c.id === childId)
}

const getBranchInsertIndex = (branchIndex) => {
  const children = props.step.children || []
  const branchChildren = children.filter(c => (c.branch_index ?? 0) === branchIndex)
  if (branchChildren.length === 0) {
    const nextBranchChildren = children.filter(c => (c.branch_index ?? 0) > branchIndex)
    if (nextBranchChildren.length > 0) {
      return children.indexOf(nextBranchChildren[0])
    }
    return children.length
  }
  return children.indexOf(branchChildren[branchChildren.length - 1]) + 1
}

const insertIndicatorStyle = (targetId, position, requireChildren = false) => {
  const ds = dragState.value
  const show = ds.draggingId
      && ds.dragOverId === props.step.id
      && ds.insertTargetId === targetId
      && ds.insertPosition === position
      && (!requireChildren || (props.step.children && props.step.children.length > 0))
  return { display: show ? 'block' : 'none' }
}
</script>

<style scoped>
/* 数值取 styles/design-tokens.scss 的字阶/圆角档位，改档位请改令牌 */
/* 子步骤区：左侧轨道标出「这些行归属于上方容器」，轨道色按容器类型区分；
   条件分支另有分支色条，此时轨道让位，避免两条竖线并排 */
.step-children {
  position: relative;
}

.step-children::before {
  content: '';
  position: absolute;
  left: 10px;
  top: 3px;
  bottom: 6px;
  width: 1px;
  background: var(--n-border-color);
  pointer-events: none;
}

.step-children.tone-loop::before {
  background: color-mix(in srgb, var(--autotest-step-icon-control) 42%, transparent);
}

.step-children.tone-if::before {
  background: color-mix(in srgb, var(--branch-color-if) 42%, transparent);
}

.step-children.has-branch-sections::before {
  display: none;
}

/* 分支区块：左侧分支色条 + 极浅底色，圈定「同一分支下的步骤」；
   不再使用虚线框，多层嵌套时不会出现盒子套盒子 */
.branch-group {
  --branch-tone: var(--autotest-tone-unknown);
  /* 左侧对齐子级轨道（10px），右侧不再内缩，与步骤行共用同一条内容边 */
  margin: var(--kc-space-1) 0 var(--kc-space-1) var(--kc-space-2);
  border-left: 2px solid var(--branch-tone);
  border-radius: 0 var(--kc-radius-xs) var(--kc-radius-xs) 0;
  background: color-mix(in srgb, var(--branch-tone) 5%, transparent);
}

.branch-group.tone-if {
  --branch-tone: var(--branch-color-if);
}

.branch-group.tone-elif {
  --branch-tone: var(--branch-color-elif);
}

.branch-group.tone-else {
  --branch-tone: var(--branch-color-else);
}

/* 深层嵌套逐级降低底色浓度，避免多层色块叠加 */
.branch-depth-2 {
  background: color-mix(in srgb, var(--branch-tone) 4%, transparent);
}

.branch-depth-3 {
  background: color-mix(in srgb, var(--branch-tone) 3%, transparent);
}

.branch-group-header {
  display: flex;
  align-items: center;
  gap: var(--kc-space-1);
  min-height: 30px;
  padding: 0 var(--kc-space-1);
  font-size: var(--kc-fs-sm);
  font-weight: 400;
}

.branch-collapse-btn {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  cursor: pointer;
  opacity: 0.55;
  transition: opacity var(--kc-dur-fast) ease;
}

.branch-collapse-btn:hover {
  opacity: 1;
}

.branch-condition-summary {
  flex: 1;
  min-width: 0;
  color: var(--n-text-color-2);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: var(--kc-fs-sm);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.branch-else-hint {
  flex: 1;
  min-width: 0;
  color: var(--n-text-color-3);
  font-size: var(--kc-fs-sm);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.branch-collapsed-count {
  flex-shrink: 0;
  color: var(--n-text-color-3);
  font-size: var(--kc-fs-xs);
}

.branch-group-body {
  padding: 0 0 var(--kc-space-1);
}

/* 分支内的直接子步骤：分支框线(10px)+2px 边框已占 12px，此处再补 8px，
   使「条件分支 + 子步骤」与「循环 + 子步骤」保持同一 20px 缩进节奏 */
.branch-group-body > .step-item > .step-item-child {
  padding-left: var(--kc-space-2);
}

.branch-group-body > .step-add-btn {
  padding-left: var(--kc-space-2);
}

.branch-group-body > .step-drop-zone {
  margin-left: var(--kc-space-2);
}
</style>
