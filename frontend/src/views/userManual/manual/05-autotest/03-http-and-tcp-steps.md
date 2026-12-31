---
title: HTTP 与 TCP 请求步骤
category: autotest
order: 3
summary: 详解 HTTP 请求体类型、配置引用与超时规则，以及 TCP 长度前缀/结束符成帧、只发不收和报文示例。
updatedAt: "2026-12-31"
keywords: [HTTP请求, TCP请求, request_config_mode, 请求体类型, 长度前缀, 结束符, Hex String, 提取断言]
entryPath: /autotest/steps
relatedFiles:
  - frontend/src/views/api_automation/http_controller/index.vue
  - frontend/src/views/api_automation/tcp_controller/index.vue
  - backend/applications/autotest/schemas/autotest_step_schema.py
  - backend/applications/autotest/services/autotest_runtime/protocol_http.py
  - backend/applications/autotest/services/autotest_runtime/protocol_tcp.py
  - backend/common/request/tcp_async_utils.py
  - frontend/src/components/common/KeyValueEditor.vue
  - frontend/src/components/autotest/StepExtractPanel.vue
  - frontend/src/components/autotest/StepAssertPanel.vue
  - frontend/src/composables/step-editor/useDictCardSort.js
---

## 1. 共同前提：环境配置引用与执行环境

HTTP 和 TCP 步骤都不在面板上直接填目标 IP 和端口。目标主机由「所属应用 + 配置名称 + 运行时选定的环境」共同决定。

`request_config_mode` 可以理解为一个**逻辑配置的名字标签**：步骤只记这个标签，不记写死的主机地址。换测试环境时，改环境绑定即可让同一批步骤打到不同机器。

1. 先在[《环境管理》](../03-program/02-environment-management.md)里维护 APP 配置，填好 `config_host` 和 `config_port`。
2. 在面板选「所属应用」和「配置名称」。下拉显示 `config_name`，存的是 `request_config_mode`（`config_mode`）。
3. 整树或列表执行时，在「脚本执行配置」弹窗选全局环境或行级环境。

提交给后端的 `steps_execute_config` 按步骤键映射到下面这样的引用对象：

```json
{ "env_id": 1, "config_type": "app", "config_mode": "login_api" }
```

这里 `env_id` 是环境绑定 ID，`config_type` 对 HTTP/TCP 是 `app`，`config_mode` 对应步骤保存的逻辑配置标识。

注意下面几条边界：

- 切换「所属应用」会立即清空 `request_config_mode`，必须重新选配置。
- 环境 `config_header`（公共请求头）**不会自动合并**进请求。公共请求头要写在步骤「请求头」里，或用变量统一管理。
- 配置引用完整规则见[《环境配置引用（config_mode）》](./07-env-config-reference.md)。

HTTP 和 TCP 组包顺序一致：**先用数据源替换报文（JSON 走 JSONPath，XML 走 XPath），再解析 `${...}`**。

所以数据源单元格里也能写 `${变量}`，它会在第二步求值。挂载细节见本章第 4 节。

## 2. HTTP 请求步骤

![HTTP 请求步骤面板实景（请求方式/地址、配置名称引用与带行首拖拽手柄的请求头/变量/提取/断言页签）](./images/http-step-panel.png)

HTTP 请求步骤适合调 REST 接口、上传表单或发送 XML 报文。常规用法是选好应用和配置名称，填相对路径、请求体和断言，然后点面板内的「调试」看返回。

### 2.1 面板区域

面板从上到下分三部分：

- **顶部数据源面板**：公共族隐藏。可绑定或解绑步骤数据源，维护数据矩阵和场景。
- **「Request」卡片**（标题可折叠）：
  1. 第一行选请求方式、填请求地址，右侧有单步「调试」。
  2. 第二行填步骤名称、选所属应用和配置名称；下面填步骤描述。
  3. 下方五个页签：`请求头`、`请求体`（7 种 radio）、`变量`、`提取`、`断言`。页签角标显示配置条数（空配置显示 `0`，超过 99 显示 `99+`）。
- **下方 `Response` 结果卡片**：调试后显示 `请求信息`、`响应信息`、`数据提取`、`断言结果`、`执行日志` 5 个页签，**5 个页签都带数字角标**（样式与 Request 页签一致，超过 99 显示 `99+`）。HTTP 的 `请求信息` 角标为段落数 `4`、`响应信息` 为 `3`；`数据提取`/`断言结果`/`执行日志` 角标分别等于 `extract_results`、`validator_results`、`logs` 列表条数（无结果显示 `0`）。TCP 的 `Response` 也是这 5 个带角标页签，只是详情段落更少（`请求信息` 角标 `2`、`响应信息` 角标 `1`）。

