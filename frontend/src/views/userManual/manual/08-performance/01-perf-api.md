---
title: 压测接口与接口编辑
category: performance
order: 1
summary: 讲解压测接口列表与编辑、Luckysheet 数据源、导入调试，以及与功能接口自动化的差异。
updatedAt: "2026-12-31"
keywords: [压测接口, 接口编辑, 数据集, Luckysheet, 调试, 提取断言, 场景引用, can_delete]
entryPath: /performance/api
relatedFiles:
  - frontend/src/views/performance/api/index.vue
  - frontend/src/views/performance/api/edit/index.vue
  - frontend/src/views/performance/api/components/PerfApiDatasetPanel.vue
  - frontend/src/views/performance/api/components/PerfApiDebugDrawer.vue
  - backend/applications/performance/views/perf_api_view.py
  - backend/applications/performance/services/perf_api_crud.py
  - frontend/src/components/common/KeyValueEditor.vue
  - frontend/src/components/autotest/StepExtractPanel.vue
  - frontend/src/components/autotest/StepAssertPanel.vue
  - frontend/src/composables/step-editor/useDictCardSort.js
---

「压测接口」是一份独立施压资产：一个请求，加上它的变量提取和断言。它没有步骤树，也不是「API 自动化」里用例步骤的镜像，两边保存后互不回写。

日常用法是：先在这里配好接口并调试通过，再到[压测场景](02-perf-scene.md)里引用它、配并发和时长，跑完后到[压测报告](03-perf-report.md)看结果。

## 1. 入口与功能自动化的区别

| 入口 | 路由与形态 | 说明 |
| --- | --- | --- |
| 压测接口列表 | `/performance/api` | 菜单「性能测试 → 压测接口」，开启 KeepAlive |
| 接口编辑 | `/performance/api/edit` | 隐藏菜单；编辑带 `?api_id=xxx`，导入草稿带 `?draft=1` |
| 导入草稿队列 | `sessionStorage` 键 `perf_api_draft_queue` | 仅导入确认流程使用，逐条弹出保存 |

名称 `api_name` 全局唯一，不分应用。表单里的「所属应用」`request_project_id` 指**请求目标应用**，用来找环境 APP 配置和定位数据源文件目录；场景选接口时跨应用共享，不按应用隔离。

| 维度 | 压测接口 | 功能接口自动化 |
| --- | --- | --- |
| 资产粒度 | 单请求 + 提取 + 断言 | 用例步骤树，支持 15 类步骤与分支循环 |
| 来源存储值 | 小写引擎键，如 `response json` | 面板对象值，如 `Response Json` |
| 执行引擎 | 压测引擎（Locust 热路径纯 Python） | 功能自动化步骤执行内核 |
| 协议边界 | TCP 可保存编排，施压下发会被拒绝 | HTTP／TCP 按各自执行器运行 |
| 调试产出 | 回写 `debug_state`、`debug_time` | 生成调试报告与步骤明细 |

## 2. 列表筛选、列展示与已知显示问题

![压测接口列表页面实景](./images/perf-api-list.png)

列表调用 `POST /perf/api/search`，固定带 `state: 0` 排除软删记录。默认第 1 页、每页 10 条（后端允许 10～100），按 `-updated_time` 排序。空字符串和 `null` 筛选值会被前端去掉。

查询栏有两个条件，但目前只有「接口名称」好用：

- **接口名称**（`api_name`）：模糊匹配，自动去掉首尾空格，可正常使用。
- **请求类型**（`step_type`）：下拉选项传 `'http'`／`'tcp'`，后端枚举只认 `'HTTP请求'`／`'TCP请求'`，选中后会报参数校验失败，请留空。

表格常用列口径：

| 列名 | 说明 |
| --- | --- |
| 接口类型 | 前端只认 `'tcp'`，库里是 `'TCP请求'`，TCP 行也显示 HTTP 标签；以编辑页为准 |
| 接口名称 | 蓝色下划线链接，点击进入编辑页 |
| 接口地址、接口描述 | 超长省略并悬浮提示；地址为空显示 `-` |
| 所属应用 | 按 `request_project_id` 映射应用名，未选或找不到显示 `-` |
| 最后调试结果 | `never` 未调试、`success` 成功、`failed` 失败 |
| 操作 | 平铺「调试」「删除」，「更多」内含「复制」「编辑」 |

