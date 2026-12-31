---
title: 用例调试与执行结果面板
category: autotest
order: 8
summary: 对照后端分支核实单步调试、整树调试与运行模式的入参、结果面板字段，以及各自报告明细落库差异。
updatedAt: "2026-12-31"
keywords: [用例调试, execute_or_debugging, http_debugging, 调试结果面板, 单步调试, 整树调试, 报告落库, steps_execute_config]
entryPath: /autotest/steps
relatedFiles:
  - backend/applications/autotest/views/autotest_step_view.py
  - backend/applications/autotest/schemas/autotest_step_schema.py
  - backend/applications/autotest/services/autotest_step_debug_service.py
  - backend/applications/autotest/services/autotest_step_engine.py
  - frontend/src/views/api_automation/http_controller/index.vue
  - frontend/src/views/api_automation/steps/components/ExecConfigModal.vue
  - frontend/src/views/api_automation/tcp_controller/index.vue
  - frontend/src/views/api_automation/redis_controller/index.vue
  - frontend/src/views/api_automation/run_code_controller/index.vue
---

## 1. 先分清三条调试/执行链路

![用例编辑器顶部调试/保存/历史按钮与步骤树实景](./images/debug-execution-entry.png)

界面上都有「调试」「执行」字样，但后端链路完全不同，最主要差别是**写不写报告明细**和**在哪里看结果**：

- **用例列表「执行」**（`/autotest/testcase`）：经执行配置弹窗调 `/autotest/step/execute_or_debugging` **运行模式**（不带 `steps`），写报告明细；行内「历史」看报告。
- **用例编辑页顶部「调试」**（`/autotest/steps`）：同样开弹窗，但走**调试模式**（带画布 `steps`），**也写报告明细**，前端只弹一句汇总提示。
- **单步骤的「调试」**（HTTP/TCP/Python/Redis）：调各自 `*_debugging` 接口，结果显示在下方 Response 卡片，**不写报告、不改用例状态**（见[《HTTP 与 TCP 请求步骤》](./03-http-and-tcp-steps.md)）。

后端 `/autotest/step` 下相关 POST 接口一览：

| 接口路径 | 处理逻辑 | 写报告/明细与回写用例状态 | 前端触发位置 |
| --- | --- | --- | --- |
| `/autotest/step/http_debugging` | HTTP 单步调试服务 | 都不写 | HTTP 步骤「调试」按钮 |
| `/autotest/step/tcp_debugging` | TCP 单步调试服务 | 都不写 | TCP 步骤「调试」按钮 |
| `/autotest/step/python_code_debugging` | Python 单步调试服务 | 都不写 | 代码请求(Python)「调试」 |
| `/autotest/step/redis_debugging` | Redis 单步调试服务 | 都不写 | Redis 步骤「调试」 |
| `/autotest/step/execute_or_debugging` | 无 `steps` 走运行；有非空 `steps` 走整树调试引擎 | **两种模式都写报告、明细并回写用例状态** | 执行配置弹窗的「运行」与「调试」 |
| `/autotest/step/batch_execute` | 在当前请求内同步跑完一批用例（非 Celery 下发） | 写，每个用例生成报告（`report_type="异步执行"`） | 批量执行接口，编辑器主流程未接此按钮 |

`/batch_execute` 虽在当前请求同步跑完并写 `异步执行` 报告，但视图只透传 `case_ids` 和 `initial_variables`；入参里的 `env_id`（只打警告日志）和 `steps_execute_config` 不会传给执行引擎，返回消息固定为 `任务挂载成功, 请稍候至报告中心查看结果`。

权限与数据范围说明：

- `/execute_or_debugging` 先按 `case_id` 查未删用例并校验标签读权限。不可读时抛无权限异常，包装为 **HTTP 200、业务码 `400403`、状态 `failure`**，并记权限审计事件。
- `/batch_execute` 批量查出用例后逐个校验归属读权限（公共接口/公共脚本类型例外放行）。
- 单步 HTTP 调试只在**相对 URL** 解析环境配置时校验应用和配置创建人的可见范围；绝对 URL 不查这层配置归属。`/python_code_debugging` 只做登录与接口权限控制，不做资源数据范围校验。

