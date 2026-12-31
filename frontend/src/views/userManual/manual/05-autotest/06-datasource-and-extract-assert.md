---
title: 数据源、变量提取与断言
category: autotest
order: 6
summary: 讲解数据源四分区矩阵、Luckysheet 保存、变量占位符优先级、变量提取 index 双语义与十六种断言口径。
updatedAt: "2026-12-31"
keywords: [数据源矩阵, Luckysheet, 变量提取, JSONPath, XPath, 正则分组, 断言操作符, 会话变量池]
entryPath: /autotest/testcase
relatedFiles:
  - backend/applications/autotest/services/autotest_data_source_parser.py
  - backend/applications/autotest/services/autotest_runtime/exchange/extractors.py
  - backend/applications/autotest/services/autotest_runtime/exchange/assert_compare.py
  - backend/applications/autotest/services/autotest_runtime/placeholders/resolver.py
  - frontend/src/components/autotest/StepDataSourcePanel.vue
  - frontend/src/utils/autotestExtractAssert.js
  - frontend/src/components/autotest/StepExtractPanel.vue
  - frontend/src/components/autotest/StepAssertPanel.vue
  - frontend/src/composables/step-editor/useDictCardSort.js
---

## 1. 功能入口与使用前提

本章讲 [HTTP/TCP 步骤](./03-http-and-tcp-steps.md)里的「DataSource」「变量」「提取」「断言」四个区域，也适用于独立「提取」「断言」步骤，统一走提取断言管线执行。

开始前先确认三点：

1. **先保存步骤**：数据源面板要求步骤已有 `step_id` 或 `step_code`。未保存时卡片提示「请先保存步骤后再使用数据源」。
2. **确认宿主类型**：普通 HTTP/TCP 步骤可挂数据源；用户脚本里的「引用公共接口」壳步骤也可以。公共脚本、公共接口用例本身不能挂数据源。
3. **规则必填项要齐**：提取必填名称、来源，部分提取（`SOME`）还要填路径；断言必填名称、来源、表达式、操作符。前端保存和调试前会先做这道校验。

## 2. 数据源四分区与矩阵方向

数据源落库的 `dataset` 是「场景名 → 四分区字典」，键固定为小写 `head`、`body`、`assert_head`、`assert_body`（空分区补 `{}`）。表格标签大小写不敏感，解析后统一转小写。

| 分区键 | 作用对象 | 键的写法与取值规则 |
| --- | --- | --- |
| `head` | 请求头 | 键写 `$.头名称`（如 `$.Token`），匹配请求头不区分大小写，写回保留原键名；**只替换已存在的请求头** |
| `body` | JSON 体、查询参数、表单或 XML | JSON/参数/表单用 JSONPath（如 `$.user.age`）；XML 用 XPath（如 `./item`，语法参见[XPath解析](../10-toolbox/09-xpath-tester.md)）；只改已命中路径，未命中记日志跳过 |
| `assert_head` | 响应头 | 键为 JSONPath（如 `$.Content-Type`），值是期望文本；固定按「等于」比较，追加在步骤自身断言之后；无响应头时整块跳过 |
| `assert_body` | 响应正文 | 按键前缀选来源：`$.` 走 JSONPath，`./` 或 `//` 走 XPath，其余前缀走正则；固定按「等于」比较 |

`body` 替换还有几条规则：

- **时机早于占位符解析**：先做数据驱动替换，再解析 `${...}` 占位符。
- **参数和表单也参与命中**：`params`、`form-data`、`x-www-form-urlencoded` 通道同样按 JSONPath 替换；`form-data` 里 `type=file` 的文件字段不进模板。
- **写回位置**：RAW/未指定类型且正文是 JSON 文本时回写 `request_text`；XML 也替换 `request_text`，缺 `Content-Type` 时补 `application/xml; charset=utf-8`。

`assert_body` 最容易错在键前缀：

- 键以 `$.` 开头才走 JSON 断言；JSON 路径不以 `$` 开头会报「必须以$.字符开头」。
- 键写普通单词（如 `code`）会被当**正则表达式**，在响应文本里取首个匹配串 `group(0)`，再与期望值比「等于」，不是直接拿整段响应做包含判断。
- 正则表达式可先用[Regex解析](../10-toolbox/07-regex-tester.md)工具验证。

### 2.1 水平模式与垂直模式

矩阵方向 `axis` 只有 `0`（水平）和 `1`（垂直）两个取值，前端默认空白模板为垂直模式（`1`）。

