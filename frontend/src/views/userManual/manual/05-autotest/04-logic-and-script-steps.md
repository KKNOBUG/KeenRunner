---
title: 逻辑控制与脚本类步骤
category: autotest
order: 4
summary: 逐个讲清用户变量、条件、循环、Python 沙箱、数据库、Redis、引用与断言提取步骤的参数、语义和示例。
updatedAt: "2026-12-31"
keywords: [循环结构, 条件分支, Python沙箱, 数据库请求, Redis请求, 引用公共脚本, 引用公共接口, 断言, 提取]
entryPath: /autotest/steps
relatedFiles:
  - frontend/src/views/api_automation/run_code_controller/index.vue
  - frontend/src/views/api_automation/loop_controller/index.vue
  - frontend/src/views/api_automation/condition_controller/index.vue
  - backend/applications/autotest/services/autotest_step_engine.py
  - backend/applications/autotest/services/autotest_runtime/sandbox.py
  - backend/applications/autotest/services/autotest_runtime/validation/executor_fields.py
  - frontend/src/components/common/KeyValueEditor.vue
  - frontend/src/components/autotest/StepExtractPanel.vue
  - frontend/src/components/autotest/StepAssertPanel.vue
  - frontend/src/composables/step-editor/useDictCardSort.js
---

## 1. 覆盖范围与公共规则

本章讲清「添加步骤」里除 HTTP、TCP、文件传输外的 **11 类可新建步骤**：用户变量、条件分支、循环结构、等待控制、代码请求(Python)、数据库请求、Redis请求、引用公共脚本、引用公共接口、断言、提取。

HTTP/TCP 见[《HTTP 与 TCP 请求步骤》](./03-http-and-tcp-steps.md)，文件传输见[《文件传输步骤（SFTP）》](./05-file-transfer-step.md)。

「报文比对」未在编辑器开放，背景见[步骤总览](./02-step-editor-overview.md)。

开始搭配步骤前，先记住三条规则：

- **变量查找**：普通 `${name}` 先查本步局部池 `defined_variables`（含内置变量），再查会话池 `session_variables`。
  - 找到 key 就返回；值即使是 `None` 也不会继续往下找。
- **占位符写法**：写 `${变量名}` 或 `${函数名(参数=字面量)}`，不要写 `{{}}`。
  - 条件左值是纯 `${var}` 且未替换成功时，会按变量名补查原始值，保留数字、列表等类型。
- **容器规则**：只有「循环结构」和「条件分支」能挂 `children`，本章其余类型不能挂子级。
- **用例边界**：这 11 类可用于「用户脚本」和「公共脚本」（公共脚本禁止再放引用类步骤），不能放进「公共接口」。

三类用例的差异见[《测试用例与目录管理》](./01-testcase-management.md)。

另外，编辑器「保存」主要做结构与基础必填校验，不调用后端 `validate_tree` 深度校验。下面提到的部分执行期必填项可能在运行时才暴露。

**本章步骤名称口径**：数据库、Redis、引用公共脚本、引用公共接口与 HTTP/TCP 同属 6 类全用例查重名的受限类型（循环/条件分支内部、不同 `if` 分支之间都不豁免）；用户变量、代码请求(Python)、等待控制、循环结构、条件分支、断言、提取属于允许同名（仍要求非空）的豁免类型。两类都只在点「保存」时执行查重，点「调试」不查步骤名重名。完整对照见[《步骤编辑器总览》](./02-step-editor-overview.md)。

## 2. 用户变量（`用户变量`，`user_variables`）

用户变量步骤往会话变量池写一批键值对，适合准备账号、业务 ID 和公共参数。默认步骤名为 `用户定义变量`。

面板编辑 `session_variables`，每行包含 `key`、`value` 和 `desc`。按住每行最左侧的拖拽手柄上下拖动即可调整行顺序（只读态手柄置灰不可拖）。

**怎么跑**：按列表从上到下一行一行执行。每行先解析 `value` 里的占位符，再立即写入会话池；后面的行可以直接引用本步前面刚写好的变量。同名 key 覆盖旧值。因此拖动行顺序会直接改变写入与覆盖先后：如果后一行引用了本步刚写入的变量，或两行配了同名 key，调序后最终结果可能随之改变。

字段与限制：

- `key` 必填，最长 1024 字符；空白 key 会被过滤。`value` 支持任意类型，`desc` 最长 2048 字符。
- 前端保存校验不强制变量列表非空。空列表执行时直接成功且不写内容，但后端 `validate_tree` 深度校验会报缺少 `session_variables`，建议至少配一行。
- 不能挂子步骤。变量池的提取与合并细节见[《数据源、变量提取与断言》](./06-datasource-and-extract-assert.md)。

例如先配 `base_url = https://api-demo.example.com`，下一行配 `health_url = ${base_url}/health`，跑完 `health_url` 即为完整健康检查地址。

## 3. 等待控制（`等待控制`，`wait`）

等待控制让当前用例暂停指定秒数再继续，底层是异步休眠，不会卡死整个服务进程。只有一个业务字段 `wait`（秒）。

- 后端约束 `0 <= wait <= 300`（浮点秒数）。`wait=0` 合法并立即返回；负数或超 300 秒都会被拒绝。
- 面板输入框最小 `0`、精度 2 位小数；新建默认 `2` 秒，默认展示名类似 `控制等待(2秒)`。
- 字段类型是 `float`，请填数字字面量，不要填 `${wait_sec}`。
- 不产生响应快照或变量，不能挂子步骤。

示例节点：`{ "step_no": 2, "step_name": "等待数据同步", "step_type": "等待控制", "wait": 1.5 }`。这表示暂停 1.5 秒后继续下一个步骤。

## 4. 条件分支（`条件分支`，`if`）

条件分支按 `branch_items` 从上到下判断：**命中第一个成立分支后执行其子步骤，不再看后面的分支**。

