---
title: Swagger 与 ReDoc 接口文档
category: interface
order: 1
summary: 说明接口管理菜单入口、Swagger 与 ReDoc 内嵌地址和直连代理关系，以及鉴权调试方法和常见加载问题。
updatedAt: "2026-12-31"
keywords: [Swagger, ReDoc, 接口文档, OpenAPI, Try it out, BearerAuth, iframe, 接口调试]
entryPath: /interface/swagger
relatedFiles:
  - frontend/src/views/interface/swagger/index.vue
  - frontend/src/views/interface/redoc/index.vue
  - backend/core/initializations/app_initialization.py
  - backend/static/swagger-ui/swagger-ui-enhancer.js
  - backend/core/middlewares/auth_middleware.py
---

## 1. 菜单入口与两个文档的区别

左侧一级目录「接口管理」（路径 `/interface`，默认重定向到 `/interface/swagger`）下有两个子菜单：

| 菜单名称 | 站内路由 | 页面组件名称 | 内嵌文档地址 |
| --- | --- | --- | --- |
| Swagger文档 | `/interface/swagger` | `Swagger文档` | `<后端源>/KeenRunner/docs` |
| ReDoc文档 | `/interface/redoc` | `ReDoc文档` | `<后端源>/KeenRunner/redoc` |

这两个菜单在初始配置里 `keepalive` 都是 `false`，每次切走再切回来都会重新加载 iframe。

菜单能否出现在侧边栏、当前账号能否直接访问路由，取决于角色菜单授权（见[菜单与路由管理](../02-system/03-menu-and-router.md)）。未授权路径会落入前端兜底 404 页（见[错误页面（401/403/404/500）](../11-other-menus/02-error-pages.md)）。

两个文档读的是同一份接口定义，但用途不同：

- **Swagger文档**：交互式接口调试页。能展开接口、填参数、点 `Try it out` 直接向 FastAPI 发请求，适合联调和验证入参出参。
- **ReDoc文档**：三栏只读说明页。适合检索接口、看模型字段和示例，**没有 `Try it out` 在线执行按钮**，也没有 Swagger 右侧那组增强浮动按钮。

![ReDoc 文档页面效果](./images/redoc-page.png)

## 2. iframe 加载地址与后端文档配置

### 2.1 为什么 iframe 直连后端而不走前端代理

两个页面主体都只是一个宽 100%、高 `calc(100vh - 120px)`、无边框的 `<iframe>`。iframe 的 `src` 由后端源地址拼接而成：

1. 优先取前端环境变量 `VITE_BACKEND_ORIGIN`（去首尾空格、去掉末尾 `/`）；为空时再取构建常量 `BACKEND_URL`。
2. 在得到的后端源后面拼 `/KeenRunner/docs`（Swagger）或 `/KeenRunner/redoc`（ReDoc）。
3. 如果两个配置都为空，就用相对当前前端源的 `/KeenRunner/docs` 或 `/KeenRunner/redoc`。

必须直连后端源，是因为 Swagger 的 `Try it out` 用的是文档里写的相对接口路径。若 iframe 从 `localhost:5173` 这类前端开发服务器加载，调试请求会发到 5173 而不是 FastAPI 端口，结果全是 404。让 iframe 与 FastAPI 同源，请求才会落到后端端口。

这里要分清两套请求通道：

- **iframe 通道**：前端开发服务器的 `EXTRA_DEV_PROXY` 虽有 `/KeenRunner` 和 `/static` 转发（`VITE_USE_PROXY` 开启时生效），但文档页主动拼了后端源直连后端，不走这层代理。
- **业务请求通道**：页面里的业务请求走统一 Axios，`baseURL` 取 `VITE_BASE_API`（开发环境通常为 `/api`，代理转发时会去掉此前缀）。因此会出现「业务页正常、文档 iframe 空白」。

`VITE_BACKEND_ORIGIN` 和 `BACKEND_URL` 都在**前端构建时**确定（`BACKEND_URL` 写在前端 `build/constant.js` 常量里）。部署后若 iframe 空白，先确认用户浏览器能否直接访问对应后端的 IP/域名和端口。只改服务器运行时的环境变量而不重新构建前端，改不了这个地址。

### 2.2 后端文档地址与白名单放行

后端禁用了 FastAPI 默认的 `docs_url`，文档相关地址如下：