## 2. `/execute_or_debugging` 只看有没有 `steps`

后端判断运行还是调试只看 `case_id` 和 `steps`：

- **运行模式**：`case_id` 非空，且 `steps` 为 `None` 或 `[]`。从库内重新加载已保存步骤树。
- **调试模式**：`case_id` 非空，且 `steps` 为非空列表。直接执行传入的当前步骤结构。
- **其他情况**（主要是漏传 `case_id`）：返回参数错误响应，消息原文为 `必须提供case_id参数，运行模式不传递steps，调试模式需要传递steps`。

> **注意**：`execute_type` **不参与分支判断**。弹窗会传 `execute_type: "定时执行"` 或 `"调试执行"`，但后端模型未声明该字段，直接忽略。报告类型由后端分支写死：运行是 `异步执行`，整树调试是 `调试执行`。

另外两个容易误解的点：

- **没有「单步」「公共接口」专属分支**：两类调试的报告落库规则如下。
  - 单步调 `*_debugging` 接口；公共接口「调试」走 `/http_debugging` 或 `/tcp_debugging`，不写报告。
  - 手工给 `/execute_or_debugging` 传公共接口 `case_id` 与非空 `steps` 时，后端不按类型拦截。
  - 这种调用只要有根步骤，就会落「调试执行」报告。
- **引用壳跑的是库内树**：壳步骤按 `quote_case_id` 实时查库内内层树执行，**不跑**宿主前端未保存的内层草稿。合并规则上：引用公共接口允许把壳追加字段合并进内层 HTTP，引用公共脚本只读复用。
- **前端整树调试不查步骤名重名**：`step_name` 的 6 类受限查重只在「保存」按钮触发，点「调试」不会拦截步骤同名；数据库/Redis 内部「操作名称」重复仍会在调试前被拦截。注意未落库同名草稿在 `steps_execute_config` 中退回用 `@@step_name` 作键时可能互相覆盖，详见[《环境配置引用》](./07-env-config-reference.md)第 4.2 节。

## 3. 执行/调试请求参数结构

| 字段 | 类型与默认 | 运行模式（不传 `steps`） | 调试模式（传非空 `steps`） |
| --- | --- | --- | --- |
| `case_id` | `int`，`ge=1`，必填 | 必填；查库内树执行 | 必填；查权限和落库归属，也用于上下文 |
| `steps` | 节点对象数组，默认 `None` | 不传或 `[]` | 非空数组；未保存的节点改动也会被执行，但用例本身须已存在 |
| `initial_variables` | `{key, value, desc}` 数组 | 传给单用例执行逻辑，与用例初始池合并（同名后者覆盖前者） | 按「库内 `session_variables` → 步骤树收集的用户变量 → 请求 `initial_variables`」顺序合并，同名后者覆盖 |
| `steps_execute_config` | `{映射键: {env_id, config_type, config_mode}}` | 缺相对地址映射会报配置为空 | 同左；弹窗只生成三元组键，不带名称/IP |
| `selected_dataset_names` | `Optional[List[str]]` | 空则同步执行单份；非空则下发 Celery 后台跑，可多选场景 | 最多只能 1 个场景名，多于 1 个返回业务错误响应 |

`steps` 单节点按类别分组的常用字段：

- 标识与层级：`step_id`、`step_no`、`step_code`、`step_name`、`step_type`（中文枚举如 `HTTP请求`）、`case_id`、`parent_step_id`、`children`。
- 请求参数：`request_url`、`request_method`（大写）、`request_args_type`、`request_header`、`request_body`（JSON 对象或 `null`）、`request_text`。
  - `request_args_type` 取值：`json`、`raw`、`xml`、`params`、`form-data`、`x-www-form-urlencoded`、`none`。
  - `request_header` 为 `[{key, value, ...}]` 数组。