都没命中且没配 `else` 时，不跑子步骤，步骤本身成功并提示 `【条件分支】所有分支均未命中，跳过执行`。

### 4.1 分支怎么搭

- 初始自带 1 个 `if` 分支，标题「若条件成立」；`if` 不能删除或移动，步骤展示名固定为「条件分支」。
- 点 `+ 添加 ELIF` 增加 `elif`（标题「否则若条件成立」），**最多 15 个 ELIF**。ELIF 可上移或下移，但不能越过 `if` 或放到 `else` 后面。
- 点 `+ 启用 ELSE` 添加至多一个 `else`，标题「否则」，固定在末尾且不允许配置条件。它的描述固定为 `上述IF/ELIF条件均未命中时执行`。
- `branch_type` 只认 `if`/`elif`/`else`，入参会去空白转小写；`else` 的 `branch_conditions` 必须为 `null`。
- 分支底部可单独「添加步骤」，也可拖入子步骤。子步骤在内存树里带 `branch_index`，保存时归入对应 `branch_children`。

条件对象 `branch_conditions` 有三个字段：

| 字段 | 约束与写法 |
|---|---|
| `condition_expr` | 最长 128 字符；写变量占位符如 `${balance}` 或普通值，**不是 JSONPath**，不要写 `$.balance` 来取变量池字段 |
| `condition_compare` | 最长 128 字符，必须是 16 种中文比较符之一：`等于`、`不等于`、`大于`、`大于等于`、`小于`、`小于等于`、`长度等于`、`数组长度等于`、`包含`、`不包含`、`属于集合`、`不属于集合`、`以...开始`、`以...结束`、`不为空`、`为空` |
| `condition_value` | 任意类型，可写普通值或 `${var}`；执行前同样解析占位符。`branch_desc` 可选，最长 2048 字符 |

### 4.2 子步骤失败时会怎样

命中分支后，子步骤按 `step_no` 升序执行：

- 某个子步骤普通失败时，**默认仍会继续执行后面的兄弟子步骤**，除非子步骤发出了 `stop_case_execution` 停止信号。
- 条件分支壳**不会仅因子步骤失败**把自己的 `result.success` 改成 `False`；失败保留在子步骤明细和整体统计中。
- `condition_expr` schema 允许空串，前端也不拦。空串会当作普通字符串参与比较（可能意外命中「等于/不为空」），务必填写明确表达式。

下面是一个 `branch_items` 片段示例。假设前面已有会话变量 `balance`，余额大于 0 时调扣款接口，否则写一个标记变量：

```json
[
  {
    "branch_type": "if",
    "branch_desc": "余额充足走正常扣款",
    "branch_conditions": {
      "condition_expr": "${balance}",
      "condition_compare": "大于",
      "condition_value": "0"
    },
    "branch_children": [
      {
        "step_no": 1,
        "step_name": "调用扣款接口",
        "step_type": "HTTP请求",
        "request_method": "POST",
        "request_url": "/api/pay/deduct",
        "request_project_id": 1,
        "request_config_mode": "pay_api",
        "request_args_type": "none"
      }
    ]
  },
  {
    "branch_type": "else",
    "branch_desc": "上述IF/ELIF条件均未命中时执行",
    "branch_conditions": null,
    "branch_children": [
      {
        "step_no": 2,
        "step_name": "标记余额不足",
        "step_type": "用户变量",
        "session_variables": [
          { "key": "pay_flag", "value": "INSUFFICIENT", "desc": "" }
        ]
      }
    ]
  }
]
```

这段配置只跑一个命中分支：要么调扣款接口，要么写入 `pay_flag=INSUFFICIENT`。

放进完整树时，把所有节点的 `step_no` 调成全局唯一正整数，并把 `request_config_mode` 换成真实逻辑配置。

## 5. 循环结构（`循环结构`，`loop`）

循环结构反复执行 `children`，内部可继续嵌套循环或条件分支，层数无固定上限。`loop_mode` 和 `loop_on_error` 执行时都必须给出，缺一即报错。

面板新建默认值：模式 `次数循环`、失败策略 `中断循环`、次数 `loop_maximums='5'`、间隔 `loop_interval=0`。

### 5.1 通用参数与失败策略

`loop_interval` 是每轮之间的间隔秒数，范围 `0` 到 `60`（默认 `0`）。次数、列表、字典循环在最后一轮结束后不再多睡一次；条件循环在跑完一轮且策略允许继续后，会先睡间隔再进入下一轮判断。

`loop_on_error` 三个取值决定子步骤失败后**接下来还跑不跑**，但要注意：「继续下一次循环」并不会把失败洗成通过，循环壳的 `result.success` 仍会被置为 `false`。

| `loop_on_error` | 本轮子步骤失败后的行为 | 循环壳结果与停止信号 |
|---|---|---|
| `继续下一次循环` | 本轮剩余子步骤按原逻辑收尾，接着进入下一轮 | `result.success=False` |
| `中断循环` | 结束当前这一层循环，后续轮次不再执行 | `result.success=False`，不停止外层用例 |
| `停止整个用例执行` | 本轮剩余子步骤也不再执行，并置 `stop_case_execution=True` 向上传递 | `result.success=False`，外层循环和用例都会被中断，无视外层自己的策略 |

已设为「注释（跳过）」的子步骤不会执行，也不进入失败统计。

`loop_index`、`loop_key`、`loop_value` 决定循环变量写进会话池时的变量名，默认就是这三个名字。

它们最长 64 字符，禁止空白符、`${` 和 `}`。

- 非当前模式用到的循环变量字段会保存为 `null`。
- 输入框留空会保存成 `null`，执行器直接用这个字段值构造变量项，**空名字会校验失败**，请保留非空名称。
- 嵌套循环一定要给内外层起不同变量名（如 `outer_idx` / `inner_idx`）。内层变量写在同一个会话池里，内层跑完不会自动还原外层同名值。