列表支持跨页保留勾选。序号按页码连续计算，删除按钮不做行级 `can_delete` 预过滤。

## 3. 新增、复制、删除与权限

### 3.1 保存、版本号与同名覆盖

编辑页先调 `GET /perf/api/get?api_id=` 拉详情，失败则退回列表。保存分别走 `POST /perf/api/create` 和 `POST /perf/api/update`（编辑按 `api_id` 定位）。

新增保存成功后，页面回填 `api_id` 并替换地址栏，同时解锁 DataSource 卡和调试按钮，不会跳回列表。保存时有几个容易踩坑的规则：

- **新建同名直接覆盖旧行**：`api_name` 全局查重时不看 `state`，命中同名（含软删和正在使用的）就更新原记录并置 `state=0`。
- **覆盖时重置版本和调试态**：走新建覆盖后，`api_version` 重置为 `1`，`debug_state` 回到 `never`（提交体不带 `debug_time`，旧调试时间不被显式清写）。命名前先搜一下重名。
- **编辑改名才报重名**：改成启用中同名记录的名字，报「压测接口[api_name=...]已存在」；改成软删记录的名字，会撞物理唯一约束报约束冲突。
- **定义字段变更才升版本**：报文、地址、方法、应用与配置引用、变量、提取断言等定义字段规范化后有变化，才会 `api_version + 1` 并清空调试结论。只改描述不升版本。

### 3.2 复制

「更多 → 复制」调用 `POST /perf/api/copy`，请求体为 `{"api_id": 接口ID}`：

- 副本名为 `{基础名}-副本_{20位时间戳}`，超长会先截断基础名。
- 只复制请求定义字段与 `api_desc`；版本回到 `1`，调试状态回到 `never`。
- **不复制数据源**。数据集按 `bind_api_id` 独立绑定源接口，副本需单独配置。

### 3.3 删除与权限边界

- **单条删除**：确认后调 `DELETE /perf/api/delete?api_id=`，属于软删除。只要还有启用场景引用它，就会被拒绝并列出前 10 个引用场景名；先去场景里移除并保存场景，再回来删。
- **批量删除**：前端用 `Promise.all` 并发逐条调单删接口，不是后端一个事务。一旦有部分因引用被拒绝，会出现一部分已删、一部分还在的情况；任一失败都不会弹「删除成功」或自动刷新列表，请手动查询核对。
- **权限边界**：压测接口未开数据范围控制，响应不含 `can_delete`，按钮不按归属人隐藏。能否删除只看接口 RBAC 权限和「场景引用保护」（见[角色管理与数据权限](../02-system/02-role-management.md)）。

## 4. 导入：从功能资产、cURL、OpenAPI

点工具栏「从用例导入」，弹窗标题虽叫这个，里面其实有 3 个标签页：

| 标签页 | 怎么填 | 限制 |
| --- | --- | --- |
| 从功能资产导入 | 左侧选应用和用例，右侧勾选步骤；公共接口整体导入 | 仅 HTTP／TCP 步骤可导入，普通用例需手动勾选 |
| cURL 粘贴导入 | 粘贴 DevTools 的「Copy as cURL」命令 | 1～20000 字符；剥离主机地址，改由环境承接 |
| OpenAPI 导入 | 粘贴 OpenAPI 3.x／Swagger 2.0 文本，或选本地文件 | 上限 200000 字符、最多 100 条草稿；问题写入 `warnings` |

本地文件支持 `.json`、`.yaml`、`.yml`、`.txt`。用例与公共接口的管理口径见[测试用例与目录管理](../05-autotest/01-testcase-management.md)。

三种方式后端都**只返回草稿、不落库**：功能资产走 `POST /perf/api/import_from_case`，cURL 与 OpenAPI 走 `/parse_curl`、`/parse_openapi`。

前端把草稿存进 `sessionStorage` 的 `perf_api_draft_queue`，再跳 `/performance/api/edit?draft=1` 逐条确认：

