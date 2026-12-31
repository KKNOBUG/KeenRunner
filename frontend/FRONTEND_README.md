# KeenRunner 前端

KeenRunner 前端是测试管理平台的 Web 控制台：以单页应用（SPA）承载接口自动化、性能压测、任务调度、平台治理与工具集，所有数据经 HTTP API 与后端交互，浏览器侧只做编排、展示与交互，不承担业务规则。

核心能力：

- **接口自动化**：用例管理、步骤树编辑（前端 14 类节点类型；后端步骤枚举共 15 类，其中「报文比对」前端未提供编辑器）、数据源矩阵、环境与配置引用、执行与调试配置、报告与执行明细、公共脚本与公共接口的引用/复制；
- **性能压测**：压测接口、场景编排、负载预设、报告与指标曲线、多记录对比、数据作业；
- **任务与异步**：任务三步向导（任务与调度 → 脚本与执行次数 → 环境与数据源）、立即执行/启停/复制、执行记录、异步中心与产物下载；
- **平台治理**：用户、角色（菜单与接口权限 + 行级数据范围）、部门、菜单、路由、审计日志；
- **应用资产**：应用（项目）、环境绑定与环境配置、标签；
- **工具箱**：虚拟数据生成、文本解析、进制转换、加解密工具、知识手册（纯前端静态数据）、Regex解析、JSONPath解析、XPath解析、数据查询（占位）、Python 帮助文档；`toolbox/request`（HTTP 调试）页面存在但未挂菜单，当前不可达（见 11.7）。

技术形态为 Vue 3（`<script setup>`）+ Vite 4 + Naive UI 的 SPA：状态用 Pinia、路由由后端菜单动态下发、请求统一走 `src/utils/http` 的 axios 单实例。

## 目录

**第一部分 · 新手入门**

