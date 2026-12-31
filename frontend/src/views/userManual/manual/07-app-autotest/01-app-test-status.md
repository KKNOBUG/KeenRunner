---
title: APP 自动化（App 测试）
category: app-autotest
order: 1
summary: 说明 APP 自动化下 App 测试菜单的占位实现、路由与权限表现、后端与依赖核查结果及使用边界。
updatedAt: "2026-12-31"
keywords: [APP 自动化, App 测试, 占位页面, 移动端测试, 菜单路由, Appium]
entryPath: /app-autotest/app
relatedFiles:
  - frontend/src/views/app_automation/index.vue
  - backend/core/initializations/data_initialization.py
  - frontend/src/store/modules/permission/index.js
  - frontend/src/api/index.js
  - backend/enums/autotest_enum.py
---

## 1. 当前状态：标题占位页，未开放

「APP 自动化」菜单下的「App 测试」目前是**占位入口**，尚未实现移动端应用自动化测试。页面对应的前端组件总共 9 行，完整代码如下：

```vue
<template>
  <AppPage>
    <h3>App UI 测试</h3>
  </AppPage>
</template>
<script setup>
import AppPage from "@/components/page/AppPage.vue";
</script>
```

进入 `/app-autotest/app` 后，正文只显示一行 `App UI 测试`。没有设备列表、安装包上传、控件树、脚本录制、用例编排或执行报告等组件，页面也不会发起任何后端业务请求。

## 2. 菜单、动态路由与权限表现

后端初始化菜单种子配置如下：

| 配置项 | 父级目录 | 子菜单（App 测试） |
| --- | --- | --- |
| 菜单名称 | `APP 自动化` | `App 测试` |
| `path` 字段 | `/app-autotest` | `app`（拼接完整路径 `/app-autotest/app`） |
| 默认重定向 `redirect` | `/app-autotest/app` | 无 |
| 组件字段 `component` | `Layout` | `/app_automation`（对应上述占位组件） |
| 图标 `icon` | `gravity-ui:smartphone` | `gravity-ui:smartphone` |
| 排序与显隐 | `order=6`，`is_hidden=False` | `order=1`，`is_hidden=False` |
| KeepAlive | `keepalive=False` | `keepalive=True` |

KeenRunner 的业务路由不是写死在前端的，而是由权限路由模块根据登录后下发的菜单列表动态生成：

- **有菜单授权**：侧边栏显示「APP 自动化 → App 测试」，点击正常打开占位页。点父目录时地址自动跳到 `/app-autotest/app`，这是种子配置的重定向，属正常现象。
- **无菜单授权**：前端不会注册 `/app-autotest/app` 动态路由，手动粘贴该地址会显示 **404** 页面，而不是 403 页面。

使用手册左侧分类 `app-autotest` 的中文名「APP 自动化」同样取自这个菜单名称。

## 3. 页面能做什么、不能做什么

![App 测试菜单当前页面实景](./images/app-test-page.png)

当前页面上唯一能点的交互来自外层 `AppPage` 和平台公共布局（如切换页签、切换深浅色主题、收起侧边栏）。业务功能方面一律不可用：

- 不能上传或选择 Android/iOS 安装包，也没有安装包管理接口。
- 不能连接真机、模拟器或云设备，查不到设备在线状态。
- 不能录制点击、滑动、输入手势，也没有控件定位和元素断言配置。
- 不能创建 App 自动化任务，后端没有对应任务表，也没有 Celery 队列派发逻辑。
- 不能生成 App 崩溃日志、设备截图或性能曲线报告。

## 4. 接口声明、后端与依赖现状

1. **前端没有接口声明**：`api/index.js` 里检索不到 App UI 测试相关的接口方法；页面脚本只导入了外层容器 `AppPage`，没有导入接口模块。打开浏览器开发者工具 Network 面板进入该页，不会产生业务请求。
2. **后端没有移动端模块**：`backend/applications` 下不存在移动端自动化模块；后端源码中没有 Appium、UIAutomator、WebDriver 等移动端驱动调用。
3. **依赖与步骤类型不含移动端能力**：依赖清单未引入 Appium 客户端。`AutoTestStepType` 的 15 类步骤（HTTP请求、TCP请求、文件传输等）全部面向接口和数据层，无手机 UI 步骤。

## 5. 现在能用接口自动化做什么

移动端 App 本质上也是后端接口的调用方。抓包拿到请求后，可以用现有的「API 自动化」验证后端逻辑：

| 测试诉求 | 当前可用途径 | 当前不可用途径 |
| --- | --- | --- |
| 验证登录、下单、查询等接口返回是否正确 | 「API 自动化」HTTP 步骤 + [提取断言](../05-autotest/06-datasource-and-extract-assert.md)（入口见[《HTTP 与 TCP 请求步骤》](../05-autotest/03-http-and-tcp-steps.md)） | App 测试页（无功能） |
| 复现抓包得到的 HTTPS 接口与鉴权头 | 在「API 自动化」按抓包结果手工配置请求头和请求体 | App 页面自动抓包并生成用例 |
| 验证按钮点击、页面跳转、手势和机型兼容 | 暂无内置能力，需用外部移动端测试工具 | `/app-autotest/app`（仅占位） |

抓包数据可以用来手工整理接口地址与参数，但平台目前没有「导入抓包自动生成 App 用例」的功能。

## 6. 常见问题与排障

| 现象或疑问 | 实际原因 | 建议动作 |
| --- | --- | --- |
| 只看到「App UI 测试」，怀疑打包漏了组件 | 不是漏打包，组件本身只渲染这一行标题 | 明确该菜单尚未开放，不必反复刷新或清缓存 |
| 点「APP 自动化」后地址变成 `/app-autotest/app` | 父目录配置了重定向 `redirect="/app-autotest/app"` | 正常跳转，无需处理 |
| 直接粘贴 `/app-autotest/app` 显示 404 | 当前账号未被授予「App 测试」菜单权限，动态路由未注册 | 请管理员在角色授权中分配菜单权限后重新登录 |
| 为什么接口自动化有「文件传输」却没有 App 步骤 | 「文件传输」是面向服务端的 SFTP 上传/下载/中转步骤，不是手机文件管理 | 服务端文件交换到「API 自动化」使用，见[《文件传输步骤（SFTP）》](../05-autotest/05-file-transfer-step.md) |

## 7. 何时才算真正上线

App 自动化真正开放时，代码会同时出现三个信号：页面组件不再只有 `<h3>` 而是有业务组件和接口调用；`api/index.js` 与后端视图/执行链同步新增移动端接口；依赖与部署文档给出移动端驱动服务与设备接入方式。

> **注意**：这些变化落地前，不要把生产验收或移动端回归结论建立在 `/app-autotest/app` 上。