1. 编辑页每次取出队列第一条草稿填入表单，点「保存」走 create。
2. 保存成功后若还有草稿，弹「继续下一条草稿」：点「继 续」载入下一条，点「稍后(留在本页)」留在当前页。
3. 队列未空时点返回，会提示放弃剩余草稿；确认「放弃并返回」才会清空队列并回列表。

## 5. 编辑页参数配置

![压测接口编辑页（未选接口的新建编辑态）实景](./images/perf-api-edit.png)

编辑页从上到下是 `DataSource` 卡、`Request` 卡，以及调试后出现的 `Response` 卡。

### 5.1 Request 基础区

| 字段 | 填写规则与落库字段 |
| --- | --- |
| 接口类型 | `step_type`：`HTTP请求`（默认）或 `TCP请求`；切换时保留已填报文 |
| 请求方式 | 仅 HTTP 显示，`request_method`：GET／POST／PUT／DELETE，默认 GET，必填 |
| 请求地址 | `request_url`：≤2048 字符，支持相对路径、绝对地址和 `${变量}`；HTTP 必填 |
| 接口名称 | `api_name`：必填，全局唯一，≤255 字符 |
| 所属应用 | `request_project_id`：选填；切换会清空已选 APP 配置并重载 |
| APP配置 | `request_config_mode`：值为 `config_mode`；无 `config_mode` 的旧配置不显示 |
| 接口描述 | `api_desc`：选填，≤2048 字符 |

「调试」按钮要求接口已保存（有 `api_id`）。选择 TCP 时会隐藏「请求头」，请求体只留 `xml`、`json`、`raw`（切回 HTTP 恢复原选择），并提示当前引擎仅支持 HTTP 施压。

### 5.2 请求配置标签页与请求体

| 标签页 | 落库与口径 |
| --- | --- |
| 请求头 | `request_header`，元素为 `key/value/desc`；空数组落库归一为 `null` |
| 请求体 | 载体由 `request_args_type` 记录，映射关系见下方列表 |
| 变量 | `defined_variables`，注入变量池时优先于会话变量，空键跳过 |
| 提取 | `extract_variables` 列表，标签徽标显示条数 |
| 断言 | `assert_validators` 列表，标签徽标显示条数 |

「请求头」、请求体 `params`/`form-data`/`x-www-form-urlencoded` 以及「变量」页的键值表，每行最左侧都有拖拽手柄图标，按住行首手柄即可上下换序（只读态不可拖），顺序随接口配置一起保存。

请求体的 `bodyType` 与落库字段对应关系：

- `none`：清空 `request_body` 和 `request_text`。
- `params`：存 `request_params`；`form-data`：存 `request_form_data`。
- `x-www-form-urlencoded`：存 `request_form_urlencoded`。
- `json`：解析后存 `request_body` 对象；`xml` 和 `raw`：存 `request_text`。TCP 也会把 `bodyType` 写进 `request_args_type`。

点「保存」前，前端依次检查表单必填、`json` 报文 `JSON.parse`、提取完整性和断言完整性。`json` 为空或语法错误会提示「请求体 JSON 格式不合法，请修正后再保存」，想要空对象请写 `{}`。

相对路径与目标 host 的拼接规则：

- 接口本身不存目标 host。相对地址运行时按「接口 `request_config_mode` → 负载预设 `env_config_name` 兜底」找 APP 配置。
- 找到后用 APP 配置的 `host` 和 `port` 拼成完整地址；绝对地址原样使用，可以不选环境。引用机制见[环境配置引用](../05-autotest/07-env-config-reference.md)。

## 6. 提取与断言：面板一样，内核不同

编辑页复用了功能自动化的提取、断言面板和前端校验，所以**界面长得一样，落库键名和运行引擎却是压测自己的一套**。前端转换层负责双向换算：

- 面板下拉是 `Response Json` 这类显示值，存库和引擎用的是 `response json` 小写键。映射表之外的旧值会原样透传。
- 断言里的「变量池」保留为字符串 `变量池`（后端同时接受 `session_variables`）。

这里的提取、断言卡片与功能自动化一致，可直接按住卡片标题栏或非输入区域整卡拖动换序（无手柄图标，点标题仍是折叠/展开，表单控件与按钮上不触发拖动，展开/折叠状态随卡保留），换序后的列表顺序随接口保存；一次请求内仍是先提取、后断言（见 6.2 节）。

