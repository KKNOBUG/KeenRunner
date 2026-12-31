---
title: Python帮助文档
category: toolbox
order: 1
summary: 讲解 Python 帮助文档页通过 iframe 加载后端静态文档的机制、文档内容构成与离线部署排障事项。
updatedAt: "2026-12-31"
keywords: [Python帮助文档, iframe, BACKEND_URL, StaticFiles, Sphinx, 离线文档, static目录, 静态资源白名单]
entryPath: /toolbox/pythonHelpDoc
relatedFiles:
  - frontend/src/views/toolbox/pythonHelpDoc/index.vue
  - frontend/build/constant.js
  - frontend/vite.config.js
  - backend/core/initializations/app_initialization.py
  - backend/core/middlewares/auth_middleware.py
  - backend/static/pythonHelpDoc/index.html
---

## 1. 这个页面能帮你做什么

![Python帮助文档内嵌文档首页实景](./images/python-help-page.png)

在左侧菜单进入「便捷工具」→「Python帮助文档」（路由 `/toolbox/pythonHelpDoc`）。页面本身没有编辑器，而是通过 iframe 直接嵌入后端自带的一套 **Python 3.12.13 官方中文文档**（Sphinx 构建的静态站点）。

- 写「Python 脚本」类步骤（见 [《逻辑控制与脚本类步骤》](../05-autotest/04-logic-and-script-steps.md)）、自定义工具函数或查标准库 API 时，不用切去外网就能查语法。
- 文档版本可以直接在首页确认：标题为 `3.12.13 Documentation`，语言为 `zh-CN`，搜索框提示「在 Python 3.12.13 文档 中搜索」。
- 它与后端 Python 大版本线一致，但内容描述的是标准 Python 发行版本身，与具体业务代码无关。

> **提示**：文档能查到 `os`、`subprocess`、`socket` 等模块，不代表平台「Python 脚本」步骤的沙箱允许导入。沙箱有模块白名单、代码长度等安全限制，脚本能不能跑以编辑器的校验和调试结果为准。

## 2. 3 分钟上手：四种高频查法

### 场景一：查某个标准库模块怎么用（如 `datetime`、`json`）

- **操作**：在首页点「库参考」，再按分类进入「日期和时间」等模块页；更快的方式是直接点首页底部的「全局模块索引」（`py-modindex.html`），按字母分组点模块名直达。
- **预期结果**：进入对应模块参考页，看到函数签名、参数说明和示例代码。页内链接都在 iframe 内跳转，不会顶掉 KeenRunner 外层页面。

### 场景二：查具体函数、类或异常的定义（如 `ValueError`、`json.dumps`）

- **操作**：在首页点「主索引」（`genindex.html`），按索引字母找到函数名或类名条目。
- **预期结果**：跳到该函数或类的精确定义段落。如果想查 `with`、`lambda` 这类语法写法，回首页点「语言参考」；概念名词看不懂时查「术语对照表」（`glossary.html`）。

### 场景三：用关键字搜索（中英文都可以）

- **操作**：在首页顶部搜索框或「搜索页」（`search.html`）输入英文 API 名（如 `json.loads`、`context manager`）或中文术语（如「装饰器」「生成器」）后提交。
- **预期结果**：首次搜索时浏览器加载本地索引 `searchindex.js`（较大时约等 1～2 秒，之后走缓存更快），按相关度列出标题、链接和命中摘要。精确函数名比长句描述更容易命中。

### 场景四：长时间对照编码，摆脱小窗口

- **操作**：在文档章节链接上右键选择「在新标签页中打开链接」；或直接在浏览器新标签访问完整地址，例如 `http://<后端地址与端口>/static/pythonHelpDoc/library/json.html`。
- **预期结果**：脱离 800px 高的 iframe 独立阅读，不再受双层滚动条困扰，页内相对链接照常可用。建议浏览器左右分屏：左边放脚本编辑器，右边放文档页签。

首页主要入口速查（以下入口文字与原文一致）：