- [1. 快速开始](#1-快速开始)
- [2. 技术栈与基线](#2-技术栈与基线)
- [3. 目录结构](#3-目录结构)

**第二部分 · 开发必知**

- [4. 系统架构](#4-系统架构)
- [5. 环境配置与开发代理](#5-环境配置与开发代理)
- [6. 构建与产物](#6-构建与产物)
- [7. 路由、菜单与页签](#7-路由菜单与页签)
- [8. 状态管理与本地缓存](#8-状态管理与本地缓存)
- [9. 主题、样式与国际化](#9-主题样式与国际化)
- [10. 请求层与统一响应](#10-请求层与统一响应)

**第三部分 · 维护规范**

- [11. 业务模块](#11-业务模块)
- [12. 用例编辑器](#12-用例编辑器)
- [13. 权限控制](#13-权限控制)
- [14. 组件与样式规范](#14-组件与样式规范)
- [15. 编码规范与交付自检](#15-编码规范与交付自检)

---

## 第一部分 · 新手入门

> 包含：快速开始、技术栈与基线、目录结构。目标：完成依赖安装与配置准备、把开发服务跑起来并登录，建立工程与代码结构认知。

## 1. 快速开始

### 1.1 安装依赖

```shell
cd frontend
pnpm install          # 或 npm i，二者择一，不要混用锁文件
```

- 包管理以 `pnpm-lock.yaml` 为准；仓库未声明 `engines`、也没有 `.nvmrc`，Node 版本按 Vite 4 的运行要求自备。
- 依赖体量较大（Monaco、Luckysheet、ECharts 均为完整包），首次安装耗时属正常现象。

### 1.2 准备配置

前端配置分两层，**都在 `frontend/` 内**，不需要改动 `src/` 代码即可完成本地联调：

```text
.env                # 所有模式共用：VITE_TITLE、VITE_PORT
.env.development    # 开发模式：VITE_PUBLIC_PATH、VITE_USE_PROXY、VITE_BASE_API
.env.production     # 生产构建：VITE_PUBLIC_PATH、VITE_BASE_API、VITE_USE_COMPRESS、VITE_COMPRESS_TYPE
build/constant.js   # 开发代理目标 BACKEND_URL（硬编码，见 5.3）
```

至少核对两项：

1. `frontend/.env` 的 `VITE_PORT`（默认 `5173`）是否与本地空闲端口一致；
2. `build/constant.js` 的 `BACKEND_URL` 是否指向你要联调的后端服务地址与端口。

`.env.*` 中的变量只有 `VITE_` 前缀会被注入前端代码；字段含义与派生规则见第 5 章。

### 1.3 启动开发服务

```shell
cd frontend
pnpm dev              # 等价于 vite，默认 http://localhost:5173，启动后自动打开浏览器
```

- 开发服务监听 `0.0.0.0:${VITE_PORT}`，同网段设备可访问；首次打开会先渲染 `index.html` 的内联 loading，再由 Vue 挂载替换。
- 前端不保存账号数据、也不校验令牌，登录态完全由后端接口决定；后端未启动时代理请求会失败，页面停留在登录页并提示请求错误。
- 想验证代理是否生效：登录成功后浏览器的请求地址是 `/api/...`（前端前缀），Network 里响应来自 `BACKEND_URL`，两者的路径差一段 `/api`（见 5.2）。

### 1.4 常用脚本

| 命令 | 等价命令 | 用途 |
|------|----------|------|
| `pnpm dev` | `vite` | 开发服务器（热更新、自动打开浏览器） |
| `pnpm build` | `vite build` | 生产构建，产物落 `dist/` |
| `pnpm preview` | `vite preview` | 本地预览构建产物 |
| `pnpm lint` | `eslint --ext .js,.vue .` | 存量 ESLint 检查（配置现状见 15.1） |
| `pnpm lint:fix` | `eslint --fix --ext .js,.vue .` | 存量 ESLint 自动修复 |
| `pnpm prettier` | `npx prettier --write .` | 全量格式化（仓库未提供 Prettier 配置，不要据此产生大规模改动） |

### 1.5 首次进入后的链路

```text
/login 输入账号密码
  → POST /base/security/get_public_key 取 RSA 公钥
  → 前端加密密码（明文 ≤ 245 字节；登录页另限 32 字符）
  → POST /user/login 拿到 access_token + refresh_token，写本地存储
  → POST /user/get_userinfo + POST /user/menu/list + POST /user/get_user_routers
  → 动态注册路由与接口权限键 → 进入 /workbench
```

工作台是唯一常驻且不可关闭的页签；其余页面在打开时生成页签，刷新后按本地存储恢复。

## 2. 技术栈与基线

### 2.1 运行环境

| 组件 | 版本 / 要求 | 作用与约束 |
|------|-------------|------------|
| 浏览器 | 支持 ES2020 的现代浏览器 | 构建 `target: es2020`；使用 `ResizeObserver`、`TextEncoder` 等基础能力，部分样式用了 `corner-shape`（不支持时退回普通圆角），旧内核浏览器不在支持范围 |
| Node.js | 未锁定（无 `engines` / `.nvmrc`） | 需满足 Vite 4 的运行要求；CI 与本地保持一致即可 |
| 包管理 | pnpm（`pnpm-lock.yaml`） | 与 npm 择一，不要混用；`node_modules` 不纳入 git |
| 后端 API | 独立部署的 HTTP 服务 | 开发期由 Vite 代理 `/api`；生产期接口前缀为 `/api/v1`，由部署侧转发到后端 |
| 构建产物宿主 | 任意静态服务器 / 网关 | 必须托管 `dist/` 全部内容（含 `dist/luckysheet/`），并配置 history 回退（见 6.2） |

### 2.2 依赖

版本以 `package.json` 声明为准，`pnpm-lock.yaml` 为锁定结果；下表只列主链路依赖。

| 类别 | 依赖（版本） | 作用 |
|------|--------------|------|
| 框架 | `vue` ^3.3.4、`vue-router` ^4.2.4、`pinia` ^2.1.6、`vue-i18n` 9 | 组件与 `<script setup>`、动态路由、状态管理、框架页国际化 |
| UI | `naive-ui` ^2.34.4、`@iconify/vue` ^4.1.1 | 组件库；图标按 iconify 名称渲染（`renderIcon`），本地 SVG 经 unplugin-icons 生成 `icon-custom-*` 组件 |
| 构建 | `vite` ^4.0.4、`@vitejs/plugin-vue` ^4.2.3 | 开发服务与打包 |
| 自动注入 | `unplugin-auto-import` ^0.16.6、`unplugin-vue-components` ^0.25.1、`unplugin-icons` ^0.16.5 | Vue/vue-router API、Naive UI 组件、图标组件按需自动引入 |
| 样式 | `sass` ^1.65.1、`unocss` ^0.55.0 | `.scss` 预处理；原子类与主题色映射 |
| 构建插件 | `vite-plugin-html` ^3.2.0、`vite-plugin-compression` ^0.5.1、`vite-plugin-svg-icons` ^2.0.1、`rollup-plugin-visualizer` ^5.9.2 | HTML 标题注入、gzip 压缩、SVG 雪碧图、包体分析 |
| 请求 | `axios` ^1.4.0 | 唯一 HTTP 客户端（`src/utils/http`） |
| 编辑器 / 表格 | `monaco-editor` 0.34.1（锁定精确版本）、`luckysheet` ^2.1.13 + `jquery` ^2.2.4 | 代码/JSON/SQL 编辑器；数据源矩阵表格（Luckysheet 全局依赖 jQuery） |
| 图表 | `echarts` ^6.1.0、`vue-echarts` ^8.3.0 | 压测报告指标曲线 |
| 加密 | `jsencrypt` ^3.5.4、`crypto-js` ^4.2.0、`sm-crypto` ^0.5.9 | 登录与环境配置密码的 RSA 传输加密；工具箱本地对称加解密与 SM4 |
| 工具 | `lodash-es`、`dayjs`、`@vueuse/core`、`highlight.js`、`vue-clipboard3`、`js-yaml` 4.1.0 | 工具函数、时间处理、组合式能力、JSON 高亮、复制、标准 YAML 解析 |
| 质量 | `eslint` ^8.46.0、`@zclzone/eslint-config` ^0.0.4、`@unocss/eslint-config` ^0.55.0 | 存量 ESLint 规则（配置现状见 15.1） |

已安装但**当前源码未接入**（不要据此推断能力存在，也不要顺手改成“看起来顺手”的用法）：

| 依赖 | 现状 |
|------|------|
| `typescript` ^5.1.6 | 仅作为依赖存在；仓库无 `tsconfig`，源码不使用 `.ts`（唯一例外见 2.3） |
| `@guolao/vue-monaco-editor` | 未使用；Monaco 由自研 `src/components/monaco/index.vue` 承载 |
| CodeMirror 系列（`vue-codemirror`、`@codemirror/*`） | 未使用；代码编辑统一 Monaco |
| `xlsx` | 未使用；Excel 由后端生成，前端只负责上传与下载文件流 |
| `vite-plugin-monaco-editor` | 未接入；Monaco worker 由 `components/monaco/index.vue` 按 `?worker` 自行处理，不要让该插件再注入一份 |
| `qs`、`vue-json-viewer` | 未使用 |
| `@vicons/fluent` | 未使用；图标来源是 iconify 与本地 SVG 集合，不要混入第二套图标库 |

### 2.3 工程基线

- **纯 JavaScript 工程**：源码只用 `.js` / `.vue`；`src/components/monaco/nls/index.ts` 是未接入构建的 Monaco 本地化插件源码，**不要据此引入 TypeScript**，也不要新增 `.ts` / `tsconfig`。
- **路径别名**：`@` → `src`，`~` → `frontend` 根（用于 `~/i18n`、`~/settings`、`~/build/constant`）。
- **自动注入**：Vue / vue-router 的组合式 API 由 `unplugin-auto-import` 注入；Naive UI 组件可由 `NaiveUiResolver` 自动注册，也允许按现有习惯显式 `import { NButton } from 'naive-ui'`（两种写法并存，跟随所在文件的风格）。
- **接口集中**：业务接口声明在 `src/api/index.js`，页面不得散写 URL；唯一例外是传输公钥在 `utils/crypto` 里直连 `request`（避免 api → utils → crypto → api 的循环导入），不要在别处再开例外。
- **请求唯一**：`src/utils/http` 只暴露一个 `request` 实例；下载/流式接口用裸 `axios` + `Authorization: Bearer` 头（见 10.4）。
- **时间格式**：统一 `YYYY-MM-DD HH:mm:ss`，用 `formatDateTime` 输出；不要各页自行拼格式。
- **文案口径**：业务界面为中文；`vue-i18n` 只覆盖登录、工作台、个人信息、错误页等框架页，菜单标题由后端接口下发，不走 i18n。

## 3. 目录结构

```text
frontend/
├─ .env / .env.development / .env.production   - 运行时配置（VITE_* 才会注入）
├─ index.html                                  - HTML 模板与白屏 loading
├─ vite.config.js                              - 别名、代理、构建目标、插件装配
├─ unocss.config.js                            - 原子类规则、快捷类、主题色映射
├─ jsconfig.json                               - 编辑器路径提示（不参与构建）
├─ package.json                                - 依赖与脚本（ESLint 配置内联于此）
├─ build/
│  ├─ constant.js                              - 产物目录、开发代理目标 BACKEND_URL
│  ├─ utils.js                                 - 根/源码路径、.env 解析与类型转换
│  ├─ config/define.js                         - 全局常量（构建时间）
│  ├─ plugin/                                  - Vue、UnoCSS、压缩、可视化、HTML、unplugin 装配
│  └─ script/                                  - 独立构建脚本（CNAME 等，未接入 npm scripts）
├─ i18n/
│  ├─ index.js                                 - createI18n（默认 cn，落本地存储）
│  └─ messages/{cn,en}.json                    - 框架页文案
├─ settings/
│  ├─ index.js                                 - 导出 theme.json / appearance
│  ├─ appearance.js                            - 品牌色板、默认偏好、主题覆盖计算
│  └─ theme.json                               - 头部/页签高度、Naive 主题令牌
├─ public/
│  ├─ favicon.svg
│  └─ resource/{loading.css,loading.js}        - 白屏 loading 资源
└─ src/
   ├─ main.js                                  - 应用装配入口（见 4.2）
   ├─ App.vue                                  - AppProvider + router-view
   ├─ api/index.js                             - 业务接口声明
   ├─ assets/                                  - 图片、SVG 图标、iconify 图标清单
   ├─ components/
   │  ├─ page/                                 - AppPage / CommonPage / KeyValueTable（页面骨架）
   │  ├─ query-bar/                            - QueryBar / QueryBarItem（查询区）
   │  ├─ table/                                - CrudTable / CrudModal（列表与弹窗）
   │  ├─ common/                               - Provider、KeyValueEditor、Luckysheet、ScrollX 等
   │  ├─ autotest/                             - 报告抽屉、数据源面板、提取/断言面板
   │  ├─ perf/                                 - 压测调试响应面板
   │  ├─ monaco/                               - Monaco 封装（含 SQL/JSON 增强与 worker）
   │  └─ icon/                                 - TheIcon / SvgIcon / IconPicker
   ├─ composables/
   │  ├─ useCRUD.js、useApiPermission.js、useBatchDeleteGuard.js …
   │  └─ step-editor/                          - 步骤树序列化、校验、拖拽、引用、数据源批量
   ├─ constants/                               - 任务类型、数据范围、断言语义、压测口径
   ├─ directives/permission.js                 - v-permission 指令
   ├─ layout/                                  - 侧边栏、头部、页签、AppMain（KeepAlive）
   ├─ router/                                  - 路由实例、静态路由、守卫
   ├─ store/modules/                           - app / permission / user / tags / autotest（stepEditor 是 autotest 下的模块）
   ├─ styles/                                  - reset、global、autotest-theme（组件样式基线）
   ├─ utils/                                   - http、auth、storage、crypto、common（含 toneTag 语义标签入口）、permissionKey
   └─ views/                                   - 业务页面（见 11）
      ├─ api_automation/                       - API 用例、步骤编辑、报告、明细、各步骤控制器
      ├─ web_automation/                       - Web 测试占位页
      ├─ app_automation/                       - App 测试占位页
      ├─ performance/                          - 接口、场景、报告、作业、对比（machine/schedule 为占位页）
      ├─ task/                                 - 任务列表、执行记录、异步中心
      ├─ program/                              - 应用、环境、标签
      ├─ system/                               - 用户、角色、菜单、路由、部门、审计（database/redis 为占位页）
      ├─ toolbox/                              - 造数、文本解析、进制转换、加解密、知识手册、Regex解析、JSONPath解析、XPath解析、Python 帮助（databaseSearch 为占位页；request 未挂菜单）
      ├─ workbench/、login/、profile/、interface/、error-page/
      └─ ai_manage/、top-menu/                 - 占位页（见 11.7）
```

- `views/**/index.vue` 是菜单组件约定的落点：菜单下发的 `component` 是目录片段，最终解析为 `/src/views{component}/index.vue`（见 7.2）。
- `components/` 只放跨页面复用件；页面私有子组件放在页面目录的 `components/` 下（如 `views/api_automation/steps/components/`）。
- `composables/step-editor/` 是用例编辑器的逻辑主体，页面只做装配，不要在页面里复制一套序列化/校验逻辑。

---

## 第二部分 · 开发必知

> 包含：系统架构、配置与代理、构建产物、路由与页签、状态缓存、主题样式、请求契约。目标：理解应用如何装配与运行，开发期必须遵守哪些约定。

## 4. 系统架构

### 4.1 分层与运行视图

```text
┌────────────────────────────────────────────────────────────────────┐
│ 浏览器（SPA：index.html + dist/assets + dist/luckysheet）          │
│                                                                    │
│  vue-router：basicRoutes + 菜单动态路由（/user/menu/list 下发）    │
│  Pinia：app / permission / user / tags / autotest / stepEditor     │
│  布局：侧边菜单 → 页签栏 → AppMain（KeepAlive 内容区）             │
│                                                                    │
│  views（页面） + components（通用件） + composables（逻辑）        │
└──────────────────────────────┬─────────────────────────────────────┘
                               │ api.xxx()（src/api/index.js）
┌──────────────────────────────▼─────────────────────────────────────┐
│ utils/http：单 axios 实例（baseURL = VITE_BASE_API，超时 60s）     │
│ 请求拦截：补 Authorization: Bearer 请求头；noNeedToken 例外        │
│ 响应拦截：000000+success 判定；错误统一 $message；401 过期挑战头   │
│ 先续签再重放，其余 HTTP 401 清会话                                 │
└──────────────────────────────┬─────────────────────────────────────┘
                               │ 开发：Vite 代理 /api（去掉前缀）
                               │ 生产：部署侧转发 /api/v1
┌──────────────────────────────▼─────────────────────────────────────┐
│ 后端 HTTP API                                                      │
│  业务接口 · 文件流（xlsx/blob）· 异步任务标识（celery_task_id）    │
└──────────────────────────────┬─────────────────────────────────────┘
                               │ 页面轮询 / 到异步中心、执行记录查询
┌──────────────────────────────▼─────────────────────────────────────┐
│ 浏览器本地：localStorage（token/页签/主题/跨页签事件）             │
│ Pinia 内存态：步骤树缓存、编辑实例脏注册表、接口权限键             │
└────────────────────────────────────────────────────────────────────┘
```

- **前端不持行业务规则**：归属范围、可删判定、场景一致性、环境解析等结论都以后端返回/校验为准，前端只做展示与前置拦截（见 13）。
- **长耗时操作不在请求内等待**：导入、导出、脚本生成、任务执行一律拿标识后到异步中心/执行记录/报告页查看结果（见 10.5）。
- **文件流与 JSON 分流**：同一接口成功返回 xlsx 流、失败返回 JSON 错误体，前端按 `content-type` 分流（见 10.4）。

### 4.2 启动链路

```text
index.html（内联 loading）
  → src/main.js
     1. 样式：reset.css → uno.css → global.scss
     2. createApp(App)
     3. setupStore：安装 Pinia
     4. await setupRouter：
          有 token → getUserInfo（缺 userId 时）+ generateRoutes（菜单）+ getAccessApis（权限键）
                   → 注册动态路由 → 移除 EMPTY_ROUTE → 追加 NOT_FOUND_ROUTE
          无 token → 只注册 EMPTY_ROUTE（全部路径落到空白组件）
          → 安装守卫（loading / auth / title）→ app.use(router)
     5. setupDirectives：v-permission
     6. 注册全局组件 monaco-editor
     7. app.use(useResize)：全局 v-resize 指令
     8. app.use(i18n)
     9. mount('#app')
```

- 动态路由装配失败（网络/接口异常）时 `addDynamicRoutes` 捕获并 `clearSession`，避免半装状态。
- 登录页在登录成功后**再次**调用 `addDynamicRoutes`（登录前无 token，路由尚未下发），并 `resetTags()` 后进入 `/`。
- `App.vue` 只有 `AppProvider` + `router-view`；AppProvider 负责 Naive 的四类 Provider、主题令牌注入与 `window.$message/$dialog/$notification/$loadingBar` 挂载。

### 4.3 请求主链路

一次接口调用依次经过：页面事件 → `api.xxx()` → `request` → 请求拦截器（token）→ 代理/网关 → 后端 → 响应拦截器（成功判定/错误提示/401）→ 调用方。

- **失败提示默认由拦截器统一弹出**：`catch` 里正常只需 `console.error` 或释放 loading（见 10.2）；存量部分页面（如报告页、用例历史抽屉）会在 `catch` 里再弹一次，属历史写法，新增代码不要复制。
- **登录态失效统一出口**：HTTP 401（或错误响应体里的 `400401`）在拦截器里 `clearSession` 并跳登录，页面不得再各写一套；带过期挑战头的 401 先经续签重放，续签失败才清会话（见 10.3）；业务成功态返回的 `400401` 只按业务失败提示，不清会话。
- **下载是例外**：裸 `axios` 不经过默认拦截器，鉴权失效由 `handleDownloadError` 收口（见 10.4）。

### 4.4 部署视图

| 形态 | 入口 | 组成 | 说明 |
|------|------|------|------|
| 开发 | `pnpm dev` → `http://localhost:5173` | Vite dev server + 代理 | `/api` 去掉前缀转发到 `BACKEND_URL`；另有 `/KeenRunner`、`/static` 兜底代理（当前文档 iframe 与头像都用 `BACKEND_URL` 绝对地址，不依赖它们） |
| 生产 | 静态服务器 → `index.html` | `dist/` 静态资源 | 接口前缀 `/api/v1`（部署侧转发）；必须保留 `dist/luckysheet/` 与 history 回退 |

开发与生产的差异集中在三处：接口前缀（`/api` vs `/api/v1`）、请求转发（Vite 重写 vs 部署侧转发）、压缩（dev 不压缩，prod 生成 `.gz`）。

## 5. 环境配置与开发代理

### 5.1 配置文件与字段

配置只在 `frontend/` 下，按 Vite 模式叠加：`.env` → `.env.local`（可选，本地私有，勿提交）→ `.env.{mode}`。`build/utils.js` 的 `convertEnv` 会把 `'true'/'false'` 转布尔、`VITE_PORT` 转数字。

| 文件 | 字段 | 值（仓库现状） | 用途 |
|------|------|----------------|------|
| `.env` | `VITE_TITLE` | `Keen Runner` | 页面标题；`vite-plugin-html` 注入 `index.html`，路由标题守卫也用它 |
| `.env` | `VITE_PORT` | `5173` | 开发服务器端口（`convertEnv` 转数字） |
| `.env.development` | `VITE_PUBLIC_PATH` | `/` | 资源公共路径（`vite base`），需以 `/` 开头和结尾 |
| `.env.development` | `VITE_USE_PROXY` | `true` | 是否启用开发代理；置 `false` 时不注册 proxy |
| `.env.development` | `VITE_BASE_API` | `/api` | axios `baseURL` 与代理匹配前缀；接口权限键也用它拼接 |
| `.env.production` | `VITE_PUBLIC_PATH` | `/` | 同上，生产按实际部署子路径调整 |
| `.env.production` | `VITE_BASE_API` | `/api/v1` | 生产接口前缀（网关转发） |
| `.env.production` | `VITE_USE_COMPRESS` | `true` | 是否生成 gzip 产物 |
| `.env.production` | `VITE_COMPRESS_TYPE` | `gzip` | 压缩算法（`vite-plugin-compression`） |

以下键在代码中被读取，但仓库未预置，需要时自行写入对应 `.env.*`：

| 字段 | 读取位置 | 作用 |
|------|----------|------|
| `VITE_USE_HASH` | `src/router/index.js` | 为 `'true'` 时用 hash 路由，否则 history 路由（默认 history） |
| `VITE_BACKEND_ORIGIN` | `views/interface/swagger`、`views/interface/redoc` | 文档 iframe 的后端源；未设置时回落 `BACKEND_URL` |
| `VITE_CNAME` | `build/script/build-cname.js` | 生成 `dist/CNAME`，需手动运行脚本（未接入 npm scripts） |

- `VITE_*` 前缀才会暴露给前端代码（构建时按引用内联），等同于公开信息，**不要写入密钥、账号、内部地址等敏感值**。
- 修改 `.env*` 后需重启 dev server；生产产物需重新 `pnpm build`。

### 5.2 开发代理

`vite.config.js` 只在 `VITE_USE_PROXY` 为真时注册代理：

| 匹配前缀 | 目标 | 重写 | 用途 |
|----------|------|------|------|
| `/api` | `BACKEND_URL` | 去掉 `^/api` | 业务接口：`/api/autotest/case/search` → `BACKEND_URL/autotest/case/search` |
| `/KeenRunner` | `BACKEND_URL` | 无 | 兜底：仅当文档 iframe 改用同域相对路径时才需要，当前代码用绝对地址 |
| `/static` | `BACKEND_URL` | 无 | 兜底：同上；头像与 Python 帮助文档目前走 `BACKEND_URL` 绝对地址 |

- `build/constant.js` 的 `PROXY_CONFIG` 另有一段被注释的 `/api/v1` 直通配置，用于“不重写前缀”的场景；启用前先确认后端是否存在同名前缀。
- 代理是**开发期能力**，生产不生效；不要把“本地能通”当成部署侧转发已配好。

### 5.3 `build/constant.js` 的硬编码（已知例外）

```js
export const BACKEND_URL = 'http://<后端主机>:<端口>'   // 仓库当前填的是一个联调地址，按本地环境修改
```

该常量是仓库唯一指向后端的硬编码地址（其余硬编码 URL 是外部站点或输入示例），被三处消费：

1. 开发代理目标（5.2）；
2. 头像地址：`userStore.avatar = BACKEND_URL + userInfo.avatar`，未设置头像时回落 `BACKEND_URL + '/static/avatar/default/20250101010101.png'`；
3. 文档 iframe 源：Swagger/ReDoc 需要与后端同源加载，否则「Try it out」会把请求发到前端端口（表现为 404，不是跨域），因此优先 `VITE_BACKEND_ORIGIN`，其次 `BACKEND_URL`。

修改约定：只改这一处常量或改用环境变量，**不要在页面里另写一份后端地址**；提交前把个人联调地址恢复为团队约定值（文件顶部另有若干注释掉的历史地址，不要随手启用）。

### 5.4 派生与代码内默认

| 派生项 | 规则 |
|--------|------|
| 接口 `baseURL` | `VITE_BASE_API`（dev `/api`，prod `/api/v1`） |
| 接口权限键 | `method + VITE_BASE_API + path`（见 13.3） |
| 资源公共路径 | `VITE_PUBLIC_PATH`（Luckysheet 生产路径 `${BASE_URL}/luckysheet` 依赖它） |
| 产物目录 | `build/constant.js` 的 `OUTPUT_DIR`（`dist`） |
| 开发服务器 | `host: '0.0.0.0'`、`port: VITE_PORT`、`open: true` |

代码内默认（不通过环境变量配置，改动即代码变更）：构建目标 `es2020`、chunk 警告阈值 1024KB、axios 超时 60s、头部 60px / 页签 50px、主题主色 `#F4511E`、字体基准 13px、页签上限 10 个（`MAX_CASE_EDITOR_TABS`）。

## 6. 构建与产物

### 6.1 `pnpm build` 做了什么

1. `loadEnv` 读取当前模式的 `.env*`，装配别名（`@`、`~`、`monaco-editor` 指向 ESM 主入口）；
2. 插件链：`@vitejs/plugin-vue` → unplugin（AutoImport / Components / Icons / SVG 雪碧图）→ `vite-plugin-html` → UnoCSS；
3. 生产模式追加：`vite-plugin-compression`（`VITE_USE_COMPRESS=true` 时生成 `.gz`）、`rollup-plugin-visualizer`（构建完成后打开 `stats.html`）；
4. `writeBundle` 阶段执行 `copy-luckysheet-dist`：把 `node_modules/luckysheet/dist` 复制到 `dist/luckysheet`，并把 `jquery.min.js` 一并放入；
5. 输出 `dist/`（`target: es2020`，`reportCompressedSize: false`，`chunkSizeWarningLimit: 1024`）。

- `build/plugin/unplugin.js` 中 `dts: false`：自动引入不会生成类型声明文件，仓库保持无 `.d.ts` 产出。
- `build/script/*`（CNAME）不在 `package.json` 脚本里，需要时手动执行。

### 6.2 产物与部署

```text
dist/
├─ index.html                 # 已注入 VITE_TITLE
├─ assets/                    # 哈希化 JS/CSS/字体；*.gz 为预压缩产物
└─ luckysheet/                # Luckysheet UMD + 插件 + 样式 + jquery.min.js（生产必需）
```

部署要求：

- **整目录托管**：`dist/luckysheet/` 不能裁剪，否则数据源矩阵、压测数据集面板全部白屏（Luckysheet 运行期按 `BASE_URL/luckysheet/*` 动态加载脚本与 CSS）。
- **history 回退**：默认 `createWebHistory`，刷新非根路径必须回退到 `index.html`；若部署环境无法配置回退，改用 hash 路由（`VITE_USE_HASH=true`）。
- **子路径部署**：`VITE_PUBLIC_PATH` 与实际访问前缀一致，否则资源与 Luckysheet 路径同时失配。
- **接口前缀**：仓库的生产配置固定 `/api/v1`，由部署侧转发到后端；开发是 `/api` 且由 Vite 重写，两者语义不同。
- **gzip**：`.gz` 需要服务器 `gzip_static` 或等价配置才会生效；未配置时保持原文件服务即可，不影响功能。
- `stats.html` 是构建分析产物（仓库根目录生成），**不要提交**（当前未被 `.gitignore` 覆盖）；构建后手动删除。

### 6.3 构建自检

| 检查项 | 现象 | 处理 |
|--------|------|------|
| `dist/luckysheet` 是否存在 | 矩阵编辑器空白、控制台 404 `luckysheet.umd.js` | 确认构建走了 `copy-luckysheet-dist`（仅 `build` 生效） |
| Monaco worker | 控制台报 worker 解析失败 | worker 由 `src/components/monaco/index.vue` 以 `?worker` 导入并设置 `MonacoEnvironment`；不要额外引入 `vite-plugin-monaco-editor` |
| 刷新 404 | 非根路径刷新白屏/404 | 配置 history 回退或改 hash 路由 |
| 接口 404 | 请求路径少了/多了前缀 | 对照 5.1 的 `VITE_BASE_API` 与网关规则 |
| 包体告警 | 单 chunk 超 1MB | 属既有现状（Monaco/Luckysheet/ECharts），拆分前先评估影响面 |

## 7. 路由、菜单与页签

### 7.1 静态路由

`src/router/routes/index.js` 定义与后端菜单无关的骨架路由：

| path | name | 说明 |
|------|------|------|
| `/` | — | 重定向到 `/workbench` |
| `/workbench` | i18n 工作台标题 | 首页；`affix: true`、`keepAlive: true`、`componentName: 'Workbench'` |
| `/profile` | i18n 个人信息标题 | `isHidden: true`，从头部进入 |
| `/error-page` | `ErrorPage` | 子路由 401 / 403 / 404 / 500 |
| `/403`、`/404` | `403` / `404` | 独立错误页（隐藏） |
| `/login` | `Login` | 登录页（隐藏） |

另有导出的 `NOT_FOUND_ROUTE`（兜底重定向 `/404`）与 `EMPTY_ROUTE`（无 token 时的占位路由，组件为空）。

`asyncRoutes` 通过 `import.meta.glob('@/views/**/route.js')` 收集，但仓库当前**没有** `route.js` 文件，该机制实际为空——业务路由全部来自后端菜单，不要以为“把页面放进 views 就会自动出现”。

### 7.2 动态路由生成

```text
login / 启动 → permissionStore.generateRoutes()
  → api.getUserMenu()（POST /user/menu/list）
  → buildRoutes(data)：
      父级：name = `${path}#${menu_id}`，component = Layout，meta{title:name, icon, order, keepAlive, menuType}
      子级：name = `${joinPath(父path, 子path)}#${子menu_id}`
            component = vueModules[`/src/views${component}/index.vue`]
            meta{title, icon, order, keepAlive, componentName: 子菜单name}
      无子菜单：自动补一个 path='' 的默认子路由（isHidden），组件取该菜单的 component
  → addDynamicRoutes 逐个 addRoute（已存在同名则跳过）
```

约定与易错点：

- **菜单 `component` 是目录片段**（如 `/api_automation/testcase`），必须能命中 `/src/views/api_automation/testcase/index.vue`；新增页面只建文件不改菜单，会在点击时得到空组件（白屏）而不是报错。
- **路由名 = 全路径 + `#menu_id`**：vue-router 名字表全局唯一，而菜单 `name` 只用于标题、允许不同目录重名；因此不要用菜单名当路由名，也不要手工拼接路由名做跳转（跳转用 `path`）。
- **`meta.componentName` 必须等于菜单 `name`**，且页面 `defineOptions({ name })` 必须与之一致，否则 KeepAlive 匹配不上（表现为每次切换页签都重新挂载、重复请求）。
- **菜单 `path` 需同父级唯一**，否则 `router.addRoute` 覆盖前一条，点击即 404。
- 无 token 时只注册 `EMPTY_ROUTE`，所有路径都渲染空白组件；登录成功后必须重新 `addDynamicRoutes`。

### 7.3 菜单与侧边栏

- `permissionStore.menus` = `basicRoutes + accessRoutes` 中带 `name` 且未 `isHidden` 的顶层项；`SideMenu` 渲染时再按 `meta.order` 排序。
- `SideMenu` 递归渲染：后端 `catalog` 目录即使只有一个可见子菜单也保留目录层级；非目录的单子菜单会“提升”为父级展示，路径用 `resolvePath` 拼接，以 `/` 开头的子路径视为绝对路径。
- 菜单项 `key` 用路由名，`activeKey` 取 `route.meta.activeMenu || route.name`；点击当前路径的菜单会触发 `appStore.reloadPage()`（重新挂载，而不是无效跳转）。
- 图标：`meta.customIcon` 走本地 SVG 雪碧图（`icon-custom-*`），`meta.icon` 走 iconify；新增图标优先复用 iconify 集合，本地 SVG 放 `src/assets/svg/`。

### 7.4 路由守卫

| 守卫 | 行为 |
|------|------|
| `page-loading` | `beforeEach` 启动顶部进度条，`afterEach` 延迟 200ms 结束，`onError` 报错态 |
| `auth` | 无 token：白名单（`/login`、`/404`）直接放行，其余重定向登录并带 `redirect`；有 token 访问 `/login` 重定向首页 |
| `page-title` | `document.title = 页面标题 + 分隔符 + VITE_TITLE`（分隔符为竖线） |

- 守卫**只判断本地是否存在 token**，不校验有效性；令牌失效由首个请求的 401 触发统一清理（见 10.3），但属于旧 token 的迟到 401 不会清理新会话。
- 动态路由在守卫安装前已注册；`resetRouter()` 保留兜底路由。若运行中动态路由被重置或跨标签页重登导致目标落入兜底路由（`redirectedFrom`）或无匹配，登录态下 `auth` 守卫会先调用 `addDynamicRoutes()` 补齐路由并重放原地址，仅重试一次防死循环。

### 7.5 页签（Tags）

`store/modules/tags` 维护已打开页签与激活页签，并持久化到本地存储：

- 「工作台」常驻且永远排在第一位，不可关闭；其余页签在页签数 > 1 时可关闭。
- 页签 path 存 **fullPath**：普通页面按 `path` 变化入签（query 变化不重复开签），用例编辑页按 fullPath 入签（同 path 不同 `_tid` 是不同实例）。
- 关闭激活页签时先导航到相邻页签，导航被守卫拦截则保留页签（避免“页面还在但页签没了”）。
- 关闭含未保存修改的用例编辑页签时统一弹一次确认（脏状态查注册表，休眠实例不触达组件内部）。
- 右键菜单支持「重新加载」与关闭当前/其他/左侧/右侧，由 `ContextMenu.vue` 渲染；「重新加载」对用例编辑页轮换 `_tid`，对普通缓存页则重置 `aliveKeys`。
- `updateTagPath` / `updateTagTitle` 用于用例编辑页保存后迁移页签 path、回写用例名。

### 7.6 KeepAlive 与实例键

`layout/components/AppMain.vue`：

- `include` 收集所有 `meta.keepAlive` 路由的 `meta.componentName || name`，**匹配的是组件名**。
- 实例 `key`：缓存页用 `route.path`，非缓存页用 `route.fullPath`；用例编辑页为 `/autotest/steps:${editorKey}`；`appStore.aliveKeys[path]` 有值时前置该值。右键「重新加载」对普通缓存页走 `aliveKeys`，对用例编辑页则换新 `_tid`（同时清缓存并标记强制刷新），不要混淆这两条路径。
- 因此：**页面的 `defineOptions({ name })`、菜单的页面 `name`、`meta.componentName` 三者必须一致**；用例编辑页不要改成用 `route.path` 作为缓存键（会退化成所有用例共用实例）。

- **缓存上限**：`AppMain` 的 `<KeepAlive :max="26">`。用例编辑页按 `_tid` 每条用例一个实例，Vue 的 `KeepAlive` **不会因页签关闭而销毁实例**，不设上限会随使用时长无界增长（实测每次开关约留 3MB），长时间使用后内存吃紧会出现整页白屏、刷新即恢复。上限 = 常驻缓存页（菜单 keepalive 13 个）+ 编辑页签上限（10）+ 余量，保证同时打开的页签状态不被淘汰，已关闭页签的实例由 LRU 回收。

### 7.7 新增页面清单

1. 在 `src/views/<模块>/<页面>/index.vue` 建页面，`defineOptions({ name: '菜单名称' })` 与菜单名完全一致；
2. 需要缓存则菜单 `keepalive` 为真，并核对 `AppMain` 的 include 已包含该组件名；
3. 菜单记录配置 `component` 为 `/模块/页面`（相对 `src/views` 的目录片段）、`path` 同父级唯一、`order` 决定排序；
4. 涉及接口调用时先在 `src/api/index.js` 登记，再在页面引用；
5. 需要按钮级权限时用 `useApiPermission` / `v-permission`（见 13.3），不要只看菜单是否可见；
6. 自检：直接刷新该路由、从其他页签切回、关闭再打开，三种路径都应正常加载且不重复请求。

## 8. 状态管理与本地缓存

### 8.1 Pinia 模块

| 模块 | 位置 | 职责 |
|------|------|------|
| `app` | `store/modules/app` | 侧栏折叠、暗色模式、语言、全屏、`reloadFlag`（重载开关）、`aliveKeys`（KeepAlive 重置键） |
| `permission` | `store/modules/permission` | 动态路由（`accessRoutes`）、接口权限键（`accessApis`）、`routes`/`menus`/`apis` getter |
| `user` | `store/modules/user` | 用户信息与派生 getter、`canDeleteData`、登录/登出、会话清理 |
| `tags` | `store/modules/tags` | 页签列表与激活项、关闭确认、页签 path/标题迁移 |
| `autotest` | `store/modules/autotest` | 步骤树缓存（按 `case_id`/`case_code`）、强制刷新标记 |
| `stepEditor` | `store/modules/autotest/stepEditor` | 编辑实例注册表：`editorKey → { dirty, caseName }`，供页签与 `beforeunload` 查询 |

### 8.2 关键状态与口径

- `user.userInfo` 由接口的 `user_id` 映射为内部 `id`，getter `userId` 与下游消费保持稳定；`roles` 为用户绑定角色清单，超管可能为空数组。
- `permission.accessApis` 把后端键（`post/autotest/case/create`）规范化为含 `VITE_BASE_API` 的比对键，页面用 `apiPermissionKey(method, path)` 生成同口径键。
- `autotest.stepTreeCache` 命中时零请求重载（深拷贝 steps），关闭页签或外部写入后通过 `markStepEditorFreshLoad` + `consumeStepEditorFreshLoad` 强制走接口。
- `stepEditor.editors` 是**实例外唯一可查的脏状态**：KeepAlive 休眠实例无法被组件内部触达，页签脏点、关闭确认、刷新兜底全部查这里；实例销毁/页签关闭必须注销，避免泄漏。

### 8.3 本地存储

统一封装在 `src/utils/storage`：值为 `{ value, time, expire }` 的 JSON，key 会转大写，支持过期时间；`lStorage` 用 localStorage（实际都在用它）；`sStorage`（sessionStorage）已导出但当前无调用。

| Key（实际存储） | 写入方 | 用途 |
|-----------------|--------|------|
| `ACCESS_TOKEN` | 登录成功 / 续签 / 登出 | 访问令牌（60 分钟，以后端配置为准）；所有请求头 `Authorization: Bearer` 的来源 |
| `REFRESH_TOKEN` | 登录成功 / 续签 / 登出 | 刷新令牌（滑动 3 天、绝对 7 天，以后端配置为准）；仅用于 `/user/token_renew` 续签 |
| `LOGININFO` | 登录页 | 仅缓存账号（历史明文密码会被覆写丢弃） |
| `TAGS` | 页签 store | 已打开页签列表（刷新恢复） |
| `ACTIVETAG` | 页签 store | 上次激活页签 |
| `LOCALE` | 语言切换 | i18n 语言（默认 `cn`） |
| `__THEME_COLOR__` | `AppProvider` | 主题主色（直写 localStorage，由启动前的 `public/resource/loading.js` 读取） |
| `krun_case_saved_event` | 用例编辑页保存后 | 跨页签通知（见 8.4），值含 `case_id` 与时间戳 |
| `KRUN-UI-PREFERENCES` | 偏好 store | 界面偏好落盘（见 9.8），刷新后先本地生效再与后端对齐 |
| `KRUN-UI-PREFERENCE-SYNCED-OWNER` | 偏好 store | 记录偏好所属账号，换号登录时据此重置本地缓存 |

- 认证相关键只在 `utils/auth/token.js` 读写，不要在页面里直接 `localStorage.getItem('access_token')`。
- 不要把用户输入、接口返回的大对象写进本地存储；步骤树缓存只放内存。

### 8.4 跨页签联动

- `broadcastCaseSaved(caseId)` 在用例保存成功后写入 localStorage 事件键，同源其他页签通过 `storage` 事件感知（`subscribeCaseSaved`）并刷新已选脚本与环境配置。
- `storage` 事件不会在写入页签自身触发，天然满足“编辑页广播、订阅方刷新”的单向语义；值里带时间戳是为了让连续两次保存也能触发。
- 任务抽屉用锚点新页签打开用例编辑（`resolveCaseEditorHref`），当用例编辑路由未授权时返回 `null`，渲染为纯文本而不是死链。

## 9. 主题、样式与国际化

### 9.1 主题令牌

`settings/theme.json`：

| 项 | 值 | 说明 |
|----|----|------|
| `header.height` | `60` | 头部高度（`layout/index.vue` 使用） |
| `tags.visible` / `tags.height` | `true` / `50` | 页签栏显隐与高度 |
| `naiveThemeOverrides.common` | 主色 `#F4511E`、info `#2080F0`、success `#18A058`、warning `#F0A020`、error `#D03050` 及其 hover/pressed/suppl | Naive UI 主题令牌 |
| `naiveThemeOverrides.Tag.borderRadius` | `4px` | 让 Naive 标签与 `.tone-tag` 圆角一致（14.8）；页签栏自带 `rounded-4`，不受影响 |
| 字号 | `fontSize` 13px，mini/tiny 12px，large 14px，huge 15px | 全站基准；`html` 字号 4px 供 UnoCSS rem 换算 |

- `AppProvider` 用 `kebabCase` 把上述 camelCase 键写成 CSS 变量（`--primary-color`、`--font-size-mini` 等），UnoCSS 的 `theme.colors` 与 `autotest-theme.scss` 都消费这些变量。
- 新增颜色**先加令牌再引用变量**，不要在组件里写死十六进制（`#F4511E` 已有多处历史硬编码，新增代码不要跟进）。

### 9.2 Provider 与全局方法

`components/common/AppProvider.vue` 的嵌套顺序固定：`n-config-provider`（locale/theme/overrides）→ `n-loading-bar-provider` → `n-dialog-provider` → `n-notification-provider` → `n-message-provider`（模板里用 kebab-case，等价于对应的 `N*Provider` 组件）。

- 全局方法挂在 `window`：`$message`、`$dialog`、`$notification`、`$loadingBar`；`$message` 被包装为单例 loading（新的 loading 会替换旧的，非 loading 类型 2 秒后自动销毁）。
- 业务代码优先用 `window.$message?.xxx?.()`（可选链），因为工具函数可能在不含 Provider 的上下文被调用。
- `$dialog.confirm` 已被包装：默认 `warning` 类型、确定/取消按钮文案与遮罩点击行为已统一。

### 9.3 UnoCSS

- 预设：`presetUno` + `presetAttributify`；`unocss.config.js` 的 `content.pipeline.exclude` 排除 `node_modules`、`build`、`dist`、`public` 等目录。
- 快捷类：`wh-full`、`f-c-c`、`flex-col`、`absolute-lt`、`absolute-lb`、`absolute-rt`、`absolute-rb`、`absolute-center`、`text-ellipsis`。
- 规则：`bc-<hex>`（边框色，十六进制不带 `#`）、`card-shadow`（卡片投影）。
- 主题色直接映射 CSS 变量：`color-primary` → `var(--primary-color)`，深色适配自动生效。
- 写法要求：模板里用原子类表达布局/间距，业务样式（尤其组件内部结构）仍写 scoped SCSS；不要在原子类里堆复杂选择器或媒体查询。

### 9.4 SCSS 与步骤编辑器样式基线

- `styles/reset.css` → `uno.css` → `styles/global.scss`（`global.scss` 首行 `@import './autotest-theme.scss'`）。
- `global.scss`：`html/body/#app` 占满视口且禁止滚动、`html` 字号 4px、`fade-slide` 过渡、全站原生滚动条统一规格（`.cus-scroll-y` 只保留页面级 overflow，`.overlay-scroll` 是内嵌溢出区的语义标记）。
- `styles/autotest-theme.scss` 是全站样式基准（用例编辑器及其同域页面）：
  - 设计令牌：`--step-editor-font-size: 13px`、`--step-editor-title-size: 13px`、`--step-editor-meta-size: 12px`、`--step-editor-accent`、`--step-editor-card-radius: 12px`、`--step-editor-gap: 8px`；
  - 统一卡片壳 `.step-editor-card`（圆角、左侧 2px 主色描边、标题 `.panel-title`）；
  - 步骤图标着色「单一色源」：`.icon-<type>` 类只在此文件定义，页面内不得重定义；
  - 调试面板、数据库/Redis 多操作卡片、Luckysheet 深色适配的共用样式。
- 新页面若属于用例编辑器域，优先复用上述全局类；确需页面私有时写 scoped，但不要复制一份同名类。

### 9.5 弹层与卡片

- 弹窗统一 `NModal preset="card"`；视觉规范（多处已统一）：根节点 `:global(.xxx.n-card)` 圆角 **26px** + `corner-shape: squircle` + `overflow: hidden`；弹窗内卡片圆角 **16px**，栏头圆角由父级裁切。
- 不要叠 `clip-path` 造圆角，也不要给内层再设 26px。
- 高度收口：内容区常配 `max-height: calc(100vh - 180px); overflow-y: auto`，避免超高弹窗把底部按钮顶出视口。
- 抽屉统一 `NDrawer` + `NDrawerContent`，宽度按内容复杂度选：报告列表抽屉 40%、步骤详情抽屉左侧 60%、对比详情抽屉右侧固定 980px；同一页面左右抽屉并存时注意层级与关闭顺序。

### 9.6 国际化

- `i18n/index.js`：`legacy: false`、`globalInjection: true`，默认 `cn`、回退 `cn`；语言选择写 `LOCALE`。
- `i18n/messages/cn.json` 只覆盖 `header`、`views.login`、`views.workbench`、`views.profile`、`views.errors`、`common` 等框架页；**业务页面写中文原文**，不要新造 i18n key 却不补 `en.json`。
- `$t` 只用于框架页（登录/工作台/个人信息/错误页）；业务页面的标题、按钮、提示直接写中文原文，不要新造 i18n key。

### 9.7 时间与空值展示

- 时间统一 `formatDateTime(value)` → `YYYY-MM-DD HH:mm:ss`；日期区间用 `NDatePicker` 的 `value-format` 产出同格式字符串再提交。
- JSON 内容用 `toPrettyJson`（对象/字符串统一美化）与 `formatJsonBrief`（摘要截断，默认 50 字符，空值显示 `-`）。
- 任务结果摘要取 `resultPayloadOf(summary)`：有信封取 `raw`，旧记录整包展示。
- 空值统一显示 `-`，不要混用 `null`、`undefined`、空串文本。

### 9.8 偏好设置与主题/布局

- 入口：页头用户头像左侧齿轮（`layout/components/header/components/PreferencesButton.vue`），抽屉组件为 `layout/components/preferences/index.vue`，`appStore.preferencesVisible` 控制显隐；顶栏隐藏时由布局层保留兜底齿轮，避免入口丢失。
- 品牌色与主题：色板、主题模式与主题覆盖计算集中在 `settings/appearance.js`（`BRAND_PRESETS`、`buildPrimaryPalette`、`buildThemeOverrides`）；`AppProvider` 只负责把 Naive `common` 令牌同步到 `--primary-color(-hover/-pressed/-suppl)` 等 CSS 变量，UnoCSS `color-primary` 与自定义 SCSS 自动跟随，不要在新页面写死品牌色。深色下按 HSL 提亮并校验 4.5:1 对比度，极深基色（如克莱因蓝）会自动提亮。
- 扩展色板：在 `BRAND_PRESETS` 追加 `{ key, label, color }` 即可（`key` 全局唯一，列表顺序即展示顺序）；面板固定显示 3 行、其余靠容器内滚动查看，不再提供“展开全部”按钮。
- 语义色与 HTTP 方法色：状态色统一用 `--autotest-tone-*`（success/warning/error/danger/info/unknown；失败语义用 error，danger 只做品牌橙），方法色用 `utils/common/httpMethodColors.js` 的 `HTTP_METHOD_COLORS`；页面内不要再写 `#18A058`/`#2080F0` 等固定值。
- 智能悬浮球（`layout/components/FloatingAssistant.vue`，常驻渲染、不可关闭）：SVG 玩偶（云朵头 + 深色屏幕脸 + **颈部过渡段** + 蛋形身体 + 双段四肢（关节球 + 胶囊 + 手掌/脚掌），`userSpaceOnUse` 渐变保证多部件共享同一光源、不会出现逐圆接缝）；三态表情（终端 `>_` / 开心弯眼 / 拖拽圆眼），眨眼与蹦跳同周期（7.6s）并落在四次落地的瞬间，其中一跳落地连眨两下；右眼在两次向右腾空时由 `_` 换行成 `<`（`>_` → `><`），落地后换回；自由蹦跳 `robot-hop`（7.6s 内朝左下/右上/左上/右下各跳一次，含腾空拉长、落地压扁与轻微旋转，位移同时改变 x/y），叠加头部轻摆、四肢摆动与投影收缩；悬停切 `robot-cheer`（1.15s，节奏放缓、幅度收敛）连跳并举手蹬腿。气泡背景由主题色派生（深色下向深底混合，浅色下向白混合），尺寸 45~120px、默认 80px（滑杆 1px 步进），不透明度 50~100%、默认 90%，停靠默认靠左、纵向默认 95%（0~100% 可调，100% 贴底且展开卡片自动上移避让），空闲渐隐到 50% 透明度；拖拽自实现（pointerdown 时 `preventDefault` 防原生选区拖拽打断，移动/抬起监听挂在 window 上，超过 5px 判定为拖动，轻微放大），松手按屏幕中线吸附到左/右，并用与渲染轨道**互逆**的换算把球心 y 写回 `assistantOffset`（因此拖到贴底就是 100%）；长按 420ms 或单击展开卡片菜单，`↑`/`Esc` 可关；4s 无交互进入淡出态，光标进入球心 72px 感应圈即唤醒；偏好抽屉打开时整体暂停动画（球在抽屉下方，继续跑会持续重算 backdrop 模糊、拖慢抽屉内操作），关抽屉后恢复；拖拽在窗口失焦/鼠标已抬起时自愈复位，避免动画停在 paused；表面为 `backdrop-filter` 磨砂玻璃 + 分层阴影，动作图标用线性渐变，展开项按 28ms 递增弹入。尺寸/透明度/停靠侧/纵向位置/是否渐隐由 `assistantSize|assistantOpacity|assistantSide|assistantOffset|assistantIdleFade` 控制（偏好抽屉「通用 → 智能悬浮球」），`html.reduce-motion` 下停用全部关键帧动画。
- 登录页背景：浅色 `assets/images/login_bg.webp`、深色 `assets/images/login_bg_dark.webp`，由 `appStore.isDark` 切换；标题浅色 `#6a6a6a`、深色 `#d7d8dc`。
- 登录卡片品牌行（logo + 产品名）：固定 50px 行高 + `align-items: center` + `line-height: 1`，深浅色几何完全一致；深色卡片用 `inset 0 0 0 1px rgba(255,255,255,.07)` 内描边替代浅色的黑色投影（都是 `box-shadow`，不占布局）。
- 左侧内联插画 `assets/svg/front-page.svg` 自带 `#fafafa` 地面椭圆：浅色卡片上看不出，深色会变成白盘，故深色下由 `.login-illustration #freepik--floor--inject-266 { fill: transparent !important }` 隐藏。
- 深色背景图是按形状**矢量重建**的（不是遮罩或整体变暗）：六边形参数化拟合成「正六边形 + 统一圆角」，右侧色块取平滑轮廓重采样，均 4× 超采样后以无损 WebP 输出；整体形状掩码与原图 IoU≈0.984。重新配色改生成脚本的关键帧即可，不需要动组件。
- 顶栏工具区：搜索（`MenuSearch`，⌘K/Ctrl+K 唤起，数据来自 `permissionStore.menus` 经 `buildMenuItem` 展开的叶子菜单，回车/点击跳转）、全屏、偏好设置、头像菜单（个人信息 / GitHub / 退出登录）。主题模式与界面语言不再放在顶栏，分别由偏好抽屉的「外观 → 主题模式」和「通用 → 语言」承担；语言切换后整页重载（菜单文案在启动阶段注入）。
- 偏好抽屉内文字色用 `.pref-shell` / `.pref-head` 上派生的 `--pref-text-2/3`：Naive 只保证 `--n-text-color` 在该作用域可用，`--n-text-color-2/3` 未定义，深色下会退化为继承色（主题模式图标曾因此不可见）。
- 偏好项对账表：`settings/appearance.js` 的 `DEFAULT_PREFERENCES` 上方注释按「设置值 → 预期效果 → 消费点」逐键列出 37 个偏好，排查“设置没生效”时按表核对（值是否落库 → 是否被 sanitize 夹取/丢弃 → 消费点是否真的读它）。
- 无障碍与区域外观：（顶栏不设吸顶开关——内容区独立滚动，顶栏本就常驻，抽屉内以只读「常驻」标记说明）`grayscale`（body 级 `filter: grayscale(1)`，弹层同源覆盖）、`header/sidebar/footer` 的 `BgColor/TextColor/Gradient`、`sidebarLogo/sidebarAccordion/sidebarActiveBgColor`、`breadcrumbIcon/breadcrumbSeparator`、`tagsIcon/tagsCloseIcon/tagsDraggable/tagsStyle`、`watermarkFontSize`（10~30）、`assistantSize`（45~120）/`assistantOpacity`（50~100）/`assistantOffset`（0~100）三个数值型偏好与 `assistantSide`（left/right）枚举，均在 `setPreferences`/本地读取/远端应用三处统一夹取校验，后端 schema 同口径。颜色类偏好空串表示跟随主题，渐变由单个主色 + `color-mix` 派生，避免维护两个色值；区域底色与文字色通过 `--app-*-bg/--app-*-text` 注入，自定义底色时顶栏/侧栏的 Naive 文字令牌一并覆盖以保证对比度。新增偏好键必须**同时**改 `settings/appearance.js` 的 `DEFAULT_PREFERENCES` 与后端 `schemas/user_preference_schema.py` 的 `APPEARANCE_DEFAULTS`，否则保存会被后端白名单拒绝。
- 布局尺寸变量：`.app-shell` 暴露 `--app-header-height`、`--app-tags-height`、`--app-footer-height`、`--app-sidebar-width`、`--app-sidebar-collapsed-width`，由 `settings/theme.json` 的 `header.height`/`tags.height` 与布局模式计算注入；页面级微调可在子树覆盖这些变量，不必改布局组件。
- 偏好持久化：`appStore` 以 `krun-ui-preferences` 写入 `localStorage`（内容未变跳过、同帧多次变更合并为一次），`themeMode` 支持 `light/dark/auto`；切换布局/显示区域/水印/减少动效均实时生效，`resetPreferences()` 一键恢复默认。
- 账号同步（默认行为，无需开关）：登录成功且动态路由就绪后，`addDynamicRoutes` 先 `setPreferenceOwner(username)` 再调用 `loadPreferenceFromServer()`：账号有记录以账号为准；账号无记录时按归属判定——该账号**曾同步成功过**（`krun-ui-preference-synced-owner`）视为记录被删，恢复默认并覆盖本机；**从未同步成功**（首次使用 / 后端未就绪）则保留本机设置并尝试上行，避免每次刷新冲掉本地配置；`sidebarCollapsed` 会同步回布局状态。抽屉内的改动只写本机并即时预览，**关闭抽屉（完成 / × / 遮罩 / Esc）时统一调用 `savePreferencesOnClose()`**：与账号侧已保存快照比对，确有变化才发一次 `/user/preference/save`，未修改则不请求；「完成」与 v-model 关闭事件可能同帧触发，`pushPreferenceToServer` 用 `preferenceSavePromise` 合并并发调用，保证一次关闭只产生一个请求。未登录时只写本机 `localStorage`；退出/换账号由 `resetAppPreferenceSyncSession()` 关闭上行闸门，避免串号；拉取失败时保持本机可用但不上行，状态胶囊显示「待重试」。
- 布局：`layout/index.vue` 按 `layoutMode` 渲染三种壳（vertical 侧栏+顶栏 / double 图标主栏+二级面板 / horizontal 顶部导航），区域显隐由 `showHeader/showBreadcrumb/showSidebar/showTags/showFooter` 控制；菜单树统一由 `layout/components/sidebar/useMenuOptions.js` 构建，新增布局请复用，不要复制路径拼接逻辑。双列模式的二级面板在 `collapsed` 时折叠为纯图标栏。
- 通用能力：水印 `layout/components/Watermark.vue`（canvas 平铺，随深浅色/文案重绘）、智能悬浮球 `layout/components/FloatingAssistant.vue`（偏好、主题、搜索、刷新、折叠侧栏）、`html.reduce-motion` 全局收敛过渡与入场动画（保留加载旋转）。

### 9.9 列表与表单体验约定

- 列表骨架：`CrudTable` 首屏/空数据加载时渲染 `components/table/TableSkeleton.vue`，列数与列宽取真实 `columns`，宽表在骨架内部横向滚动；已有数据的翻页/刷新保留表格 + loading 遮罩，避免内容闪烁。直接使用 `n-data-table` 的列表改用 `components/table/SkeletonDataTable.vue` 外壳（首屏骨架 + attrs/插槽透传），参考压测场景列表。
- 历史抽屉/弹窗（任务执行历史、用例历史）同样使用 `SkeletonDataTable`，并移除外层 `NSpin`，避免骨架被 spinner 遮罩；分页与空态保留在骨架外。
- 压测报告详情首屏使用 `components/perf/ReportDetailSkeleton.vue`（概要 / 指标卡 / 曲线 / 判定与接口表），报告返回后再按数据条件渲染真实区块；加载失败显示空态，刷新已有报告仍用 `n-spin` 遮罩。
- 数值列：计数、耗时、速率、比例使用 `components/table/numericColumn.js` 的 `numericColumn()`，自动右对齐并启用 `tabular-nums`；ID、日期、状态、名称等不要套用。数值展示统一走 `utils/common/numberFormat.js` 的 `formatCount/formatDecimal/formatPercent`，不要在页面各自 `toFixed`。
- 表单提交：`CrudModal` 在 `loading` 期间同时禁用保存/取消并锁定遮罩与 Esc，防止重复提交与半途关闭；自定义弹窗沿用 `:loading`，若保存回调非幂等，需在请求期间禁用重复点击。
- 业务洞察：报告详情在明细树底部只保留一条洞察（步骤总数 / 失败数 / 最慢步骤），数值使用等宽数字；不要在多个区块重复堆叠统计文案。

## 10. 请求层与统一响应

### 10.1 实例与拦截器

`src/utils/http`：

```js
export const request = createAxios({ baseURL: import.meta.env.VITE_BASE_API })
// 默认 timeout 60000；请求/响应各挂一对拦截器
```

| 拦截器 | 行为 |
|--------|------|
| `reqResolve` | `config.noNeedToken` 为真直接放行；否则把本地 token 写入请求头 **`Authorization: Bearer <token>`**（已有不覆盖） |
| `reqReject` | 原样 `reject` |
| `resResolve` | 响应体缺失 → 按 HTTP 状态提示并 reject；`code === '000000' && status === 'success'` 才 `resolve(data)`，否则统一提示并 reject（`silent` 请求不弹提示） |
| `resReject` | 无响应（网络/超时）按错误码提示；有响应时先判 `WWW-Authenticate` 过期挑战头走单飞续签并重放原请求，再判其余 401 清会话，最后走统一错误文案 |

- 请求头字段是 **`Authorization: Bearer`**，旧 `token` 头后端不再识别。
- `noNeedToken` 只用于登录与刷新令牌续签；公钥接口本身是公开接口，即使带上 token 也不影响。其余接口一律带 token，不要为“先调通”随手加这个标记。
- `silent` 目前只用于刷新令牌续签：失败不弹提示，由 401 统一清理收口，避免双弹。
- 不要在页面里 `axios.create` 第二个实例；下载类接口的裸 `axios` 是唯一例外（10.4）。

### 10.2 成功/失败判定与错误文案

成功判定只有一个：`code === '000000' && status === 'success'`；`resolve` 的是响应体（`{ code, status, message, data, total }`），不是 axios 的 `response`。

失败文案优先级：响应体 `message` → HTTP 状态/错误码映射（`resolveResError`）：

| 错误码 | 前端提示 |
|--------|----------|
| HTTP 400 / 401 / 403 / 404 / 500 | 请求参数错误 / 登录已过期 / 没有权限 / 资源或接口不存在 / 服务器异常 |
| `400400` | 请求参数验证失败 |
| `400401` | 请求服务鉴权失败（业务失败文案；仅错误响应中的 400401 会清会话，见 10.3）。访问令牌过期不新增业务码，由 401 响应的 `WWW-Authenticate` 挑战头标识 |
| `400403` | 请求服务不被接受 |
| `400404` | 请求资源不可访达 |
| `400405` / `400408` / `400429` | 请求方式不可访达 / 请求服务等待超时 / 请求速度不被允许 |
| `500500` / `500502` / `500504` | 服务器遇到错误无法完成请求 / 网关无效响应 / 网关响应超时 |
| `999999` | 请求失败 |
| 其他 | `【{code}】: 未知异常!` |

约定：

- 失败提示由拦截器统一 `$message.error(message, { keepAliveOnHover: true })` 弹出；页面 `catch` 一般只 `console.error`、释放 loading 与清空列表即可。存量有页面在 `catch` 里自行再弹一次，会造成双弹，**新增代码不要重复提示**。
- 需要自定义文案时，让后端返回 `message`，而不是在前端覆盖错误码语义。
- 页面内校验失败（未提交请求）用 `window.$message.warning`，与接口失败的 `error` 区分。

### 10.3 401 与会话清理

- **访问令牌过期先续签**：HTTP 401 且响应头 `WWW-Authenticate` 含 `invalid_token` 与 `expired`（RFC 6750 挑战头）时，`resReject` 先走 `/user/token_renew` 单飞续签（并发 401 共享同一次刷新），成功后重放原请求（重放标记 `_isRetry`，仍失败不再二次续签）；续签失败才落入统一清理。响应体业务码保持 `400401` 不变。
- 其余触发条件（仅 `resReject`，即 HTTP 非 2xx 的响应）：HTTP 401，或错误响应体 `code` 为 `401` / `'401'` / `'400401'`。
- `resResolve`（HTTP 200）中的 `400401` 属业务失败：只按 `message` 提示，不清理会话、不跳转——否则登录失败会被误判成“登录态失效”而清空会话。
- 处理：`userStore.clearSession()` —— 移除访问/刷新双令牌、重置页签与权限、移除动态路由、重置用户态，最后 `toLogin()` 带 `redirect` 回登录页。
- **不得再调用 `/user/logout`**：失效令牌下再请求会形成循环；主动退出才调用 `logout()`，且其 `finally` 必定本地清理。
- 并发请求同时 401 时，只在“仍持有 token”时清理并提示一次，避免重复跳转与提示轰炸。
- `clearSession` 也用于动态路由装配失败等“本地态不可信”的场景。

### 10.4 下载与上传

**下载**走裸 `axios`（不套默认拦截器），显式带 `Authorization: Bearer`，`responseType: 'blob'`：

```js
const res = await api.batchStepDatasetDownload({ case_id })   // 形如 axios.get(`${BASE}/...`, {...})
await downloadBlobResponse(res, '数据源汇总.xlsx')            // 成功：触发浏览器下载
// 失败：
await handleDownloadError(e, '下载失败')                      // 401/400401 清会话；其余弹 message
```

- 后端成功返回 xlsx 文件流、失败返回 JSON 错误体；`downloadBlobResponse` 按 `content-type` 分流，JSON 时读出 `message` 并抛出。
- 文件名以 `Content-Disposition` 的 `filename*=UTF-8''` 为准，缺失时用调用方给的兜底名。
- 附件下载同理（执行记录附件、报告产物），**必须带 token**，不能直接把 URL 丢给 `window.open`。

**上传**统一 `FormData`：页面自行拼字段（如 `case_id`、`file`、`file_desc`），`api/index.js` 中直接传 `formData`；后缀/大小/模板合法性以服务端校验为准，前端只做体验性前置检查。

### 10.5 异步任务

- 导入/导出/脚本生成/任务执行类接口返回标识（如 `celery_task_id`）后，**不在请求内等待**：提示“已提交后台执行”，结果到异步中心、执行记录或报告页查看。
- 附件与产物通过下载接口获取（10.4）；执行记录删除后产物由服务端清理，前端只需刷新列表。
- 数据作业执行后按 `getPerfJobStatus` 轮询到终态；压测报告是落库快照，按需重新拉取详情即可，不要为“等结果”新增轮询。轮询间隔与停止条件跟随现有实现，不要自行推断终态。

### 10.6 接口声明约定

- 业务接口在 `src/api/index.js`，按模块分区（登录/用户/角色/菜单/路由/部门/审计/autotest/数据源/性能）；新增接口写在对应分区，并保留一行注释说明入参形态（Query / Body / FormData）。公钥接口与下载接口是两处已知例外（前者在 `utils/crypto` 直连，后者用裸 axios，见 10.4）。
- 命名跟随既有风格：`getXxx`/`searchXxx`（查询）、`createXxx`/`updateXxx`（写）、`deleteXxx`/`deleteXxxBatch`（删）、`runXxx`/`stopXxx`（执行）、`downloadXxx`/`exportXxx`（流）。
- 返回值约定：普通接口 `data` 为对象或数组，列表接口另带 `total`；下载接口是 axios 原始响应（`responseType: 'blob'`，浏览器下 `res.data` 为 Blob）。
- 不要在页面里拼 URL、拼 query 字符串或复制 token 读取逻辑；`api/index.js` 已处理 `case_id`/`case_code` 二选一与编码等细节。

### 10.7 分页、查询与字段

| 约定 | 说明 |
|------|------|
| 分页字段 | `page`（默认 1）、`page_size`（默认 10，主列表允许大页如 9999）、`order`（字段数组，`-` 表示倒序） |
| 查询方法 | `GET /xxx/list`、`GET /xxx/get` 用 Query；`POST /xxx/search` 用 Body |
| 响应结构 | `total` 为总条数，`data` 为当前页或对象；行级删除权限由后端在行内注入 `can_delete` |
| 主键别名 | 返回对象主键按资源别名：`user_id`、`case_id`、`task_id`、`report_id`、`preset_id`、`detail_id`、`record_id` 等 |
| 行 key | `CrudTable` 的 `row-key` 必须与主键别名一致，否则勾选、批量删除、跨页序号都会错位 |
| 空值 | 后端可能返回 `null` 表示“未设置”，不要统一转成 `''` 再回传（清空语义会丢） |

- 列表页的“序号”列依赖 `CrudTable` 的 `pagination-meta` 事件：`onPaginationMeta` 保存当前 `page/page_size` 才能跨页连续编号。
- 用例/应用/标签等页面存在“大页全量”用法（如 `page_size: 9999`），用于下拉选项；新增场景优先复用已有接口参数，不要另造 `all` 接口。

---

## 第三部分 · 维护规范

> 包含：业务模块、用例编辑器核心链路、权限控制、组件与样式规范、编码规范与自检。目标：新增与维护代码时与既有体系保持一致，避免断链。

## 11. 业务模块

前端按页面域分 7 组，自动化与 `performance` 是业务主体，其余为治理与工具：

| 模块 | 页面目录 | 职责 | 本文覆盖 |
|------|----------|------|----------|
| 自动化 | `views/{api_automation,web_automation,app_automation}` | API 用例、步骤编辑、报告、执行明细、各步骤控制器，以及 Web/App 占位页 | 11.1、12 章 |
| `performance` | `views/performance` | 压测接口/场景/负载预设/报告/对比/作业 | 11.2 |
| `task` | `views/task` | 任务列表、执行记录、异步中心 | 11.3 |
| `program` | `views/program` | 应用、环境绑定与环境配置、标签 | 11.4 |
| `system` | `views/system` | 用户、角色、菜单、路由、部门、审计 | 11.5 |
| `toolbox` | `views/toolbox` | 造数、请求调试、JSON 处理、Python 帮助 | 11.6 |
| 框架页 | `views/{workbench,login,profile,interface,error-page}` | 工作台、登录、个人信息、接口文档、错误页 | 11.6 |

### 11.1 自动化页面

三个菜单目录分别使用独立页面目录，后端接口路径、权限键与浏览器路由不因物理目录迁移而变化：

| 菜单目录 | 浏览器路径 | 页面目录与子菜单 |
|----------|------------|------------------|
| API 自动化 | `/autotest` | `views/api_automation`：测试用例 `/autotest/testcase`、测试报告 `/autotest/report`、隐藏用例编辑 `/autotest/steps` |
| WEB 自动化 | `/web-autotest` | `views/web_automation`：Web 测试 `/web-autotest/ui`，菜单 `component=/web_automation` |
| APP 自动化 | `/app-autotest` | `views/app_automation`：App 测试 `/app-autotest/app`，菜单 `component=/app_automation` |

#### 11.1.1 页面拓扑

```text
应用/标签/环境（program 域）── 供用例与执行配置引用
        │
        ▼
测试用例（views/api_automation/testcase）
  ├─ 新增/编辑/复制/删除/批量删除/导入导出（公共接口族）
  ├─ 执行（已保存树 → ExecConfigModal → /autotest/step/execute_or_debugging）
  └─ 历史抽屉（CaseHistoryDrawer）
        │ openCaseEditor
        ▼
用例编辑（views/api_automation/steps，多实例页签）
  ├─ CaseInfoPanel（用例信息/保存/调试/历史）
  ├─ 步骤树 + 拖拽 + 引用 + 复制 + 数据源批量入口
  ├─ 右侧控制器：http / tcp / database / redis / code / if / loop / wait
  │                user_variables / quote / assert / extract
  └─ 源数据 JSON 模式（StepSourceJsonPanel）
        │
        ├─ 数据源面板（StepDataSourcePanel + Luckysheet）
        └─ 执行配置（ExecConfigModal + ExecConfigPanelBody）
              │ 执行 / 调试
              ▼
报告（views/api_automation/report）→ 同批次列表抽屉 → 执行明细工作台（ReportDetailDrawer：左侧步骤树 + 右侧步骤详情）
执行明细（views/api_automation/detail）
```

#### 11.1.2 用例列表

`views/api_automation/testcase/index.vue`：

- 查询体只提交后端支持的字段（`CASE_SEARCH_BODY_KEYS`）；`case_type` 是 UI 单选，提交时映射为 `case_types`。
- 左侧 `CaseFolderTree` 为「全部 → 应用 → 无限层级目录」：应用集合与 `application.project` 读权限一致，应用根节点后端分页，子目录按层懒加载，搜索返回命中节点及必要祖先；右键新建/重命名/删除分别校验应用写删权限，只有无子目录且无任何状态用例的空目录可物理删除。
- 点击应用只增加 `case_project`；点击目录同时提交 `case_folder_id`，后端经闭包表查询当前及全部子孙目录，并与既有限权、公共用例规则取交集；切树节点后清空勾选并重置到第 1 页，首次进入仍查询全部可见用例。
- 新建/编辑通过 `CaseFolderTreeSelect` 懒加载选择目录，深层选中值用目录面包屑回显；行操作「移动目录」复用 `/autotest/case/update`，要求用例写权限且目录与用例同应用，跨应用更新时旧目录自动清空。
- 用例类型：`用户脚本`、`公共脚本`、`公共接口`（有且仅有一个 HTTP/TCP 请求步骤）。标签矩阵：用户脚本必选、公共脚本可选、公共接口禁止（标签控件直接禁用）；公共族均不挂数据源。
- 行操作：执行（平铺按钮）、删除（平铺 + 行级 `can_delete`）、更多下拉里的编辑（打开/激活编辑页签）、复制（`copyCaseStepTree` → 带 `case_info` 打开新实例，数据源三元组被清空）、历史。
- 批量操作：批量删除（`deleteApiTestcaseBatch`，先 `pickDeletableIds` 过滤）；转让（查询区「搜索」下拉，弹窗下拉选择真实用户作为转入人并填写说明；普通用户仅可转让自己的用例，管理员/超级用户可转让所有人的用例；一次性提交 `case_ids` 调用 `transferCase`）。
- 公共接口族：报文导出/脚本导出/脚本导入/转脚本四个异步入口，返回 `celery_task_id` 后到异步中心查看；模板下载为 blob。
- 历史抽屉按用例查报告；执行入口用 `useAutotestSavedCaseRun` 拉已保存步骤树后打开执行配置。

#### 11.1.3 步骤控制器（右侧编辑器）

| 控制器 | 本地类型 | 关键交互 |
|--------|----------|----------|
| `http_controller` | `http` | 方法/URL/参数/头/体（none / params / json / xml / raw / form-data / x-www-form-urlencoded）、环境应用与配置逻辑标识、增删改键值、数据源面板、调试 |
| `tcp_controller` | `tcp` | 报文类型（xml/json/raw）、帧配置（进制数/长度位/结束符/读超时）、编码、HEX、数据源面板、调试 |
| `database_controller` | `database` | 多操作项（SQL、`config_mode`、`variable_name`）、查到即止、提取/断言、调试；操作项编辑走 `useOperatesListEditor` |
| `redis_controller` | `redis` | 多命令项（`expr` 命令、`variable_name`、`database_name` 库号、`config_mode`）、查到即止、提取/断言、调试；与 database 共享操作项逻辑 |
| `run_code_controller` | `code` | Monaco Python 编辑、代码调试、断言 |
| `condition_controller` | `if` | 分支列表（if/elif/else）、条件表达式/比较符/对比值、分支描述 |
| `loop_controller` | `loop` | 次数/列表/字典/条件四种模式、异常策略、间隔、循环变量名、超时（条件循环 ≤300s） |
| `wait_controller` | `wait` | 等待秒数 |
| `user_variables_controller` | `user_variables` | 步骤名/描述、键值变量表（写入变量池） |
| `quote_controller` | `quote_public_script` / `quote_public_api` | 只读展示被引用用例信息，「重新选择」替换目标 |
| `assert_controller` | `assert` | 断言列表（表达式/比较符/期望值），来源随宿主类型变化 |
| `extract_controller` | `extract` | 提取列表（变量名/来源/表达式/序号） |

- 所有表单型控制器共用 `useStepEditorForm`：`props.step.id` 变化时重置表单，内部回写被 `isExternalUpdate` 抑制，防抖由调用方给（保存前页面还会等 320ms 让防抖落盘）。
- 提取/断言的来源枚举与比较符集中在 `src/utils/autotestExtractAssert.js` 与 `src/constants/autotestAssertionOperation.js`；后者与接口枚举同值，新增比较符要先确认接口侧已支持。
- 条件分支与循环条件的纯编解码统一在 `src/utils/autotestConditionLoop.js`（表单 hydrate/emit、`stepTreeMap.js`、序列化器共用）；单步调试 Response 的断言结果列统一由 `src/utils/common/debugAssertColumns.js` 的 `buildDebugAssertResultColumns` 生成，各控制器只传入来源标签映射。步骤类型的 `label`/`allowChildren` 以 `stepTreeMap.js` 的 `STEP_TYPE_META` 为单一来源（步骤树装配与添加步骤菜单共用），树名随配置同步规则由同文件 `resolveStepNameAfterConfigPatch` 集中维护。

#### 11.1.4 报告与明细

| 页面/组件 | 接口 | 说明 |
|-----------|------|------|
| `views/api_automation/report` | `/autotest/report/search`、`/search_batch_reports`、删除（单/批） | 一行 = 一次执行（批次代表行）；`has_multiple_dataset` 决定是否展开批次抽屉；任务维度的历史在任务列表的历史弹窗里看 |
| `views/api_automation/testcase/components/CaseHistoryDrawer` | `/autotest/report/search`、`/search_batch_reports`、`/query_export`、`/batch_reports_query_export` | 左抽屉「历史记录」与「执行报告」右上角均有全部/成功/失败选项卡（`case_state`，默认全部）；「下载报告」忽略状态与分页，由后端导出全量 xlsx |
| `components/autotest/ReportDetailDrawer` | `/autotest/detail/search_tree`、`/autotest/detail/get` | 单个大抽屉左右分栏：左侧 `ReportStepTree` 步骤树（循环按 `loop_cycles` 分轮、条件分支读取后端 `branch_items` 标注实际命中的 IF/ELIF/ELSE，支持搜索、展开/收起、仅看失败），右侧联动步骤详情（面包屑、上一步/下一步、循环轮次与命中分支卡片）；`search_tree` 同时返回裁剪前全量聚合（`descendant_count`/`descendant_failed_count`）与循环 `rounds`/`round_count`，前端不再补拉 `detail/get` 解析分支，`only_failed` 下轮次与容器统计仍为完整执行口径 |
| `views/task/list/components/TaskHistoryModal` | `/report/search_task_batches`、`/search_batch_scripts`、`/search_script_round_reports`、`/task_batches_query_export`、`/batch_scripts_query_export` | 任务历史三段式：批次 → 脚本 → 轮次报告，逐层服务端分页；批次弹窗与「任务执行列表」抽屉均有全部/成功/失败过滤（`case_state`，默认全部）与全量下载 |
| `views/api_automation/detail` | `/autotest/detail/search`、批量删除 | 明细列表，查询 `case_id` 为字符串输入需转数值 |

- 报告/明细的删除权限同样以后端注入的 `can_delete` 为准；批量删除先过滤再发请求。
- 明细树由服务端组装，前端只渲染；不要在前端按 `parent_step_id` 自行重建层级。循环分轮仍由前端按 `loop_cycles` 组装展示节点，但轮次摘要、容器失败数读取后端裁剪前全量字段；`loop_path` 仅用于后端明细唯一键与嵌套路径诊断，前端不据此重算层级；`only_failed` 下不要用可见子树重新统计轮次或容器规模。

### 11.2 performance — 性能压测

| 页面 | 主要接口 | 关键约束 |
|------|----------|----------|
| 压测接口列表（`performance/api`） | `searchPerfApiList`、`copyPerfApi`、`deletePerfApi` | 新增/编辑跳独立子页 `/performance/api/edit`，草稿经 `sessionStorage` 传递；行内调试抽屉 |
| 压测接口编辑（`api/edit`） | `getPerfApi`、`create/updatePerfApi`、`debugPerfApi`、`getEnvConfigNameList`、`queryAssignConfigEnvs`、`listPerfDatasetsForApi` | 接口 = 请求 + 提取 + 断言；数据源矩阵与模板下载；调试与施压同口径 |
| 压测场景列表（`scene`） | `searchPerfSceneList`、`copyPerfScene`、`runAllPerfScenePresets` | 行操作：编辑/删除/预检/跑全部/复制 |
| 场景编辑（`scene/edit`） | `getPerfScene`、`savePerfSceneWizard`（`/perf/scene/save_wizard`）、`batchDuplicatePerfPreset` | **唯一保存入口是 `savePerfSceneWizard`**（场景 + 负载预设一体化）；执行/停止在负载预设上 |
| 压测报告（`report`） | `getPerfReportList`、`pinPerfSceneBaseline`、`exportPerfReport` | 报告是不可变快照；基线钉选限定同场景 completed 报告 |
| 报告详情（`report/detail`） | `getPerfReport`、`getPerfReportMetrics`、`getPerfReportArtifacts`、`downloadPerfReportArtifact` | 指标曲线由接口代理时序查询，无数据按空处理（空图而非报错）；产物清单 404 静默 |
| 数据作业（`job`） | `searchPerfJobList`、`runPerfJob`、`getPerfJobStatus`、`deletePerfJob` | 无更新契约（配置变更删除重建）；执行中轮询状态，行内禁用执行/删除 |
| 多记录对比（`comparison`） | `searchPerfComparisonList`、`createPerfComparison`、`getPerfComparison` | 创建即计算结论快照，无编辑语义；详情抽屉复核引用报告现存性 |

- 指标元数据、分区轴与图表 option 在 `composables/usePerfMetrics.js`，轮询工具 `usePolling` 也在其中；不要在页面里另写一套 ECharts 轴配置。
- 压测提取/断言与功能侧是两套实现（`utils/perfExtractAssert.js` vs `utils/autotestExtractAssert.js`），映射关系已封装，改契约需双端同批。
- 场景的负载预设引用环境时只传名称（`env_name` / `env_config_name`），前端不做 `env_id` / `config_mode` 换算。

### 11.3 task — 任务与执行

| 页面 | 说明 |
|------|------|
| 任务列表（`task/list`） | 查询/新增（三步向导）/编辑/复制/删除；立即执行、启停调度；定时配置列用标签流展示；执行记录弹窗 |
| 任务历史（`TaskHistoryModal`） | 批次列表（弹窗）→ 脚本抽屉 → 轮次报告抽屉，逐层服务端分页 |
| 执行记录（`task/record`） | 固定 `task_type_in: ['多个用例执行']`；终态记录可删除并清理产物；附件下载 |
| 异步中心（`task/async_center`） | 固定 `task_type_in` 为非执行类任务类型；展示任务类型、状态、产物下载 |

任务三步向导（`TaskFormModal`）：

1. **任务与调度**：名称唯一性预检、所属应用、执行模式（并行/串行）、通知人、定时设置（执行 1 次 / 执行 N 次）；
2. **脚本与执行次数**：选脚本（`ScriptSelectModal`）、逐脚本执行次数、数据源开关；
3. **环境与数据源**：`ExecConfigModal` 嵌入式复用，逐行配置环境与 `config_mode`。

提交体关键字段：`cases_execute_config` 顶层只放 `env_mode`；用例级只放 `execute_count`、`involve_env_ids`（由步骤级 `env_id` 去重升序推出）、`steps_execute_config`；`involve_envs` 仅前端展示不提交。定时表达式由 `src/utils/common/schedule.js` 生成（`task_periodic_expr` + `task_schedule_expr`），前端只产出契约结构，不模拟调度语义。

- 「执行环境下拉」「涉及环境」都用 `listEnvNames`，选项 value 是环境绑定 ID、label 是环境名称。
- 其他页签保存了已选用例时，任务抽屉通过 `subscribeCaseSaved` 刷新脚本行展示字段，但保留本地的执行次数与环境配置。

### 11.4 program — 应用资产

| 页面 | 说明 |
|------|------|
| 应用（`program/project`） | 应用（项目）增删改查、批量删除；停用/阶段筛选；供其他页面下拉选项 |
| 环境（`program/environment`） | 主子表：环境绑定（应用 × 环境 × 节点类型 app/file/database/redis）→ 展开配置子表；按节点类型分别新增/编辑配置；DB 支持连通性测试 |
| 标签（`program/tags`） | 应用 × 大类（`tag_mode`）× 名称（`tag_name`）；用户脚本必选、公共脚本可选、公共接口禁用 |

- 环境配置的密码：编辑时用 8 圆点哨兵展示，不改就不提交；新增/修改时才 `encryptPassword`（明文 ≤245 字节）；`is_no_password` 是免密开关，FILE/REDIS 默认免密。
- 配置的「逻辑标识」（`config_mode`）下拉选项统一用 `buildConfigModeOptions`：空集或失效引用会补一条红色「配置已失效，请重新选择」，不要把长串 mode 原样展示给用户。
- 节点类型与权限路径映射在 `views/program/environment/envType.js`，新增类型需要同时补常量与权限键。

### 11.5 system — 平台治理

| 页面 | 说明 |
|------|------|
| 用户（`system/user`） | 增删改查、重置密码、批量删除、角色/部门绑定；左侧部门树按层加载与服务端搜索，用户列表由后端筛选分页；头像上传在个人信息页 |
| 角色（`system/role`） | 菜单权限树 + 接口权限树 + 数据范围（读/写/删）+ 按资源族的标签范围覆盖；管理员角色固定全量，前端仅展示说明 |
| 菜单（`system/menu`） | 目录/菜单树维护、图标选择、排序、显隐、缓存开关 |
| 路由（`system/router`） | 接口路由列表与「刷新 API」；刷新后需重新核对角色授权 |
| 部门（`system/dept`） | 部门树维护（父级选择、层级展示）、批量删除 |
| 审计日志（`system/auditlog`） | 查询、详情（请求/响应头体）、批量删除 |

- 角色页数据范围取值来自 `src/constants/dataScope.js`（`ALL` / `DEPT_AND_CHILD` / `DEPT` / `SELF`），标签覆盖行的空值表示“按角色默认”；可写/可删不得宽于可见，属后端保存期校验，前端只做提示。
- 路由页刷新后建议直接刷新角色授权列表，避免看到过期绑定。

### 11.6 框架页与工具

| 页面 | 说明 |
|------|------|
| 工作台（`workbench`） | 欢迎信息、最近登录；统计卡仍为占位数值（后端暂无聚合接口）；项目卡已接 `/autotest/project/search`，展示最近更新 6 条，无数据时给空状态与跳转；`keepAlive` 且不可关闭 |
| 登录（`login`） | 账号密码（RSA 加密）、登录后重建动态路由、重置页签 |
| 个人信息（`profile`） | 资料编辑、改密、头像上传；弹窗圆角对齐环境配置弹窗 |
| Swagger / ReDoc（`interface/*`） | iframe 直连后端文档页（必须同源后端，见 5.3） |
| 虚拟数据（`toolbox/generate`） | 配置数量、年龄与人员/时间/随机数据选项；双栏展示配置与结果，支持 Monaco JSON 查看、复制和下载 |
| 请求调试（`toolbox/request`） | 简易 HTTP 客户端（方法/URL/头/体）；**未挂菜单、当前不可达**（见 11.7），不要据此认为工具箱有调试入口 |
| 数据处理（`toolbox/textAnalysis`） | 卡片式工具目录与组件内独立工作区，切换保留输入状态；JSON 无损格式化/压缩/递归键排序/空值清理及 JSON↔TOML/YAML/XML/CSV 双向转换、多 JSON 深度或覆盖合并与数组去重、JSON 字符串转义还原、汉字 Unicode 编解码、选区转换、行清理、自动双栏比对、复制下载，基于 Monaco 与原生 DOMParser；折叠位于编辑器操作区，提示使用 ICON 悬浮；另有九种变量命名风格转换；YAML 转换保留数字 token，XML 采用 `@attributes`/`#text` 映射且不保证无损往返，不支持 DOCTYPE/ENTITY 与 JSON 侧命名空间前缀键 |
| 进制转换（`toolbox/baseConversion`） | 支持 2、8、10、16、32、58、62、64 与自定义 2～64 进制；统一按 `0-9A-Za-z+/` 截取字符表并严格区分大小写，非法字符按位置报错；BigInt 任意精度、前导零清理、负数、八组结果及逐项复制 |
| 加解密工具（`toolbox/encryption`） | 本地支持 AES、DES、RC4、SM4、Rabbit、TripleDes，密钥允许为空；密文统一 Base64，支持严格解密校验、结果复制与回填；CryptoJS 算法使用随机盐口令模式，SM4 使用 SHA-256 派生密钥、CBC 与随机 IV |
| 知识手册（`toolbox/knowledge`） | 纯前端静态知识库，共 1581 条：User-Agent、Content-Type、请求方式、HTTP 头、状态码、ASCII、HTML 转义、30 条正则速查、端口、Linux 与 Git 命令；分类导航支持隐藏/弹出、模糊搜索和折叠展开，另支持全局多关键词搜索、常用筛选、主题专属表格列、展开完整字段、单项/全字段复制与危险命令提示；`knowledgeData.js` 为数据，`knowledgeMeta.js` 为分类字段配置，无后端接口和后台 CRUD |
| Regex解析（`toolbox/regexTester`） | 首屏为测试内容与匹配详情双栏，随后为合并常用模式的表达式和默认居中的语法图，窄屏降为单列；本地 JavaScript RegExp 测试，支持 16 个常用格式片段模板与覆盖全部模板的 18 行综合默认文本、`g/i/m/s/u`、实时高亮、序号与命名组合并展示；模板只更新表达式，绝不修改测试内容，悬浮提示说明适用范围、局限与匹配示例，错误提示中文化且不重复（匹配错误在结果侧替代空态展示，汇总同步提示匹配未完成，输入为空显示待输入）；自研 AST 按 flags 区分 Unicode 与旧式数字转义，SVG 布局生成 32px 紧凑中文语法图，按节点类型着色并提供支持点击、键盘与触屏的图例 tips，控制字符与空白字符使用可见符号及码点说明，字符集合标注匹配其一并提供悬浮说明，非捕获组使用中性描边，环视组使用独立零宽路径，量词明确可选、重复、惰性与零次语义；图区限高 420px，支持按图形尺寸自适应的模态查看（最大宽高各 95% 视口）、SVG/PNG 导出和复制；Worker 执行匹配并在 1 秒超时后终止，匹配详情最多 50 条、非零长度高亮最多 2000 处，无后端接口 |
| JSONPath解析（`toolbox/jsonPathTester`） | 首屏为 JSON 内容与匹配详情双栏，随后为 16 个常用查询模板、表达式和默认居中的语法图，窄屏降为单列；本地 RFC 9535 查询支持点号/括号成员、子级/递归、通配符、负索引、正反切片、多选择器、过滤器、`&&`/`||`/`!`、严格值比较及 `length/count/match/search/value` 标准函数与静态类型检查；结果保留规范化节点路径、选择顺序、重复项和原始 JSON 类型，区分 `null` 与不存在；模板只更新表达式，JSON 与语法错误分别在结果侧和表达式侧提示；Worker 在 1 秒超时后终止，表达式最多 2000 字符、JSON 最多 100000 字符、详情最多 50 条；语法图提供根节点、成员、索引与切片、通配符、筛选五类图例及支持点击、键盘与触屏的 tips，背景、文字、连线与节点适配浅色/深色主题，支持自适应模态查看、SVG/PNG 下载和复制；JSON 解析及数字精度遵循 JavaScript `JSON.parse`，`match/search` 使用 JavaScript Unicode RegExp，不宣称完整支持 I-Regexp、非标准脚本表达式或自定义函数，无后端接口 |
| XPath解析（`toolbox/xpathTester`） | 首屏为 XML 内容与匹配详情双栏，随后为 16 个常用查询模板、表达式和语法图，窄屏降为单列；使用浏览器原生 `DOMParser/document.evaluate` 执行 XPath 1.0，支持绝对/相对路径、轴、节点测试、谓词、运算符、标准函数、节点并集与文档中声明的命名空间前缀（优先根元素绑定）；节点结果展示类型、文档位置和 XML 序列化值，属性/文本保留原始值，函数表达式可返回数字、字符串或布尔值；XML 与表达式错误分别在结果侧和表达式侧提示，模板只更新表达式；表达式最多 2000 字符、XML 最多 100000 字符（超限保留原文并提示长度）、详情最多 50 条；语法图区分路径、轴、谓词、并集和值表达式，图例提示支持点击、键盘与触屏，图形尺寸超限时仅停用语法图而不影响匹配，支持模态查看、SVG/PNG 下载与复制；解析在主线程防抖执行，无 Worker 强制超时；不支持 DOCTYPE/ENTITY、变量引用、HTML 容错解析、XPath 2.0+ 或自定义函数，无前缀名称不自动使用默认命名空间（默认命名空间文档 0 匹配时给出提示），无后端接口 |
| Python 帮助（`toolbox/pythonHelpDoc`） | iframe 加载后端静态文档 |

既有数据库中的「文本解析」菜单需在菜单管理中同步更名为「数据处理」，`path` 与 `component` 保持不变。

进制转换、加解密工具与知识手册菜单已加入初始化种子；既有数据库需在「系统管理 → 菜单」的便捷工具目录下分别新增 `baseConversion`（组件 `/toolbox/baseConversion`，排序 4，关闭 KeepAlive）、`encryption`（组件 `/toolbox/encryption`，排序 5，关闭 KeepAlive）与 `knowledge`（组件 `/toolbox/knowledge`，排序 7，关闭 KeepAlive），并在角色授权后开放。未执行该增量配置的环境不会出现菜单路由。知识手册无新增接口，不需要刷新接口权限路由。

正则解析菜单也已加入初始化种子；既有数据库需在便捷工具目录下新增 `regexTester`（名称「Regex解析」，组件 `/toolbox/regexTester`，图标 `tabler:regex`，排序 8，关闭 KeepAlive），并在角色授权后开放。该页面无后端接口，不需要刷新接口权限路由。

JSONPath解析菜单已加入初始化种子；既有数据库需在便捷工具目录下新增 `jsonPathTester`（名称「JSONPath解析」，组件 `/toolbox/jsonPathTester`，图标 `tabler:json`，排序 9，关闭 KeepAlive），并在角色授权后开放。该页面无后端接口，不需要刷新接口权限路由。

XPath解析菜单已加入初始化种子；既有数据库需在便捷工具目录下新增 `xpathTester`（名称「XPath解析」，组件 `/toolbox/xpathTester`，图标 `tabler:file-type-xml`，排序 10，关闭 KeepAlive），并在角色授权后开放。该页面无后端接口，不需要刷新接口权限路由。

「使用手册」（根级独立叶子菜单，`path="/user-manual"`，`menu_type="menu"`，组件 `/userManual`，图标 `gravity-ui:book-open`，种子排序 `order=1`（位置可在菜单管理调整），开启 KeepAlive）也已加入初始化种子，新库初始化时随 `init_database_role` 一并绑定三默认角色；既有数据库若未补 `krun_menu` 记录，需在「系统管理 → 菜单」根目录按上述参数新增并在角色管理中授权（超管默认读取全部菜单）。手册为纯前端页面，不新增后端接口与接口权限键；顶栏在拥有该菜单时显示书本帮助入口，跳转带 `?from=` 并在手册内提供「返回原页面」。手册按前端菜单分 11 个分类目录，采用「一章一个 `.md` 文件 + YAML frontmatter + 分类 `images/` 本地截图」，经 Vite `import.meta.glob` 自动收录；维护规范、字段约束与检查命令见 `src/views/userManual/manual/README.md`，提交前在 `frontend/` 执行 `node --experimental-default-type=module scripts/check-manual.mjs` 校验 frontmatter、分类排序、跨章死链与本地配图完整性。

### 11.7 占位页与不可用入口

以下页面只有占位内容，**不要据此推断能力存在**，也不要顺手把它们接成半成品：

| 页面 | 现状 |
|------|------|
| `views/performance/schedule` | 「定时压测」空状态：负载预设定时调度未实现 |
| `views/performance/machine` | 「执行机器」空状态：施压机器注册与监控未实现 |
| `views/app_automation` | 「App UI 测试」标题占位 |
| `views/web_automation` | 「Web UI 测试」标题占位 |
| `views/system/database` | 「外部数据库」标题占位 |
| `views/system/redis` | 「缓存数据库」标题占位 |
| `views/toolbox/databaseSearch` | 「数据库查询」标题占位 |
| `views/ai_manage/*` | AI 能力占位，未接入任何接口 |
| `views/top-menu` | 「一级菜单」演示页 |
| `views/toolbox/request` | HTTP 调试页存在但未注册菜单/路由，直接访问落 404；后端也无对应接口 |

### 11.8 页面 → 接口速查

| 页面 | 主要接口 |
|------|----------|
| 用例列表 | `/autotest/case/search`、`/create`、`/update`、`/delete`、`/deletes`、`/autotest/case/transfer/create`、4 个 `*_async`、`/import_template_download`；复制走 `/autotest/step/copy_tree`；目录树走 `/autotest/case_folder/search`、目录详情 `/get`、增改删 `/create`、`/update`、`/delete` |
| 用例编辑 | `/autotest/step/tree`、`/update_or_create_tree`、`/batch_copy_tree`、`/build_batch_tree`（引用内层）、`/autotest/tool/get`、`/tool/builtin_variables` |
| 数据源 | `/autotest/data_source/**`（get/build/save_or_update/update_fields/单步与多步上传下载/模板/解绑/场景名） |
| 执行/调试 | `/autotest/step/execute_or_debugging`、`/http_debugging`、`/tcp_debugging`、`/python_code_debugging`、`/redis_debugging`；多用例调试树 `/autotest/step/build_splice_tree`；配置弹窗另用 `/autotest/env/list`、`/autotest/env/query`、`/autotest/data_source/query_dataset_names` |
| 报告/明细 | `/autotest/report/**`、`/autotest/detail/**` |
| 任务 | `/autotest/task/**`（search/create/update/delete/run/start/stop/copy/get_schedule_preview/record/*） |
| 应用/环境/标签 | `/autotest/project/**`、`/autotest/env/**`、`/autotest/config/**`、`/autotest/tag/**` |
| 压测 | `/perf/api/**`、`/perf/dataset/**`、`/perf/scene/**`、`/perf/load_preset/**`、`/perf/job/**`、`/perf/report/**`、`/perf/comparison/**` |
| 系统 | `/user/**`、`/base/role/**`、`/base/menu/**`、`/base/router/**`、`/dept/**`、`/base/audit/**` |
| 工具 | `/toolbox/generate/create_info`；知识手册、正则解析、JSONPath解析与 XPath解析无接口，直接读取页面目录内静态数据并在浏览器本地计算 |

## 12. 用例编辑器

用例编辑器是全站最复杂的页面（`views/api_automation/steps/index.vue` + `composables/step-editor/*`），维护前必须理解以下模型。

### 12.1 打开与实例模型

- 站内打开用例编辑器统一走 `openCaseEditor({ caseId, caseCode, caseInfo })`（任务抽屉的锚点新页签走 `resolveCaseEditorHref`，不经过这里）：
  - 同用例（`case_id` 优先，其次 `case_code`）已开页签 → 激活既有页签；
  - 纯新增 → 优先复用“未保存且从未编辑”的空白草稿页签，全部被编辑过才新开；
  - 复制进入（带 `case_info`）→ 每次新开、不参与草稿复用；
  - 超过 `MAX_CASE_EDITOR_TABS = 10` 个编辑页签 → 提示阻断。
- 每个实例注入 `_tid`（时间戳 + 随机段，终身不变）；KeepAlive 缓存键、页签 path、脏注册表桶键都以 `_tid` 为准，新建用例保存回写 `case_id` 后实例不重建。
- 关闭页签：该实例自清（复位脏基准 → 释放步骤树 → 注销注册表）；该用例标记强制刷新；全部编辑页签关完后重置 `aliveKeys['/autotest/steps']`，避免残留缓存。

### 12.2 加载链路

```text
loadSteps()
  ├─ 复制模式（无 case_id/case_code 且有 case_info）：直接映射，不请求
  ├─ 普通模式：缓存命中 → 深拷贝 steps + 回填引用内层（零请求）
  └─ 未命中或强制刷新：GET /autotest/step/tree
        → data.map(mapBackendStep)
        → CaseInfoPanel.hydrateFromStepTree(data)（用例表单取树节点上的 case）
        → fillQuoteStepsMapFromSteps（内嵌 quote_steps 零请求填充）
        → setStepTreeCache → markLoaded（建立脏基准）→ 回写页签标题
```

- `mapBackendStep` 把后端 `step_type`（中文枚举）映射为本地类型，并把原始数据放在 `original` 供回写；`request_body` 兼容对象与 JSON 字符串两种形态。
- 条件分支的子步骤按 `branch_index` 组装成 `children` 并回挂到分支；`original.children` 同时保留原始结构。
- 零步骤用例（仅有用例信息）取首个节点上的 `case.session_variables` 作为初始变量池。

### 12.3 树编辑规则

- 前端可编辑的 14 类步骤中，可挂子节点的只有 `loop`（循环结构）与 `if`（条件分支）；其余类型 `allowChildren: false`，前端不提供插入入口，源数据模式的白名单校验也只放行这两类。
- 后端步骤枚举中的「报文比对」在前端**没有编辑器**：它只出现在执行明细的筛选选项里。`backendTypeToLocal` 的默认分支会把未知类型兜底成 `code`（代码请求），因此源数据 JSON 或历史数据里出现未支持类型时必须显式拦截/提示，不能依赖兜底。
- `step_no` 由前端 DFS 前序分配（`assignStepNumbers`），保存时整树重排；唯一性由保存接口校验，前端不假设跨用例编号连续。
- 条件分支子步骤必须按 `branch_index` 稳定排序后再遍历，否则 `success_detail` 回写会错位（多层嵌套尤其明显）。
- 拖拽（`useStepDragDrop`）、树内复制（`handleCopyStep` 生成副本并清空 `step_id`/`step_code` 与数据源绑定）、跳过（注释）状态都只改内存树，保存时统一序列化；嵌套容器行头中部可拖入容器，子区域空白处末尾追加，非容器行按中线前/后插入；跳过状态继承祖先，子节点保留自身开关但不生效。
- 步骤展示名：条件分支固定显示“条件分支”（忽略历史落库的 IF/ELIF/ELSE 后缀）；引用步骤显示被引用用例名。
- HTTP 请求步骤在步骤名称前以语义色文字展示请求方式（无边框/底色）：取步骤当前 `config.method`，缺省回退 `original.request_method` 与 `GET`；文字色调与 `utils/common/httpMethodColors.js` 的 `HTTP_METHOD_TONES` 一致，TCP 等其他步骤类型不展示。

### 12.4 保存前校验

`useStepTreeValidation` + 页面内联校验，顺序固定（任一项失败即中断）：

| 顺序 | 校验 | 说明 |
|------|------|------|
| 0 | 树模式 | 源数据 JSON 模式下禁止直接保存 |
| 1 | 非空步骤 | 至少一个步骤 |
| 2 | 表单防抖落盘 | 等约 320ms，避免读到过期的提取/断言配置 |
| 3 | 用例信息 | 所属应用、用例名称、用例属性、用例类型必填；用户脚本还必须有标签（`validateCaseForm`） |
| 4 | 步骤名称 | 空名称/仅空白，按类型给出提示 |
| 5 | 公共接口字段兜底 | 公共接口单步时，把用例的应用/名称/描述同步到该步骤（不阻断） |
| 6 | HTTP/TCP 必填 | URL/方法/报文类型/帧配置等 |
| 7 | 请求体 JSON | JSON 解析失败即阻断 |
| 8 | 请求体 XML | XML 解析失败即阻断 |
| 9 | 数据库操作项 | 配置逻辑标识、SQL 等必填 |
| 10 | Redis 操作项 | 配置逻辑标识、命令等必填 |
| 11 | 键值对空键 | 存在 Key 为空的项不允许保存 |
| 12 | 提取/断言 | 变量名、来源、表达式等必填 |
| 13 | 公共接口结构 | 公共接口有且仅 1 个 HTTP/TCP 请求步骤（最后复核） |

### 12.5 保存链路（顺序不可调换）

```text
handleSaveAll()
 1. 校验（12.4）
 2. 保存当前步骤数据源（saveDataSource）—— 先于步骤树
 3. 等待切换步骤时面板卸载的静默保存在途（awaitPendingDataSourceSaves）
 4. 新步骤数据源被 skipped 时，用当前面板场景列与用例已落库数据源比对，不一致直接阻断
 5. 分配 step_no（DFS 前序）→ convertStepToBackend 逐节点序列化
 6. POST /autotest/step/update_or_create_tree
 7. 回写 success_detail 的 step_id/step_code（mergeStepTreeWithSuccessDetail）
 8. 若此前数据源被 skipped：拿到 step_code 后再保存一次数据源
 9. markSaved 刷新脏基准 → 回写页签标题
10. 新用例：把 case_id/case_code 写回 URL（replace，保留 _tid）并迁移页签 path
11. broadcastCaseSaved 通知其他页签
12. 公共族：树保存成功后 unbindCaseDataSource 解绑全部数据源
13. 清步骤树缓存 → 重新 loadSteps
```

关键点：

- **数据源必须先于步骤树保存**：否则树接口读到旧的 `data_source_id`，首次保存“放过”、第二次才报场景列不一致。
- 保存是整树事务：被淘汰步骤由服务端物理删除并同步清理数据源；前端不要自行拼接“删除步骤”请求。
- 保存成功后必须 `clearStepTreeCache` 再重载，否则页签切换会回放旧树。
- 保存期间用户可能已切走页签：仅在仍是当前路由时 `router.replace` 与重载，否则只迁移页签 path，切回时由快照比对触发重载。

### 12.6 数据源面板

- 仅「已落库（有 `step_code`）的 HTTP/TCP 步骤」与“用户脚本宿主下的引用公共接口壳”可挂数据源；公共族禁用。面板可用性由 `canUseDataSource` 统一控制，未落库的新步骤面板置灰，这也是新步骤保存时数据源会 `skipped` 的原因。
- 矩阵用 Luckysheet 渲染，方向由「矩阵方向」切换：垂直模式（`axis = 1`）场景为列、字段为行；水平模式（`axis = 0`）场景为行、字段为列。固定键 `HEAD`、`BODY`、`ASSERT_HEAD`、`ASSERT_BODY` 所在的行/列按当前方向置灰只读（行首或列头命中即保护）。
- 切换步骤时面板卸载会**静默保存**（发后即忘），由 `trackDataSourceSave` 登记，页面保存前用 `awaitPendingDataSourceSaves()` 统一汇合。
- 面板自身暴露 `save`、`getPendingSceneNames`；HTTP/TCP 控制器对外暴露 `saveDataSource`、`getPendingDataSourceSceneNames` 供页面调用。上传/下载/模板走 `useDataSourceBatch`（要求用例已保存，否则提示先保存）。
- 数据源字段同步（`update_fields`）与矩阵构建（`build`）由服务端完成，前端只提交定位参数。

### 12.7 执行与调试配置

`ExecConfigModal` 有两个入口与两套提交流程：

| 入口 | 数据来源 | 提交流程 |
|------|----------|----------|
| `openRun(ctx)` | 已保存步骤树（用例列表「执行」等入口） | 校验配置 → `doExecuteFromSavedTree`：`{ case_id, execute_type, steps_execute_config?, selected_dataset_names? }` |
| `openDebug(ctx)` | 当前编辑中的树 | 校验配置 → `buildDebugExecutePayload(map, datasetPart)`：`{ case_id, execute_type: '调试执行', steps, initial_variables, steps_execute_config?, selected_dataset_names? }` |

- 任务向导用 `embedded` 模式复用同一面板与校验：以 `case-ids` 指定脚本、`saved-configs` 回显、提交前调用 `validateConfigPayload`，不调用 `openRun`。
- 配置聚合行来自步骤树（含引用步骤内层）的 HTTP/TCP（`apiRows`）、数据库（`dbRows`）、Redis（`redisRows`）；`fileRows` 目前恒为空（预留桶，FILE 配置不参与执行配置聚合）。全局环境可空（回落行级已存值），单环境模式下没有任何行级环境时才要求选择全局环境。
- 提交的 `steps_execute_config` 只含引用键：`{ [step_key 或 step_key_@@op_index]: { env_id, config_type, config_mode } }`。
- 数据源执行：勾选场景后提交 `selected_dataset_names`；未勾选则不提交。
- `execute_type` 为「定时执行」时接口返回 `celery_task_id`，提示“任务已提交后台执行”；调试为同步执行，结果到报告/历史查看。

### 12.8 引用与复制

- **引用**：`ScriptSelectDrawer` 多选后一次插入 M 个引用壳，再 `POST /autotest/step/build_batch_tree` 批量拉取内层步骤，按入参顺序归位；**禁止逐壳请求**。
- 引用壳的内层步骤优先用树响应内嵌的 `quote_steps` 零请求填充；调试前刷新一次内层（`refreshAllQuoteSteps`）。
- 引用内部步骤默认只读（`readonly` 由 `isQuoteInner` 决定）；唯一例外是「引用公共接口」内层的 HTTP/TCP：其 Request/提取/断言/数据源面板以 overlay 方式可编辑，改动落在宿主引用步骤上，被引用用例本身不变。
- 步骤选中以 `selectedKeys[0]` 为准：点击哪个节点就展示哪个节点的编辑器，引用步骤折叠时也展示自身的「用例信息」，不得回落到第一个内层步骤；新增步骤的本地 id 统一由 `genLocalStepId()` 生成 `local-step-*`，不得再拼 `step-数字`，避免与后端步骤键冲突导致选错编辑器。
- 切换到公共族时：暂存并移除引用步骤、清空数据源绑定；切回用户脚本时恢复（`stash/restore` 成对使用，不要只调一半）。
- **复制指定脚本**：多选后 `POST /autotest/step/batch_copy_tree` 返回 `[{case, steps}]`，整批全有或全无，随后按副本构建新步骤（数据源指针清空）。

### 12.9 源数据 JSON 模式

- `treeMode` 为假时展示 `StepSourceJsonPanel`，内容由内存树序列化而来；「应用」前做结构校验：`step_type` 必须在 14 类白名单内、子节点只允许挂在循环/条件分支、`step_name` 必填、`step_no ≥ 1` 必填且**不自动补齐**、`step_id` 与 `step_code` 必须成对出现或成对省略、引用类步骤必须有 `quote_case_id`。
- 应用成功后重建前端树、回填用例信息、刷新引用内层；新建用例场景会剥离标识字段（`stripIdentityFieldsForNewCase`）。
- 判断“JSON 是否相对步骤树有改动”时用的是忽略空白与键序的等价比较（`isJsonTextEqual` / `stableStringify`），所以格式化不动语义不会被当成改动；编辑器的脏检测则比较同一构造流程产出的序列化文本，只要编辑未改变 payload 就不会误判。
- 从源数据模式切回树模式时，若有改动会弹窗让选「应用并切回」或「不应用，直接切回」（丢弃 JSON 改动）。源数据模式下**不可保存/调试**，必须先应用并切回树模式。

### 12.10 脏检测、页签与刷新保护

- `useDirtyCheck` 以“序列化快照”为基准：加载/保存后 `markLoaded/markSaved`，编辑即脏；脏状态实时写入 `stepEditor.editors[editorKey]`。
- 页签显示未保存圆点；关闭页签前统一确认（含休眠实例）；浏览器刷新/关闭由 `layout/index.vue` 的 `beforeunload` 兜底。
- 休眠实例（KeepAlive deactivated）无法触达组件内部，任何外部判断（页签、`beforeunload`）都必须查注册表，不得依赖组件内部状态。

## 13. 权限控制

前端权限分三层：**能不能看到入口**（菜单/路由）、**能不能调接口**（接口权限键）、**能操作哪些行**（后端注入 `can_delete`）。三者都不在前端做最终裁决。

### 13.1 认证

- 令牌存 localStorage（`ACCESS_TOKEN` + `REFRESH_TOKEN`），访问令牌随请求头 `Authorization: Bearer` 发送，刷新令牌仅用于续签；令牌有效性与权限判定都在后端。
- 登录密码用 RSA 公钥加密后提交；公钥懒加载并 Promise 缓存（`ensurePublicKey`），加密失败会清缓存以便重试。
- 密码长度：登录页限 32 字符；传输层单块明文上限 245 字节（UTF-8），超出前端直接报错。
- 退出登录：调用 `logout()`，`finally` 必定本地清理；令牌已失效时不得再调接口（见 10.3）。
- `clearSession()` 是唯一会话清理入口（移除 token、清页签、清权限、卸载动态路由、回登录页）；不要在页面里手工拼清理步骤。

### 13.2 路由与菜单权限

- 菜单由后端下发，没下发的页面**没有路由**，访问未匹配的路径会落到 `NOT_FOUND_ROUTE` → `/404`；因此“页面看不到”不一定是权限问题，也可能是菜单未配置或 `component` 路径写错。
- 守卫只校验本地 token 是否存在（7.4），不解析角色；角色差异完全体现在菜单与接口权限键上。
- 隐藏路由（`isHidden`）不进侧边栏但仍可编程跳转；不要用它做权限隔离。

### 13.3 接口权限键

```js
// 生成：method 小写 + VITE_BASE_API + 真实路径
apiPermissionKey('post', '/autotest/case/create')   // post/api/autotest/case/create
// 后端下发（如 post/autotest/case/create）经 normalizeBackendApiPermissionKey 转为同口径
```

| 用法 | 位置 | 说明 |
|------|------|------|
| 按钮显隐 | `v-permission="apiPermissionKey('post', '/xxx')"` | 无权限时直接移除元素；超管直通 |
| 代码判断 | `const { hasApiPermission } = useApiPermission()` | 用于 `queryBarProps.addCreate`、行内按钮等 |
| 权限键来源 | `permission.accessApis` | 登录后 `getAccessApis()` 从 `/user/get_user_routers` 拉取并规范化 |

约定：

- 按钮的权限键要对应它**真正调用的那个接口**（不是页面涉及的全部接口）；接口改名/换方法时同步权限键，否则按钮会“永远隐藏”或“永远可见但 403”。
- `v-permission` 依赖指令在 `mounted/beforeUpdate` 判定，动态权限变化后需要重新渲染（通常重新登录或刷新路由即可）。
- 前端隐藏按钮只是体验优化，**不能替代后端校验**；反之后端 403 也不应被前端当成“该隐藏”。

### 13.4 行级数据权限

- 列表行由后端注入 `can_delete`；判定优先级：`can_delete` 存在则直接采用，缺失才回落“超管/管理员放行、否则归属账号比对”。
- 单行删除：`userStore.canDeleteData(owner, row.can_delete)`；用例的归属字段是 `owner_user`，其余资源多为 `created_user`。
- 批量删除：先 `useBatchDeleteGuard().pickDeletableIds({ ids, rows, keyField, ownerField, label })`，过滤掉不可删与不在当前页的行，并提示“已过滤 N 条……请分页删除”。
- 跨页勾选无法在本地确认归属，一律提示分页处理；不要为了“看起来能删”而绕过守卫。
- 不要在前端复算部门范围（部门/下级部门关系只有后端知道）。

### 13.5 角色配置页

- 菜单权限树、接口权限树分别保存；接口树按**路径前缀**分组（组标题取接口 `tags`），叶子展示“方法 + 摘要 + 路径”，支持按摘要/路径搜索。
- 数据范围三项（读/写/删）为角色默认值；标签范围行按资源族覆盖，空值表示“按角色默认”。可写/可删宽于可读会被后端拒绝，前端不重复实现该规则。
- 管理员角色（内置）固定全量权限，页面只展示说明、不提供保存；超管在前端所有权限判断中直通。

### 13.6 自检

1. 受控按钮与接口权限键一一对应，隐藏后接口也确实无权（后端 403）；
2. 行删/批删都以 `can_delete` 为准，跨页勾选有提示；
3. 换一个受限角色登录后：菜单少了、按钮少了、直接输入 URL 得到 404，且不会出现“按钮可见但点击 403”；
4. 接口改名后全局搜索旧权限键，确认无残留。

## 14. 组件与样式规范

### 14.1 页面骨架

```vue
<CommonPage show-footer title="页面名">
  <CrudTable ref="$table" v-model:query-items="queryItems" :columns="columns"
             :get-data="fetchList" row-key="xxx_id">
    <template #queryBar>
      <QueryBarItem label="名称">…</QueryBarItem>
    </template>
  </CrudTable>
</CommonPage>
```

| 组件 | 作用 | 关键 props |
|------|------|-----------|
| `AppPage` | 页面壳：淡入过渡、背景色、滚动容器、`n-back-top`、可选页脚 | `showFooter` |
| `CommonPage` | 在 AppPage 上加顶部操作区（`#header`/`#action`）与内容区 | `showFooter`、`showHeader`（无 slot 时不渲染） |
| `QueryBar` | 查询条件容器 + 操作按钮；`actionMode` 支持 `inline` / `split` / `dropdown` | `addReset/addSearch/addCreate/addDelete`、`extraActions` |
| `QueryBarItem` | 查询项标签 + 控件对齐 | `label`、`label-width` |
| `CrudTable` | 远程/本地分页表格，内置查询区（有 `#queryBar` 插槽时）、加载失败提示、勾选、分页元数据 | `columns`、`getData`、`rowKey`、`remote`、`isPagination`、`autoLoad`、`queryBarProps` |
| `CrudModal` | 表单弹窗（`preset="card"` + 底部保存/取消） | `visible`、`title`、`loading`、`width`、`maskClosable`（默认 `false`） |
| `KeyValueEditor` | 键值/表单对编辑器，支持批量粘贴、锁定行、form-data 类型列 | `items`（必填）、`bodyType`、`isForBody`、`disabled`、`availableVariableList`、`builtinVariableList`、`assistFunctions` |

`CrudTable` 约定：

- `getData({ page, page_size, order, ...queryItems, ...extraParams })` 需返回 `{ data, total }`；远程分页由组件维护页码。
- `columns` 含 `type: 'selection'` 时才渲染勾选；`v-model:checked-row-keys` 与 `row-key` 必须匹配主键别名。
- 字段列默认开启列宽拖拽（`utils/common/tableResizable.js` 的 `withResizableColumns`）；序号/勾选/展开/操作列自动排除。直接使用 `n-data-table` 时用同一函数包一层 `:columns`，或改用 `SkeletonDataTable`。
- `pagination-meta` 事件用于渲染跨页连续序号；`onDataChange` 用于统计/联动。
- 加载失败时组件内展示 `n-alert`（区分无权限/服务异常）并提供“重新加载”，页面不要再重复弹窗。

### 14.2 列表页标准写法

1. `queryItems` 只放后端支持的筛选字段，UI 专用字段在提交前转换（如 `case_type` → `case_types`）；
2. `queryBarProps` 用 `computed` 包一层，按接口权限决定 `addCreate/addDelete`；
3. 行操作列拆“常用动作平铺 + 更多下拉”，下拉项与平铺项不要重复；
4. 单行删除走 `useCRUD` 的 `handleDelete`（按钮已按 `can_delete` 显隐）；批量删除先 `pickDeletableIds` 再发请求；
5. 时间列统一 `formatDateTime`；空值 `-`；布尔/状态列用 `renderToneTag`（14.8）表达，不要直接展示 `true/false`，也不要用 Naive 标签。

### 14.3 表单弹窗

- 新增/编辑复用 `CrudModal`；标题走 `useCRUD` 的 `modalTitle`（“新增/编辑/查看 + 名称”）。
- `maskClosable` 默认 `false`，防止误点遮罩丢失输入；确需允许时显式传 `true`。
- 弹窗高度受视口约束（`.kc-modal--form`：`max-height: calc(100vh - 96px)`），超出时**内容区滚动、footer 常驻**——字段再多也不会把「保存」挤出屏幕。

#### 表单基线（2026-12-19 起）

存量盘点：`label-placement` 共 46 处，`left` **43** 处、`top` 3 处；`label-width` 出现 **13 种**取值（36/40/48/56/64/66/70/76/80/90/100/120…），同一系统里控件起点无法对齐。**新表单统一按下面的基线写**，存量页面逐步迁移（迁移时整页一起改，不要半页 left 半页 top）：

| 项 | 基线 | 理由 |
|---|---|---|
| 标签位置 | **上下结构** `label-placement="top"` | 中文标签多为 2~6 字，上下结构不需要 `label-width`，从根上消除“标签宽度不统一 → 控件起点错位”；窄屏（≤666px）天然适配；长标签不截断 |
| 必填星号 | `require-mark-placement="right-hanging"` | 星号悬挂在标签区右端，**标签文本左对齐不被星号挤压**；未设置该项时星号内联在文字后（`right`），同表单里必填项与可选项的标签右边缘会参差 |
| 标签宽度 | **不设置** `:label-width` | 上下结构下无意义；存量 `left` 表单若迁移到 `top`，顺手删掉 `label-width` |
| 字段排布 | 单字段整行；成对字段（状态/阶段、负责人/成员、起止时间）用 `NGrid :cols="2" :x-gap="16"` + `NGi` | 10 个字段单列纵排会把弹窗撑到 900px 高；成对字段两列是 B 端表单最常见的紧凑化手段 |
| 分组 | 3~5 个语义分组，用 `.form-section-title`（13px/600 + 1px 底线）；**不要**每组一条 `n-divider` | 分割线过多会稀释层级；分组标题只在字段 ≥6 时使用，少字段不要硬分组 |
| 只读元信息 | 系统生成的编码（`project_code`、`report_code`）放标题下方副标题行（`.form-meta`，12px 灰字 + 等宽），**不进表单** | 只读值占一个表单项会浪费首屏黄金位置，且让「必填项」的视觉动线被打断 |
| 弹窗宽度 | 单列表单 600px；两列 720px；复杂向导用抽屉 | 与 `kc-modal-squircle` 圆角基线（26px）配套 |
| 按钮 | 取消（次要）+ 保存（主要），右下角；`loading` 绑 `modalLoading` | 沿用 `CrudModal` 默认 footer |
| 纯布尔开关 | 用**开关行**（`label-placement="left"` + `class="form-switch-row"` + `:show-feedback="false"`）：标签在左、开关靠右对齐，单行 36px | 布尔是“设置”不是“录入”，一行读完；上下结构单开关要 76px（标签行 + 控件行 + 校验预留），改后省 40px/行。单选组/复选组**不用**这一行型——选项本身需要整行宽度 |

**不使用浮动标签（Floating Label）**：Naive UI 的 `n-input` 没有原生浮动标签，落地必须自研包装组件（违反“不新增第二套 UI/表单库”）；且本系统字段名短、以“选择 + 动态标签 + 文本域”为主，浮动标签要求输入框内常驻标签，会把 `placeholder` 的示例/格式提示挤掉。参考实现见 `views/program/project/index.vue` 的「编辑应用」弹窗。

**改造进度（2026-12-19）**：全部「新增/编辑」表单弹窗与抽屉已按基线改造完毕（17 个文件、19 处表单）：系统管理 5 个（用户/角色/菜单/路由/部门）、应用资产 3 个（应用/标签/环境绑定、环境配置）、测试用例生成脚本弹窗、压测 4 个（接口编辑/场景表单/场景编辑/对比创建）、任务表单、个人中心 2 个（资料/改密）、虚拟数据生成。
其中成对字段已用两列：用户（邮箱/手机）、角色（代码/名称）、部门（代码/名称）、路由（方式/标签）、应用（状态/阶段、开发负责人/开发人员、测试负责人/测试人员）；菜单 10 个字段按「基本信息/路由配置/显示控制」分组。

**不在范围内**（保持 `left`）：用例编辑器的步骤控制器（`views/api_automation/*_controller/`、`components/autotest/Step*Panel.vue`）与只读调试/明细面板（`PerfApiDebugDrawer`、`PerfComparisonDrawer`、`performance/report/detail`）——它们是内联编辑区或只读展示，不是「提交新增/编辑」的表单，强行改成上下结构会打乱步骤树的密集布局。

占位符与标签的分工：**标签说明“这是什么”，`placeholder` 只给示例或格式**（如「如：订单中心」而不是「请输入应用名称」）；上下结构下标签常驻，用户填到一半不会忘记字段含义。
- 表单校验用 `n-form` 的 `rules`，保存按钮 loading 绑定 `modalLoading`；保存成功后靠组件事件通知父级刷新（现有多数弹窗用 `saved`，任务向导用 `success`，跟随所在页面的既有命名）。
- 大表单（任务向导、环境配置、压测接口编辑）用独立组件承载，页面只做开关与回调。

### 14.4 键值编辑与密码

- 键值列表提交前统一去空键（`filterKeyValueList` 类语义）：空列表归 `null`，与后端“有数据或 NULL 两态”对齐。
- 密码字段：编辑时展示 8 圆点哨兵，聚焦/清空即视为“要改”，不改就不提交；提交前 `encryptPassword`。
- 密文即存储态：复制配置时密文原样透传，前端不解密、不二次加密。

### 14.5 编辑器

| 场景 | 组件 | 说明 |
|------|------|------|
| JSON / XML / Python / SQL / 文本对比 | `components/monaco/index.vue` | `v-model:value`、`isDiff` + `oldString`/`originalLang`（左侧只读快照及独立语言、右侧当前内容）、`getValue/setValue/replaceSelection/insertAtCursor/formatDocument`；主题跟随全局深浅色；worker 由组件内部设置 |
| 数据源矩阵 / 压测数据集 | `components/common/Luckysheet.vue` | 开发从 `node_modules` 取资源，生产从 `${BASE_URL}/luckysheet`；`getDataForSave` 会去除空行列；保护行只读 |
| 指标曲线 | `vue-echarts` + `usePerfMetrics` | 轴/分区/序列元数据集中在 composable，不要页面内重写 |

- Monaco 全局只注册一次（`main.js` 中 `app.component('monaco-editor', …)`）；页面按 `<monaco-editor>` 使用，不要再局部注册同名组件。
- Luckysheet 依赖全局 jQuery，属历史选型；不要在新场景引入第二个表格库。

### 14.6 交互与提示

| 场景 | 用法 |
|------|------|
| 成功/失败/警告 | `window.$message.success/error/warning`（可选链调用） |
| 需确认的破坏性操作 | `window.$dialog.confirm({ title, content, type, confirm, cancel })` |
| 全局 loading | `$loadingBar.start()/finish()/error()`；路由守卫已自动接管导航 loading |
| 长任务 | 提示“已提交后台执行”，引导到异步中心/执行记录，不在按钮上等待 |
| 空数据 | `n-empty`，文案区分“暂无数据”与“数据不可用” |

- 接口失败已由拦截器提示，页面不要二次弹窗；只有“本地校验失败”“用户操作被阻断”才由页面提示。
- 文案风格：动作 + 对象（“保存成功”“下载成功”“已过滤 N 条……”），不拼接异常对象、不暴露堆栈。

### 14.7 响应式与暗色

- 断点在 `layout/index.vue` 的 `useBreakpoints`：`sm 666 / md 991 / lg 1199 / xl 1600`；移动端自动折叠侧栏并退出全屏。
- 暗色由 `useDark()` 驱动（`html.dark`），Naive 组件切 `darkTheme`；自定义样式必须同时适配深浅色：
  - 颜色用主题变量（`var(--n-text-color)`、`var(--primary-color)`）或 UnoCSS 主题色；
  - 深色下需要区分的辅助色用 `--info-color-suppl` 一类令牌，不要写死浅色灰；
  - 弹窗/卡片/表格的边框与背景跟随 `--n-border-color`、`--n-color-embedded`。
- 字号基准 13px；说明性文字 11–12px 主题灰；间距以 8px 为基本单位。

### 14.8 表格语义标签（统一色板）

所有数据表格里的「状态 / 类型 / 属性 / 结果」类标签统一走 `--autotest-tone-*` 六色板，落地为 `.tone-tag.tone-*`（`styles/autotest-theme.scss`），渲染入口 `utils/common/toneTag.js` 的 `renderToneTag(h, tone, text)`。页面禁止再写 `h(NTag, { type: 'success' })` 或自定义色值。

| 色调 | 令牌 | 语义示例 |
|---|---|---|
| success | `--autotest-tone-success` #18A058 | 成功、正案例、公共接口、已上线、启用、DB |
| warning | `--autotest-tone-warning` #F0A020 | 部分成功、公共脚本、定时执行、FILE |
| error | `--autotest-tone-error` #D03050 | 失败、反案例、禁用、维护中/已下线、REDIS |
| danger | `--autotest-tone-danger` #F4511E | 品牌橙；仅剩 HTTP DELETE 方法色（`httpMethodColors.js`），**不承担失败语义** |
| info | `--autotest-tone-info` #2080F0 | 用户脚本、所属角色、超级用户、菜单类型、路由方式、APP、开发中/测试中 |
| unknown | `--autotest-tone-unknown` #9CA3AF | 规划中、等待执行、未登记取值 |

共享映射：`CASE_TYPE_TONE`、`CASE_ATTR_TONE`、`RESULT_TONE` + `resultTone()`；其余页面级映射（应用状态、节点类型、对比模式等）就近定义并注释取值口径。深色主题下 success/warning/info/error 会自动提亮（`html.dark` 覆盖），border 由 `color-mix` 跟随基色。

#### 信息徽章（非表格列）

计数、耗时、端口、轮次、报文参数等**不表达业务状态**的徽章，允许继续用 `<n-tag size="small">`，但必须遵守三条边界：

1. **颜色只准来自六色板**：`type` 只用 `success / warning / error / info` 或 `default`（对应的 Naive `common` 令牌与 `--autotest-tone-*` 逐值相同），**禁止** `color`、`:style="{color:…}"`、自定义 `background`。
2. **尺寸固定 `size="small"`**：与 `.tone-tag`（22px 高、12px 字号）对齐，避免同一面板里两种高度。
3. **不得替代语义标签**：凡是「状态 / 类型 / 属性 / 结果」列，一律用 `renderToneTag`，不能因为「反正颜色一样」就用 NTag。

几何一致性：`naiveThemeOverrides.Tag.borderRadius = 4px`（`settings/theme.json`）已把 Naive 标签的圆角对齐到 `.tone-tag`，高度（22px）、字号（12px）、12% 淡底、圆角（4px）四项完全一致；顶部页签栏本身用 `rounded-4`，不受影响。唯一残留差异是描边：`.tone-tag` 恒有 1px 描边，Naive 标签 `bordered=false`（默认）时无描边——这是 Naive 的 `bordered` 语义，不做全局强改。

允许使用 Naive 标签的场景（现状）：

| 场景 | 示例取值 | 位置 |
|---|---|---|
| HTTP / TCP / Redis 响应头 | `Status: 200`、`Time: 0.32s`、`Size: 1.2KB`、`Type: json` | 各 controller、`perf/DebugResponsePanel` |
| 步骤/报文属性 | 等待时长、步骤耗时、端口、循环条件、轮次 | `ReportDetailDrawer` |
| 数量汇总 | `12 个接口项`、`3 份预设`、`启用 8`、`N 条` | 场景编辑器、预检弹窗、执行配置面板 |

自查命令（提交前跑一次）：

```shell
# 1) 表格列内不得再出现 Naive 标签（应为 0 行）
grep -rn "h(NTag" frontend/src/views frontend/src/components
# 2) 标签体系内不得写死色值（应只命中 styles/autotest-theme.scss 的令牌定义）
grep -rnE "tone-(success|warning|error|info|unknown|danger)" frontend/src | grep -E "#[0-9a-fA-F]{3,6}"
```

> HTTP 方法下拉项里的 `color: '#FCA130'`（`http_controller`、`perf/api/edit`）是**选项文字色**，不属于标签体系，无需处理。

### 14.8.1 表格列规范

表格是全站最高频界面，列宽与对齐此前是"逐页凭手感"：实测列宽出现 **20+ 种取值**（48/50/60/64/70/80/90/100/110/120/130/140/150/160/180/200/220/240/300/400），对齐则已是统一 `align: 'center'`（291 列）。新列按下面的档位取，**不再新增中间值**：

| 档位 | 用途 | 典型列 |
|---|---|---|
| 50 | 选择框、序号 | `type: 'selection'`、`序号` |
| 80 | 短状态、短 ID、操作按钮组 | `执行结果`、`用例属性`、`操作` |
| 100 | 状态/类型/标签列 | `用例类型`、`菜单类型`、`应用状态` |
| 120 | 日期时间、方法、角色 | `更新时间`、`请求方法` |
| 150 | 名称类（带省略） | `用例名称`、`菜单名称` |
| 180 | 长名称 / 路径 | `组件路径`、`接口路径` |
| 200~300 | 描述类（`ellipsis: {tooltip: true}` 必配） | `用例描述`、`任务名称` |
| 400 | 编码类不换行长文本 | `批次标识`、`任务标识` |

三条规则：

1. **文本列一律 `ellipsis: { tooltip: true }`**，不要靠固定宽度硬裁；
1.1 **禁止 `striped` 隔行变色**：全站数据表格统一「白/深底 + 行悬浮高亮」（`hover` 用 `--kc-dur-hover`），
    隔行底色会让同一份报表在不同入口观感不一致（2026-12-19 已清掉全站最后一处）；
2. **操作列 `fixed: 'right'`**，选择列 `fixed: 'left'`；
3. 列宽改动属视觉变更，需按 §15.5 第 7 条逐页打开确认（表格最容易出现横向溢出）。
4. 字段列默认允许用户拖拽调整宽度（Naive `resizable`）；序号、勾选、展开、操作列不得开启，由 `withResizableColumns` 统一排除。

**已全量落地**（2026-12-19）：476 列从 33 种取值归并到上表的 9 档（50/80/100/120/150/180/200/300/400，距离相同时取较小档位），共改动 164 处 / 34 个文件；新增列直接取档位，不要再写中间值。

### 14.8.2 国际化（i18n）

界面文案必须走 vue-i18n，目标是中英双语可切换（偏好设置 → 通用 → 语言）。

**语言包**：`i18n/messages/{cn,en}.json`，两边键必须完全对齐（目前各 236 键）。命名约定：

| 层级 | 键 | 说明 |
|---|---|---|
| 全局 | `common.buttons.*` / `common.label.*` / `common.text.*` / `common.validate.*` | 跨页面复用：保存/取消/删除/搜索、序号/操作/状态、成功提示、必填校验 |
| 页面 | `views.<模块>.<页面>.<元素>` | 例：`views.system.user.label_username`；模块名与 `views/` 子目录一致 |
| 布局 | `header.*` / `lang` / `app_name` | 顶栏、语言名、产品名 |

**写法**：

```js
const { t } = useI18n()
title: t('views.system.user.label_username')          // 脚本（表格列、校验、提示）
```
```html
<NFormItem :label="t('views.system.user.label_expense')">   <!-- 模板用 :label 绑定，不要写 label="中文" -->
```

**已具备的基础设施（新页面直接用）**：

- `QueryBar` 的重置/搜索/新增/删除/更多、`CrudTable` 的分页「共 N 条」、`CrudModal` 的取消/保存、`useCRUD` 的弹窗标题（`common.text.modal_title`，中文拼接、英文带空格）都已 i18n；
- `AppProvider` 按语言切换 Naive 组件内置文案（`zhCN`/`enUS`、`dateZhCN`/`dateEnUS`），分页「/ 页」、日期选择器、空数据等不再残留中文；
- `i18n/index.js` 与 `appStore` 的默认语言必须共用 `DEFAULT_LOCALE`（当前 `cn`）。两边各写默认值会导致页面文案中文、Naive 内置文案英文，`NDatePicker` 的月份/星期/按钮显示英文就是典型表现；
- 语言切换入口在偏好设置，`appStore.locale` 变化即生效，无需刷新。

**后端下发值的翻译（`domain` 字典，不改数据库）**

菜单名、步骤类型、执行结果、用例类型这些文案由后端以中文存储，前端拿到的"值"就是中文原文，`t()` 取不到。做法是在同一份语言包里加 `domain` 命名空间做**展示层查表**：

```json
// en.json
"domain": { "测试用例": "Test cases", "成功": "Passed", "HTTP请求": "HTTP request" }
```

```js
import { domainText } from '@/utils/common/domainText'
domainText('成功')   // 英文环境返回 'Passed'，命中不到时原样返回
```

已接入的渲染入口（改一处即全站生效）：`renderToneTag`（所有状态/类型/结果标签）、侧边栏菜单标题、面包屑、页签标题。

**边界**：只把全站统一的枚举与菜单名放进 `domain`；用户录入的数据（用例名、部门名、角色名、昵称）**不翻译**，否则会出现"人名被翻译"。

**不能翻译的部分**：`defineOptions({ name })` 必须与后端菜单名一致（是标识符不是文案，不要翻译）。

**迁移步骤**：抽出文案 → 定 key（先查 `common` 是否已有）→ 同时写 cn/en → `pnpm build` → 切到英文逐页核对（重点看按钮、表头、校验、分页）。

### 14.8.2.1 查询条控件宽度

查询条里**所有控件的宽度由 `QueryBarItem` 统一施加**，页面不要再给控件单独写宽度（历史遗留的 `kc-query-w` / `kc-query-w-sm` 已从查询条内移除）：

| 档位 | 宽度 | 用法 |
|---|---|---|
| 全部 | **220px** | 输入框、下拉、树选择、日期范围等**所有**条件（全站唯一宽度） |

宽度来源是 `--kc-query-field-w`（220px，供非 QueryBarItem 场景兜底）。个别特殊控件可用 `:content-width="N"` 显式覆盖。

**日期范围也在 220px 里放下**：靠三处紧凑化——字号降一档（12px）、隐藏日历/清除图标、收窄内边距与分隔符。
因此**不要让日期范围比其它条件宽**，否则同一行会被挤走一个条件。

**审计日志的「创建时间」用日期范围**（`daterange`）：提交时按整天换算成 `00:00:00 ~ 23:59:59`，既能在 220px 内完整显示两个日期，又不改变后端过滤语义。

**标签宽度统一 90px**（`QueryBarItem.labelWidth` 默认值）：80px 放不下 5 个字的标签（如「开发负责人：」），
曾导致同一条查询条里有的行标签窄、控件起点不齐。页面不要再传 `:label-width`。

**日期范围必须撑满**：Naive 的 `.n-date-picker` 内部还有一层 `.n-input`，两层都要 `width: 100%`，
否则 field 是 340 而内部只有 200，右侧空一大块并把后面的条件挤到下一行。

**页面级定宽一律删除**：历史上各页写过 `.query-input { width: 200px }`、`.query-date-range { width: 280px }`，
会覆盖容器宽度——已全部移除。查询条控件的宽度只允许由 `QueryBarItem` 决定。

> 另一个坑：`QueryBarItem.vue` 的 `<style>` 是**非 scoped** 的，里面写 `:deep()` 是无效选择器（浏览器直接丢弃整条规则）。
> 该组件的样式一律用普通后代选择器。

> 背景：`contentWidth` 这个 prop 历史上定义了却没接到模板上，导致各页面"输入框自适应、下拉框写死 180"，同一条查询条里控件一宽一窄。2026-12-20 已接上并全站统一。

### 14.8.3 按钮尺寸

按钮只允许三档，**禁用 `size="large"`**（全站已清零）：

| 位置 | 尺寸 | 说明 |
|---|---|---|
| 表格行内操作 / 抽屉内列表操作 | `tiny` | 行高受限，`small` 会把行撑高 |
| 查询条、卡片头部、工具栏 | `small` | 与 `QueryBar` 的操作按钮同高（28px） |
| 弹窗 footer 主操作、页面主按钮 | 默认（不写 `size`） | 视觉主次 |

判定口诀：**在表格/列表的一行里 → tiny；在一行之外的工具区 → small；决定动作结果的主按钮 → 默认。**

### 14.9 设计令牌（`styles/design-tokens.scss`）

全站排版/形状/间距/表面的唯一来源，`global.scss` 首个 import。新增样式必须引用令牌，不再写死数值。

| 类别 | 令牌 | 档位 |
|---|---|---|
| 字阶 | `--kc-fs-*` | 2xs 11 / xs 12 / sm 13（正文基准）/ md 14 / lg 16 / xl 20 / 2xl 24 |
| 字重 | `--kc-fw-*` | regular 400 / medium 500 / semibold 600 |
| 圆角 | `--kc-radius-*` | xs 4 / sm 8 / md 12 / lg 16 / modal 26（弹窗外壳）/ pill 999 |
| 间距 | `--kc-space-*` | 1=4 / 2=8 / 3=12 / 4=16 / 5=24 / 6=32（4px 栅格）；等距时取更小档位（B 端密度优先）；1–2px 发丝线与 220/360 等布局尺寸不并入 |
| 表面/文字 | `--kc-surface`、`--kc-surface-subtle`、`--kc-border`、`--kc-text-1/2/3` | `html.dark` 成对覆盖，自定义元素（非 Naive 组件）只准用这组 |
| 投影 | `--kc-shadow-pop` | **只用于浮层**（抽屉、浮标、下拉），卡片不用 |
| 过渡时长 | `--kc-dur-hover` 0.08s / `--kc-dur-fast` 0.15s / `--kc-dur-base` 0.2s / `--kc-dur-slow` 0.3s | 悬浮高亮 / 微交互 / 展开切换 / 抽屉显隐；不再写 0.14/0.16/0.24 等碎片值 |
| 层级 | `--kc-z-base` 1 / `--kc-z-sticky` 10 / `--kc-z-dropdown` 100 / `--kc-z-overlay` 9999 | 覆盖 Naive 弹层的第三方网格浮层用 overlay（+1/+2 递增），不写 10000/10001 魔法数 |

原语：`.kc-card`（描边 + 表面 + 12px 圆角，无投影）、`.kc-card--subtle`（浅/深底内嵌卡片）、`.kc-card--hover`（悬浮描边向主色靠拢 + 1px 上抬）、`.kc-section`（弹窗内分区卡：16px squircle + 语义色描边 + `NAlert` header，`--kc-accent` 换色）。 弹窗外壳由全局 `.n-card.n-modal`（26px squircle）统一，普通 `n-card` 统一 12px（`.n-card` 规则），新组件不要再自己写 `border-radius` 或用 `rounded-*` 覆盖卡片圆角。
工具类：`.kc-title-card`、`.kc-title-section`、`.kc-text-body`、`.kc-text-secondary`、`.kc-ellipsis`、`.kc-clamp-2`。

**悬浮反馈性能红线（2026-12-19 排查）**

浏览器里「划过菜单/表格一卡一卡」的根因不是样式写法，而是**每次鼠标移动都在强制重排**。已修的三处，后续不得回退：

1. **`pointermove` 里禁止读布局**：`getBoundingClientRect()` / `offsetWidth` / `getComputedStyle()` 会同步触发重排。全站监听 `pointermove` 时必须用缓存值（参考 `FloatingAssistant` 的 `cachedBallRect`，在挂载 / 尺寸 / 侧别 / 拖拽结束时刷新）。
2. **悬浮只过渡绘制属性**：菜单项、表格行只允许 `background-color` / `color`，不允许把 `padding-left`、`border-color` 放进 `transition`（Naive 默认带 `padding-left`，每次悬浮都重排）。时长用 `--kc-dur-hover`（0.08s），超过 100ms 时快速划过高亮跟不上光标。
3. **常驻动画要可暂停**：悬浮球的跳跃、摆臂等无限关键帧作用在 SVG 上会持续引发整页重排，非交互状态必须 `animation-play-state: paused`。

**卡片定级结论（2026-12-19 审计）**：剩余 10 处无 `title`/`header` 的 `n-card`（工具箱生成页、性能报告详情、场景编辑器、个人中心、任务历史脚本卡等）**保持 `n-card` 不改 `.kc-card`**——它们依赖 `n-card` 自带的内边距与边框；圆角已由全局 `.n-card` 规则统一为 12px，视觉上不存在分叉。新增纯容器优先 `.kc-card`，需要内边距时用 `--kc-space-*` 自写。

**三条硬规则**

1. 悬浮反馈用描边提亮，不用投影：黑色投影在深色主题下不可见、浅色下形成发光光晕（工作台项目卡就踩过这个坑）。深色专属的 `html.dark .xxx { box-shadow: … }` 一律删除，卡片只靠描边分层。
2. 卡片二选一：需要 `title`/`segmented` 等结构化能力用 `n-card`，纯容器用 `.kc-card`；不要为了圆角再手写一遍 border/background/radius。
   **弹窗内分区**：需要分区时用「`NCard` 分区卡 + 彩色 `NAlert` header（标题 + 一句说明）」，分区卡 16px squircle、描边与 header 底色由 `--分区强调色` 派生；字段区不再另套卡片。参考「接口生成脚本」与「环境配置」两个弹窗。
3. 生僻值归并到最近档位（如 6px→8、7px→8、11px→12），不在令牌外新增"中间值"。
   刻意保留在档位外的只有三处，均非 UI 排版取值：`html` 的 4px rem 基准、登录页 50px 与侧栏 30px 的 Logo 展示尺寸、1px 的分割线/进度条端点圆角。

**批量替换红线（2026-12-19 事故复盘后补充）**

- 圆角值不能按数值硬映射：`26px` 是弹窗外壳档位（`--kc-radius-modal`），`999px` 才是胶囊。曾把 `26px` 误映射成 `--kc-radius-pill`，导致「接口生成脚本」「导入公共接口」弹窗圆角变成胶囊。
- 负值不能走令牌：`-8px` 若被替换成 `-var(--kc-space-2)` 是非法 CSS，批处理前必须先排除带负号的声明。
- 一次批量替换后**必须逐个打开被改动的弹窗/抽屉**目视确认，而不是只看主页面；本次两个弹窗都不在主视图里，因此漏检。

迁移方式：分批进行，每批「构建 → 浅色/深色截图 → 独立提交」，先动页面再动布局设施；历史遗留的清点命令：

```shell
grep -rnE "font-size:\s*[0-9]+px" frontend/src --include=*.vue --include=*.scss | grep -v design-tokens
grep -rnE "border-radius:\s*[0-9]+px" frontend/src --include=*.vue --include=*.scss | grep -v design-tokens
grep -rn "box-shadow" frontend/src --include=*.vue --include=*.scss | grep -E "#000|rgba\(0, ?0, ?0"
```

## 15. 编码规范与交付自检

### 15.1 代码风格与结构

- 新组件一律 `<script setup>`，复杂逻辑抽 `composables/useXxx.js`；页面只做装配与事件编排。存量 `components/page/KeyValueTable.vue` 仍是 Options API，新代码不要模仿。
- `defineOptions({ name })` 必须与菜单名一致（KeepAlive 依赖）；新增页面别忘。
- 页面内分区注释（模板/状态/方法/样式）保持现有风格；不要新增装饰性分隔或长篇设计说明。
- 命名见名知意：`handleXxx`（事件）、`fetchXxx/loadXxx`（取数）、`buildXxx`（构造 payload）、`resolveXxx`（解析/换算）、`useXxx`（组合式）。
- 注释只解释非显而易见的意图与约束（如同一字段的两种形态、顺序依赖），不复述代码。
- ESLint 现状：规则配置内联在 `package.json` 的 `eslintConfig`（`@zclzone` + `@unocss` + `.eslint-global-variables.json`），但仓库**未提供**该 `.eslint-global-variables.json` 文件，`pnpm lint` 因缺少被继承的配置而无法直接作为交付门槛；不要为此新增 lint 规则、格式化器或替换 ESLint 版本，交付以 `pnpm build` 通过 + 人工规范核对为准。

### 15.2 依赖与构建红线

1. 禁止替换框架、UI 库、构建工具，禁止升级大版本（`vue`、`vite`、`naive-ui`、`monaco-editor` 尤其锁定）。
2. 禁止引入仓库原本没有的依赖、CLI、格式化器、lint 规则；确需引入先说明用途与替代方案。
3. 源码保持 `.js` / `.vue`，禁止新增 TypeScript / `tsconfig`。
4. 禁止新增第二个 axios 实例、第二个 UI 库、第二个状态库、第二个表格/编辑器库。
5. 禁止把 `stats.html`、`dist/`、`node_modules/`、`.env.local` 提交进 git。
6. 禁止在代码里写后端地址、密钥、真实账号；后端联调地址只允许出现在 `build/constant.js`（5.3）。
7. 禁止为“未来可能用到”的参数/字段/组件预留空壳；新增能力必须有当前调用方。

### 15.3 已失效口径与易误读表述

| 易误读 | 实际口径 |
|--------|----------|
| “`views/**/route.js` 会自动生成路由” | `import.meta.glob` 机制存在但仓库无 `route.js`，业务路由只来自后端菜单 |
| “`meta.title` 就是路由名” | 路由名是 `全路径#menu_id`；标题只用于展示 |
| “页面放对目录就会出现在菜单里” | 必须有菜单记录且 `component` 命中 `views{component}/index.vue` |
| “没有权限的页面会 403” | 菜单未下发时根本没有路由，表现为 404 |
| “`v-permission` 只是隐藏按钮” | 它按接口权限键移除元素；真正的拦截在后端 |
| “`can_delete` 缺失时可以自己算” | 缺失才回落归属比对；有值时必须以它为准 |
| “接口失败页面要再弹一次提示” | 拦截器已统一提示，页面重复提示会造成双弹 |
| “401 后调一次 logout 才干净” | 失效令牌下禁止再调 `/logout`，只做本地清理 |
| “Luckysheet 只是普通 npm 依赖” | 生产依赖 `dist/luckysheet` 目录与 `BASE_URL`，缺失即白屏 |
| “i18n 可以覆盖业务文案” | 业务页面写中文原文，i18n 只服务框架页 |
| “`performance/schedule`、`performance/machine` 代表压测有定时调度/机器管理” | 两者均为占位页，能力未实现 |

### 15.4 常见改动的同步点

| 改动 | 必须同步的位置 |
|------|----------------|
| 新增/改名接口 | `src/api/index.js` 声明与注释 → 调用方 → 接口权限键（`apiPermissionKey` / 角色授权）；路径变化后还要到「路由管理」点「刷新 API」并复核角色授权 |
| 新增页面 | `views/<模块>/<页面>/index.vue` → 菜单记录（`component`/`path`/`name`/`keepalive`）→ `defineOptions` 名称 → 必要的接口与权限键 |
| 新增步骤类型 | 前端 7 处：`stepTreeMap.js`（映射与 `STEP_TYPE_META`）→ `useStepTreeSerialization.js`（本地↔后端字段）→ `stepSourceJson.js`（合法类型/子节点规则）→ `stepIcons.js`（图标与着色类）→ `steps/index.vue`（按 `STEP_TYPE_META` 装配 `stepDefinitions` 及 `editorMap`）→ 新增控制器组件与面板 → `useStepTreeValidation.js`（必填校验）；服务端枚举与执行器需同批支持（跨端协同，单改前端会断链） |
| 修改提取/断言 | `utils/autotestExtractAssert.js`（来源枚举）→ `constants/autotestAssertionOperation.js`（比较符）→ 对应面板组件 → 压测侧 `utils/perfExtractAssert.js`（两套实现必须同批） |
| 修改环境/配置引用 | 步骤控制器与 `useOperatesListEditor` → `ExecConfigModal`（配置聚合与提交流）→ 任务 `TaskFormModal`（`cases_execute_config`）→ 环境配置弹窗（`config_mode` 下拉与密码加密） |
| 修改密码/加密 | `utils/crypto`（长度与公钥缓存）→ 登录页 → 环境配置弹窗（哨兵、免密开关） |
| 修改分页/查询契约 | `CrudTable` 的 `getData` 返回值 → 各页面 `queryItems` 字段 → 权限键与菜单 |
| 修改部署前缀 | `VITE_BASE_API` / `VITE_PUBLIC_PATH` → 部署侧转发规则 → Luckysheet 资源路径验证 |

### 15.5.3 滚动条

全站只允许一种滚动条规格，**对齐左侧菜单栏**（Naive 默认 `n-scrollbar`）：

| 项 | 值 |
|---|---|
| 宽度 | **5px**（横竖一致） |
| 圆角 | **5px**（胶囊） |
| 轨道 | 透明 |
| 空闲 | 滑块透明，不抢视线 |
| 悬停/滚动 | 滑块 **`rgba(0,0,0,.20)`（浅）/ `rgba(255,255,255,.20)`（深）** |
| 悬停滑块 | 渲染 **`var(--primary-color)`** 主题色；宽度不变，不加宽 |

两个落地点，改规格要同时改：

1. **Naive 内置滚动条**（表格、抽屉、侧栏、`n-scrollbar` 组件）：在 `settings/appearance.js` 的
   `buildThemeOverrides()` 里通过 `Scrollbar` 主题项设置 `width / height / borderRadius / color / colorHover`。
   **不能**用 CSS 覆盖——Naive 把 `--n-scrollbar-*` 写在容器的内联 `style` 上，选择器压不住（这点踩过坑）。
   所有 `n-drawer-content` 统一 `:native-scrollbar="false"`，让抽屉也走 Naive 的覆盖式滚动条，与菜单栏同源。
2. **原生滚动容器**（页面级 `.cus-scroll-y`、弹窗内容区、代码块、第三方表格等）：由 `global.scss` 的
   `*::-webkit-scrollbar` 一次性统一，取值来自 `design-tokens.scss` 的 `--kc-scrollbar-*`。
   **不要**再给单个组件补 `::-webkit-scrollbar`——历史上 8px / 5px / 2px 并存就是这么来的。

**显隐行为与菜单栏一致：空闲隐藏、悬停/滚动时出现。**

这一点**不能**只用 CSS 实现：Chrome 对「容器 `:hover` 驱动 `::-webkit-scrollbar-thumb`」的重绘不可靠（实测悬停时也不刷新），而菜单栏是 Naive 用 DOM 元素 + opacity 做的，天然能隐藏。
实现方式：`utils/common/scrollbarHint.js` 在 `main.js` 里注册一次事件委托，向上找最近的可滚动容器（校验 `overflow` 与 `scrollHeight/scrollWidth`，内容没超出就不标记），加/去 `kc-scroll-active` 类；CSS 只在该类存在时给滑块上色（宽度恒 5px，显隐不引起抖动）。滚动时额外保持 800ms 再收回，保证滚轮滚动时鼠标不在容器内也看得见。

**禁止**在组件里自写 `::-webkit-scrollbar` 宽度或颜色。

**除 `global.scss` 的 Firefox 兜底外，不要在任何地方再写 `scrollbar-width` / `scrollbar-color`**：Chrome 121+ 一旦出现这两个标准属性，就会忽略 `::-webkit-scrollbar`，退回原生滚动条（悬浮时明显比菜单栏宽）。Firefox 用 `@supports (-moz-appearance: none)`（Firefox 专属属性）单独兜底——
写成 `@supports not selector(::-webkit-scrollbar)` 会被 Chrome 判为"不支持"从而整块生效，滚动条又退回原生宽度。
Monaco 编辑器保留自带滚动条（内部布局依赖，强改会错位）。

**为什么不把所有 div 都换成 `n-scrollbar`：** 原生滚动容器（页面级滚动、弹窗内容、代码块、第三方表格）若全部包一层
`n-scrollbar`，需要额外的高度约束容器，并会改变滚动父级，影响 `sticky`、`scrollIntoView`、`NBackTop`、拖拽自动滚动与
Monaco/Luckysheet 的内部布局。Naive 自己管理的滚动区（侧栏、表格、抽屉）已经使用 `n-scrollbar`；其余容器用同一组
令牌 + 主题覆盖即可得到一致的视觉与显隐行为，风险最小。

### 15.5.2 硬编码色值的判定口径

`#RRGGBB` 出现在样式里不一定是问题，按下面四类判定，**只有第 4 类需要改**：

| 类别 | 例子 | 处理 |
|---|---|---|
| SVG 插画/图表资产 | `fill="#FFE27A"`、渐变停靠点 | 不动（资产自带配色） |
| 令牌定义本身 | `--autotest-tone-success: #18A058` | 不动（它就是定义处） |
| `var(--x, #hex)` 保底值 | `var(--n-border-color, #efeff5)` | 不动（保底写法） |
| **与令牌值重复的散落使用** | 深色底写死 `#101014`（等于 `--kc-surface-subtle`） | **改用令牌** |

2026-12-19 复核：全仓 268 个十六进制值中，SVG 资产 39、令牌定义 58、注释与 fallback 112、其余为白字/渐变/阴影色（装饰性或单点），"
"真正"与令牌重复"的只有 1 处（已改）。所以「137 处可令牌化」这个说法不成立，不要按数字去清。

### 15.5.1 内联 style 政策

内联 `style` 只允许两种情况：**运行期才能算出的值**（`:style` 绑定，如趋势柱高、进度宽度）与**一次性演示代码**。
静态间距/宽度/高度一律走工具类：

| 场景 | 用 | 不再写 |
|---|---|---|
| 代码/报文编辑器体 | `.kc-editor-body`、`.kc-editor-body--short/--tall` | `style="min-height: 400px; height: auto"` |
| 查询条定宽控件 | `.kc-query-w`（180px）、`.kc-query-w-sm`（140px） | `style="width: 180px"` |
| 弹窗宽度 | `.kc-modal--w-sm/md/lg/xl`（480/560/640/760） | `style="width: 560px; max-width: calc(100vw - 32px)"` |

治理记录：内联含 px 的写法 **95 → 0**（2026-12-19）。新增的收敛类：`.kc-modal--w-2xl`（1080）、`.kc-field-w-xs`（80）、`.kc-panel-h-sm/md/lg/tall`（120/160/200/700）、`.kc-empty-offset`、`.kc-empty-block`、`.kc-illustration-down`、`.kc-inline-actions`、`.kc-hint-inline`、`.kc-scroll-300`。新增页面不要再写内联 px。

### 15.6 `!important` 的允许范围

全仓约 44 处，按属性分布：`background(-color)` 6、`padding/margin` 系列 16、`width/height/min-height` 7、`z-index` 2、`transition/animation` 4、其余 9。**只允许出现在下面三类场景**，其余一律改为提高选择器特异性：

| 场景 | 说明 | 位置 |
|---|---|---|
| 覆盖 Naive 内部类 | 组件把样式写在 `.n-xxx` 内联 style 或更高层级的 `:deep()` 里，不 `!important` 压不下去 | `autotest-theme.scss` 的步骤编辑器基线、表格/下拉覆写 |
| 覆盖第三方网格（Luckysheet） | 它运行时写入行内 `style`，CSS 无法用特异性取胜 | `StepDataSourcePanel`、`PerfApiDatasetPanel` |
| 全局可访问性开关 | 灰色模式/减少动效需要压过所有局部 `transition` | `autotest-theme.scss`、`FloatingAssistant` |

新增 `!important` 必须在同一行或上一行写清「压的是谁」，否则按 §15.5 视为未完成。

**已治理**（2026-12-19）：85 处全部具备注释（规则级 37 处 + 文件级 10 个文件），覆盖三类场景——Naive 主题变量与内联宽高、Luckysheet 运行时行内样式、全局动效开关。

### 15.7 空状态与加载态（现状核查）

实测后**不需要统一改造**，避免无收益的批量替换：

- 空状态：`n-empty` 14 个页面在用，描述文案统一为「暂无…」；`n-empty` 之外的「暂无」文本仅 2 处，都是 `$message.warning` 的提示语，不是空状态；
- 加载态：表格走 `SkeletonDataTable`/`TableSkeleton`（8 处）、面板走 `n-spin`（12 处），两者分工清晰（表格用骨架、局部刷新用 spin），`LoadingEmptyWrapper` 仅骨架屏遗留的 1 处；
- 结论：新增页面按「表格→骨架屏、局部→n-spin、空数据→n-empty」执行即可，不回头整改存量。

### 15.6 全局异常兜底

`main.js` 注册了 `app.config.errorHandler`：组件渲染/生命周期抛错时记录完整堆栈并弹一次「页面渲染异常，请刷新重试」，避免整棵树被卸载后**无声白屏**；同时监听 `unhandledrejection` 记录未处理的 Promise 异常。排查白屏先看控制台 `[渲染异常]` 分组。

### 15.5 交付自检清单

**改动前**

1. 画出“页面 → `api/index.js` → 拦截器 → 后端接口 → 页面反馈”的链路；
2. 列出受影响的页面、接口、权限键、菜单、组件与 composable；
3. 判断是否触及公共契约（分页、响应结构、权限键、步骤字段、数据源矩阵、密码加密），涉及则确认双端同批；
4. 确认改动不新增依赖、不改构建链、不引入 TypeScript。

**改动中**

1. 接口只在 `api/index.js` 声明（公钥、下载两处已知例外），页面不拼 URL；
2. 错误提示交给拦截器，页面 `catch` 不重复弹窗；
3. 单行删除按 `can_delete` 显隐入口，批量删除走 `useBatchDeleteGuard` 过滤；
4. 弹窗/卡片遵守 26px / 16px 圆角与主题变量；
5. 新增页面 `defineOptions({ name })` 与菜单名一致；
6. 用例编辑器改动先确认数据源先后顺序与脏检测基准，不要破坏保存链路（12.5）。

**交付前**

1. `pnpm build` 通过，产物含 `dist/luckysheet`；
2. 直接刷新新页面、切页签、关闭再打开三种路径均正常且不重复请求；
3. 权限矩阵：受限角色看不到入口、直接输入 URL 落 404、按钮与接口一致；
4. 边界：空列表、空值、超长文本、分页越界、重复提交、接口失败、401 过期、下载失败；
5. 暗色模式、窄屏（≤666px）与长文案不溢出；
6. 清理无用 import、死代码、临时 `console.log`、调试用的本地地址；
7. **令牌/样式批量改动**：逐个打开被改动文件的弹窗、抽屉、下拉（不只主视图）确认圆角/间距/嵌套卡片正常；
   点一次名称类链接确认导航（含已达页签上限的场景）；再跑 §14.9 的三条清点命令；
7. 声明影响：改动文件、是否新增依赖、是否变更契约、是否需要菜单/权限配合、回滚方式。

---

> 本文档只描述 `frontend/` 自身的结构与约定；接口的字段、错误码、权限语义以其实际实现为准，文档与代码冲突时以代码为最终事实源，并在修正代码的同时回改本文。