### 6.1 支持的来源（没有 XML）

后端白名单和压测引擎共接受 11 个来源字符串（变量池有 `session_variables` 和 `变量池` 两种写法），提取和断言共用：

| 来源键 `source` | 面板显示 | 取值方式 |
| --- | --- | --- |
| `response json`、`request json` | Response Json、Request Json | JSONPath 取值，非 JSON 报错 |
| `response text`、`request text` | Response Text、Request Text | 正则提取，取整个匹配 group 0 |
| `response headers`、`request headers` | Response Headers、Request Headers | 对请求头字典做 JSONPath |
| `response cookie`、`request cookie` | Response Cookie、Request Cookie | 对 Cookie 字典做 JSONPath |
| `request form-data` | Request Form-Data | 对表单字典做 JSONPath |
| `session_variables`／`变量池` | 变量池（仅断言面板可选） | 对会话变量池做 JSONPath |

> **注意** 面板下拉虽然能选到 `Response XML`／`Request XML`，但压测白名单和引擎都不支持 XML，也不支持数据库／Redis 直接作为提取来源，保存时会报「参数[source]不支持」。XML 接口请改用 `response text` 配正则，或走功能自动化。

### 6.2 提取与断言字段口径

提取项 `ExtractVariableItem`：

| 字段 | 说明 |
| --- | --- |
| `name` | 变量名，必填，供 `${name}` 引用 |
| `expr` | 表达式，≤1024 字符；`SOME` 必填，`ALL` 可省 |
| `source` | 上表来源键 |
| `scope` | `ALL` 或 `SOME`，缺省按 `SOME`；`ALL` 忽略表达式直接取整段数据 |
| `index` | 结果为列表时取第几项（下标从 0 起），越界报「数组越界」 |

每次调试和每次施压请求都**先提取、后断言**。单项提取失败只在该项记 `error`、`extract_value=None`，不写进变量池，也不影响其他项。`ALL` 模式下若来源为空（空字典、空字符串等），会报「数据源[...]为空」。

断言项 `AssertValidatorItem` 字段为 `name`、`expr`（≤1024 字符）、`source`、`operation` 和 `except_value`：

- 期望值键名是 `except_value`（不是 `expect_value`），期望为空值时可传 `null`。
- 支持 16 种比较方式：等于、不等于、大于、大于等于、小于、小于等于、长度等于、数组长度等于、包含、不包含、属于集合、不属于集合、以...开始、以...结束、不为空、为空。
- 单项断言出错不中断整批，记 `success=False` 与 `error`；场景层还可配置逐请求或抽样断言（见[压测场景](02-perf-scene.md)）。

## 7. DataSource 数据集（Luckysheet）

DataSource 卡片是压测数据集的**唯一维护入口**。当前没有独立的「数据集管理」菜单或弹窗，也不支持 CSV 导入导出，所有操作都在接口编辑页这张卡里完成。

### 7.1 矩阵怎么读

- **先保存接口**：未保存（无 `api_id`）时卡片置灰不可点。首次展开先查绑定；没绑定时调 `/perf/api/build_matrix` 按当前报文推导行键模板（只读不落库）。
- **一个接口一份数据集**：`bind_api_id` 是物理唯一列。`ds_name` 自动生成 `{api_name}_数据源`，不可编辑；`ds_project` 取接口应用，未选应用时前端默认传 `1`。
- **方向 `axis`**：`1` 为垂直模式（字段在行、场景在列），`0` 为水平模式（场景在行、字段在列）。切换单选会转置当前矩阵并标脏。
- **四个分区标记**：`HEAD`、`BODY`、`ASSERT_HEAD`、`ASSERT_BODY` 所在行（或列）置灰保护，不能删也不能粘贴覆盖。
- **只消费两个分区**：调试和施压只用 `head`、`body` 替换报文，`assert_*` 分区只保存、不参与断言替换。

普通行首格写带 `$.` 的路径键：`HEAD` 下 `$.Authorization` 对应请求头，`BODY` 下 `$.skuId` 对应 JSON 叶子路径（表单为 `$.Key`）。`dataset_names` 存场景顺序，`dataset` 存各场景取值。