### 5.2 四种循环模式怎么选

| `loop_mode` | 必填来源字段 | 每轮写入的会话变量（名字可用上面字段改） | 迭代源与限制 |
|---|---|---|---|
| `次数循环` | `loop_maximums`（字符串最长 512） | `loop_index`：轮次号，从 **1** 到 N | 字面量或 `${count}` 解析结果必须是 **1–100** 整数；布尔和非整小数拒绝，整数值浮点（如 `5.0`）会归一成整数 |
| `列表循环` | `loop_iterable`（最长 512） | `loop_index`（从 1 起）、`loop_value`（当前元素） | 先解析占位符，再尝试按 JSON 解析文本；结果不能是字符串/字节，且必须可迭代。空列表跳过并算成功，非可迭代报 `列表循环: 参数[loop_iterable]值类型不被允许` |
| `字典循环` | `loop_iterable`（最长 512） | `loop_index`（从 1 起）、`loop_key`（字典键）、`loop_value`（字典值） | 解析后必须是 `dict`，否则报 `字典循环: 参数[loop_iterable]值类型不被允许`；按 `dict.items()` 顺序遍历，空字典跳过 |
| `条件循环` | `loop_conditions`（条件对象，字段同条件分支） | `loop_index`（从 1 起） | while 语义：每轮先判断条件，成立才跑子步骤；`loop_timeout` 范围 `0`–`300` 秒，到点正常 break 退出（不因此判失败），单层最多 100 轮硬护栏 |

补充两个条件循环细节：

- 条件评估本身异常（如变量未定义）会把循环标为失败并跳出；而 `loop_timeout` 时间到是正常超时退出，不置失败。
- 循环明细里的 `loop_cycles` 只保留最内层轮次方便展示，完整的嵌套轮次路径记在 `loop_path` 里。

> **注意**
> 条件循环有防死循环硬上限：已经跑满 100 轮、第 101 次评估条件仍成立时，会抛 `【循环结构】条件循环, 循环次数超过最大限制100, 疑似无限循环, 为保护系统安全已自动终止循环` 并把本步判失败。
> 另外面板「最大循环时间」提示虽写「0 表示不超时」，但面板提交函数 `loop_timeout || 120` 会把 0 改成 120 秒；执行器本身才把 0 当不限时。用源 JSON 写 0 才是执行器的 0 语义，平时建议配合理超时的正秒数并确保循环内会修改判断变量。

### 5.3 列表循环示例

假设前置「用户变量」步骤已经写入 `id_list = [101, 102]`。下面这段循环节点会按顺序取出 101 和 102，分别请求一次详情接口，每轮间隔 0.2 秒，单次失败继续下一轮：

```json
{
  "step_no": 3,
  "step_name": "循环结构(列表循环)",
  "step_type": "循环结构",
  "loop_mode": "列表循环",
  "loop_on_error": "继续下一次循环",
  "loop_iterable": "${id_list}",
  "loop_index": "item_idx",
  "loop_key": null,
  "loop_value": "current_id",
  "loop_interval": 0.2,
  "children": [
    {
      "step_no": 1,
      "step_name": "查询单个对象详情",
      "step_type": "HTTP请求",
      "request_method": "GET",
      "request_url": "/api/items/${current_id}",
      "request_project_id": 1,
      "request_config_mode": "biz_api",
      "request_args_type": "params",
      "request_params": [
        { "key": "page_idx", "value": "${item_idx}", "desc": "" }
      ]
    }
  ]
}
```

第 1 轮 `${current_id}` 为 `101`、`${item_idx}` 为 `1`；第 2 轮分别是 `102` 和 `2`。

循环结束后会话池留下最后一轮的值（`current_id=102`、`item_idx=2`）。放进完整树时请调整 `step_no` 保持唯一。

## 6. 代码请求(Python)（`代码请求(Python)`，`code`）

![Python 脚本类步骤面板与代码编辑区域实景](./images/logic-script-panel.png)

Python 步骤用于数据整形、格式转换和纯计算，**不能**发网络请求、读写文件或连数据库。必填字段是代码字符串 `code`。

`code` 的 schema 不限字符数，但沙箱上限为 `64 * 1024 = 65536` 字符（按字符数计），超限报 `代码长度超限`。

### 6.1 代码怎么执行、变量从哪来

执行流程固定为：替换 `${...}` 占位符 → 单行 `def` 代码格式化 → AST 静态安全检查 → 在受限沙箱里 `exec` 执行 → 取返回值。

执行上下文传入沙箱时是一个**快照字典**，里面只有两个键：`defined_variables`（当前局部及内置变量字典）和 `session_variables`（会话变量字典）。因此在代码里读变量有两种方式：

- **直接读字典**：`uid = session_variables.get("user_id")`。`user_id` 是字典 key，不是 Python 变量。
- **用 `${...}` 预替换**：沙箱执行前把占位符换成 Python 字面量，如 `uid = ${user_id}`。字符串带引号，数字和布尔是字面量，`None` 变为 `None`。

引号写法要特别注意：被引号完整包住的 `'${var}'` 或 `"${var}"` 会**连同外层引号一起**被替换成 Python 字面量：

- `name='张三'` 时，`'${name}'` 整体变成 `'张三'`。
- `idx=5` 时，`'${idx}'` 整体变成数字 `5`，不再是字符串 `'5'`。
- 引号内还有前后文字时（如 `'ID_${user_id}'`），保持字符串拼接。

> **注意**
> 沙箱里直接写 `user_id` 这种裸变量名会报 `NameError`（除非代码里先写了 `uid = ${user_id}`）。另外尽量避免在 f-string 内嵌 `${...}`，源码注释明确提示这种写法支持有限、可能解析不正确；先赋给普通变量再拼字符串更稳。