| 资源 | 默认路径（后端配置项） | 说明 |
| --- | --- | --- |
| OpenAPI JSON | `/KeenRunner/openapi_url`（`APP_OPENAPI_URL`） | 不是默认 `/openapi.json`；规范版本 `3.0.2` |
| Swagger HTML | `/KeenRunner/docs`（`APP_DOCS_URL`） | 自定义路由生成，页面底部额外注入增强工具栏脚本 |
| ReDoc HTML | `/KeenRunner/redoc`（`APP_REDOC_URL`） | FastAPI 内置 ReDoc 页面配置生成 |
| Swagger 静态文件 | `/static/swagger-ui/` 下的 JS、CSS 和图标 | 本地静态资源，带版本参数 |
| ReDoc 主脚本 | `/static/redoc/bundles/redoc.standalone.js` | 已替换为后端本地文件，不依赖外网 CDN 加载主脚本 |

认证中间件的公开白名单放行了 `GET` 方法的上述三个文档/OpenAPI 地址，以及 `* /static/*`。因此浏览器拉取文档 HTML、接口 JSON、JS 和 CSS 都不需要带 `Authorization` 请求头。

直接把 `http(s)://<后端地址>/KeenRunner/docs` 或 `/KeenRunner/redoc` 复制到新标签页也能打开文档界面。但在文档里调用受保护业务接口时，依然需要有效令牌和对应接口权限。

## 3. 使用 Swagger 调试接口

![Swagger 文档页面效果](./images/swagger-page.png)

### 3.1 先给 Swagger 配置访问令牌

前端页面的请求拦截器只给平台自己的 Axios 请求自动加令牌，**不会替 iframe 里的 Swagger 加请求头**。刚打开文档直接 `Try it out` 调受保护接口，通常会收到 HTTP 401。正确步骤如下：

1. 先正常登录 KeenRunner 前端（登录规则见[登录与账号会话](../01-quick-start/01-login-and-session.md)）。
2. 按 `F12` 打开开发者工具，进入 Application（应用）→ Local Storage，找到全大写键名 **`ACCESS_TOKEN`**。
3. 它的值是形如 `{"value":"eyJ...","time":...,"expire":null}` 的 JSON。只复制 **`value` 字段里那串令牌**，不要带外层花括号和引号。
4. 回到 Swagger 页面，点击顶部的 **`Authorize`** 按钮，找到 **`BearerAuth`**（`http` 类型、`bearer` 方案，JWT 格式）。
5. 粘贴纯令牌字符串，**不要自己加 `Bearer ` 前缀**。Swagger 会自动拼 `Authorization: Bearer <令牌>`；手工加前缀会变成 `Bearer Bearer ...` 导致失败。
6. 点击弹窗里的 `Authorize`，再点 `Close`。之后受保护接口的 `Try it out` 会自动带上令牌。公开接口（如登录、公钥、密码密文生成）不需要令牌。

> **注意** Swagger 的 `Authorize` 只存在当前 iframe 内存里。这两个菜单 `keepalive` 为 `false`，切走再切回、刷新页面或重开标签都会重载 iframe，令牌随之丢失，需重新 `Authorize`。令牌默认 60 分钟到期后同样要重填。

### 3.2 在线调试一个接口的步骤

1. 在分类标签里找到目标接口并点开。文档里的路径是 FastAPI 原始路径（如 `/user/...`），没有统一 `/api` 前缀，不要手工在调试地址里加 `/api`。
2. 查看参数：Query 参数填在 Parameters 区，Body 参数改 Request body 的 JSON 框。必填项带 `*` 标记，点 `Schema` 可对照类型和约束。
3. 点击 `Try it out` 激活输入，改好参数后点蓝色 `Execute` 执行。
4. 在 `Responses` 区看 `Curl`、Request URL、状态码和响应体。业务成功不能只看 HTTP 200，还要看响应体 `code` 为 `"000000"` 且 `status` 为 `"success"`。参数校验失败、唯一性冲突、密码错误常返回 HTTP 200 配非 `000000` 业务码。
5. 业务码 `400403` 与 HTTP 401 分别对应权限和令牌问题。
   - 业务码 `400403`（HTTP 200）：缺接口权限，按[角色管理](../02-system/02-role-management.md)授权。
   - HTTP 401 且 `WWW-Authenticate` 含 `invalid_token` 或 `expired`：说明令牌过期。
   - 令牌过期按 3.1 重填最新令牌（Swagger 无自动续签）。