- 规则与分支：`defined_variables`、`session_variables`、`extract_variables`、`assert_validators`、`branch_items`（分支子步骤在 `branch_children`，不要重复塞进 `children`）。

`steps_execute_config` 的键名与三元组规则：

- 键名：有 `step_id` 用其字符串，否则 `"@@" + step_name`；DB/Redis 第 `i` 条操作追加 `_@@{i}`（从 0 起）。
- 三元组：`env_id` 是环境绑定主键，`config_type` 取 `app`、`database`、`redis`、`file`（详见[《环境配置引用（config_mode）》](./07-env-config-reference.md)）。

## 4. 运行模式的两种返回路径

用例列表点「执行」时，前端拉 `/autotest/step/tree` 已保存树，确认弹窗后 payload **不带 `steps`**：

```json
{
  "case_id": 101,
  "initial_variables": [],
  "steps_execute_config": {
    "1001": {
      "env_id": 11,
      "config_type": "app",
      "config_mode": "demo-order-app-mode-0001"
    }
  }
}
```

### 4.1 未选数据源：当前请求内跑完再返回

`selected_dataset_names` 为空或不传时，视图在当前 HTTP 请求里**同步跑完才返回**，但显式传了 `report_type="异步执行"`（枚举 `ASYNC_EXEC`）：

- 名字叫「异步」，实际是同步执行，长步骤会拉长接口等待时间。
- 报告落库 `task_code=None`、`batch_code=None`、`report_type="异步执行"`，并回写用例 `case_state` 和 `case_last_time`。

业务码为 `"000000"`，`message` 形如：

```text
执行完成, 共5步骤, 成功4步, 失败1步, 步骤通过率: 80.0%
```

`data` 示例（视图已主动剔除 `session_variables`）：

```json
{
  "success": false,
  "total_steps": 5,
  "success_steps": 4,
  "failed_steps": 1,
  "passed_ratio": 80.0,
  "report_code": "报告标识编码",
  "saved_to_database": true,
  "case_id": 101,
  "case_code": "CASE_001",
  "case_name": "下单主流程",
  "case_ed_time": "2026-12-31 10:00:05.123456"
}
```

若用例没有可执行根步骤，返回参数错误 `查询步骤为空, 用例[id=...]没有任何可执行的根步骤`；若报告或明细落库冲突，整批事务回滚并返回数据库存储异常响应。

### 4.2 选了数据源：下发 Celery 后台执行

`selected_dataset_names` 非空时下发 Celery 任务（队列由配置路由派生），后台报告类型也是 `异步执行`，进度见[《执行记录》](../09-task/02-execution-record.md)。

`batch_code` 规则：**选中场景数大于 1** 才生成 `时间戳-UUID大写hex` 批次标识；只选 1 个场景时 `batch_code=None`，只产生一份独立报告。接口立即返回受理信息：

```json
{
  "parameterized": true,
  "async": true,
  "celery_task_id": "celery任务ID",
  "batch_code": null,
  "case_id": 101,
  "dataset_count": 1,
  "selected_dataset_names": ["正常下单"]
}
```

`message` 固定为 `执行任务已提交后台执行，请稍后在执行历史中查看结果`。多场景执行若用例开了 `session_transfer` 开关，后续场景可能继承前一场景累积的会话变量，单步调试模拟不了这一点。

## 5. 整树调试模式：入参、落库与返回

用例编辑页点顶部「调试」，前端先做 DB/Redis/文件传输本地校验（见[《步骤编辑器与步骤类型总览》](./02-step-editor-overview.md)），再打开执行配置弹窗。确认后发送非空 `steps`（前端重排 `step_no`）：

