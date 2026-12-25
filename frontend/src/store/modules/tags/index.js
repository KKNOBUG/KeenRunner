/**
 * 多页签（Tags）状态管理
 *
 * 职责：
 * - 维护当前打开的页签列表（tags）与当前激活页签（activeTag）
 * - 持久化到本地存储（lStorage），刷新后恢复
 * - 保证「工作台」页签不可关闭，且始终排在第一位
 *
 * 与路由的配合：
 * - 布局中的 watch(route.path) 会调用 addTag，新增或激活对应页签
 * - 关闭页签时 removeTag 会跳转到相邻页签
 */

import { defineStore } from 'pinia'
import { activeTag, tags, WITHOUT_TAG_PATHS, WORKBENCH_TAG_PATH } from './helpers'
import { useStepEditorStore } from '../autotest/stepEditor'
import { router } from '@/router'
import { lStorage } from '@/utils'
import { isCaseEditorPath, resolveCaseEditorKey } from '@/utils/common/caseEditorOpen'

/**
 * 从路由解析「工作台」页签信息（path/name/title），用于在列表缺失工作台时补全
 * @returns {{ path: string, name?: string, title?: string }}
 */
function getWorkbenchTag() {
  const resolved = router.resolve(WORKBENCH_TAG_PATH)
  return {
    name: resolved.name,
    path: WORKBENCH_TAG_PATH,
    title: resolved.meta?.title,
  }
}

/**
 * 保证「工作台」页签始终存在并排在第一位，其余保持原有相对顺序
 * @param {Array<{ path: string, name?: string, title?: string }>} tagList - 页签列表
 * @returns {Array} 工作台在前的新数组（不修改原数组）；列表无工作台时自动补全
 */
function sortTagsWithWorkbenchFirst(tagList) {
  const workbench = tagList.filter((t) => t.path === WORKBENCH_TAG_PATH)
  const rest = tagList.filter((t) => t.path !== WORKBENCH_TAG_PATH)
  return [...(workbench.length ? workbench : [getWorkbenchTag()]), ...rest]
}

/**
 * 尝试导航到目标页签；若被路由守卫拦截（如权限守卫拒绝）则返回 false。
 * 页签的增删/激活只在导航真正成功后进行，避免「页面未切换但页签已变更」的不一致。
 * @param {string} path - 目标路由 path
 * @returns {Promise<boolean>} 导航成功返回 true，被拦截返回 false
 */
async function navigateIfAllowed(path) {
  const failure = await router.push(path)
  return !failure
}

/**
 * 关闭用例编辑页签前的未保存确认：存在脏实例即弹一次确认（关闭/取消）。
 * 休眠实例（KeepAlive deactivated）无法触达组件内部，脏状态一律查注册表。
 * @param {string[]} paths - 即将被关闭的页签 fullPath 列表
 * @returns {Promise<boolean>} 确认关闭 true / 取消 false
 */
function confirmCloseCaseEditors(paths) {
  const stepEditorStore = useStepEditorStore()
  const hasDirty = paths.some(
      (path) => isCaseEditorPath(path) && stepEditorStore.getEditorState(resolveCaseEditorKey(path))?.dirty,
  )
  if (!hasDirty) return Promise.resolve(true)
  return new Promise((resolve) => {
    window.$dialog?.confirm?.({
      title: '提示',
      type: 'warning',
      content: '有未保存的修改，关闭后将丢失，确定关闭吗？',
      positiveText: '关闭',
      positiveButtonProps: { type: 'primary' },
      negativeText: '取消',
      confirm: () => resolve(true),
      cancel: () => resolve(false),
    }) ?? resolve(true)
  })
}