| 方向 | `axis` | 场景位置 | 分区与字段位置 | 解析规则 |
| --- | --- | --- | --- | --- |
| 水平模式 | `0` | 第 0 列第 1 行起，每行一个场景 | 第 0 行第 1 列起横向排列 | 分区标签列只切换当前分区，本身不存字段；其后到下一标签前的列归入该分区；同分区同名字段后者覆盖前者 |
| 垂直模式 | `1` | 第 0 行第 1 列起，每列一个场景 | 第 0 列第 1 行起纵向排列 | 字段行按当前分区归类；`HEAD`/`BODY` 标签行单元格在 **xlsx 导入**时可解析多行 `键:值` 文本块，`ASSERT_HEAD`/`ASSERT_BODY` 标签行不解析字段 |

空场景名或空白的第 0 列会被跳过，没有任何非空字段值的场景也会被剔除。全部场景为空时，保存报 `数据源场景数据为空, 请至少填写一个场景的字段值`。

分区标签所在的单元格始终保留标签文字，前端也会拦截删除 `HEAD/BODY/ASSERT_HEAD/ASSERT_BODY` 保护行。

- **在线编辑保存**：标记行的整行数据格都会被清空。所以**不要把字段值写在 `HEAD`/`BODY` 标签行里**。
- **直接导入 `.xlsx`**：导入链路不清空标记行，`HEAD`/`BODY` 标签行里的多行 `键:值` 文本块会被额外读入。

### 2.2 单元格取值与特殊文本

- **空单元格不覆盖原值**：`None`、NaN、空串 `""` 落库时直接省略。纯空白单元格会被加保护标记保留为空格，「一个空格」算有效值。
- **落库一律转字符串**：布尔转小写 `true`/`false`，整数浮点去掉 `.0`；旧版前导单引号 `'` 读取时剥掉。
- **注入按原字段类型适配**：报文原值是 `int`、`float`、`bool` 才转对应类型；原值是字符串就保持字符串。

| 单元格特殊文本 | 注入与断言中的含义 |
| --- | --- |
| `#空字符串` | 展开为空字符串 `""` |
| `#NULL`（大小写不敏感） | 展开为 JSON 空值 `null` |
| `#单个空格` | 展开为一个空格 `" "` |
| `#不发送` | 请求侧删除对应头字段或 JSONPath 字段；在断言期望值里**不展开**，只按普通字符串比较 |

前三种特殊文本既用于请求报文注入，也用于数据驱动断言期望值的展开（例如期望值写 `#NULL` 可断言字段为 `null`）。

## 3. Luckysheet 编辑、保存与「更多」菜单

数据源表格使用 Luckysheet 渲染。保存时会取回当前表格数据并拼上表头行；若组件尚未就绪或刚切换步骤销毁了实例，则使用本地缓存的矩阵，避免丢编辑内容。

常用操作的行为边界：

- **保存入口**：「更多 → 保存数据源」会立即校验并保存；步骤树整体保存、切换步骤前也会跟踪保存未落盘的数据源修改。
- **防空覆盖**：全空场景不会落库，防止默认空白模板把已有数据源覆盖掉。
- **切换矩阵方向**：点击后立即把当前矩阵转置并标为未保存，**仍需保存**才写入数据库。后端按分区标记识别真实方向，声明的 `axis` 与矩阵结构冲突时以分区标记为准。
- **同步报文字段**：以数据库已存矩阵为基准补齐新字段并保留原场景值。若有未保存改动会弹确认框，确认后这些本地改动被覆盖。
- **导入与导出**：「导入数据源」只接受 `.xlsx`，选文件后立即上传落库并刷新表格；「导出数据源」下载当前步骤数据源，`数据源模板下载` 按当前报文生成默认模板。
- **导入正交易场景**：只在本地插入名为 `正交易场景` 的新场景，重名会警告拦截。自动填入 `HEAD`、`BODY` 的报文原始值，断言分区留空，需保存后生效。
- **解绑**：调用 `DELETE /autotest/data_source/delete` **物理删除**数据源记录（不可恢复），同时清空步骤上的 `data_source_id`、数据源名称与描述指针。

`cache_key`（`dataset_{case_id}_{step_code}`）只是落库标识与对账键。执行时按 `case_id + step_code + dataset_name` 直接查 MySQL，**不读 Redis**。

## 4. 可挂数据源的范围与公共用例限制