```json
{
  "case_id": 101,
  "steps": [
    {
      "step_id": 1001,
      "case_id": 101,
      "parent_step_id": null,
      "step_no": 1,
      "step_code": "step_code_demo_1",
      "step_name": "查询订单",
      "step_type": "HTTP请求",
      "request_method": "GET",
      "request_url": "/api/orders/${order_id}",
      "request_project_id": 10,
      "request_config_mode": "demo-order-app-mode-0001",
      "request_args_type": "none",
      "extract_variables": [
        {
          "name": "order_status",
          "source": "Response Json",
          "scope": "SOME",
          "expr": "$.status",
          "index": null
        }
      ],
      "assert_validators": [
        {
          "name": "状态已支付",
          "source": "Response Json",
          "expr": "$.status",
          "operation": "等于",
          "except_value": "PAID"
        }
      ]
    }
  ],
  "initial_variables": [],
  "steps_execute_config": {
    "1001": {
      "env_id": 11,
      "config_type": "app",
      "config_mode": "demo-order-app-mode-0001"
    }
  },
  "selected_dataset_names": ["正常下单"]
}
```

视图调引擎前做四步处理：

1. 用例上下文优先取 `steps[0].case` 字典里的 `case_id/case_code/case_name`，缺了用库内用例信息补齐。
2. 按第 3 节的合并顺序合并初始会话变量，空 `key` 丢弃。
3. 只执行 `parent_step_id is None` 的根步骤。一个都没有时返回业务错误响应 `没有可执行的根步骤`（`steps` 里全塞子节点也会走到这里）。
4. `selected_dataset_names` 非空时必须恰好 1 条，否则返回 `调试模式下, 参数[selected_dataset_names]仅可传递一个数据场景`。调试固定 `batch_code=None`。

引擎以保存报告模式执行，报告类型硬编码 `DEBUG_EXEC`（`"调试执行"`）。跑完后在一个数据库事务里依次创建报告、批量写明细、回写用例 `case_state`（`failed_steps == 0`）和 `case_last_time`。

返回 `data` 结构：

| 字段 | 内容 |
| --- | --- |
| `total_steps`、`success_steps`、`failed_steps`、`passed_ratio` | 按 `step_code` 去重后的统计，通过率保留 2 位小数 |
| `success` | `failed_steps == 0` 时为 `true`；外层业务码仍是 `"000000"` |
| `results` | 根步骤结果树，递归含 `children`。节点固定含 `case_id, step_id, step_no, step_code, step_name, step_type, success, message, error, elapsed, extract_variables, assert_validators, response, children` |
| `logs` | 以 `step_code` 为键的日志数组字典（根步骤已汇总子步骤日志）；未归属步骤的日志在 `"None"` 键下 |
| `session_variables` | 执行结束后的会话变量池快照，按 `{key, value, desc}` 序列化 |
| `saved_to_database` | 恒为 `true` |
| `batch_code` | 恒为 `null` |
| `report_code` | 本次落库报告标识，拿它去测试报告或用例历史查详情 |

HTTP 步骤 `response` 对象包含这些键：

- `response_code`（HTTP 状态码）、`response_message`、`response_elapsed`（秒，两位小数字符串）。
- `response_header`（值经 URL 解码的头字典）、`response_text`、`response_cookie`。

**返回节点不带 `request` 请求快照和 `dataset_snapshot`**，要看实际发出的报文和数据集快照，须凭 `report_code` 去报告详情查明细。

前端拿到 `code === '000000'` 只弹 `message` 统计文本（`调试完成, 共5步骤, 成功4步, 失败1步, 成功率: 80.0%`），**不渲染 `results` 树**。断言失败时弹出的也是这句文本。快照去「测试报告」（筛 `调试执行`）或「测试用例 → 历史」看。

## 6. 单步调试接口：入参与返回壳

单步调试由步骤编辑器直接发请求，不经过执行配置弹窗。HTTP 步骤先弹「选择调试环境」小弹窗（只列挂载了当前 `request_config_mode` 且类型为 `app` 的绑定），选好 `env_id` 并过了提取/断言本地校验后才发请求。

### 6.1 HTTP 单步调试入参