运行时分两步替换：

- 先按路径把数据集值填进报文（JSON 走 JSONPath，XML 报文体走 XPath；没命中的路径记日志跳过）。
- 再渲染 `${变量}` 占位符。

### 7.2 Luckysheet 操作与「更多」菜单

可直接双击单元格编辑、键盘粘贴，或用右键菜单插入／删除普通行列。普通行首格填字段路径，列头填场景名。有未保存修改时做覆盖类操作，会先弹放弃修改确认。

右上「更多」下拉菜单说明（「撤销、重做」「全屏／退出全屏」为纯前端操作，按 `Esc` 也可退出全屏）：

| 菜单项 | 作用与注意点 | 接口 |
| --- | --- | --- |
| 导入数据源 | 仅接受 `.xlsx`，解析后回填矩阵和文件溯源，标脏待保存 | `POST /perf/dataset/upload` |
| 导出数据源 | 需已落库且矩阵非空，导出 `.xlsx` | `GET /perf/dataset/download` |
| 保存数据源 | 按 `bind_api_id` upsert；`dataset` 等由后端解析矩阵生成 | `POST /perf/dataset/create` |
| 同步报文字段 | 按已保存报文增删行键：新增补空、多余删掉、已有值保留 | `POST /perf/dataset/update_fields` |
| 导入正交易场景 | 本地插入一列「正交易场景」，HEAD／BODY 回填报文原值；同名或无可填值时拒绝 | 纯前端，需再点保存 |
| 数据源模板下载 | 下载预填路径键、留空值的模板，文件名 `数据源导出模板.xlsx` | `GET /perf/api/template_download` |
| 解绑 | 删除绑定记录并回到空白模板（后端实际为软删除）；被场景引用时拒绝 | `DELETE /perf/dataset/delete` |

上传接口校验 `tiny` 文件大小档位，场景数上限 5000，复用 autotest 四分区解析器；落库提交固定带 `dataframe` 和 `axis`（来自上传时附 `ds_source='file'` 及文件溯源）。

点「保存数据源」前，前端 `validateMatrix` 会检查三件事：

- 矩阵至少 2 行，且表头至少有一个非空场景名。
- 非表头区域至少有一个非空取值，防止空矩阵压出假请求。

如果接口报文本身没有可参数化的 HEAD／BODY 字段，「导入正交易场景」也会因没有值可填而拒绝插入。

> **注意** 「解绑」是软删除，但 `bind_api_id` 是数据库物理唯一列，而重建时只查未软删记录。因此解绑后马上给同一接口重新新建数据源，可能撞上旧软删行的唯一键，报「数据重复或约束冲突」。

### 7.3 在场景里绑定与分配策略

在压测场景第 2 步「数据集」列给接口选数据集（下拉按当前接口过滤，保存 `ds_code` 和冗余 `ds_name`），再选分配策略 `dataset_strategy`：

| 策略 | 含义 | 约束 |
| --- | --- | --- |
| `round_robin`（默认） | 循环轮询分配场景数据 | 无额外行数要求 |
| `unique` | 给虚拟用户分配独占场景数据 | 场景数须 ≥ 峰值并发（`stepped` 取 `step_max_users`） |
| `random` | 每次随机抽一条场景数据 | 可能重复抽到同一行 |

场景保存时后端会批量校验 `ds_code` 存在且未软删，并回写 `ds_name`；下发时只把 `head`、`body` 传给引擎。被场景引用的数据集不能直接解绑，需先在场景里清空数据集并保存场景。

## 8. 调试运行与结果查看

调试接口为 `POST /perf/api/debug`。前端传 `api_id`、可空的 `env_id`（环境绑定 ID）和 `enable_data_source`（默认 `false`）。

开启数据源时必须再传 `scene_name`（一次限一个）。接口已存 `request_config_mode`，前端调试不传 `env_config_mode`。

### 8.1 列表行内调试抽屉

点行内「调试」打开宽 720px 抽屉：