未定义占位符会保留 `${...}` 原文并记日志，随后在语法解析或执行时报 `SyntaxError`、`NameError`。返回值为 `None` 时按 `{}` 处理，不新增变量。

### 6.2 入口函数与返回值规则

代码跑完后，引擎会扫描执行命名空间里所有 `types.FunctionType` 对象来决定返回值来源：

1. **恰好 1 个函数**：自动无参数调用这个入口函数 `func()`，忽略同名 `result` 变量。函数签名不要带必填参数。
2. **有 2 个及以上函数**：报 `仅支持定义一个函数作为入口, 当前存在多个函数: ...`。所以辅助函数要定义在入口函数**内部**，不要平铺多个顶层 `def`。
3. **没有函数**：读取顶层变量 `result`；连 `result` 也没有或值为 `None` 时返回 `{}`。

还要注意：`from json import loads` 导入的 `loads` 本身是 Python 函数对象，也可能被算进函数数量。建议写 `import json` 后用 `json.loads(...)`。

返回值只接受两种类型：

| 返回值类型 | 写入会话变量的方式 | 本步断言怎么写 |
|---|---|---|
| `dict`（键在收尾时会递归转成字符串） | 每个键值对作为一项提取结果，键名就是后续变量名；如返回 `{"token": "abc"}` 后可引用 `${token}` | 在正式合并进会话池前，通过本步临时查找表断言，如 `$.token`；嵌套字典可写 `$.user.name` |
| `list` 且每个元素都是 `dict` | 整段列表作为一个变量写入，变量名固定为 **`result`**；后续用 `${result}` 访问 | 用 `$.result` 或 `$.result[0].字段`；查找表中 `result` 指向返回列表 |

返回字符串、数字或非 dict 列表会报 `返回值类型不被接受`。本步断言 `source` 只接受 `变量池` 或 `session_variables`；传其他值报 `【代码请求(Python)】数据源源类型 ... 不被允许`。

### 6.3 沙箱允许与禁止清单

允许通过 `import` / `from ... import` 导入的根模块共 **17 个**（导入后拿到的是只读模块代理）：

| 类别 | 允许导入的根模块 |
|---|---|
| 文本与编码 | `base64`、`re`、`string` |
| 数值与统计 | `decimal`、`fractions`、`math`、`statistics` |
| 时间与日历 | `calendar`、`datetime`、`time` |
| 容器与函数式 | `collections`、`functools`、`itertools`、`operator`、`typing` |
| 数据与随机 | `json`、`random` |

其他安全边界：

- **禁用语法**：不能写 `class`、`async def` 或相对导入（报 `不允许相对导入`）。`_strptime` 仅供 `strptime` 内部加载，用户显式导入也会被拦。
- **属性限制**：禁访问 `_` 开头属性，仅放行 namedtuple 的 `_replace`、`_asdict`、`_make`、`_fields`、`_field_defaults`。
  - 同时封禁 `gi_frame`、`cr_frame`、`f_back`、`f_globals`、`tb_frame`、`cell_contents` 等帧自省属性。
- **模块只读**：改写或删除模块属性报 `禁止改写模块属性`；`operator` 另封 `attrgetter` 和 `methodcaller`。
可用的内置函数、类型和异常如下：

| 分组 | 内置项 |
|---|---|
| 基础类型 | `bool`、`bytes`、`bytearray`、`dict`、`float`、`frozenset`、`int`、`list`、`set`、`str`、`tuple` |
| 常用异常 | `Exception`、`ValueError`、`TypeError`、`KeyError`、`AssertionError` 等常见异常类 |
| 数学与进制 | `abs`、`divmod`、`max`、`min`、`pow`、`round`、`sum`、`bin`、`chr`、`hex`、`oct`、`ord` |
| 迭代与序列 | `all`、`any`、`enumerate`、`filter`、`iter`、`len`、`map`、`next`、`range`、`reversed`、`sorted`、`zip` |
| 其他辅助 | `callable`、`format`、`hash`、`id`、`isinstance`、`issubclass` |
- **预绑定日期类**：不 import 也能直接用 `datetime` 和 `timedelta`（如 `datetime.now()`），也可正常导入模块。
刻意不提供的高危内置分两类：

- **IO 与代码执行**：`open`、`input`、`print`、`repr`、`eval`、`exec`、`compile`、`type`。
- **反射与自省**：`getattr`、`setattr`、`hasattr`、`delattr`、`globals`、`locals`、`vars`、`dir`。
- **退出与帮助**：`exit`、`quit`、`help`；也不能导入 `os`、`sys`、`subprocess`、`socket`、`requests`、`pathlib` 等模块。

> **注意**
> Python 步骤是纯计算沙箱。写 `open(...)`、`print(...)`、`import os` 或 `import requests` 必然失败，分别因内置不存在或模块白名单拦截而报错；需要调接口、查库或传文件时，请改用 HTTP、数据库或文件传输步骤。

### 6.4 调试入口与完整示例

面板右上角「调试」调 `POST /autotest/step/python_code_debugging`，不保存用例也能试算代码并看断言结果。

顶部整树「调试」需先有 `case_id`，见[《用例调试与执行结果面板》](./08-debug-execution.md)；语法可查[Python帮助文档](../10-toolbox/01-python-help.md)。

下面代码假设前面用户变量已经写入会话变量 `price = 12.5`、`quantity = 4`：

```python
import math

def calc_order() -> dict:
    unit_price = float(${price})
    count = int(${quantity})
    total = round(unit_price * count, 2)
    order_nos = ['SO-%03d' % i for i in range(1, count + 1)]
    assert math.isclose(total, 50.0), '金额计算异常'
    return {
        'order_total': total,
        'order_nos': order_nos,
        'first_order_no': order_nos[0]
    }
```