其中「变量」对应 `defined_variables`，「提取」对应 `extract_variables`，「断言」对应 `assert_validators`。

面板内调整配置先后顺序有两种方式（与左侧步骤树拖拽互不干扰）：

- **键值行**：「请求头」、请求体的 `params`/`form-data`/`x-www-form-urlencoded` 以及「变量」页签，每行最左侧都有拖拽手柄图标。按住手柄上下拖动即可换序，输入框文字选择与编辑不受影响；整体只读或行被锁定时手柄置灰不可拖。
- **「提取」「断言」卡片**：卡片上没有手柄图标，直接按住卡片标题栏或卡片里的非输入区域拖动即可整卡换位。单击标题文字仍是折叠/展开（鼠标移动约 5px 以上才进入拖拽），每张卡原有的展开/折叠状态在换序后会保留在它自己身上。
- **卡片顺序就是执行顺序**：提取按卡片从上到下依次执行，同一变量名被多条规则提取成功时**后写覆盖先写**，拖动同名规则的先后会直接改变最终变量值；断言也按卡片顺序逐项检查，某一项失败只记失败，不会中断后面的断言项。
- 卡片内的输入框、下拉选择、单选/开关以及复制/删除按钮区域不会触发卡片拖动；点击按钮和修改参数照常生效。

TCP 步骤的「变量」键值行与「提取」「断言」卡片复用同一套面板，拖拽手柄和整卡拖动的操作方式与此一致。

### 2.2 请求方法与 URL 拼接规则

`request_method` 后端枚举有 9 个：`GET`、`HEAD`、`POST`、`PUT`、`PATCH`、`DELETE`、`OPTIONS`、`CONNECT`、`TRACE`。

但面板下拉只列出 **4 个**：`GET`、`POST`、`PUT`、`DELETE`。存量步骤若是 `PATCH` 等值，下拉可能按原值显示；也可在源数据 JSON 里直接写合法枚举值。

`request_url` 最长 2048 字符，分两种情况处理：

| 填写形式 | 执行行为 | 关键约束 |
|---|---|---|
| 以 `http://` 或 `https://` 开头（不区分大小写） | 直接请求该绝对地址，不再拼环境主机 | 前端保存仍要求选应用和配置名称；配置未命中有效快照时也能直接请求 |
| 其他内容，如 `/api/v1/users`、`api/v1/users` | 必须命中 APP 执行配置，由 `config_host`、`config_port` 和路径拼出完整 URL | `config_host` 没带协议时默认补 `http://`，要用 HTTPS 必须写成 `https://...` |

相对地址的拼接细节：

- 环境主机末尾的 `/` 或多余的尾部 `:` 会被去掉，路径开头的 `/` 会被去掉。
- `config_port` 留空则不拼 `:端口`；路径为空时得到带末尾 `/` 的根地址。
- 例如环境 `config_host` 为 `https://api-demo.example.com`、端口 `8443`，步骤路径 `/api/users`，最终请求地址：

  `https://api-demo.example.com:8443/api/users`

### 2.3 七种请求体类型（`request_args_type`）

| 面板选项 / 存储值 | 写入字段 | 发送方式与说明 |
|---|---|---|
| `none`（默认） | 无 body | 不发请求体，但残留的 `request_params` 仍会作为查询参数发出 |
| `params` | `request_params`（`{key,value,desc}`） | 不产生 body，只把列表作为 URL 查询参数发送 |
| `form-data` | `request_form_data`（行含 `type: text/file`） | 文本字段走表单 `data`，后端另有 `files` 通道，但编辑器链路有下方限制 |
| `x-www-form-urlencoded` | `request_form_urlencoded` | 转成字典后作为表单 `data` 发送 |
| `json` | `request_body`（dict/list） | 通过 `json=` 发送，自动带 JSON Content-Type；保存前前端校验 JSON 语法 |
| `xml` | `request_text` | 通过 `content=` 发送；无 `Content-Type` 时自动补 `application/xml; charset=utf-8`，占位符值按 XML 规则转义 |
| `raw` | `request_text` | 原样文本走 `data=`；自定义 MIME 类型需在请求头里自己写 `Content-Type` |