| 首页入口文字 | 链接目标 | 适合查什么 |
| --- | --- | --- |
| Python 3.12 有什么新变化？ | `whatsnew/3.12.html` | 3.12 新特性及历版本变化入口 |
| 教程 | `tutorial/index.html` | 入门语法与特性 |
| 库参考 | `library/index.html` | 标准库与内置对象，写脚本最常用 |
| 语言参考 | `reference/index.html` | 语法规则与语言元素 |
| Python 安装与使用 | `using/index.html` | 各操作系统安装与命令行用法 |
| Python 指南 | `howto/index.html` | 特定主题的 HOWTO 专题指南 |
| 安装 Python 模块 | `installing/index.html` | pip、PyPI 第三方模块安装概念 |
| 发布 Python 模块 | `distributing/index.html` | 打包发布模块 |
| 扩展与嵌入 | `extending/index.html` | 面向 C/C++ 的扩展与嵌入 |
| Python 的 C API | `c-api/index.html` | C API 参考 |
| 常见问题 | `faq/index.html` | 常见疑问解答 |
| 弃用的功能 | `deprecations/index.html` | 已弃用功能与移除计划 |

辅助入口还包括以下索引与说明页面。
- 「全局模块索引」（`py-modindex.html`）和「主索引」（`genindex.html`）。
- 「术语对照表」（`glossary.html`）与「完整目录」（`contents.html`）。
- 「搜索页」（`search.html`），以及按字母拆分的 `genindex-A.html`～`genindex-Z.html` 索引页。
- 另有 `about.html`、`copyright.html` 等说明页。

### 进到模块页后怎么读

标准库模块页一般按「模块概览 → 函数列表 → 类与异常 → 常量」排列：函数条目先给签名（括号内是参数与默认值，`[ ]` 包着的参数可省略），下方再列参数类型、返回值与示例。左侧/顶部目录树在窄窗口下可能折叠到页面上方，往下滚动即可找到分类链接；正文里的 `>>> ...` 代码块就是可以直接敲进脚本步骤验证的交互示例。

## 3. 日常查阅的几个小提醒

- **纯离线可用**：正文、图片、CSS 和本地搜索索引 `searchindex.js` 都在后端本地目录中。搜索分词与匹配在浏览器本地完成，不把搜索词发给后端，也不依赖外网。
- **唯一外网请求**：Sphinx 外链统计脚本不影响断网下的正文使用。
  - 脚本 `https://analytics.python.org/js/script.outbound-links.js` 用 `defer` 异步加载。
  - 脚本只统计去 Python 官网的外链点击；完全断网时连接失败并在控制台留一条报错。
  - **不影响正文渲染、目录跳转、代码高亮和本地搜索**；零外联可由网关拦截该域名，或部署时评估去掉该 script 标签（仅改静态文件）。
  - 目录下还带有 `_sources/`（文档源文件）、`_images/`（插图）和 `_static/`（样式与脚本）。
- **代码高亮跟随系统深浅色**：样式表按 `prefers-color-scheme: dark` 加载了 `pygments_dark.css`，跟随操作系统/浏览器的明暗设置，不一定跟随平台右上角的主题开关。
- **切页签不记住阅读位置**：该菜单初始 `keepalive=False`。切去别的菜单再回来，iframe 会重新加载回首页。想保留进度就用新浏览器标签打开具体章节。
- **平台顶部搜索搜不到内部章节**：iframe 内容隔离，平台菜单搜索只能找到「Python帮助文档」这个菜单本身。
- **第三方库查不到、正则引擎不同**：这里只有标准库与语言本身的文档，不含 `pandas`、`requests` 等 PyPI 第三方包的 API 手册。若用 [《Regex解析》](./07-regex-tester.md) 验证正则，注意它用的是 JavaScript 正则引擎，与 Python `re` 部分语法不同。

## 4. 它是怎么加载的（排查问题时再看）

### 4.1 前端 iframe 地址与开发代理

页面只有一个 `<iframe>`（`width="100%"`、`height="800px"`、`frameborder="0"`），`src` 固定拼成：

`BACKEND_URL + "/static/pythonHelpDoc/index.html"`

- `BACKEND_URL` 来自 `frontend/build/constant.js`，仓库当前值是 `http://172.20.10.3:8519`（开发机网卡地址）。拼出来的是带协议、IP 和端口的绝对 URL，例如 `http://172.20.10.3:8519/static/pythonHelpDoc/index.html`。
- 它不走平台统一的 HTTP 请求封装：不拼 `VITE_BASE_API`、不经过响应拦截器、也不携带 Bearer Token。
- 要改文档加载地址，只能改 `BACKEND_URL` 并**重新构建、发布前端**。只改环境变量里的 `VITE_BASE_API` 不会影响 iframe 地址。