`${price}` 和 `${quantity}` 会先换成 `12.5` 和 `4` 再执行。返回的三个键都会写入会话池：`order_total=50.0`、`order_nos` 和 `first_order_no`。

「断言」页可加一条：`name=校验总金额`、`source=变量池`、`expr=$.order_total`、`operation=等于`、`except_value=50`，即可在本步校验刚算出的金额。

## 7. 数据库请求（`数据库请求`，`database`）

数据库步骤按 `database_operates` 顺序执行多条 SQL，不能挂子步骤。数据库种类由环境配置的 `database_type` 决定，取值有 `mysql`、`oracle`、`tdsql`、`PostgreSql`。

面板顶部「查到即止」对应 `database_searched`（默认 `false`），下方是操作卡片列表。

「请求」「提取」「断言」三个页签的卡片都支持**整卡拖动换序**（卡片上没有手柄图标）：按住卡片标题栏或卡片内非输入区域拖动即可，单击标题仍是折叠/展开，下拉框、SQL/表达式输入框和按钮区域不会触发拖动。换序后各卡展开/折叠状态保持不变，「请求」卡片名称不变；名称为空而显示默认标题的卡片，标题里的序号按新位置重排。

- **「请求」卡片顺序就是 SQL 实际执行顺序**：拖动会改变 SQL 执行先后、「查到即止」停止的位置以及结果写入变量池的先后，有先后依赖的多条 SQL（如先写后读）请注意前后位置。
- **「提取」「断言」卡片顺序就是逐项执行顺序**：同名变量提取成功仍是后写覆盖先写；断言逐项检查，单项失败不阻断后续项。

单条操作 `DataBaseOperates` 字段：

| 字段 | 约束 | 说明 |
|---|---|---|
| `name` | 必填，最长 128；同一数据库步骤内不能重复 | 操作名称 |
| `project_name` | schema 必填字符串，最长 128；前端按所选应用自动带出 | 应用名；若缺 `project_id` 且有应用名，执行期会按名称查应用补 ID |
| `project_id` | schema 为 `>=1` 整数或 `null`；前端必填 | 操作所属应用 ID，必须与配置所属应用一致 |
| `config_mode` | 必填，最长 64 | DB 类型环境配置逻辑标识（面板加载 `env_type='database'` 的配置） |
| `expr` | 必填，最长 4096 | SQL 语句，执行前解析 `${...}` 占位符 |
| `variable_name` | 必填，最长 128 | 结果变量名前缀；数据库步骤里**不做**占位符解析 |
| `desc` / `config_id` | `desc` 最长 2048；`config_id` 可选整数 `>=1` | 描述与展示引用；`config_id` 不参与执行选库 |

### 7.1 执行结果与两个自动变量

主机、端口和库名都来自该条 `config_mode` 解析出的执行配置快照，库名不取步骤字段。每条 SQL 用字典列表方式执行：

- `sql_data`：查询返回行字典列表；写入 SQL 返回 `{"count": 影响行数}`。`sql_count` 取游标执行返回的行数统计。
- 自动写两个会话变量：`variable_name`（存 `sql_data`）和 **`变量名_count`**（存 `sql_count`，如 `user_rows_count`）。
- 结果先放进本步断言/提取的临时查找表，步骤收尾再合并进会话池。引用计数直接写 `$.user_rows_count`，不要写 `${variable_name}_count`。

`database_searched=True` 时，只要某条查询的 `sql_data` 是非空列表，就立即停止执行后面的 SQL；前面已经执行的结果保留，未执行项不会出现在结果列表里。

### 7.2 报错中断与「继续后面 SQL」的边界

并不是所有 SQL 错误都会继续跑下一条，要看错误发生在哪一层：

- **配置或必填项错误直接中止整步**：如主机/端口为空、缺库名、应用与配置不一致、`expr` 或 `variable_name` 为空、缺执行配置。后面的操作不再尝试。
- **SQL 执行本身报错**：驱动异常被连接池包装成运行时错误，当前条记 `error` 且 `sql_data=None`、步骤标失败，但**继续跑后面的 SQL**。

### 7.3 自定义提取与断言怎么写

| 页签 | 面板来源 | `expr` 相对什么写 |
|---|---|---|
| 提取 `extract_variables` | 选某条操作的存储变量 `variable_name` | 后端只取该条的 `sql_data` 交给 JSONPath，所以查询结果取首行 id 写 `$[0].id`，**不要写 `$.sql_data[0].id`**；写入类操作 `sql_data` 是 `{"count": N}` 字典，可写 `$.count` |
| 断言 `assert_validators` | 面板固定为 `变量池`（`lock-source`） | 相对会话变量查找表写，如 `$.user_rows[0].status`、`$.user_rows_count` |

执行配置弹窗按每条数据库操作单独列行（键带序号后缀 `<step_id>_@@<0起始序号>`），见[《环境配置引用（config_mode）》](./07-env-config-reference.md)。

不要把库名或密码硬编码进 SQL，连接参数统一放环境配置。

下面是一条 `database_operates` 配置示例，使用会话变量 `${username}` 查询启用用户，最多取 5 行：

```json
[
  {
    "name": "查询用户状态",
    "desc": "按账号查启用用户",
    "project_id": 1,
    "project_name": "订单应用",
    "config_mode": "biz_db",
    "expr": "SELECT id, status FROM sys_user WHERE username = '${username}' AND state = 0 LIMIT 5",
    "variable_name": "user_rows"
  }
]
```

跑完后 `${user_rows}` 是最多 5 行的结果列表。要校验有记录，可加独立断言：`source=变量池`、`expr=$.user_rows_count`、`operation=大于`、`except_value=0`。

前置参数检查失败会直接中止本条及后续操作，不会生成完整的合并结果快照。

## 8. Redis请求（`Redis请求`，`redis`）