使用请求体时注意这些实际表现：

- **残留参数会一起发出**：切到 `json` 等类型只是隐藏 `params` 编辑区，`request_params` 仍会保存并发送。不用时先回 `params` 页签删干净。
- **重复 key 后者覆盖前者**：键值列表转字典时跳过空白 key；同名多值请合并写一项，或改用 JSON/Raw。
- **请求头编码**：中文等非 ASCII 值发送前做 UTF-8 百分号编码，常见保留字符和 `%` 不重复编码；空 key 剔除。

> **注意**
> `form-data` 选的本地文件不会作为 multipart 文件发出。
>
> - 面板虽能把行切成 File 并选浏览器文件，但只输出 `request_form_data`。
> - 序列化没有输出 `request_form_file`，普通文件字段请选 `text`。
> - 业务文件上传改用[《文件传输步骤（SFTP）》](./05-file-transfer-step.md)。

HTTP 的超时和网络行为是全局固定的，步骤面板和 schema 都没有这些开关。即使通过源 JSON 塞入多余字段，也会因 `extra="ignore"` 被忽略：

- **超时**：总超时固定 30 秒，建连超时固定 15 秒，不能单步调整。
- **代理与证书**：忽略系统代理和 `HTTP_PROXY`/`HTTPS_PROXY`（`trust_env=False`）；默认校验证书，自签名证书会报错。
- **重定向**：httpx 默认不自动跟随 3xx 重定向。
- **状态码不直接判失败**：HTTP 4xx/5xx 本身不会让步骤失败；成败看请求是否发出收到响应，以及提取、断言是否通过。

状态码只在结果详情里展示，不是提取/断言的 `source` 选项。要校验业务结果，请断言响应体业务码或字段。

### 2.4 变量、提取与断言怎么配

「变量」页签（`defined_variables`）放只对本请求生效的临时值，下一步执行时局部池会重新装配。

普通 `${...}` 占位符查找时局部变量优先；进入提取/断言管线后，会话变量查找表会覆盖同名局部变量。

#### 提取（`extract_variables`）

提取就是「从响应或请求里取一个值，存成后面步骤能用的变量名」：

- `name`：提取后写进会话变量池的变量名，必填，最长 256 字符。
- `source`：从哪里取，必填，最长 128 字符。
- `scope`：`ALL`（全部提取）或 `SOME`（部分提取）。
- `expr`：提取表达式，最长 4096 字符。`SOME` 必填；`ALL` 通常可空。
- `index`：可选整数，含义随来源变化。

JSON/XML/Text 三类来源最容易踩 `index` 的坑：

| 来源类型 | `expr` 写法 | `index` 省略时 | 填 `index` 时 |
|---|---|---|---|
| JSON | JSONPath，必须以 `$` 开头，如 `$.data.list[0].id` | 单命中返回该值本身，多命中返回列表 | 当结果是列表时按下标取元素，越界报 `数组越界` |
| XML | XPath 查询 | **默认取最后一个匹配值** | 按列表下标取元素 |
| Text（正则） | 正则表达式，跨行匹配（`re.S`），只找**第一个匹配** | 取 `group(0)` 整段匹配 | 填**正则分组编号**：`0` 仍是整段，`1` 是第 1 捕获组，`-1` 是最后一个分组 |

Headers、Cookie、Form-Data 来源按字典走 JSONPath，例如 `$.Authorization`、`$.Content-Type`，并忽略 `index`。

HTTP/TCP 提取页下拉提供请求/响应两侧的 Json、Text、Xml、Headers、Cookie，以及 `Request Form-Data`。

后端匹配 `source` 不区分大小写，也兼容 `变量池`（或 `session_variables`）和 DB/Redis 的 `variable_name`。但「变量池」下拉只在独立提取步骤和断言中出现。

完整提取来源与规则见[《数据源、变量提取与断言》](./06-datasource-and-extract-assert.md)。

注意：「变量池」来源即使设 `scope=ALL` 也要求 `expr` 非空。

#### 断言（`assert_validators`）

断言就是「取一个实际值，用指定比较符和期待值比对」：