### 3.3 Swagger 右侧增强浮动按钮

Swagger 页面右侧中部（约页面高度 45% 处）注入了一组固定浮动按钮，方便管理长列表：

| 按钮名称 | 点击效果 |
| --- | --- |
| `展开分类` | 展开所有还没展开的接口分类；已展开的单接口详情保持原状 |
| `折叠分类` | 先收起所有已展开的单接口详情，再收起所有接口分类 |
| `向上滚动`／`向下滚动` | 每次瞬时滚动 600 像素，到页首或页尾自动停住 |
| `跳到顶部`／`跳到底部` | 直接跳到文档最顶端或最底端 |
| 顶部把手按钮（`▶︎` 或 `◀︎`） | 收起功能按钮组只留把手，或重新展开，避免遮挡右侧内容 |

## 4. 可照做的调试示例

### 4.1 方式一（推荐）：复用前端已登录的令牌查个人信息

**场景目标**：在 Swagger 里调通一个受保护的只读接口，确认鉴权和返回结构正常。

1. 先在前端正常登录 `demo_tester`。
2. 从开发者工具 Local Storage 的 `ACCESS_TOKEN` 中取出 `value` 字段的纯令牌，粘贴进 Swagger `Authorize` 的 `BearerAuth` 并确认。
3. 展开 `POST /user/get_userinfo`（个人中心同用此接口，见[个人中心与界面通用操作](../01-quick-start/03-profile-and-layout.md)）。点 `Try it out` 再点 `Execute`，无需请求体。
4. 预期 HTTP 状态为 200，`Response body` 的 `code` 为 `"000000"`、`message` 为 `"查询成功"`。`data` 包含完整用户字段（此处只节选部分示意）：

```json
{
  "code": "000000",
  "status": "success",
  "message": "查询成功",
  "data": {
    "user_id": 12,
    "username": "demo_tester",
    "alias": "演示测试员",
    "is_superuser": false,
    "is_admin": false
  },
  "total": null
}
```

### 4.2 方式二：在 Swagger 内生成密文并登录拿令牌

后端登录强制要求 344 字符的 RSA 密文，不能在 Swagger 里直接填明文密码。可以先用公开加密接口生成密文：

1. 找到公开接口 `POST /user/encrypt_password_query`（在白名单内，无需令牌）。点 `Try it out`，Body 填入演示密码并执行。明文限制 1～245 字符，且 UTF-8 编码后不能超过 245 字节：

```json
{
  "password": "DemoPass2026"
}
```

2. 在返回结果的 `data.password` 中复制生成的 344 字符 Base64 密文。
3. 展开 `POST /user/login` 并点 `Try it out`，填入账号和刚生成的密文后执行：

```json
{
  "username": "demo_tester",
  "password": "在此粘贴上一步返回的344字符密文"
}
```

4. 预期返回「登录成功」，从 `data.access_token` 复制纯访问令牌，填入 `Authorize` 后即可继续调其他受保护接口。注意：这个接口走的是网页之外的登录动作，同样会计入失败次数与锁号规则，别把演示密码改错反复试。

## 5. 常见问题排查

| 问题现象 | 排查与处理 |
| --- | --- |
| iframe 空白、提示连接被拒绝 | 确认浏览器能访问 `VITE_BACKEND_ORIGIN` 或 `BACKEND_URL` 的后端地址与端口（如内网 IP 在外网不可达） |
| 文档能开但样式乱、接口列表空白 | 检查反向代理是否拦了 `/static`，导致 Swagger 或 ReDoc 本地脚本加载失败 |
| 调试请求发到前端端口或 `/api` 下报 404 | 确认 iframe 走 `<后端源>/KeenRunner/docs` 直连；不要在原始路径后手工拼 `/api` |
| 改密、退出或被重置密码后 Swagger 报 401 | 这些操作会递增 `token_version` 使旧令牌失效，重新登录前端取 `ACCESS_TOKEN` 授权 |

如果部署架构要求业务请求经反向代理前缀（如 `/api`）转发，需要运维确认该代理对文档里原始路径的转发规则配置正确。

平时只想查字段说明、不需要发请求时，用「ReDoc文档」更方便：左栏按标签或关键词过滤接口，中栏看方法和参数，右栏看请求体与响应模型。