Redis 步骤按 `redis_operates` 顺序执行命令，单条 `expr` 可写多行命令，不能挂子步骤。顶部「查到即止」`redis_searched` 默认 `false`。

「请求」「提取」「断言」页签的卡片同样支持整卡拖动换序（拖法与上方数据库卡片一致）。调整「请求」卡片会直接改变 Redis 命令的执行先后、「查到即止」的生效位置以及同名 `variable_name` 多条命令覆盖结果的先后；「提取」「断言」卡片顺序即后端逐项处理顺序。

面板「调试」调 `/autotest/step/redis_debugging`，需选择 REDIS 节点的环境 `env_id`。

单条操作字段与约束：

| 字段 | 约束与默认 |
|---|---|
| `name` | 必填，最长 128；同一 Redis 步骤内不可重复 |
| `project_name` / `project_id` | `project_name` schema 必填（最长 128，前端自动带出）；`project_id` 前端必填且整数 `>=1`，执行时须与配置所属应用一致 |
| `config_mode` | 必填，最长 64；对应 `env_type='redis'` 配置的逻辑标识 |
| `expr` | 必填命令文本，最长 4096；先解析 `${...}` 占位符 |
| `variable_name` | 必填，最长 128；Redis 步骤里**支持**占位符解析（注意 DB 步骤不支持） |
| `database_name` | 必填字符串，最长 128，前端默认 `'0'` 或按配置带出；执行时优先取执行配置快照的库号（快照为空才回落该字段），随后解析占位符 |

`expr` 按行拆分：忽略空行和以 `#` 开头的注释行，其余每行优先用 `shlex.split` 按 shell 引号规则分词；引号不闭合导致分词报错时才退回普通空格切分。因此带空格的字符串值要写进引号里，例如：

```text
# 先设置计数器再读取，"hello world" 这种值也建议加引号
SET order:${order_id}:counter 10
SET greeting "hello world"
INCR order:${order_id}:counter
GET order:${order_id}:counter
```

这段命令会依次执行 4 条 Redis 命令，`${order_id}` 在整段发送前被替换为实际变量值。解析后至少要有一条有效命令，否则报 `Redis命令不能为空`。

执行产出要注意两点，尤其是列表返回值会被展开：

- `redis_data`：`bytes` 转 UTF-8、`dict` 作单项；**list 返回值会被平铺进总列表**。
  - 例如先 `SET` 得 `True`、再 `LRANGE` 得 `['a','b']`，合并结果是 `[True,'a','b']`。
- `redis_count` 是**平铺后列表的元素数**，不一定是命令行数。会话变量同样写 `variable_name` 和 `变量名_count` 两个 key。

容错与查到即止规则：

- `redis_searched=True` 时，`redis_data` 里有任一非空值（非 `None`、非空容器、非纯空白串）就停止后续操作。
- 命令执行异常会记入 `error`、标失败并继续下一条；但配置缺失、库号为空或应用不匹配等前置错误会直接中止整步。

「提取」页 `source` 选某个 `variable_name` 时，JSONPath 直接对 `redis_data` 列表求值，写 `$[0]` 或 `$[*]`（推荐 `$[0]`）。

Redis「断言」页也能选 `variable_name`（不是固定变量池），表达式同样相对该条的 `redis_data` 列表写。

## 9. 引用公共脚本与引用公共接口（`quote_public_script` / `quote_public_api`）

「引用」就是运行时临时把另一个公共用例的步骤树拉过来执行，而不是把它的步骤复制进你的用例。两种引用看起来相似，但变量池是否隔离、能不能追加配置差别很大：

| 对比项 | 引用公共脚本 | 引用公共接口 |
|---|---|---|
| 前端 `type` / 步骤类型中文值 | `quote_public_script` / `引用公共脚本` | `quote_public_api` / `引用公共接口` |
| 目标 `case_type` | 只能是 `公共脚本` | 只能是 `公共接口` |
| 必填字段 | `quote_case_id`（目标用例 ID，整数 `>=1`） | `quote_case_id`（整数 `>=1`） |
| 壳上的变量 / 提取 / 断言追加 | **不支持合并**进内层，内层内容保持只读复用 | **支持合并**进被引用接口内**每个 HTTP/TCP 根步骤**；非 HTTP/TCP 根步骤不合并 |
| 合并细节 | 不合并 | `defined_variables`：宿主追加项同 key 时替换原项并放到列表末尾；提取和断言：保留原列表，在末尾追加宿主项（追加面板中原数据行/卡带 `_locked` 锁定不可拖且保持在前面，宿主追加项之间可拖动换序） |
| 壳挂数据源 | **不允许** | **允许**；数据挂在宿主用例下（`宿主 case_id + 引用壳 step_code`），只作用于本次引用链的内层请求 |
| 会话变量池关系 | **半隔离**：执行时先用被引用脚本的初始池建独立池跑，跑完（含异常退出时 `finally`）把整个引用池按 key 合并回宿主，同名覆盖宿主；宿主独有 key 保留 | **共享池**：先解析被引用接口初始变量池并并入宿主（同名覆盖宿主），随后内层步骤直接在宿主池上读写，产出即时可见 |

> **引用壳 `step_name` 限制与改名路径**：两种引用壳都属于全用例不可重名的受限类型。选择公共用例后，壳步骤名自动取被引用的 `case_name`；右侧引用面板是只读「用例信息」卡，**没有步骤名称输入框**。因此多次引用同一个公共脚本/接口（默认壳名必然相同），或壳名与其他受限步骤重名时，保存会被拦截；需切到「源数据模式」修改对应壳的 `step_name`，点「应用」再切回步骤树保存。

两种引用的初始池口径相同：以用例自身的 `case.session_variables` 为基底，再用树内用户变量项覆盖合并后顺序解析。

公共脚本在全新独立池里执行，所以引用运行期间看不到宿主原有会话变量。