| 宿主场景 | 能否挂数据源 | 说明 |
| --- | --- | --- |
| 普通用户脚本里的 HTTP、TCP 请求步骤 | 可以 | 步骤需已保存；同一 `(case_id, step_code)` 在数据源表唯一 |
| 用户脚本里的「引用公共接口」壳步骤 | 可以 | 数据源挂在宿主 `case_id + 引用壳 step_code` 下，执行时预载为快照供壳内层 HTTP/TCP 消费 |
| 用户脚本里的「引用公共脚本」壳步骤 | 不可以 | 面板不开放挂载；引用公共脚本链执行时加载器直接跳过数据源 |
| 公共接口用例（`case_type=公共接口`） | 不可以 | 报「公共脚本/公共接口不允许使用数据源」；公共接口本身还要求只有 1 个无子结构的 HTTP/TCP 根步骤 |
| 公共脚本用例（`case_type=公共脚本`） | 不可以 | 同样禁挂数据源，也不允许再引用其他公共脚本或公共接口 |
| 非 HTTP/TCP 步骤（Python、数据库、循环等） | 不可以 | 报「仅支持对HTTP/TCP请求步骤使用数据源」 |

两类引用步骤的变量池规则不同，也会影响提取结果的存放位置：

- **引用公共接口**：共享宿主会话变量池。内层提取结果留在宿主池里，引用侧同名值会覆盖宿主原值。
- **引用公共脚本**：使用半隔离会话池。进入时暂存宿主池、换用公共脚本自身初始池，退出后把引用池按同名覆盖回灌宿主。

引用壳执行的内层步骤树来自数据库按 `quote_case_id` 实时查询，**不是**宿主编辑器里尚未保存的内层草稿。更多合并细节见[《逻辑控制与脚本类步骤》](./04-logic-and-script-steps.md)。

## 5. 数据源执行顺序与矩阵示例

HTTP 步骤拿到当前 `dataset_name` 对应的场景后，按固定顺序处理：

1. 用 `head`/`body` 替换请求头和报文。
2. 解析报文与请求头里的 `${...}` 占位符。
3. 发送请求，执行步骤自身的提取和断言。
4. 追加 `assert_head`/`assert_body` 数据驱动断言。

如果本次没选数据集，或该场景四个分区全空，就跳过数据驱动替换和追加断言，步骤自身的提取断言照常执行。

### 5.1 垂直矩阵示例（场景为列）

| 第 0 列 | 正常下单 | 缺货反例 |
| --- | --- | --- |
| `HEAD` |  |  |
| `$.Authorization` | Bearer test-token-a | Bearer test-token-b |
| `BODY` |  |  |
| `$.skuId` | 1001 | 1002 |
| `$.count` | 2 | 99 |
| `ASSERT_HEAD` |  |  |
| `$.Content-Type` | application/json | application/json |
| `ASSERT_BODY` |  |  |
| `$.code` | 0 | 40001 |

`正常下单` 场景解析后落库的 `dataset` 片段如下：

```json
{
  "head": {
    "$.Authorization": "Bearer test-token-a"
  },
  "body": {
    "$.skuId": "1001",
    "$.count": "2"
  },
  "assert_head": {
    "$.Content-Type": "application/json"
  },
  "assert_body": {
    "$.code": "0"
  }
}
```

`$.count` 存的是字符串 `"2"`：若请求体原字段 `count` 是数字，类型适配器会把它转成整数 `2`。`assert_body` 的期望值 `"0"` 与响应数值 `0` 在「等于」比较中也会判为相等。

### 5.2 水平矩阵示例（场景为行）

| 第 0 行第 0 列留空 | `HEAD` | `$.Authorization` | `BODY` | `$.skuId` | `ASSERT_BODY` | `$.ok` |
| --- | --- | --- | --- | --- | --- | --- |
| 正向场景 |  | Bearer test-token-a |  | 1001 |  | true |

水平表里 `HEAD`、`BODY`、`ASSERT_BODY` 三列只是分区切换开关，真正生效的是紧跟其右的 `$.Authorization`、`$.skuId`、`$.ok` 列。

## 6. 变量占位符语法与作用域优先级

占位符写成 `${...}`，匹配规则为 `\$\{([^}]+)}`：花括号内不能再有 `}`，两侧空白会先去掉。请求 URL、请求头、参数、JSON/XML 正文、变量值和断言期望值里都能用。

### 6.1 变量、函数调用与算术