export const useTagsStore = defineStore('tag', {
  state() {
    return {
      /** 当前打开的页签列表，工作台始终存在且在索引 0 */
      tags: sortTagsWithWorkbenchFirst(tags || []),
      /** 当前激活的页签路径，与路由 path 一致 */
      activeTag: activeTag || '',
    }
  },
  getters: {
    /** 当前激活页签在 tags 数组中的下标 */
    activeIndex() {
      return this.tags.findIndex((item) => item.path === this.activeTag)
    },
  },
  actions: {
    /**
     * 拖拽调序：把 fromPath 移动到 toPath 的位置
     * - 工作台始终固定在第一位，不允许被拖动或挤走
     * - 不改变当前激活页签，只调整列表顺序
     * @param {string} fromPath - 被拖动页签 path
     * @param {string} toPath - 目标位置页签 path
     */
    moveTag(fromPath, toPath) {
      if (!fromPath || !toPath || fromPath === toPath) return
      if (fromPath === WORKBENCH_TAG_PATH) return
      const list = [...this.tags]
      const fromIndex = list.findIndex((item) => item.path === fromPath)
      const toIndex = list.findIndex((item) => item.path === toPath)
      if (fromIndex < 0 || toIndex < 0) return
      const [moved] = list.splice(fromIndex, 1)
      // 目标排在第一位（工作台）时，落到工作台之后，避免把工作台挤到第二位
      const insertAt = toIndex <= (list[0]?.path === WORKBENCH_TAG_PATH ? 1 : 0) ? 1 : toIndex
      list.splice(Math.min(insertAt, list.length), 0, moved)
      this.setTags(list)
    },

    /**
     * 设置当前激活的页签（并持久化）
     * @param {string} path - 页签对应路由 path
     */
    setActiveTag(path) {
      this.activeTag = path
      lStorage.set('activeTag', path)
    },

    /**
     * 替换整个页签列表（写入前会强制将工作台排到第一位并持久化）
     * @param {Array<{ path: string, name?: string, title?: string }>} tags - 新页签列表
     */
    setTags(tags) {
      this.tags = sortTagsWithWorkbenchFirst(tags)
      lStorage.set('tags', this.tags)
    },

    /**
     * 新增或激活一个页签
     * - 若 path 在 WITHOUT_TAG_PATHS 中或已存在，仅做激活不追加
     * - 否则追加到列表并激活，setTags 会保证工作台仍在第一位
     * @param {{ path: string, name?: string, title?: string }} tag - 页签信息（path 必填）
     */
    addTag(tag = {}) {
      this.setActiveTag(tag.path)
      if (WITHOUT_TAG_PATHS.includes(tag.path) || this.tags.some((item) => item.path === tag.path))
        return
      this.setTags([...this.tags, tag])
    },

    /**
     * 关闭指定 path 的页签
     * - 工作台（WORKBENCH_TAG_PATH）不允许关闭，直接 return
     * - 用例编辑页签有未保存修改时先确认（含非激活页签，休眠实例脏状态查注册表）
     * - 若关闭的是当前激活页签，先导航到相邻页签；导航被守卫拦截时保留该页签
     * @param {string} path - 要关闭的页签 path
     */
    async removeTag(path) {
      if (path === WORKBENCH_TAG_PATH) return
      if (!await confirmCloseCaseEditors([path])) return
      if (path === this.activeTag) {
        const nextPath = this.activeIndex > 0
            ? this.tags[this.activeIndex - 1].path
            : this.tags[this.activeIndex + 1].path
        // 先导航（可能被路由守卫拦截）；成功后再更新激活页签与列表，避免「页面留下但页签已关闭」。
        // 显式更新激活页签：相邻页签与当前页 route.path 相同（仅 query 不同，如多个「用例编辑」页签）时，
        // 布局 watch(route.path) 不会触发，activeTag 不会被自动更新，会导致后续关闭页签不再跳转
        if (!await navigateIfAllowed(nextPath)) return
        this.setActiveTag(nextPath)
      }
      this.setTags(this.tags.filter((tag) => tag.path !== path))
    },

    /**
     * 关闭除「当前页签」和「工作台」以外的全部页签
     * 工作台始终保留并排在第一位；含脏用例编辑页签时聚合一次确认
     * @param {string} [curPath=this.activeTag] - 要保留的当前页 path
     */
    async removeOther(curPath = this.activeTag) {
      const keep = this.tags.filter(
          (tag) => tag.path === curPath || tag.path === WORKBENCH_TAG_PATH
      )
      const removedPaths = this.tags
          .filter((tag) => !keep.some((item) => item.path === tag.path))
          .map((tag) => tag.path)
      if (!await confirmCloseCaseEditors(removedPaths)) return
      if (curPath !== this.activeTag) {
        // 将离开当前激活页签：先导航（可能被路由守卫拦截），成功后再裁剪列表
        if (!await navigateIfAllowed(keep[keep.length - 1].path)) return
      }
      this.setTags(keep)
    },

    /**
     * 关闭当前页签左侧的所有页签（保留工作台与当前及右侧）
     * 若当前为工作台则不做任何操作；含脏用例编辑页签时聚合一次确认
     * @param {string} curPath - 作为分界线的页签 path
     */
    async removeLeft(curPath) {
      if (curPath === WORKBENCH_TAG_PATH) return
      const curIndex = this.tags.findIndex((item) => item.path === curPath)
      const filterTags = this.tags.filter(
          (item, index) => index >= curIndex || item.path === WORKBENCH_TAG_PATH
      )
      const removedPaths = this.tags
          .filter((tag) => !filterTags.some((item) => item.path === tag.path))
          .map((tag) => tag.path)
      if (!await confirmCloseCaseEditors(removedPaths)) return
      if (!filterTags.find((item) => item.path === this.activeTag)) {
        // 当前激活页签将被移除：先导航（可能被路由守卫拦截），成功后再裁剪列表
        if (!await navigateIfAllowed(filterTags[filterTags.length - 1].path)) return
      }
      this.setTags(filterTags)
    },

    /**
     * 关闭当前页签右侧的所有页签（保留工作台与当前及左侧）
     * 若当前为工作台则不做任何操作；含脏用例编辑页签时聚合一次确认
     * @param {string} curPath - 作为分界线的页签 path
     */
    async removeRight(curPath) {
      if (curPath === WORKBENCH_TAG_PATH) return
      const curIndex = this.tags.findIndex((item) => item.path === curPath)
      const filterTags = this.tags.filter(
          (item, index) => index <= curIndex || item.path === WORKBENCH_TAG_PATH
      )
      const removedPaths = this.tags
          .filter((tag) => !filterTags.some((item) => item.path === tag.path))
          .map((tag) => tag.path)
      if (!await confirmCloseCaseEditors(removedPaths)) return
      if (!filterTags.find((item) => item.path === this.activeTag)) {
        // 当前激活页签将被移除：先导航（可能被路由守卫拦截），成功后再裁剪列表
        if (!await navigateIfAllowed(filterTags[filterTags.length - 1].path)) return
      }
      this.setTags(filterTags)
    },

    /**
     * 页签 path 迁移（用例编辑保存成功回写 case_id 后）：保持同一页签对象并同步激活态。
     * 页签由布局 watch(route.path) 追加，仅 query 变化不会自动更新，需编辑页主动迁移。
     * @param {string} oldPath - 迁移前 fullPath
     * @param {string} newPath - 迁移后 fullPath
     */
    updateTagPath(oldPath, newPath) {
      if (!oldPath || !newPath || oldPath === newPath) return
      let changed = false
      const nextTags = this.tags.map((tag) => {
        if (tag.path !== oldPath) return tag
        changed = true
        return { ...tag, path: newPath }
      })
      if (!changed) return
      this.setTags(nextTags)
      if (this.activeTag === oldPath) this.setActiveTag(newPath)
    },

    /**
     * 回写页签标题（用例编辑页签显示用例名）；无对应页签或标题未变时忽略
     * @param {string} path - 页签 fullPath
     * @param {string} title - 展示标题
     */
    updateTagTitle(path, title) {
      if (!path || !title) return
      const target = this.tags.find((tag) => tag.path === path)
      if (!target || target.title === title) return
      this.setTags(this.tags.map((tag) => (tag.path === path ? { ...tag, title } : tag)))
    },

    /**
     * 清空页签列表并清空激活态（如登出时调用）
     */
    resetTags() {
      this.setTags([])
      this.setActiveTag('')
    },
  },
})