怎么选：

- 希望一组公共步骤自己跑完、只把结果和初始变量回写，且不互相污染临时变量，用**引用公共脚本**。
- 只是复用一个标准请求报文，还要在引用处追加自己的请求变量、提取规则或断言，或给它喂数据矩阵，用**引用公共接口**。

共同执行规则：

- 按 `quote_case_id` 查询 `state__not=1` 且类型匹配的用例；查不到或类型不对会报 `引用用例ID: ...不存在或用例类型不属于(...)`。
- 内层根步骤按 `step_no` 升序执行，子结果挂在引用壳 `result.children` 下。
  - 子步骤返回失败结果时，引用壳标失败并继续下一个兄弟步；遇到 `stop_case_execution=True` 才中断剩余内层步骤。
  - 未被内层执行器自行捕获的严重参数异常会直接上抛，使引用壳整体失败。
- 被引用用例没有根步骤时，记日志 `用例(id=...)暂无任何可执行步骤数据` 后直接返回，引用壳保持成功且不执行子步。
- 引用执行期间，内层请求默认**不加载它自己原属步骤的数据源**；只有「引用公共接口壳自己挂的数据源」会预载快照给内层用。
  - 当前数据集名在壳快照里没命中时，记日志且不做数据替换。
- 引用壳本身不能挂子步骤，可放进循环或条件分支里；源 JSON 给它塞非空 `children` 会在「应用」时直接报错。
  - 公共族禁止包含引用步骤（报 `用例类型为(...)时不允许引用其他脚本`），正常数据不会有多层嵌套引用。
- 添加引用会打开选择抽屉，可多选一次插入多个壳，也可切成复制步骤模式；已放好的壳支持重选。`quote_steps` 只是展示缓存，运行时始终按 `quote_case_id` 拉库里的最新树。

## 10. 断言（`断言`，`assert`）与提取（`提取`，`extract`）

这两个独立步骤不依附 HTTP/TCP，专门用来在流程中途检查或加工**当前变量池**。两者的规则卡片都支持直接按住卡片非输入区域整卡拖动换序，卡片顺序就是实际执行顺序（提取同名规则后写覆盖先写，断言逐项跑完再汇总），单击标题仍为折叠/展开。

### 10.1 独立断言步骤（`assert`）

用来确认前面步骤产出的变量是否符合预期，不改写会话变量池。

1. 配 `step_name`（默认「断言」）和 `assert_validators`，**至少 1 条**。空规则运行期报：`【断言】缺少必要配置: assert_validators`
2. 「断言对象」固定为 `变量池` 且置灰（后端也兼容键名 `session_variables`）。
3. `expr` 写相对整个变量池字典的 JSONPath，必须以 `$` 开头：

- `$.token`：取 `token` 变量；只写 `token` 会报 `必须以$.字符开头`。
- `$.user.name`：取 dict 变量 `user` 下的 `name`。
- `$.items[0].id` 或 `$.items[*].id`：数组下标或通配。单命中返回标量，多命中返回列表。

断言字段只有 `name`、`source`、`expr`、`operation`、`except_value`，**没有 `index`**。`operation` 用第 4 节的 16 个比较符。

断言列表元素请把下标写进 JSONPath（如 `$.items[0]`）；断言整段列表则直接把 `except_value` 写成对应数组。

下面示例依次检查令牌已生成、扣款状态成功、订单号在白名单内。注意 `属于集合` 的期待值写成 JSON 数组字符串：

```json
{
  "step_no": 6,
  "step_name": "校验登录与扣款结果",
  "step_type": "断言",
  "assert_validators": [
    {
      "name": "令牌已生成",
      "source": "变量池",
      "expr": "$.access_token",
      "operation": "不为空",
      "except_value": null
    },
    {
      "name": "扣款状态成功",
      "source": "变量池",
      "expr": "$.pay_result.status",
      "operation": "等于",
      "except_value": "SUCCESS"
    },
    {
      "name": "订单号属于白名单",
      "source": "变量池",
      "expr": "$.order_no",
      "operation": "属于集合",
      "except_value": "[\"A001\", \"A002\"]"
    }
  ]
}
```

所有断言项都会跑完再汇总；只要存在失败项，管线就会抛出失败汇总（形如 `【断言验证】共计N个断言失败`），独立断言步骤 `success=False`，但已有的会话变量不会被清除。

### 10.2 独立提取步骤（`extract`）

用来从当前变量池里重新挑出一部分值，存成更好用的变量名。例如从 `user_rows` 数组里提出第一条用户 ID 供后面接口用。

- 配 `step_name`（默认「提取」）和 `extract_variables`，**至少 1 条**。空规则前端提示补提取规则，运行期报 `【提取】缺少必要配置: extract_variables`。
- 面板来源固定为「变量池」，落库 `source` 写 `变量池` 或 `session_variables` 都能命中后端变量池提取器。
- 规则虽有 `name/source/expr/scope/index` 五字段，但「变量池」来源**只读 `expr`**，忽略 `scope` 和 `index`。

具体写法和坑位：

- `name` 必填，是新变量的 key；`expr` 必填且必须以 `$` 开头。想拿整个查找字典可以写 `$`；写单个值写 `$.变量名` 或 `$.变量名[0]`。
- **不能用 `scope='ALL'` 省掉 `expr`**：变量池提取不做 `ALL` 短路，缺表达式报 `参数[expr]是必须的`；深度校验按 ALL 放行也会在运行期失败。
- 数组下标写进 `expr`（如 `$.user_rows[0].id`），`index` 字段不会截取；`scope` 和 `index` 保持默认 `SOME` 与 `null` 即可。
- 查找字典合并了局部和会话变量（会话覆盖同名局部）。提取值会写回会话池；但有一项失败就整批报错，本批新值不写入。