| 花括号内容 | 解析方式 | 示例 |
| --- | --- | --- |
| 普通变量名 | 查变量池取值 | `${user_id}`、`${token}` |
| 含 `(` 和 `)` 的调用串 | 调内置工具函数；只支持关键字参数，参数值须为 Python 字面量，不支持位置参数和 `**kwargs` | `${generate_uuid()}`、`${generate_random_int(min_=1, max_=100)}` |
| 纯算术算式 | 占位符全为数值（不含布尔）时做四则运算，结果仍输出字符串；整数浮点不带 `.0`，失败则回退字符串拼接 | `${count}+1`、`(${a}+${b})/2` |

> **提示**：函数参数里的布尔值要写 Python 字面量 `True`/`False`，不能写 JSON 风格的 `true`。参数不合法会报「参数仅支持字面量」并保留原 `${...}` 文本。

### 6.2 两个变量池与查找优先级

引擎上下文里有两类变量：

- `defined_variables`：当前步骤「变量」页签的局部变量，加上当前步骤的内置变量。
- `session_variables`：跨步骤累积的会话变量池（上游提取结果也写在这里）。

同名时谁优先，要看你在哪里引用它：

1. **`${name}` 占位符：局部变量优先**。`defined_variables` 盖过 `session_variables`。变量值为 `null`（Python `None`）也算已定义，不再找同名会话变量，拼字符串时输出空串。
2. **局部变量可先求值**：注入前会先解析局部变量值里的占位符，因此值里能引用 `${SERVER_HOST}` 等内置变量或其他已定义变量。
3. **「变量池」来源提取/断言：会话变量优先**。查找表用会话变量覆盖局部变量，方向与 `${name}` 相反（单步 HTTP 调试初始字典相反，见[《用例调试与执行结果面板》](./08-debug-execution.md)）。表达式用 JSONPath（如 `$.token`）。
4. **先提取、后断言**：本步提取成功值先写进会话变量池，再跑断言。本步断言可直接引用 `${刚提取的名}` 或 `$.刚提取的名`，后续步骤同样可读。
5. **失败不覆盖、不回写定义**：失败提取项不写入变量池，不会用 `None` 冲掉已有值。结果只存运行时变量池与明细快照，**不反写**步骤或用例的变量定义。

### 6.3 内置变量与解析失败回退

HTTP/TCP 请求步骤执行时会注入 5 个内置变量（只在运行时局部变量里，不落步骤库）：

| 内置变量名 | 取值来源 |
| --- | --- |
| `SERVER_HOST`、`SERVER_PORT` | 平台后端服务配置的主机与端口，转字符串 |
| `TARGET_HOST` | 当前步骤执行配置快照的主机，剥掉 `http://`、`https://` 并去首尾空白 |
| `TARGET_PORT` | 执行配置快照端口转字符串；未配置端口时不注入 |
| `TARGET_PATH` | HTTP 取 `request_url` 去空白后的原值；TCP 固定注入空字符串 `""` |

- **不覆盖用户同名变量**：局部或会话变量里已有同名 key 时跳过注入。
- **取不到值就不注入**：值为 `None`（如绝对 URL 没有有效配置快照时的 `TARGET_HOST`）记「内置数据获取失败」日志并跳过；空串 `""` 是合法值，照常注入。
- **占位符没定义不阻断请求**：`${name}` 查不到时保留原样 `${name}` 文本，并记「【参数替换】获取数据异常」日志。
- **复杂值拼接**：数组或对象嵌入字符串（如 `前缀${obj}`）会序列化成紧凑 JSON 字符串；`None` 拼成空串。字典只递归替换值，**不替换键名**里的占位符。

## 7. 变量提取：来源、`scope` 与 `index`

![步骤面板「提取」页签实景（变量名、数据源与 JSONPath 表达式列表）](./images/extract-tab-panel.png)

提取规则字段为 `name`、`source`、`expr`、`scope`、`index`。`scope` 取 `SOME`（部分提取）或 `ALL`（全部提取），后端去空白转小写判断，`all` 返回整段数据，其余按 `SOME` 处理。

`SOME` 必须填 `expr`；`ALL` 通常可省略 `expr`，唯一例外是**变量池来源**：无论 `ALL` 还是 `SOME` 都要求 `expr` 非空并按 JSONPath 取值，不会直接返回整个变量池。