| 字段 | 约束与说明 |
|---|---|
| `name` | 断言名称，必填，最长 256 字符 |
| `source` | 来源，必填，最长 128 字符；比提取页多一个面板选项 `变量池` |
| `expr` | 取值表达式，必填，最长 4096 字符；`变量池` 来源直接对变量池字典写 JSONPath，如 `$.token` |
| `operation` | 比较方式，必填；共 16 个枚举值 |
| `except_value` | 期待值，字段名就是 `except_value`（不是 `expect_value`）；前端序列化会转成字符串，比较时再做类型归一 |

16 个 `operation` 取值：

`等于`、`不等于`、`大于`、`大于等于`、`小于`、`小于等于`、`长度等于`、`数组长度等于`、`包含`、`不包含`、`属于集合`、`不属于集合`、`以...开始`、`以...结束`、`不为空`、`为空`。

比较细节：

- 数字串、`true`/`false`/`null` 文本会先归一再比；但 `bool` 和数值不宽松相等（`True != 1`）。`000000` 这类前导零串保留原字符串。
- `为空` 把 `None`、空串、空列表、空对象视为空，纯空格不算空；`不为空` 相反。两者都忽略 `except_value`。
- `属于集合` / `不属于集合` 的期待值可用 `[...]`、`{...}` 或 `(...)` 包裹；字符串为空报 `集合期望值不允许为空字符串`。
- 即使选「为空」，前端保存校验和后端管线也要求 `expr` 非空；填好要检查的字段路径即可。

### 2.5 完整可照填 HTTP POST JSON 示例

假设环境里已有 APP 配置 `config_mode = login_api`，前面也用「用户变量」准备好了会话变量 `username` 和 `password`。

下面这个节点可直接放进源数据模式的 `steps` 数组：

```json
{
  "step_id": null,
  "step_code": null,
  "step_no": 2,
  "step_name": "登录获取令牌",
  "step_type": "HTTP请求",
  "step_desc": "使用会话变量账号密码登录，提取令牌供后续步骤引用",
  "step_is_skipped": false,
  "request_method": "POST",
  "request_url": "/api/v1/login",
  "request_project_id": 1,
  "request_config_mode": "login_api",
  "request_args_type": "json",
  "request_header": [
    { "key": "X-Client", "value": "keenrunner-autotest", "desc": "调用方标识" }
  ],
  "request_params": [
    { "key": "app_code", "value": "crm", "desc": "系统编码查询参数" }
  ],
  "request_body": {
    "username": "${username}",
    "password": "${password}",
    "remember_me": true
  },
  "request_text": null,
  "request_form_data": null,
  "request_form_urlencoded": null,
  "defined_variables": [
    { "key": "client_scope", "value": "read", "desc": "仅本步使用的局部变量" }
  ],
  "extract_variables": [
    {
      "name": "access_token",
      "source": "Response Json",
      "expr": "$.data.token",
      "scope": "SOME",
      "index": null
    }
  ],
  "assert_validators": [
    {
      "name": "业务码为0",
      "source": "Response Json",
      "expr": "$.code",
      "operation": "等于",
      "except_value": "0"
    },
    {
      "name": "令牌不为空",
      "source": "Response Json",
      "expr": "$.data.token",
      "operation": "不为空",
      "except_value": ""
    }
  ]
}
```

这段示例把账号密码放进 JSON 体，同时带查询参数 `app_code=crm`。假设响应为 `{"code":0,"data":{"token":"abc"}}`：

跑完后 `"abc"` 会写入会话变量 `access_token`，后续可用 `${access_token}` 引用，并同时通过两条断言。

如果要断言响应头，可把 `source` 写成 `Response Headers`、`expr` 写成 `$.Content-Type`。保存后可在结果卡片的「请求信息」和测试明细里核对实际 URL、请求头和请求体。

### 2.6 两种「调试」入口的区别

| 入口 | 前提与接口 | 适合场景 |
|---|---|---|
| HTTP 面板内「调试」 | 弹「选择调试环境」窗口，只列挂载了该 APP 配置的环境绑定；选定 `env_id` 后调 `POST /autotest/step/http_debugging` | 边改边试单个接口，结果直接显示在下方卡片 |
| 页面顶部工具栏「调试」 | 需用例已保存出 `case_id`，走 `/autotest/step/execute_or_debugging`（`execute_type='调试执行'`） | 调试整条用例，提交当前内存步骤树（含未保存修改），见[《用例调试与执行结果面板》](./08-debug-execution.md) |

## 3. TCP 请求步骤