1. 按接口 `request_project_id` 加载 APP 环境下拉（选项值为 `env_id`）。绝对地址可留空；相对路径须选环境且接口已配 `request_config_mode`。
2. 打开「启用数据源」后必须选定一个数据场景，否则不能发起。
3. 点「发起调试请求」，查看顶部通过／未通过 Alert、状态码与耗时、传输错误 `transport_error`、提取与断言明细，以及响应片段（最多 5000 字符）。
4. 抽屉关闭前已触发的 `finished` 事件会刷新列表「最后调试结果」列。

### 8.2 编辑页调试与 Response 面板

编辑页点「调试」弹「选择调试环境」对话框。数据源场景用复选框样式展示但强制单选；启用数据源却没选场景时提示「启用数据源时请选择数据驱动场景」。

调试完成后下方出现 `Response` 卡：

- **Status**：仅状态码恰为 200 显示绿色，其余状态码为红色。
- **Time 与 Size**：`Time` 是秒数（≥500ms 黄）；`Size` 换算 B／KB／MB（≥102400 字节黄）；`Type` 取主类型。TCP 不显示 Status 和 Size。
- **请求信息**：Basic、Headers、Cookies、Body，可复制方法与 URL。
- **响应信息**：有 `transport_error` 先红字展示；Body 最多回传 200000 字符，JSON／XML 用编辑器展示，解析失败回退原文。
- **数据提取**：7 列表格，提取值截断 100 字符。后端快照未回传 `scope`，所以「提取范围」列统一兜底显示「全部提取」，但实际执行仍按你保存的 `scope` 取值。
- **断言结果**：HTTP 8 列（含断言方式），TCP 7 列；期望值兼容读取 `except_value ?? expect_value`。
- **执行日志**：后端固定返回空 `logs` 数组，因此这里始终显示「暂无执行日志」。

### 8.3 判定口径与 `debug_state`

调试用的是和施压引擎一样的请求构造器，变量池由会话变量打底、`defined_variables` 覆盖。真实请求放到线程池执行 `requests.Session().request`：超时 `10.0` 秒，`allow_redirects=False` 不自动跟随重定向。

- **通过条件**：`status_code` 非空且 `< 400`，并且断言全部通过。无断言时状态码小于 400 就算通过（所以 3xx 也会判通过，只是 Status 标签显示红色）。
- **异常处理**：连接失败、超时等 `requests.RequestException` 不抛 500，而是返回 `transport_error` 并判未通过。
- **回写结果**：每次调试都回写 `debug_state` 和 `debug_time`，不生成压测报告。
- **调试结果不是下发硬闸门**：场景下发前并不强制检查 `debug_state` 为成功。真正拦下发的是地址非法、TCP／journey、资产停用或 `unique` 行数不足。

## 9. 可照填示例：创建订单接口

以「创建订单」为例：假设目标应用已配好逻辑标识为 `order_app` 的 APP 配置，接口相对路径 `/api/v1/orders`，请求体数量取 `${buy_count}`，期望响应 `code=0` 且返回 `order_id`。下例 ID 和名称请换成你环境的真实值。

### 9.1 页面操作步骤

1. 进入「性能测试 → 压测接口」，点「新增」。
2. 接口类型选 HTTP，请求方式选 POST，请求地址填 `/api/v1/orders`。
3. 接口名称填 `压测-创建订单`（全局唯一），选「所属应用」和对应「APP配置」。
4. 「请求头」加一行：`key=Content-Type`，`value=application/json`。
5. 「请求体」选 `json`，填 `{"skuId": "SKU1001", "count": "${buy_count}"}`。
6. 「变量」加一行：`key=buy_count`，`value=1`。
7. 「提取」加一项：变量名 `order_id`，来源 `Response Json`，范围 `SOME`，表达式 `$.data.order_id`。
8. 「断言」加两项：`$.code` 等于 `0`，以及 `$.data.order_id` 不为空。
9. 点「保存」。随后可展开 DataSource 配数据，或点「调试」先验证基础报文（未开数据源时用变量 `buy_count=1`）。

### 9.2 等价创建请求体

调用 `POST /perf/api/create`（需带 `Authorization: Bearer <令牌>`）可参考：