面板上每条提取是一张卡片（默认折叠，点标题展开/收起），支持**整卡拖动换序**：按住卡片标题栏或卡片内非输入区域拖动即可，卡片上没有额外的拖拽手柄图标。输入框、下拉框、开关和复制/删除按钮区域不会触发拖动，换序后每张卡的展开/折叠状态保持不变。卡片顺序即提取管线逐条处理的顺序；被锁定的原数据卡（`_locked`）不可拖动且保持原位，追加卡片之间可自由调整先后。

### 7.1 提取来源清单

`source` 在后端会去空白转小写后匹配，因此大小写不敏感；下表列出前端选项文案及其后端小写键。

| 前端选项（后端小写键） | 取值素材与表达式语言 | `index` 是否生效 |
| --- | --- | --- |
| `Response Json` / `Request Json` | 响应/请求已解析 JSON（请求 JSON 取已解析载荷）；JSONPath，必须以 `$` 开头 | 是，按结果列表下标 |
| `Response Xml` / `Request Xml` | 响应/请求正文剥离报文头后按 XPath 查所有匹配（前端下拉显示 `XML`，提交后统一小写匹配） | 是，但缺省取最后一项 |
| `Response Text` / `Request Text` | 正文原文，正则跨行搜索（`.` 可匹配换行）且只取**首个匹配** | 是，含义是正则分组号 |
| `Response Headers` / `Request Headers` | 请求头/响应头字典，用 JSONPath（如 `$.Content-Type`） | 否 |
| `Response Cookie` / `Request Cookie` | 响应 Cookie 字典；请求 Cookie 缺省时从请求头 `Cookie` 解析 | 否 |
| `Request Form-Data` | `x-www-form-urlencoded` 与 `form-data` 合并字典，用 JSONPath | 否 |
| 变量池（`变量池` 或 `session_variables`） | 变量查找字典，用 JSONPath | 否 |
| 数据库/Redis 步骤的存储变量名（非上述来源键时回退） | 在执行结果列表里找 `variable_name` 包含该来源名的项，取其 `sql_data` 或 `redis_data` 再按 JSONPath 取值；找不到报「未找到存储变量[...]对应的执行结果」 | 目标值是列表时参与 |

[JSONPath](../10-toolbox/08-jsonpath-tester.md) 还有两个实用能力：

- **中文等非 ASCII 键名**：点号写法解析失败时会自动改写成 `['键名']` 括号形式重试。
- **二段式 `outer@JSON@inner`**：适合外层字段的值是一段转义 JSON 字符串。第一段必须在整份文档里唯一命中，值是 JSON 字符串、`dict` 或 `list`；第二段省略 `$` 时会自动补成 `$.第二段`。

### 7.2 同样叫 `index`，含义却不同

一句话记清：**JSON/XML 的 `index` 是「第几个匹配结果（从 0 起算）」，正则的 `index` 是「第几号捕获括号」**，与第几次匹配无关。正则只搜首个匹配，`index=0` 是整个匹配串 `group(0)`，不是第 1 个括号。

先看三行对照例子（均为 `scope="SOME"`）：

| 来源与输入 | 表达式与 `index` | 提取结果 |
| --- | --- | --- |
| JSON：`{"id": [101, 102]}` | `expr: "$.id[*]"`，`index: 1` | `102`（第 2 个匹配项） |
| XML：`<r><v>a</v><v>b</v></r>` | `expr: "//v"`，`index` 留空 | `"b"`（缺省取最后一个匹配元素） |
| Text：`"token":"abc.def"` | `expr: "\"token\":\"([a-z]+)\\.([a-z]+)\""`，`index: 2` | `"def"`（第 2 个捕获分组） |

完整的 `index` 规则如下（schema 中 `index` 为可空整数）：

| 来源（`SOME`） | `index` 为 `null`（省略） | `index = 0` | `index = 正整数 N` | `index = 负数` |
| --- | --- | --- | --- | --- |
| JSON | 单命中返回值本身，多命中返回列表 | 结果是列表时取第 1 项，否则原样返回 | 列表第 N+1 项；N 超出长度报「数组越界」 | 倒数第 1 项（`-1`）或倒数第 2 项（`-2`）；超出负范围因列表下标越界记为失败 |
| XML | **取最后一个匹配元素** | 第 1 个匹配元素 | 第 N+1 个匹配元素；N 超出长度报「数组越界」 | 倒数第 1 项等；负数超出范围报 XPath 执行失败（底层为列表下标越界） |
| Text 正则 | 整个匹配串 `group(0)` | 也是 `group(0)` | 第 N 个捕获分组 `group(N)`，N 大于分组数报分组越界 | `-1` 取最后一个捕获分组，`-2` 取倒数第二个分组；负数绝对值超过分组数报分组越界 |
| Headers/Cookie/表单/变量池 | 按 JSONPath 返回结果 | 忽略 `index` | 忽略 `index` | 忽略 `index` |