![TCP 请求步骤面板实景（连接方式、进制长度位、结束符与 XML 报文输入）](./images/tcp-step-panel.png)

TCP 步骤用于跟自定义 socket 服务通信。你要先弄清楚对端按什么规则分帧——是前面带一段文本长度数字，还是用 `\r\n` 之类的结束符——再填「报文前缀」和结束符，否则很容易出现收不满包或超时。

### 3.1 目标地址与面板字段

TCP 目标地址取自 APP 执行配置：

- `config_host` 会剥离字符串里的 `http://`、`https://`；主机或端口为空时报配置无效（`【TCP请求】请求主机[...]或请求端口[...]不是有效的配置`）。
- `config_port` 必须是纯十进制数字字符串，否则报 `【TCP请求】请求端口[...]不是有效的数字`。
- 面板保存时会把 `request_url` 写成 `""`、`request_port` 写成 `null`，所以**不能靠步骤 URL 指定 TCP 地址或端口**。

| 面板字段 | 落库字段 | 可选值、默认值与约束 |
|---|---|---|
| 步骤名称 / 描述 | `step_name` / `step_desc` | 名称必填，最长 255 字符；HTTP 与 TCP 同属全用例查重名的受限类型（与其他受限类型在全用例内不能重名，含容器内部和不同 `if` 分支之间，见[总览](./02-step-editor-overview.md)）；公共接口用例下锁定为 `case_name` |
| 所属应用 / 配置名称 | `request_project_id` / `request_config_mode` | 均必填；配置逻辑标识最长 64 字符 |
| 连接方式 | `tcp_connect_type` | `短连接`（默认）、`长连接`、`只发不收(长连接)` |
| 编码格式 | `tcp_encoding` | 下拉给 `UTF-8`、`GBK`、`GB18030`、`ISO-8859-1`、`ASCII`；schema 允许最长 32 字符的 Python codec 名，非法时报 `TCP报文编码[...]不是有效的字符集, 请检查步骤编码配置` |
| 响应超时 | `tcp_response_timeout` | 浮点秒数且 `>0`，面板默认 `5`；留空或 `null` 时执行回落 30 秒，建连超时固定 15 秒 |
| Hex String | `tcp_hex_string` | 布尔，默认 `false`；开启后请求文本按 HEX 解码成字节发送，响应转成大写 HEX 字符串 |
| 报文前缀 | `tcp_radix`、`tcp_radix_length`、`tcp_datagram_length` | 默认 `不使用`、`8`、`不包含长度位`；长度位 schema 为 `2` 到 `10` 的整数，面板下拉列出 10 到 2 |
| 请求结束符 | `tcp_request_end_symbol` | 枚举：`无`、`\r\n`、`\r`、`\n`；落库是带反斜杠的展示文本，如 `"\\r\\n"`，面板默认 `\r\n` |
| 响应结束符 | `tcp_response_end_symbol` | 自定义文本，最长 64 字符；留空或 `无` 表示不用 |

响应结束符支持 `\r`、`\n`、`\t`、`\0`（即 `\x00`）、`\\`、`\xHH` 十六进制字节，其余字符按 UTF-8 编码。未识别的 `\x` 或非法十六进制会保留反斜杠按字面处理。

「请求体」页签只有 3 种 radio：`xml`、`json`、`raw`。加载历史其他类型时前端归一为 `xml`：

- `json`：取 `request_body`，对象或数组序列化为紧凑 JSON 后按 `tcp_encoding` 编码；执行时要求非空。
- `xml` / `raw`：取 `request_text`；`xml` 保存时校验 XML 语法，占位符按 XML 转义。
- 面板保留 `xmlBodyText`、`jsonBodyText`、`rawBodyText` 草稿方便切换；发送时后端严格按当前 `request_args_type` 选通道。

### 3.2 三种成帧模式：优先级与收发规则

运行时只按固定优先级选一种帧模式，其他字段即使落库了也不参与当前模式：

| 优先级与判定条件 | 模式 | 发送规则 | 接收规则 |
|---|---|---|---|
| 1. `tcp_radix` 为 `10进制` 或 `16进制` | 长度前缀 `LENGTH_PREFIX` | 正文前拼定宽文本数字前缀；**不追加请求结束符** | 先读满前缀字节并解析长度，再按长度精确读正文 |
| 2. `tcp_radix = 不使用`，且请求结束符非 `无` 或响应结束符非空/非 `无` | 结束符 `TERMINATOR` | 在正文末尾追加请求结束符真实字节（若为 `无` 则不追加） | 配了响应结束符：读到它为止，返回正文不含结束符；没配：读到 EOF 或超时 |
| 3. 进制为 `不使用` 且请求、响应结束符都没启用 | RAW | 原样发送正文，不加帧标记 | 读到对端关闭 EOF 或读超时 |