```json
{
  "api_name": "压测-创建订单",
  "api_desc": "压测专用创建订单接口（演示）",
  "step_type": "HTTP请求",
  "request_method": "POST",
  "request_url": "/api/v1/orders",
  "request_project_id": 1,
  "request_config_mode": "order_app",
  "request_header": [
    { "key": "Content-Type", "value": "application/json", "desc": "JSON 报文" }
  ],
  "request_args_type": "json",
  "request_body": {
    "skuId": "SKU1001",
    "count": "${buy_count}"
  },
  "defined_variables": [
    { "key": "buy_count", "value": 1, "desc": "默认购买数量" }
  ],
  "extract_variables": [
    {
      "name": "order_id",
      "source": "response json",
      "expr": "$.data.order_id",
      "scope": "SOME"
    }
  ],
  "assert_validators": [
    {
      "name": "业务码为0",
      "source": "response json",
      "expr": "$.code",
      "operation": "等于",
      "except_value": 0
    },
    {
      "name": "订单号不为空",
      "source": "response json",
      "expr": "$.data.order_id",
      "operation": "不为空"
    }
  ],
  "api_source": "manual"
}
```

保存后用返回的 `data.api_id` 调试或绑数据集。调试示例：

- 请求：`POST /perf/api/debug`，body `{"api_id": 1001, "env_id": 12, "enable_data_source": false}`。
- 若 APP 配置 host 为 `http://demo.internal:8080`，实际拼出的地址是 `http://demo.internal:8080/api/v1/orders`。

### 9.3 配套数据源矩阵示例

接口保存后展开 DataSource，在 Luckysheet 里录两个场景列（垂直模式 `axis=1`），或提交给 `POST /perf/dataset/create`：

```json
{
  "ds_project": 1,
  "bind_api_id": 1001,
  "axis": 1,
  "dataframe": [
    ["", "安卓渠道", "iOS渠道"],
    ["HEAD", "", ""],
    ["$.Authorization", "Bearer token-a", "Bearer token-b"],
    ["BODY", "", ""],
    ["$.skuId", "SKU1001", "SKU2002"],
    ["$.count", 1, 2],
    ["ASSERT_HEAD", "", ""],
    ["ASSERT_BODY", "", ""]
  ]
}
```

「安卓渠道」「iOS渠道」会存成两项 `dataset_names`。若场景用 `unique` 独占策略，它们相当于 2 行数据，峰值并发超过 2 会在下发前被拦。

- 行键优先用首次展开自动预填的路径，或点「数据源模板下载」拿现成模板，别写不带 `$.` 的裸字段名。
- 示例里的 Token 只是占位，请换测试凭据，别把生产密钥写进共享资产。

## 10. 常见问题速查

| 现象 | 原因与处理 |
| --- | --- |
| 选「请求类型」筛选就报错 | 下拉传了 `http/tcp`，后端要 `HTTP请求/TCP请求`；清空该条件只用名称搜 |
| TCP 行显示 HTTP 标签 | 列表按 `'tcp'` 判断而库里是 `'TCP请求'`，进编辑页确认真实类型 |
| DataSource 或调试按钮点不了 | 接口还没保存，先点「保存」拿到 `api_id` |
| 报「请求体 JSON 格式不合法」 | `json` 模式下内容为空或语法错；填合法 JSON（空对象写 `{}`）或切 `none/raw` |
| 选 XML 来源保存报错 | 压测不支持 XML 来源；改用 `response text` 配正则 |
| 相对地址调试缺配置报错 | 所属应用、调试环境、`request_config_mode` 三者需齐全 |
| 调试通过但下发报缺目标 host | 环境 APP 配置的 `host`／`port` 不完整，补齐后重试 |
| 删除提示仍被场景引用 | 到引用它的场景移除该接口并保存场景，再回来删除 |
| 批量删除后剩余一部分 | 前端并发单删非原子，手动刷新核对并先解除引用 |
| 复制后没有数据源 | 复制不带数据集，在副本 DataSource 卡单独建 |
| 新建同名接口把旧接口覆盖了 | 新建查重含启用与软删记录，同名会直接覆盖旧记录，命名前先用搜索查重 |
| 解绑后立刻重建数据源报约束冲突 | 软删行仍占 `bind_api_id` 唯一键，需管理员清理或调整原记录 |