补充三点：

- XML 叶子节点返回元素文本，带子节点的元素返回序列化 XML 片段。
- 前端「继续提取」开关打开后数字输入框设了 `min=0`，界面上只能填非负整数；提示文案虽提到 `-1`，负数需通过步骤 JSON 源码维护。
- 同一批次里同名提取规则都成功时，后写覆盖先写。

### 7.3 可照抄的提取 JSON

假设响应正文为：

```json
{
  "token": "abc.def.ghi",
  "data": {
    "orders": [
      {"id": 101, "amount": "0012"},
      {"id": 102, "amount": "15.5"}
    ]
  },
  "meta": "{\"region\":\"cn-east\",\"zone\":\"a\"}"
}
```

可直接放入 `extract_variables` 的规则组合：

```json
[
  {"name": "access_token", "source": "Response Json", "scope": "SOME", "expr": "$.token", "index": null},
  {"name": "second_order_id", "source": "response json", "scope": "SOME", "expr": "$.data.orders[*].id", "index": 1},
  {"name": "last_order", "source": "Response Json", "scope": "SOME", "expr": "$.data.orders[*]", "index": -1},
  {"name": "region_from_embedded", "source": "Response Json", "scope": "SOME", "expr": "$.meta@JSON@$.region", "index": null},
  {"name": "regex_second_group", "source": "Response Text", "scope": "SOME", "expr": "\"token\":\"([a-z]+)\\.([a-z]+)\\.([a-z]+)\"", "index": 2}
]
```

预期结果：

- `access_token` 得到 `"abc.def.ghi"`，后续请求头可写 `Authorization: Bearer ${access_token}`。
- `second_order_id` 的表达式命中 `[101, 102]`，`index=1` 得到整数 `102`。
- `last_order` 得到最后一笔订单对象 `{"id": 102, "amount": "15.5"}`。
- `region_from_embedded` 解析 `meta` 内嵌 JSON，得到 `"cn-east"`。
- `regex_second_group` 匹配整段 `"token":"abc.def.ghi"`，取第 2 个捕获括号得到字符串 `"def"`。

## 8. 断言来源、比较操作符与类型口径

![步骤面板「断言」页签实景（断言项与表达式配置列表）](./images/assert-tab-panel.png)

### 8.1 断言字段与取值边界

断言卡片与第 7 节提取卡片一样支持整卡拖动换序（同样无手柄图标、点标题折叠、表单控件与按钮上不触发拖动、折叠状态随卡保留）。列表顺序即逐项断言顺序，单项失败记入失败结果并继续执行后面的断言项，全部跑完再汇总。

断言字段固定为 `name`、`source`、`expr`、`operation`、`except_value`（注意拼写不是 `expect_value`）。`operation` 在 schema 层按 16 个枚举校验，非法值直接报参数校验失败。

HTTP 断言来源为第 7.1 节的 11 个报文来源加「变量池」（`source: "变量池"`）。取实际值**固定用 `scope="SOME"`、`index=None`**（断言没有 `index` 参数），多命中时实际值是列表。

先避开四个常见坑：

- **没有「状态码」来源**：下拉和后端都没有 `Response Code`。`response_code` 只在运行时结果对象里，别臆造 `source: "status code"`。校验 HTTP 状态码可用 Python 步骤或断言业务码字段。
- **部分步骤只准选变量池**：独立「断言」、Python 代码和数据库步骤的断言对象固定为「变量池」。独立断言不传请求/响应报文，手改 `source` 成 `Response Json` 会因取不到数据失败。
- **没有「正则匹配」操作符**：选 `Response Text` 并写正则表达式，实际值取首个匹配 `group(0)`，再用「等于」或「包含」比。
- **期望值后解析占位符**：`except_value` 拿到实际值后才解析 `${...}`。`为空`/`不为空` 无需期望值；但 `name`、`source`、`expr`、`operation` 任一为空会被当不完整规则跳过（只记日志）。

### 8.2 十六种操作符分类对照

以下 16 个操作符与后端断言枚举完全一致，可按用途分成五类记忆。