长度前缀模式还要特别记住四点：

- **前缀是文本字符，不是二进制整数**：比如 8 位 10 进制正文长 50，发的是字符 `00000050`。
- 数值按 10 或 16 进制格式化，左侧补 `0` 到 `tcp_radix_length` 位；16 进制字母是小写 `a-f`。
- 长度值默认是编码后的正文字节数（HEX 模式按解码字节数算）。选「包含长度位」时再加 `tcp_radix_length`，超宽报 `长度前缀位数非法`。
- 收响应时，若选了「包含长度位」，会先从前缀解析值里减去前缀宽度；扣完为负数或正文超上限都会报错。

通用收发限制：

- 单次响应最大读取 `10 * 1024 * 1024` 字节（10 MiB），超限报 `超出最大限制`。TCP 客户端并发连接上限参数默认 50。
- **0 字节未响应也算成功**：非只发不收模式下，对端一字节未回（超时或关闭）时返回空字节，并在日志里提示：

  `【TCP请求】发送请求报文成功, 但未收到响应报文（若对端为通讯级[只发不答]协议则属正常）`
- **收到一部分再断或超时则判失败**：已经收到部分字节却没达到结束符或承诺长度，或前缀非法、报文超长，都会抛出报文无效异常。
- **文本容错解码**：无法识别的字节会被静默丢弃（`errors="ignore"`）。
  - 去空白后以 `{` 或 `[` 开头才尝试解析 JSON。
  - 开 `Hex String` 时返回大写 HEX 字符串，不做 JSON 解析（`response_json=None`）。

### 3.3 连接方式与「只发不收」

| 连接方式枚举 | 实际执行行为 | 使用建议 |
|---|---|---|
| `短连接` | 每次新建 TCP 连接 → 发送 → 按帧模式接收 → 关闭连接 | 常规业务首选 |
| `长连接` | **暂未真正实现跨步骤复用连接**；记日志 `【TCP请求】连接方式为长连接, 暂未实现, 已按短连接降级执行` 后按短连接跑 | 不要用它期待同一会话保持 socket |
| `只发不收(长连接)`（`SEND_ONLY`） | 建连发送后立即返回，不读响应；`response_text` 为 `""`、字节数 0。结束后同样关闭当前客户端 | 适合广播或心跳类只发场景；名字带「长连接」但不会触发降级日志 |

> **注意**
> 「只发不收」虽然响应文本为空，仍会继续跑提取与断言管线。给它配了 `Response Text` 非空或 `Response Json` 提取，几乎必因空响应失败；这类步骤请留空响应提取和断言，把验证放到后面的查询步骤里。

### 3.4 TCP 提取与断言的来源限制

TCP 提取/断言与 HTTP 用同一套规则结构，但传给管线的数据只有这些：

- `response_text` 和 `response_json`（Hex String 模式下 `response_json` 为 `None`）。
- `request_json`：优先取 dict/list 形态的 `request_body`；否则尝试解析以 `{` 或 `[` 开头的 `request_text`。
- `request_text`：取请求文本；为空时回落到实际发送字符串，或 `request_body` 的紧凑 JSON。

TCP **不传**响应头、Cookie、请求头、请求 Cookie 和 Form-Data。面板虽能选到这些项，但选 `Response Headers` 会报 `响应 Headers 为空` 等错误。

TCP 请用 `Response Json`、`Response Text`、`Response Xml` 和请求侧的 Json/Text/Xml 来源。

### 3.5 完整 TCP 报文示例

#### 示例 A：10 进制 8 位长度前缀 + JSON 报文（不含前缀自身）

假设前面已准备好会话变量 `serial_no = 1001`，下面 JSON 请求体里的 `${serial_no}` 会先被替换：

```json
{ "cmd": "QUERY", "serial": "${serial_no}", "page": 1, "size": 20 }
```

替换并紧凑序列化后为 `{"cmd":"QUERY","serial":"1001","page":1,"size":20}`，UTF-8 正好 **50 字节**。

