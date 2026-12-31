---
title: WEB 自动化（Web 测试）
category: web-autotest
order: 1
summary: 说明 WEB 自动化下 Web 测试入口的当前占位现状、菜单位置、前后端核查结论与可替代的功能自动化能力。
updatedAt: "2026-12-31"
keywords: [WEB 自动化, Web 测试, 占位页面, 浏览器自动化, 菜单路由, 接口自动化]
entryPath: /web-autotest/ui
relatedFiles:
  - frontend/src/views/web_automation/index.vue
  - backend/core/initializations/data_initialization.py
  - frontend/src/views/userManual/manual/categories.js
  - backend/enums/autotest_enum.py
  - frontend/src/views/api_automation/steps/index.vue
---

## 1. 当前状态：占位页，尚未开放

![Web 测试菜单当前页面实景](./images/web-test-page.png)

「WEB 自动化」下的「Web 测试」目前是**纯占位入口**，不能用来做浏览器自动化测试。页面对应的前端组件总共只有 9 行，完整内容如下：

```vue
<template>
  <AppPage>
    <h3>Web UI 测试</h3>
  </AppPage>
</template>
<script setup>
import AppPage from "@/components/page/AppPage.vue";
</script>
```

打开后，正文区域只显示一行 `Web UI 测试` 标题。页面上没有查询栏、用例表格、脚本编辑器、元素拾取器、运行按钮或报告列表，也不会发起任何业务接口请求。

## 2. 菜单与路由配置

后端初始化菜单种子中的配置如下：

| 配置项 | 父级目录 | 子菜单（Web 测试） |
| --- | --- | --- |
| 菜单名称 | `WEB 自动化` | `Web 测试` |
| `path` 字段 | `/web-autotest` | `ui`（拼接完整访问路径 `/web-autotest/ui`） |
| 默认重定向 | `/web-autotest/ui` | 无 |
| 组件字段 | `Layout` | `/web_automation`（映射到上述占位组件） |
| 图标 | `gravity-ui:display` | `gravity-ui:display` |
| 排序 `order` | `5` | `1` |
| 是否隐藏 `is_hidden` | `False`（侧边栏可见） | `False`（侧边栏可见） |
| KeepAlive `keepalive` | `False` | `True` |

`/web-autotest/ui` 不是写死在前端静态路由表里的，而是登录后根据菜单权限动态注册的。因此有两种常见表现：

- **有菜单权限**：侧边栏能看到「WEB 自动化 → Web 测试」，点击进入占位页。
- **没有菜单权限**：侧边栏不显示该入口；手动在地址栏输入 `/web-autotest/ui` 会进入 **404** 页面，而不是 403 无权限页。

组件未用 `defineOptions` 声明名称，虽配了 `keepalive=True`，但页面没有状态数据，缓存与否画面都一样。

## 3. 目前不具备的浏览器测试能力

不要因为菜单叫「Web 测试」就认为平台已经支持浏览器自动化。当前明确没有：

- **浏览器驱动与录制**：没有 Chrome/Edge 会话管理、Playwright 集成、操作录制回放或 XPath/CSS 元素拾取。
- **UI 步骤编排**：没有点击、输入、断言页面文本、等待元素、切换窗口或截图对比等步骤类型。
- **UI 调试与执行**：页面不调用任何接口，后端也没有对应的 Web UI 执行入口。
- **UI 测试产物**：不会生成页面截图、DOM 快照、浏览器控制台日志或 UI 步骤报告。

## 4. 后端模块与依赖现状

从后端目录、驱动依赖和步骤类型三处都能确认它尚未实现：

1. **无对应后端模块**：`backend/applications` 只有 `autotest`、`base`、`department`、`performance`、`toolbox`、`user`，无 `web_automation`，也无 UI 测试端点。
2. **无浏览器驱动依赖**：后端业务源码无 `selenium`、`playwright`、`appium`、`webdriver` 调用；依赖清单也没引入浏览器驱动库。
3. **15 类步骤都不操作 DOM**：`AutoTestStepType` 包含：用户变量、条件分支、等待控制、循环结构、TCP请求、HTTP请求、代码请求(Python)、数据库请求、Redis请求、文件传输、引用公共脚本、引用公共接口、报文比对、断言、提取。

## 5. 当前可以用什么替代

如果目标是验证 Web 系统背后的服务端接口或 HTTP 业务链路，可以直接使用已实现的「API 自动化」（入口见[《测试用例与目录管理》](../05-autotest/01-testcase-management.md)）：

- 维护公共接口与测试用例，配置请求头、请求体、变量、提取与断言（见[《HTTP 与 TCP 请求步骤》](../05-autotest/03-http-and-tcp-steps.md)）。
- 组合 HTTP 请求、用户变量、循环、条件分支和 Python 代码步骤搭建接口回归流程。
- 通过单步调试、用例执行、任务执行和报告明细核对响应、断言与循环轮次（见[《测试报告与执行明细》](../05-autotest/09-test-report.md)）。

> **注意**：接口自动化验证的是服务端返回与业务逻辑，不能替代真实浏览器里的页面渲染、前端 JavaScript 交互、样式布局或跨页面跳转检查。

## 6. 常见问题与排障

| 现象 | 原因 | 处理建议 |
| --- | --- | --- |
| 侧边栏找不到「WEB 自动化」或「Web 测试」 | 数据库未初始化种子菜单，或角色未分配菜单权限 | 在「系统管理 → 菜单」核对菜单记录，给角色授权后重新登录 |
| 手动访问 `/web-autotest/ui` 跳到 404 | 当前账号未下发该动态路由 | 检查角色菜单授权，不要试图改静态路由绕过 |
| 页面只有 `Web UI 测试` 一行字，怀疑白屏 | 这正是占位组件的全部渲染内容 | 不用反复刷新或清缓存；开发者工具 Network 里也不会有业务请求 |
| 想验证页面按钮点击后的接口结果 | 当前入口不支持模拟浏览器点击 | 改用「API 自动化」直接调用对应后端接口做回归 |

## 7. 后续开放时会有的信号

以后版本如果正式开放 Web UI 自动化，代码里会同时出现这些变化，可据此判断本页说明是否已过时：

1. Web 测试页面组件不再只有 `<h3>` 标题，而是出现列表、编辑器或执行按钮，并引入接口调用方法。
2. 前端 `api/index.js` 新增 Web UI 接口声明，后端出现对应的视图、模型与执行器，并完成菜单与权限契约同步。
3. 项目依赖清单与部署说明中明确接入浏览器驱动服务和运行环境。