**① 相等与大小比较类**

| 操作符 | 比较规则 | 期望值与注意点 |
| --- | --- | --- |
| `等于` | 类型感知相等：先直接 `==`，不等再标准化；布尔与数字交叉一律不等（`True` 不等于 `1`） | 纯数字整串转 int；含 `.` 的字符串尝试 `float`；`true`/`false`/`null` 不区分大小写转布尔/空；带前导零整数串如 `"000000"` 保留原串 |
| `不等于` | `等于` 取反 | 同上 |
| `大于` / `大于等于` / `小于` / `小于等于` | 两侧去空白都能转数值且均非布尔时按数值比，否则按字符串字典序比 | 允许 `"007"` 这类前导零数字串按 `7` 参与大小比较 |

**② 长度类**

| 操作符 | 比较规则 | 注意点 |
| --- | --- | --- |
| `长度等于` | 有 `len` 取 `len(actual)`，没有则取 `len(str(actual))`，与期望整数比较 | 期望值需能转整数，无法转时该项断言失败；实际值为 `None` 直接判失败 |
| `数组长度等于` | 只有实际值是 `list`/`tuple` 才比元素个数 | 字符串和字典长度相符也判失败；期望非整数判失败不报错 |

**③ 包含与前后缀类（均按字符串处理）**

| 操作符 | 比较规则 | 注意点 |
| --- | --- | --- |
| `包含` / `不包含` | 判断 `str(期望值)` 是否在 `str(实际值)` 里 | 是**子串包含**，不是数组元素包含；要判数组含某元素请取到具体元素或用「属于集合」 |
| `以...开始` / `以...结束` | 判断字符串开头或结尾是否匹配期望值 | 区分大小写 |

**④ 集合类**

| 操作符 | 比较规则 | 期望值写法 |
| --- | --- | --- |
| `属于集合` / `不属于集合` | 判断实际值（按类型感知相等）是否落在期望值集合内 | 支持 `[]`、`{}`、`()` 成对包裹，或原生列表；`[1, "a"]` 优先按 JSON 数组解析保留类型；`{a, b}` 支持中英文逗号并去引号 |

集合写法注意：裸字符串 `a,b`（无包裹符）或 JSON 对象 `{}` 会报格式错误，该条断言记为失败。

**⑤ 空值类**

| 操作符 | 判定为「空」的范围 | 注意点 |
| --- | --- | --- |
| `为空` / `不为空` | `None`、空串 `""`、空的列表/字典/集合/元组 | 纯空格 `"   "` **不算空**；`except_value` 被忽略 |

### 8.3 断言 JSON 组合示例

接第 7.3 节响应（补设响应含 `"code": 0` 与 `"status": "PAID"`），可放入 `assert_validators`：

```json
[
  {
    "name": "业务状态码",
    "source": "Response Json",
    "expr": "$.code",
    "operation": "等于",
    "except_value": "0"
  },
  {
    "name": "令牌非空",
    "source": "变量池",
    "expr": "$.access_token",
    "operation": "不为空",
    "except_value": null
  },
  {
    "name": "列表长度",
    "source": "Response Json",
    "expr": "$.data.orders",
    "operation": "数组长度等于",
    "except_value": "2"
  },
  {
    "name": "状态枚举集合",
    "source": "Response Json",
    "expr": "$.status",
    "operation": "属于集合",
    "except_value": "[\"PAID\", \"SHIPPED\"]"
  },
  {
    "name": "内容类型前缀",
    "source": "Response Headers",
    "expr": "$['Content-Type']",
    "operation": "包含",
    "except_value": "application/json"
  }
]
```

「等于」标准化示例：

- 响应是 `"000000"` 时，期望写 `"0"` 不会误判相等，因为带前导零字符串保留原样。
- 响应是数值 `0` 时，期望写 `"0"` 会判相等。
- 响应顶层是裸数组时可用 `$[0].id` 取第一项字段；对 `$..id` 这类多命中表达式不加索引，实际值是列表，直接配「等于」单个期望值通常会失败。

## 9. 请求体对象约束与响应体裸数组差异

请求和响应两侧对「根节点是数组」的限制不一样：