选 `10进制`、长度位 `8` 和「不包含长度位」时，线上发送文本前缀 `00000050` 紧接这 50 字节，末尾不加 `\r\n`。

放进 `steps` 数组的完整步骤节点如下，`request_config_mode: "tcp_gateway"` 需替换成你环境里真实的逻辑配置标识：

```json
{
  "step_id": null,
  "step_code": null,
  "step_no": 3,
  "step_name": "TCP查询设备状态",
  "step_type": "TCP请求",
  "step_desc": "10进制8位文本长度前缀 + JSON正文",
  "request_project_id": 1,
  "request_config_mode": "tcp_gateway",
  "request_url": "",
  "request_port": null,
  "request_args_type": "json",
  "request_body": {
    "cmd": "QUERY",
    "serial": "${serial_no}",
    "page": 1,
    "size": 20
  },
  "request_text": null,
  "tcp_radix": "10进制",
  "tcp_radix_length": 8,
  "tcp_datagram_length": "不包含长度位",
  "tcp_request_end_symbol": "\\r\\n",
  "tcp_response_end_symbol": null,
  "tcp_response_timeout": 8,
  "tcp_connect_type": "短连接",
  "tcp_encoding": "UTF-8",
  "tcp_hex_string": false,
  "defined_variables": [],
  "extract_variables": [
    {
      "name": "device_state",
      "source": "Response Json",
      "expr": "$.state",
      "scope": "SOME",
      "index": null
    }
  ],
  "assert_validators": [
    {
      "name": "查询成功标志",
      "source": "Response Json",
      "expr": "$.code",
      "operation": "等于",
      "except_value": "0"
    }
  ]
}
```

长度前缀由后端按正文字节数计算，**不要自己手打在正文前**。

若改成「包含长度位」，长度值变为 `50 + 8 = 58`，前缀为 `00000058`。执行后响应里的 `state` 会存入会话变量 `device_state`。

#### 示例 B：`\r\n` 结束符分帧 + XML 报文

对端约定请求和响应都用 `\r\n` 收尾时，可以这样配。注意 `request_text` 中使用了变量 `${device_id}`，需先由前序步骤准备好：

```json
{
  "step_no": 4,
  "step_name": "TCP心跳XML",
  "step_type": "TCP请求",
  "request_project_id": 1,
  "request_config_mode": "tcp_gateway",
  "request_args_type": "xml",
  "request_text": "<frame><type>PING</type><id>${device_id}</id></frame>",
  "request_body": null,
  "tcp_radix": "不使用",
  "tcp_radix_length": 8,
  "tcp_datagram_length": "不包含长度位",
  "tcp_request_end_symbol": "\\r\\n",
  "tcp_response_end_symbol": "\\r\\n",
  "tcp_response_timeout": 5,
  "tcp_connect_type": "短连接",
  "tcp_encoding": "UTF-8",
  "tcp_hex_string": false,
  "extract_variables": [
    {
      "name": "heartbeat_result",
      "source": "Response Text",
      "expr": "<result>(.*?)</result>",
      "scope": "SOME",
      "index": 1
    }
  ],
  "assert_validators": []
}
```

JSON 里的 `"\\r\\n"` 解析后得到四个字符 `\r\n`（枚举落库值），发送前会映射成真实字节 `0D 0A`。

若响应是 `<resp><result>OK</result></resp>`，正则第 1 捕获组会把 `OK` 提取到 `heartbeat_result`。

#### 示例 C：纯二进制 HEX 只发指令

对端只收固定二进制指令、不需要回包时，开启 `tcp_hex_string` 并选只发模式：

```json
{
  "step_no": 5,
  "step_name": "TCP自定义二进制指令",
  "step_type": "TCP请求",
  "request_project_id": 1,
  "request_config_mode": "tcp_gateway",
  "request_args_type": "raw",
  "request_text": "AA 55 01 00 0F",
  "tcp_radix": "不使用",
  "tcp_request_end_symbol": "无",
  "tcp_response_end_symbol": null,
  "tcp_response_timeout": 3,
  "tcp_connect_type": "只发不收(长连接)",
  "tcp_encoding": "UTF-8",
  "tcp_hex_string": true,
  "extract_variables": [],
  "assert_validators": []
}
```

`request_text` 允许用空格分组；去空白后必须全是 `0-9/a-f/A-F` 且字符数为**偶数**。

两类非法情况都以 `HEX报文格式非法` 开头报错：