- **schema 必填**：`step_name`（≤255 字符）、`request_url`（≤2048 字符）、`request_method`（HTTP 方法枚举）、`request_project_id`（`ge=1`）。
- **相对 URL 额外必填**：`env_id`（`ge=1`）和 `request_config_mode` 在 schema 里可空，但相对 URL 解析时缺一不可。绝对 URL 后端不查配置，前端仍强制弹环境框选一个 `env_id`。
- **可选报文字段**：`request_text`、`request_body`（仅 `Optional[Dict]`，根数组被 schema 拒绝）、`request_args_type`。
- **可选参数列表**：`request_header`、`request_params`、`request_form_data`、`request_form_urlencoded`、`request_form_file`，均为对象数组且空数组归一为 `null`。
- **可选变量与规则**：`defined_variables`、`session_variables`、`extract_variables`、`assert_validators`。

前端面板会多带 `case_id`、`step_type`、`created_user`、`updated_user`，这些不在后端请求模型里，会被默认忽略，手工调用可不传。标准请求体示例：

```json
{
  "env_id": 11,
  "step_name": "查询用户详情调试",
  "request_url": "/api/users/${user_id}",
  "request_method": "GET",
  "request_project_id": 10,
  "request_config_mode": "demo-order-app-mode-0001",
  "request_args_type": "json",
  "request_header": [
    {"key": "X-Trace-Id", "value": "debug-001"}
  ],
  "request_body": {
    "active": true
  },
  "defined_variables": [
    {"key": "user_id", "value": "10086", "desc": "调试用户"}
  ],
  "session_variables": [],
  "extract_variables": [
    {
      "name": "nickname",
      "source": "Response Json",
      "scope": "SOME",
      "expr": "$.data.name",
      "index": null
    }
  ],
  "assert_validators": [
    {
      "name": "昵称非空",
      "source": "变量池",
      "expr": "$.nickname",
      "operation": "不为空",
      "except_value": null
    }
  ]
}
```

后端处理按固定顺序执行：

1. **合并变量**：初始查找字典里 `defined_variables` 覆盖 `session_variables`，再按声明顺序逐项解析变量占位符并回写。
2. **解析环境与内置变量**：相对 URL 查环境配置，注入 `SERVER_*`/`TARGET_*`（不覆盖用户同名变量）。
3. **替换并发送**：解析报文占位符后发 HTTP 请求（总超时 30 秒、建连 15 秒、`trust_env=False` 不读系统代理）。
4. **提取与断言**：调试模式下单项失败不抛异常，只把该项 `success` 标为 `false`，最后统一返回结果壳。

HTTP、TCP、Redis 单步调试共用统一返回壳，`data` 字段如下：

| 字段 | 示例/类型 | 含义 |
| --- | --- | --- |
| `status` | `200` | HTTP 状态码整数；其他协议按各自值填充 |
| `headers` | 字典 | 响应头 |
| `cookies` | 字典 | 响应 Cookie |
| `data` | 对象/数组/字符串 | 合法 JSON 时为解析后的结构（**裸数组也原样放在 `data`**），否则为原始文本 |
| `elapsed` | `"0.12"` | 耗时秒数字符串，两位小数 |
| `size` | `"512B"`、`"12.34KB"` | **严格大于 1024B** 才转 KB；正好 1024B 仍显示 `1024B` |
| `extract_results` | 数组 | 每项含 `name, source, scope, expr, index, extract_value, error, success` |
| `validator_results` | 数组 | 每项含 `name, source, expr, operation, except_value, actual_value, success, error` |
| `logs` | 字符串数组 | 本次单步调试日志（不带引擎时间戳前缀） |
| `request_info` | 对象 | 实际发出的请求回显：`url`、`method`、`headers`、`params`、`body_type`、`body`、`request_text` |

`request_info.body_type` 依次按 `json` → `xml` → `form-data` / `x-www-form-urlencoded` / `text` 判断，都没有为 `none`；有上传文件时以 `__files` 键并入 `body`。