开发环境下，开启 `VITE_USE_PROXY` 后，Vite 会合并两组代理：常规接口代理（`/api`，即 `VITE_BASE_API`，转发时去掉该前缀）和额外路径代理（`/KeenRunner`、`/static`，见 `EXTRA_DEV_PROXY`）。

iframe 绝对地址直连 `BACKEND_URL` 后端源，跨源嵌入不受 CORS 读取限制。
- `PROXY_CONFIG` 的 `/api` 用 `rewrite` 去开头 `/api`；`EXTRA_DEV_PROXY` 不改写路径。
- `EXTRA_DEV_PROXY` 的 `/KeenRunner` 和 `/static` 原样把 `/static/...` 交给后端。
- `/static` 代理只对相对路径页生效，如 [Swagger](../04-interface/01-api-docs.md)；本页不先走它。
- 后端未设 `X-Frame-Options`、CSP `frame-ancestors` 拦截头（本页本身不读 DOM），跨 IP/端口可嵌入。

### 4.2 后端挂载与免登录白名单

- 后端启动时把 `/static` 挂载到 `PROJECT_CONFIG.STATIC_DIR`（默认是后端部署目录下的 `static` 目录），所以文档文件实际位于 `static/pythonHelpDoc/index.html`。
- 鉴权中间件公开白名单包含 `* /static/*`，且 StaticFiles 是独立挂载的子应用，不走业务接口权限校验，因此 iframe 不带 Token 也返回 200。
- 反过来说，只要网络能访问后端 `/static/`，未登录用户也能直接拉取里面的文件（包括默认头像等公共资源）。

> **注意**：`/static/*` 路径完全免登录。切勿把内部密钥、真实账号文件或非公开资料放进后端 `static/` 目录。

## 5. 页面打不开或显示异常：按这个顺序查

先在浏览器新标签直接打开 `BACKEND_URL/static/pythonHelpDoc/index.html`，再对照下表处理：

| 现象 | 排查与处理 |
| --- | --- |
| 一直加载或拒绝连接 | 检查 `BACKEND_URL` 的 IP/端口从当前网络是否可达；修改后须重新构建前端 |
| 控制台报 Mixed Content | 前端用 HTTPS 而 `BACKEND_URL` 是 HTTP 会被浏览器拦截，改为 HTTPS 后端地址 |
| 返回 404 Not Found | 确认后端 `static/pythonHelpDoc/index.html` 已部署，且静态根目录未被配置改到别处 |
| HTML 出来了但样式、图片裂开 | 检查 `_static`、`_images` 是否拷全，代理是否改写路径 |
| 搜索页一直加载索引或无结果 | 确认 `searchindex.js` 存在、未被网关拦截或超时截断，刷新 iframe 重拉索引 |

排查小技巧：用 Network 面板区分 `BACKEND_URL` 配置错误与静态文件缺失。
- 按 F12 打开开发者工具，在 Network（网络）面板筛选 `pythonHelpDoc` 或 `static`。
- 看请求 URL 的主机、端口和状态码，分清是 `BACKEND_URL` 指错机器还是后端静态文件没拷全。
- 首页能开、点章节才 404，多半是手改 URL 漏了 `/static/pythonHelpDoc/` 前缀、文件名大小写不对，或精简包漏拷子目录 HTML。

运维部署后可用未登录请求快速自检：

1. 目录检查：`static/pythonHelpDoc/` 下存在 `index.html`、`searchindex.js`、`py-modindex.html`、`search.html`。
2. 子目录检查：`_static`（含 `searchtools.js`、主题与代码高亮 CSS）和 `_images` 完整上传，不要只拷 `*.html`。
3. 路由检查：执行 `curl -I "http://<后端地址>/static/pythonHelpDoc/index.html"`，未登录应返回 HTTP 200（不是 401 或 404）。
4. 手工改 URL 时注意保留 `/static/pythonHelpDoc/` 前缀，并区分文件名大小写，否则会返回 404。