下面示例从会话池 `user_rows` 里分别提取第一条用户 ID 和全部用户 ID 列表：

```json
{
  "step_no": 7,
  "step_name": "从会话池整理后续入参",
  "step_type": "提取",
  "extract_variables": [
    {
      "name": "first_user_id",
      "source": "变量池",
      "expr": "$.user_rows[0].id",
      "scope": "SOME",
      "index": null
    },
    {
      "name": "all_user_ids",
      "source": "变量池",
      "expr": "$.user_rows[*].id",
      "scope": "SOME",
      "index": null
    }
  ]
}
```

执行成功后，`${first_user_id}` 是单个标量，`${all_user_ids}` 是数组列表，后续步骤可直接引用。

## 11. 组合示例：循环里做条件判断，循环后统一断言

下面用一个常见场景串起本章步骤：遍历一批用户 ID，把正数 ID 交给业务处理并记录最后一个有效 ID，非正数 ID 单独记录标记，循环结束后再统一检查最终结果。

1. 放一个「用户变量」步骤，配置 `user_ids = [1, 2, 0]`。
2. 放一个「循环结构」，选列表循环：
   - `loop_iterable` 填 `${user_ids}`，`loop_value` 填 `uid`，`loop_index` 保持 `loop_index`。
   - `loop_on_error` 选 `中断循环`，循环内放一个「条件分支」。
3. 在条件分支的 `if` 分支里判断 `condition_expr=${uid}`、`condition_compare=大于`、`condition_value=0`：
   - 分支下放一个「用户变量」，写 `last_positive_uid = ${uid}`（实际业务中可换成调用处理接口，并用提取步骤保存结果变量）。
4. 在 `else` 分支下放一个「用户变量」，写 `last_non_positive_uid = ${uid}`。按固定 `else` 条件逻辑它会接住 `0`。
5. 循环后放独立「断言」，来源选 `变量池`，用 `$.last_positive_uid` `等于` `2` 校验结果。

跑完后 `last_positive_uid` 是最后写入的正数 `2`，`last_non_positive_uid` 是 `0`，最终断言通过。

若输入全是非正数，`last_positive_uid` 根本不会生成，断言会因路径不存在失败。复杂汇总建议用 Python 基于 `session_variables` 一次算清再断言。

## 12. 常见报错与排查表

| 报错或现象 | 所属步骤 | 原因与处理 |
|---|---|---|
| `【循环结构】请明确循环模式(仅允许选择: 次数循环, 列表循环, 字典循环, 条件循环)` 或 `【循环结构】请明确异常处理策略(仅允许选择: 继续下一次循环, 中断循环, 停止整个用例执行)` | 循环结构 | `loop_mode` 或 `loop_on_error` 为空，检查面板 radio 是否选中合法中文枚举值 |
| `参数[loop_maximums]字面量必须为1-100的正整数` 或 `参数[loop_maximums]必须为1到100之间的整数` | 次数循环 | 次数越界、为小数或布尔；次数硬上限 100，更长的清单请用列表循环并确认迭代源可迭代 |
| `列表循环: 参数[loop_iterable]值类型不被允许` 或 `字典循环: 参数[loop_iterable]值类型不被允许` | 列表 / 字典循环 | 变量实际是普通字符串或类型不匹配；先用 Python 或提取整理成数组/字典，纯 `${var}` 要指向真正的列表或字典变量 |
| 循环内或嵌套循环变量互相覆盖，或报变量 key 校验错误 | 循环结构 | 内外层共用了 `loop_index` 等变量名，或把循环变量名清成了空；分别命名并保留非空默认名 |
| 条件循环报 `循环次数超过最大限制100` | 条件循环 | 条件一直没变 false 或子步骤没更新判断变量；在子步骤里更新依赖变量，并设置合理的正秒数 `loop_timeout` |
| `不允许包含子步骤` | 非容器步骤 | 给 HTTP、Python、引用等非容器步骤塞了 `children`；只让循环结构和条件分支包含子级 |
| Python 报 `代码长度超限`、非法依赖导入或 `不允许定义class或async函数` | Python | 代码超过 65536 字符，或用了白名单外模块、class、async；精简代码，只做纯计算和数据整形 |
| Python 报 `仅支持定义一个函数作为入口` 或 `返回值类型不被接受` | Python | 平铺了多个顶层函数（含导入的 Python 函数），或返回字符串/数字/非 dict 列表；辅助函数放进唯一入口函数内部，返回 `dict` 或 `list[dict]` |
| Python 报 `NameError` 或代码里残留 `${...}` | Python | 直接写了裸变量名，或引用了未定义的 `${var}`；改用 `session_variables.get('key')` 或先在前置步骤定义变量 |
| Python 报 `禁止使用该模块能力: attrgetter`、`不允许访问下划线开头/帧自省属性` 或 `禁止改写模块属性` | Python | 碰了沙箱封禁的模块函数、私有属性或尝试改模块属性；改用显式循环、推导式和字典取值 |
| DB / Redis 报 `所属应用...不一致`、主机/端口为空、未维护数据库名称或库号为空 | DB / Redis | 某条操作的 `project_id` 与 `config_mode` 所属应用不一致，或环境配置没填全连接信息；这类错误会中止后续操作，需在该条重新选对同应用配置并补齐环境配置 |
| 引用报 `引用用例ID: ...不存在或用例类型不属于(...)` | 引用步骤 | 引错了目标类型（拿引用公共脚本指向公共接口）、目标被软删或 `quote_case_id` 填错；重新在选择抽屉里选对应类型的公共用例 |
| 断言或提取报 `必须以$.字符开头`、`匹配失败` 或变量池路径不存在 | 断言 / 提取 | `expr` 写成了裸变量名 `token` 而不是 `$.token`，或前面步骤根本没产出该变量；先在调试详情确认变量池里实际的 key 和结构 |