**单步 HTTP 调试不做数据源矩阵替换**：它不加载 `dataset` 场景，回显的是原报文替换 `${...}` 后的结果。`head`/`body` 覆盖和数据驱动断言只在整树调试或运行选中场景时发生。

### 6.2 其他三类单步调试的差异

| 接口 | 入参特殊要求 | 返回与失败口径 |
| --- | --- | --- |
| `/tcp_debugging` | `step_name`、`request_project_id` 必填；支持 `env_id`/`request_config_mode`、进制 `tcp_radix`、长度宽度 `tcp_radix_length`（2～10）、结束符、编码、`tcp_response_timeout` 等 | 走统一返回壳。长连接暂未实现，日志记录「已按短连接降级执行」后单次收发；未收到响应时生成的 `notice` 会被视图弹出并作为顶层 `message` 返回 |
| `/python_code_debugging` | `step_name`（必填字符串，空串时后端补默认名）与 `code` 必填；另可传 `defined_variables`、`session_variables`、`assert_validators` | `data` 是 `{result, assert_validators}`，**不是统一返回壳**。断言失败返回失败响应，消息 `Python代码调试失败`，`data` 额外带 `error`（此时前端仍保留结果卡并在「断言」页签展示失败明细） |

用例 `case.session_variables`（初始变量池）随步骤树保存/源 JSON 应用无损保留，HTTP/TCP/Python/Redis 单步调试会将其作为 `session_variables` 下发参与占位解析；调试期间结果区以加载遮罩覆盖而不卸载编辑器与页签。
| `/redis_debugging` | `env_id`（必填整数）、`step_name` 必填；`redis_operates` 至少一条，否则报 `参数[redis_operates]不允许为空, 请至少提供一条Redis操作配置`；每条可带各自 `project_id` 和 `config_mode` | 走统一返回壳。顶层 `env_id` 用来反查逻辑环境名，各操作再按自身应用与 `config_mode` 解析连接；Redis 自动写入变量池的结果可能前置合并进提取结果 |

Python 单步调试还有两个硬边界：

- **断言来源只准变量池**：任何非空 `source` 小写后不是 `session_variables` 或 `变量池`，直接失败并报 `【代码请求(Python)】数据源类型 ... 不被允许`。
- **返回值怎么进变量池**：Python 返回 `dict` 时键值直接展开进查找表（断言写 `$.键名`）；返回 `list` 时放进 `result` 键（断言写 `$.result[0]`）。Python 单步只跑断言，不跑提取规则。

Python 断言失败时 `error` 为 `【断言验证】- 共计: N个断言验证未通过, 详情见报告明细`。文案有误导性：**Python 单步不写明细**，直接看 `data.assert_validators`。前端收到失败码时由拦截器弹提示，不赋进 Response 卡片。

## 7. 前端单步调试 Response 面板

HTTP 步骤在「Request」卡片下方显示「Response」卡片（首次调试进入加载态时出现，显示「正在发送请求，请稍候...」）。加载完成后卡片头右侧有 4 个标签：

| 头部标签 | 绑定字段 | 含义 |
| --- | --- | --- |
| `Status: <值>` | `response.status` | HTTP 状态码，按区间映射标签颜色 |
| `Time: <值>s` | `response.elapsed` | 总耗时秒数 |
| `Size: <值>` | `response.size` | 响应大小（`B` 或 `KB`） |
| `Type: <值>` | 内容类型展示值 | 按返回数据/内容类型推断 |

卡片正文有 5 个 Tab，**5 个页签都带数字角标**（原生徽章样式与 Request 一致，上限显示 `99+`）。角标规则分两类：详情页签显示内部固定段落数，列表页签显示对应结果数组条数（空列表显示 `0`）：