| 位置 | 类型约束 | 实际表现 |
| --- | --- | --- |
| 步骤 `request_body` | schema 只接受 JSON 对象（`dict`）或 `null` | 保存步骤树、整树调试或单步 HTTP 调试传根数组 `[1,2]`，会在入参校验阶段直接返回 422 |
| 发送原始数组报文 | 运行时序列化本身支持列表，但接口入参先拦截 | 需要发送顶层数组时改用 `request_args_type="raw"` 配 `request_text`，并在请求头显式设 JSON 的 `Content-Type` |
| 响应解析 `response_json` | 允许 `dict` 或 `list` | 顶层裸数组可正常用 `$[0].id`、`$[*].id` 提取或断言 |
| 明细落库 `response_body` | 允许字典，或「字典组成的数组」 | 对象裸数组可落库；空对象 `{}`、空数组 `[]` 会落为 `NULL` |

> **注意**：如果接口返回顶层数组且元素不是对象（例如纯数字数组 `[1,2]`），响应提取断言本身能跑，但写执行明细时 `response_body` 模型校验会失败，并被收集异常分支捕获，把该步骤改判为失败（错误带 `[明细收集失败]`）。

## 10. 提取或断言失败后的状态

在整树调试、运行和任务执行引擎里，提取与断言按下面节奏走完：

1. **同批跑完再判失败**：提取规则逐条独立捕获异常，成功后先写入会话变量池；接着执行全部断言，再追加 `assert_head`/`assert_body` 数据驱动断言。
2. **统一汇总抛错**：任一失败即判步骤失败（`result.success=False`、`step_state=False`）。`step_exec_except` 写入 `【变量提取】共计N个提取失败` 和/或 `【断言验证】共计N个断言失败` 及明细。
3. **已提取的值仍可用**：提取有成功项就已进会话变量池；即使随后的断言失败，后续继续执行的步骤仍能读到这些值。
4. **后续步骤是否中断**：默认失败不终止后续兄弟根步骤；仅循环内策略为「中断循环」或「停止整个用例执行」时按策略中断。
5. **报告按 `step_code` 去重**：任一轮失败即算失败，引用壳带子结果不重复计数；`failed_steps == 0` 时 `case_state=True`。一份报告按 `loop_path` 落多行明细（见[《测试报告与执行明细》](./09-test-report.md)）。

> **提示**：单步 HTTP 调试（`/http_debugging`）断言失败也会弹「调试成功」，失败只记在 `extract_results`/`validator_results` 的 `success=false`。请到「数据提取」「断言结果」看 `pass`/`fail`。

## 11. 常见误区与排查表

| 现象或错误提示 | 原因 | 处理办法 |
| --- | --- | --- |
| 数据源卡片灰置，提示「请先保存步骤后再使用数据源」 | 步骤未落库，无 `step_id`/`step_code` | 先保存步骤树再展开 DataSource |
| 报 `数据源场景数据为空, 请至少填写一个场景的字段值` | 所有场景字段值全空，只剩场景名和字段名 | 至少给一个场景填一个非空值（空格也算） |
| 改了单元格或方向，重开页面恢复旧值 | 只转置或插入正交易场景，尚未保存 | 用「更多 → 保存数据源」显式保存 |
| `head` 写了新请求头名却没发出去 | `head` 只替换已存在的请求头 | 先在步骤请求头里加好同名键，再用数据源覆盖 |
| `body` 改了 `count` 却仍是字符串 | 报文原字段是字符串或 `null` | 把步骤 JSON 原值写成数字 `0` 作类型模板 |
| `assert_body` 写键 `code` 报正则未匹配 | 非 `$.`/`./`/`//` 前缀会按正则处理 | JSON 断言键统一写 `$.code` |
| XML 提取多个节点总是拿到最后一个 | XML 的 `index` 缺省取 `values[-1]` | 明确填 `index`（第 1 个填 `0`），或收窄 XPath |
| 变量池用 `scope=ALL` 且留空路径报提取失败 | 变量池提取不支持省略 `expr` 返回全池 | 补 `$.目标变量` 表达式 |
| `${token}` 原样发出未替换 | 变量未定义时保留原文、不阻断请求 | 查执行日志「【参数替换】获取数据异常」，核对上游提取与大小写 |
| 同名局部变量与会话变量取值反直觉 | `${name}` 局部优先，「变量池」来源会话优先 | 避免跨池同名，或用明确表达式区分 |
| 集合写 `SHIPPED,CANCELLED` 报格式错误 | 字符串集合必须用 `[]`、`{}`、`()` 包裹 | 改成 `{SHIPPED, CANCELLED}` 或 `["SHIPPED","CANCELLED"]` |