- 含非法字符：后接 `启用Hex String后报文只能包含0-9/a-f/A-F字符, 首个非法字符: <字符>`。
- 位数为奇数：后接 `启用Hex String后去空格的有效HEX字符需为偶数位, 当前长度: <数字>`。

本例会把 `AA 55 01 00 0F` 转成 5 个原始字节发出，不读响应。

若改成短连接收响应，HEX 模式返回大写 HEX 串（如 `AA550200FF`），这时改用 `Response Text` 正则做断言或提取。

## 4. 数据驱动挂载位置与约束

HTTP/TCP 顶部的数据源面板绑定的是 `data_source_id`，底层按用例 `case_id + 步骤 step_code` 关联数据矩阵：

- 数据分区键小写：`head`（请求头）、`body`（请求体/表单/params）、`assert_head` 和 `assert_body`（断言期望值）。
- 同一用例下挂数据源的步骤要求**场景列名一致**。菜单「添加步骤 → 数据驱动」支持批量上传 `.xlsx`、汇总下载和模板下载。批量上传以 sheet 名匹配 HTTP/TCP/引用公共接口步骤的 `step_name`，因此这三类必须全用例不重名（保存时前端已拦截；若绕过前端落库重名，后端批量上传仍会拒绝：`用例中存在同名的可挂载数据源步骤...无法唯一定位步骤`）。
- 公共接口与公共脚本禁止挂数据源。用户脚本里的「引用公共接口」壳可以挂数据源，数据只作用于本次引用链，不会反写公共接口定义。
- 数据源模型里的 `cache_key` 只负责落库保存，执行时不会拿它去读 Redis 缓存。

## 5. 常见报错与排查表

| 报错或现象 | 原因与处理 |
|---|---|
| HTTP 报 `【HTTP请求】URL[...]不是有效的HTTP/HTTPS地址` | 相对地址没命中配置，或拼出的地址不以 `http` 开头；检查 `config_host` 和 `config_port`，需要 HTTPS 就在 `config_host` 写全 `https://` |
| HTTP 报 `【HTTP请求】执行配置缺失...`（含 `缺少主机地址`） | 相对路径没拿到有效 APP 执行快照或 `config_host` 为空；在「脚本执行配置」选好环境，并确认环境绑定的该 `config_mode` 下有完整 APP 配置 |
| HTTP 报 `【HTTP请求】请求超时` 或 `请求无效` | 网络不通、端口不对、目标太慢或 URL 写错；HTTP 固定 30s 总超时 / 15s 建连超时，慢接口需从服务端优化 |
| HTTP 返回 302/401/500 但步骤仍成功，或想断言状态码 | 引擎不因状态码判失败且不跟随 302，提取注册表也没有状态码来源；请断言响应体业务码/字段，或提取响应头 `Location` 后手工处理跳转 |
| 请求头中文发出去变成 `%E4%B8%AD...` | 非 ASCII 请求头值按 UTF-8 百分号编码，对端需按百分号解码读取 |
| TCP 报编码不是有效的字符集或中文乱码/缺字 | `tcp_encoding` 拼错或与对端不一致；中文协议常用 `GBK`、`GB18030` 或 `UTF-8`。非法字节会被 `errors="ignore"` 丢弃 |
| TCP 报 `长度前缀非法, 期待...` 或长度前缀位数非法 | 进制、长度位宽度、编码或「包含/不包含长度位」与对端约定不一致；若对端按结束符分帧，把 `tcp_radix` 改成 `不使用` |
| TCP 报接收超时且已收部分字节（如 RAW 的 `TCP响应报文接收超时...已收...字节后对端停止响应`） | 没发对请求结束符、漏读结束符，或长度前缀模式下误以为 `tcp_request_end_symbol` 会追加（该模式不追加） |
| TCP 一直没回包但步骤成功 | 0 字节未响应按通讯级口径视为成功，或步骤选了「只发不收」；需要强制验证响应就对响应字段配断言 |
| 开启 Hex String 后提取失败 | HEX 模式返回大写 HEX 文本且 `response_json=None`，改用 `Response Text` 正则匹配，或关闭 HEX 开关 |
| 保存提示 `请选择所属应用`、`请选择配置名称` 或 `请填写请求地址` | 前端必填校验未过；HTTP 即使填绝对 URL 也要选应用和配置名称，TCP 必须选应用和配置名称 |