1. **请求信息**（角标为段落数 `4`）：含 `Basic`、`Headers`、`Cookies`、`Body` 四段，默认展开 `Basic`、`Headers`、`Body`。前端用后端 `request_info` 覆盖本地缓存，展示的是**变量替换和组装后实际发出**的方法、URL、头与体，不是表单草稿。
2. **响应信息**（角标为段落数 `3`）：含 `Headers`、`Cookies`、`Body (contentType)` 三段且默认全部展开。JSON/XML 用 Monaco 只读美化（不影响断言取值），其余用带行号文本块。
3. **数据提取**（角标为 `extract_results` 条数）：列含变量名、来源、范围（`ALL` 显示「全部提取」）、路径、值（超 100 字符截断加 `...`，`null` 显示 `-`）、`pass`/`fail` 和错误；无数据显示「暂无数据提取结果」。
4. **断言结果**（角标为 `validator_results` 条数）：列含断言名称、断言对象（如 `responseJson` 短名，未映射来源按原串显示）、断言路径、结果值、断言方式、期望值、`pass`/`fail` 标签与错误信息。
5. **执行日志**（角标为 `logs` 条数）：逐条 `<pre>` 块展示占位符替换、提取和断言对比日志；无日志显示「暂无执行日志」。

其他协议的 Response 卡片差异：

- **TCP**：同样是 5 个全带角标的页签，但详情段落数不同：`请求信息` 角标 `2`（`Basic`、`Body` 两段），`响应信息` 角标 `1`（`Body` 一段），其余三个页签按列表条数显示。卡片头没有 `Status` 标签，显示 `Time`、`Size`、`Type`。
- **Redis**：同样是 5 个全带角标的页签，`请求信息` 角标 `2`（`Basic`、`Redis操作` 两段），`响应信息` 角标 `1`（`Body` 一段），其余三个页签按列表条数显示；卡片头有 `Status`（状态文本）、`Time`、`Size`、`Type`。
- **Python**：只有「结果」和「断言」两个页签，分别展示返回结果 JSON 和断言列表；其中「断言」页签带断言结果条数角标，「结果」是单份 JSON 编辑区没有角标。断言失败走失败响应，卡片拿不到成功壳数据。

## 8. 单步、整树调试与正式运行落库对照

| 对比维度 | 单步调试（`*_debugging`） | 整树调试（带非空 `steps`） | 正式运行（不带 `steps`） |
| --- | --- | --- | --- |
| 步骤来源 | 只跑当前表单传的一组字段/代码 | 请求体里的当前画布树（含未保存节点改动） | 数据库已保存树（未保存改动不生效） |
| 报告与明细 | **完全不写** | 写 1 份报告（`report_type="调试执行"`、`batch_code=null`、`task_code=null`）和全部执行明细 | 未选场景写 1 份 `异步执行`；选场景在 Worker 按场景写多份，多场景有 `batch_code` |
| 用例状态回写 | 不改 `case_state`、`case_last_time` | 回写两者 | 同步路径立即回写；多场景由后台汇总回写 |
| 落库事务 | 无数据库写入 | 报告 + 明细 + 用例状态同一事务，失败整体回滚 | 执行阶段不持事务；结束时报告 + 明细 + 状态单事务提交 |
| 断言失败对返回值影响 | HTTP/TCP/Redis 仍返回成功壳，逐项 `success=false`；Python 返回失败响应 | 步骤 `success=false`、报告 `case_state=false`，但外层仍 `code="000000"`、`data.success=false` | 报告与步骤 `case_state=false`；异步下发接口只代表已受理 |

> **提示**：判断整树调试/运行通过与否看 `data.success` 或报告 `case_state`，别只看外层码 `"000000"`；单步 HTTP 调试的 `"000000"` 也只代表拿到响应，断言看 `validator_results[].success`。

落库明细是只追加的快照，不反写步骤定义：临时改的 URL 或变量只留在本次明细里，步骤定义不变，只回写用例最近执行状态与时间（唯一键与循环规则见[《测试报告与执行明细》](./09-test-report.md)）。

## 9. 常见失败提示与排查顺序

### 9.1 高频错误对照

| 阶段 | 提示或错误文本 | 含义 |
| --- | --- | --- |
| 入参校验 | `case_id` 为空或请求 422 | `case_id` 须 `ge=1`；`request_body` 传根数组、`loop_maximums` 传 0 等 schema 非法值也会 422 |
| 模式判定 | `必须提供case_id参数，运行模式不传递steps，调试模式需要传递steps` | 最常见是漏传 `case_id`（`case_id` 为空导致运行和调试判定都不成立） |
| 权限/存在性 | 业务码 `400404`（用例不存在）或 `400403`（无权限），HTTP 状态 200 | 用例已软删，或创建人不在当前用户数据权限范围内 |
| 调试前置 | `请先保存用例后再调试`、`请先添加测试步骤` | 前端拦截：新建未落库用例无 `case_id`，或画布无步骤 |
| 调试根节点 | `没有可执行的根步骤` | `steps` 非空，但每个节点 `parent_step_id` 都非空 |
| 调试数据集 | `调试模式下, 参数[selected_dataset_names]仅可传递一个数据场景` | 调试选了多个场景（手工调 API 易触发） |
| 弹窗预检 | `请选择全局环境` / `存在N条配置未完成：...` | 弹窗在前端拦截，请求未发到后端 |
| 环境解析 | `参数[request_config_mode]不能为空，请重新选择配置` 或 `执行配置缺失: ...` | `steps_execute_config` 缺映射、环境桶无该逻辑标识或节点类型不符 |
| 单步 HTTP 环境 | `HTTP请求调试失败, 参数[request_config_mode]不允许为空`、`配置不存在`、`配置不完整` | `/http_debugging` 相对 URL 分支查环境配置失败，或可见范围校验未过 |
| 单步网络 | `请求超时, URL不可访问或网络连接异常`、`连接失败: ...`、`请求失败: ...` | 单步 HTTP 超时 30s/建连 15s，异常包装成单步失败响应（`data` 可能带额外详情） |
| 提取/断言 | `【变量提取】共计N个提取失败` / `【断言验证】共计N个断言失败` | 引擎汇总后写入明细 `step_exec_except`，JSON 明细里含 `actual_value`、`except_value`、`error` |
| 落库失败 | `批量新增明细信息失败, 明细记录重复或关联数据无效` 或含 `执行步骤过程中发生异常，事务已回滚` | 明细唯一约束冲突或落库异常，整批报告明细回滚 |
| 未预期异常 | `执行或调试步骤树失败，异常描述: ...` | 接口最外层兜底捕获并记录服务日志 |

### 9.2 推荐排查顺序

1. **先确认链路**：内联 Response 卡片对应单步接口（无报告）；顶部弹窗「调试」走带 `steps` 的接口（写 `调试执行` 报告）；列表「执行」走不带 `steps` 的运行模式。
2. **看实际请求载荷**：确认 `case_id` 是已落库正整数；想用未保存改动应走调试（带 `steps`），运行模式带 `steps` 才会误跑成调试。
3. **查 `steps_execute_config`**：每个相对 URL HTTP、TCP、文件或 DB/Redis 步骤的映射键是否存在，`env_id` 是否为绑定 ID，`config_type` 是否匹配。
4. **区分外层码和内层成败**：`execute_or_debugging` 看 `data.success` 与 `results[].success`；单步调试看 `extract_results`/`validator_results` 的 `success`。
5. **定位首个失败根步骤**：按 `step_no` 找第一个 `success=false` 的根节点看 `error` 与提取/断言结果；再到报告日志搜 `【参数替换】`、`【报文替换】`、`【变量提取】`、`【断言验证】`。
6. **核对变量与数据源**：确认上游提取已写会话池（`${name}` 局部优先、变量池查找会话优先，见[《数据源、变量提取与断言》](./06-datasource-and-extract-assert.md)）。单步不加载数据源；整树调试须选 1 个场景，可在报告「参数化驱动」核对快照。
7. **到落库报告复核**：整树调试后直接从响应取 `report_code`，或在测试报告按「类型 = 调试执行」筛选，查看落库的实际请求与响应快照（详见[《测试报告与执行明细》](./09-test-report.md)）。
