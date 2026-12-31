---
title: 测试报告与执行明细
category: autotest
order: 9
summary: 详解测试报告列表筛选、手工与任务来源口径、统计规则、明细树快照、循环路径、导出位置及物理级联删除。
updatedAt: "2026-12-31"
keywords: [测试报告, 执行明细, report_code, loop_path, loop_cycles, request_config_name, 批次下钻, 物理删除, Excel导出]
entryPath: /autotest/report
relatedFiles:
  - backend/applications/autotest/views/autotest_report_view.py
  - backend/applications/autotest/services/autotest_report_crud.py
  - backend/applications/autotest/services/autotest_detail_crud.py
  - backend/applications/autotest/services/autotest_report_excel_service.py
  - frontend/src/views/api_automation/report/index.vue
  - frontend/src/components/autotest/ReportDetailDrawer.vue
---

## 1. 页面入口与结构

「API 自动化 → 测试报告」对应路由 `/autotest/report`（组件名 `测试报告`，支持缓存）。相邻菜单有「测试用例」（`/autotest/testcase`）和默认隐藏的「用例编辑」（`/autotest/steps`）。

测试报告主页由三块组成：

1. **顶部查询栏**：搜索、重置和批量删除；没有「新增」按钮。
2. **主表格**：一行代表一次「执行维度」记录。普通执行一行一份报告；同 `batch_code` 的多数据源执行聚合为一行代表行。
3. **两级抽屉**：多数据源行先打开左侧「执行报告」批次抽屉（按批次列出每份场景报告），再点行内「详情」打开右侧报告详情抽屉；单报告行直接打开报告详情抽屉。

主页**只展示非任务来源报告**：

- 任务报告（含手动「立即执行任务」与定时调度）去「任务管理」执行历史弹窗看（见[任务管理](../09-task/01-task-list.md)）。
- 「测试用例 → 历史」与主页共用 `/autotest/report/search`，并额外有「下载报告」按钮（见[《测试用例与目录管理》](./01-testcase-management.md)）。

## 2. 筛选条件、分页与排序

![测试报告列表页面实景](./images/report-list.png)

### 2.1 查询栏的 8 个条件

| 页面标签 | 请求字段 | 匹配规则 |
| --- | --- | --- |
| 用例ID | `case_id` | 页面输入字符串，查询前转数值；后端要求 `int` 且 `ge=1`，精确相等过滤 |
| 用例名称 | `case_name` | 报告表不存名称；先查未删除用例里 `case_name__contains` 模糊匹配的 ID 集合再过滤，没命中用例直接返回空列表 `total=0` |
| 报告类型 | `report_type` | 下拉 `调试执行`、`同步执行`、`异步执行`、`定时执行`，与后端枚举一致，精确匹配 |
| 执行结果 | `case_state` | 下拉 `成功=true`、`失败=false`；**不在 SQL 里先过滤**，而是批次聚合算完后在内存按聚合结果过滤 |
| 执行日期 | `date_from`、`date_to` | 前端格式化为 `YYYY-MM-DD`；后端按 `case_st_time` 比较，仅日期时分别补 `00:00:00` 和 `23:59:59.999999` |
| 执行人员 | `created_user` | **精确相等**，不是模糊搜索 |
| 批次标识 | `batch_code` | `batch_code__contains` 模糊匹配 |
| 报告标识 | `report_code` | `report_code__contains` 模糊匹配（后端单查接口另有精确参数用法） |

默认日期与重置行为：

- 初始化或点「重置」时，日期设为**前 2 天 00:00:00 到今天 23:59:59.999**（共 3 个自然日）并拉取列表。
- 清空日期选择器会把 `date_from`、`date_to` 置空，不限时间范围。点「搜索」或改每页条数会把页码重置为 1。

后端模型还有页面未暴露的可选参数：`report_id`、`case_code`、`updated_user`、`step_pass_ratio`（非零才按 `>=` 过滤）、`state`（默认 `0` 未软删）。

### 2.2 分页与排序规则

- `page` 默认 1（`ge=1`）；`page_size` 默认 10，schema 限制 `ge=5, le=99999`，前端选择器为 `[10, 20, 50, 100]`。
- 后端固定按 `(rep_time, rep_id)` 倒序排，无需传排序字段：`rep_time` 是组内最大 `case_st_time`，`rep_id` 是组内最大报告 ID。
- 每次重新查询会关闭「执行报告」批次抽屉并清空批次缓存，但**不会主动关闭右侧报告详情抽屉**（删除报告触发刷新时才会顺带关闭详情抽屉）。

## 3. 报告来源：看 `task_code`，不看页面名称

### 3.1 手工与任务在接口层硬隔离

后端 `/autotest/report/search` 固定拼接下面的过滤条件：

```python
q &= Q(task_code__isnull=True) | Q(task_code="")
```

因此这个接口只查 `task_code` 为 `NULL` 或空串的报告。无论传什么 `report_type`，都查不出带任务标识的报告，页面也就没有「手工/任务来源」下拉框。

| 触发方式 | `task_code` | `report_type` 落库值 | `batch_code` | 查看位置 |
| --- | --- | --- | --- | --- |
| 用例直接执行（未选数据源） | `null` | `异步执行` | `null` | 测试报告页、用例历史 |
| 用例直接执行（选 1 个场景） | `null` | `异步执行` | `null` | 测试报告页、用例历史 |
| 用例直接执行（选多个场景） | `null` | `异步执行` | 自动生成批次标识 | 测试报告页（代表行）、用例历史 |
| 用例编辑页顶部「调试」 | `null` | `调试执行` | `null` | 测试报告页（筛 `调试执行`） |
| 任务管理手动「执行任务」 | 任务 `task_code` | `异步执行` | 任务批次标识 | **不在**测试报告页；去任务历史弹窗 |
| 定时调度触发任务 | 任务 `task_code` | `定时执行` | 任务批次标识 | **不在**测试报告页；去任务历史弹窗 |

> **提示**：`同步执行`（`SYNC_EXEC`）只是引擎未指定 `report_type` 时的兜底默认值。用例直接执行和任务主链路都显式传 `异步执行` 或 `定时执行`，所以在测试报告页筛「同步执行」查不到数据是正常的。

任务历史走的是另一组接口：

- `/autotest/report/search_task_batches`：必填 `task_code`，按批次聚合，`page_size` 允许 1～200。
- `/search_batch_scripts`：按 `batch_code` 聚合脚本维度。
- `/search_script_round_reports`：按 `batch_code + case_id` 分页查每份场景报告，可传 `round_no`。
- `/search_batch_reports`：按 `batch_code` 精确查批次内报告。

任务批次状态用任务状态枚举：`成功`、`失败`、`部分成功`、`正在执行`、`等待执行`，比单报告的布尔 `case_state` 多出「部分成功」等中间态。

### 3.2 行级数据可见范围

报告查询还会按创建人 `created_user` 叠加行级数据范围（如「仅本人」「本部门」）。`GET /autotest/report/get` 查单份报告也校验归属，越权返回 HTTP 200、业务码 `400403`。

## 4. 列表字段与统计口径

主表格列：序号（按当前页算）、用例ID、用例名称、报告类型、执行结果、通过率、执行人员、执行时间、执行耗时、数据源、批次标识、报告标识、操作。操作按钮在单报告行显示「详情」，多场景代表行显示「报告」。

### 4.1 单份报告的统计口径

- **只统计实际执行并产出结果的步骤**：`step_is_skipped=true` 跳过的步骤不产出结果；循环错误策略「停止整个用例执行」终止后未跑的步骤也不写明细、不计统计。
- **按 `step_code` 去重，任一轮失败即失败**：同一 `step_code` 循环多轮只要有一次失败，整体计失败。类型为「引用公共脚本」「引用公共接口」且自身带 `children` 的壳步骤跳过自身计数，避免和内部步骤重复算。
- **报告表与接口统计字段名不同**：
  - 报告表字段：`step_total`、`step_pass_count`、`step_fail_count`；`step_pass_ratio = step_pass_count / step_total * 100`（无步骤为 `0.0`）。
  - 接口返回统计对象：`total_steps`、`success_steps`、`failed_steps`（见[《用例调试与执行结果面板》](./08-debug-execution.md)）。
  - `case_state` 仅当失败数为 0 时为 `true`。
- **三种耗时口径**：`case_elapsed` 是用例墙钟秒字符串（2 位小数）；明细 `step_elapsed` 是单步耗时（含子步骤）；`response_elapsed` 是协议响应耗时。轮次耗时汇总只累加**叶子步骤**，避免父子重复计时。
- **其他字段**：`involve_envs` 为快照命中的环境名去重集合；`dataset_name` 为场景名（非参数化为 `None`）；`round_no` 是外层多轮序号（1 起），单次执行未指定时为 `NULL`。

### 4.2 多数据源批次代表行的聚合

后端先把报告分成两组处理：

- **有非空 `batch_code`**：代表行取批内最大 `id` 和 `case_st_time`，`dataset_count` 为份数。通过率按批内步骤通过数合计 ÷ 总步骤合计 × 100 算（2 位小数）；`rep_case_state` 取布尔最小值，全成功才成功。
- **无 `batch_code`**：视为单行报告，`dataset_count=1`，通过率与结果取自身。

展示规则注意四点：

1. 代表行 `step_pass_ratio` 统一格式化为带 `%` 的字符串（如 `"92.5%"`）。`case_state` 只要 `batch_code` 非空就会覆盖为组内聚合状态。
2. `has_multiple_dataset` 仅在「`batch_code` 非空且 `dataset_count > 1`」为 `true`：此时数据源列写 `{count} 个数据场景`、通过率用批内累积值、按钮为「报告」并下钻；否则显示单报告值。
3. 手工删报告若把某批删到只剩 1 份，下次查询 `dataset_count=1`、`has_multiple_dataset=false`，该行就退化为直接打开单报告详情（`batch_code` 列仍显示原批次标识）。
4. `case_state`（执行结果）筛选在批次聚合之后进行，`total` 是筛选后的**执行维度行数**，不是原始报告表行数。

### 4.3 「执行报告」批次抽屉

点代表行「报告」后，前端调 `POST /autotest/report/search_batch_reports`，传 `{batch_code: 精确值, page, page_size}`。

- 后端按 `batch_code` 精确匹配并叠加 `state` 和可见范围过滤，默认 `["case_st_time", "id"]` 升序。接口还支持可选 `case_id`、`case_state`，前端此抽屉未传。
- 一行一份真实报告，通过率用该报告自身值，不补 `has_multiple_dataset` 字段。

抽屉列有勾选框、序号、数据源（空值显示「未使用数据源」）、执行结果、通过率、执行人员、执行时间、执行耗时、批次标识、报告标识、操作（详情/删除）。每行有自己的 `can_delete`；表格虽有勾选框，但抽屉里**没有批量删除按钮**。

## 5. 报告详情：明细树与右侧快照

![报告详情抽屉实景（左侧步骤树与基本信息/请求信息/响应信息/数据提取/断言结果页签）](./images/report-detail.png)

### 5.1 树接口与单条明细接口分工

抽屉打开时调 `POST /autotest/detail/search_tree`，请求体示例：

```json
{
  "case_id": 101,
  "report_code": "报告标识编码",
  "only_failed": false,
  "state": 0
}
```

这个接口**不分页**，一次返回整棵明细树的轻量节点：

- **树结构**：按 `["step_st_time", "id"]` 取数（父行先于子行），按 `parent_step_id` 挂成 `children` 并生成 `tree_node`（如 `1.1`）；孤儿明细归为根节点，不丢行。
- **轻量字段**：
  - 基础与状态：`detail_id`（由 `id` 改名）、`step_id/no/code/name/type`、`step_state`、`step_elapsed`、`step_exec_except`。
  - 上下文：`loop_cycles`、`loop_path`、分支字段、`dataset_name`、`response_elapsed`、`request_env_name/config_name/config_mode`、`database_operates` 等。
  - 树聚合值：`descendant_count`、`descendant_failed_count`、`rounds`、`round_count`。
- **重字段按需加载**：请求体、响应体、提取与断言明细不在树里。点左侧行时前端才调 `GET /autotest/detail/get?detail_id=xxx` 拉完整明细并按 `detail_id` 缓存。

权限前提：前端须有 `get /autotest/detail/get` 接口权限才会预拉明细；没有权限时右侧请求/响应快照缺失。后端该接口同样校验 `created_user` 归属可见性。

### 5.2 明细筛选只有一个开关

单份报告抽屉里唯一的明细筛选控件是标题栏右侧的「仅查看失败步骤」复选框（对应 `only_failed`），没有用例下拉或成功/失败多选框：

- **默认不勾选**：显示全部明细，优先选中第一个失败步骤，没有失败则选第一行。
- **勾选后**：请求带 `only_failed=true`，只保留失败节点及其祖先链（祖先即使成功也保留以维持树形）。
  - 循环 `rounds` 只留有存活子节点的轮，但 `count`/`failed`/`elapsed` 和 `descendant_count`/`descendant_failed_count` 都是**裁剪前全量口径**，所以提示「完整执行共 N 轮」是正常的。
  - 左侧底部「共 X 步 · Y 步失败 · 最慢 ...」按当前展示树统计，勾选后数字会变小。
- **接口层筛选**：`search_tree` 可选传 `case_id`、`case_code`（受可见范围约束）。要分页或按 `step_state` 筛用 `POST /autotest/detail/search`，`page_size` 默认 10（范围 10～99999）。

代码里虽然有一个通用「执行明细」页面组件，但默认菜单初始化在「API 自动化」下只建了「测试用例」「测试报告」和隐藏的「用例编辑」，**没有挂「执行明细」菜单**。从报告或历史抽屉进入即可，不用在侧边栏找它。

### 5.3 右侧详情各 Tab

顶部面包屑显示「步骤 / 第 N 轮 / 当前步骤」路径；右上角可「查看上一步执行详情」「查看下一步执行详情」（按当前展示树顺序移动）或跳回用例编辑页。

| Tab | 内容与显示条件 |
| --- | --- |
| 基本信息 | 常驻。「步骤信息」卡片含各类标识（可复制）、步骤序号、状态、名称、类型，以及轮次/分支上下文；循环步骤另有「循环轮次」（可点击定位左树）和「循环结构配置」卡片；条件分支显示「本次命中分支」或未命中提示 |
| 时间、参数化与日志（基本信息内） | 时间信息含开始/结束时间、`step_elapsed` s、`response_elapsed` s；有 `dataset_name` 时显示「参数化驱动」（数据集名 + `dataset_snapshot` JSON 快照）；「日志信息」含默认展开的「错误日志」（`step_exec_except`）和「普通日志」（`step_exec_logger` 拆行） |
| 请求信息 | 有请求快照字段时显示。**只读明细里的实际发出快照，不回退步骤定义**：Basic 含方法/地址（或 TCP 地址端口）、`环境名称`、`配置名称`，其后按类型展示 Headers、Params、Body、Form、Python `code`、DB/Redis 操作或报文比对配置 |
| 响应信息 | 有响应快照字段时显示：`Headers`（Monaco JSON）、`Cookies`、按类型格式化的 `Body`；文件传输步骤若有产物还会显示「文件产物」列表和「下载」按钮（调 `/autotest/step/file_transfer/download`，见[《文件传输步骤（SFTP）》](./05-file-transfer-step.md)） |
| 数据提取 | 常驻。列含变量名、来源、范围、路径、提取值、`pass`/`fail` 与错误；兼容旧格式 `extract_variables` 为「名→值字典」时按成功项展示 |
| 断言结果 | 常驻。列含名称、对象（映射短名或原串）、路径、实际值、断言方式、期望值（优先 `except_value`，兼容 `expect_value`）、`pass`/`fail` 与错误 |
| 会话变量 | 明细 `session_variables` 非空时显示，用 Monaco JSON 或文本展示该步结束时的会话池快照；空数组落库时已转 `NULL`，所以池为空时此 Tab 不出现 |

明细表虽然存了 `defined_variables`（当时局部变量快照），但抽屉没有为它单设 Tab，可结合「数据提取」和「会话变量」对照。

**明细无 HTTP 状态码列**：模型没有 `response_code` 字段，「响应信息」只有头、Cookie 和体。查状态码去「日志信息」搜 `状态代码`（如 `状态代码: 200`）。

另外 `response_body` 落库会把 `{}`/`[]` 转为 `NULL`；若返回非对象元素的裸数组（如 `[1,2]`），明细校验失败会触发 `[明细收集失败]`（见[《数据源、变量提取与断言》](./06-datasource-and-extract-assert.md)）。

### 5.4 配置名称与环境名称是历史快照

「Basic」里的「配置名称」取 `request_config_name`，「环境名称」取 `request_env_name`，都是本次执行解析快照的值：

- 之后改配置名或 IP，历史报告仍显示旧名称、旧 URL 和旧报文；字段为空（如绝对 URL 未用快照）回退显示 `-`。
- 二者只供展示，不参与定位。执行定位靠 `env_id + config_type + config_mode`（见[《环境配置引用（config_mode）》](./07-env-config-reference.md)）。

## 6. 循环轮次：`loop_path` 与 `loop_cycles`

明细表有四元组唯一约束（`report_code` 本身全局唯一）：

```python
unique_together = (
    ("report_code", "case_code", "step_code", "loop_path"),
)
```

循环体里同一个步骤每跑一轮落一行明细，`step_code` 相同，靠 `loop_path` 区分轮次。引擎在上下文维护一个从外层到内层的轮次栈（轮次号从 1 压栈，退出循环弹出），两字段含义如下：

| 字段 | 计算规则 | 双层循环「外 2 → 内 3」 | 非循环内 |
| --- | --- | --- | --- |
| `loop_cycles` | 只取栈顶（**最内层当前轮次**），schema 限制 `le=100`（次数循环上限也是 100） | `3` | `NULL` |
| `loop_path` | 整条栈外层到内层用 `/` 连接（**完整路径**，`max_length=255`） | `"2/3"` | `NULL` |

由于明细行捕获的是「进入本步时的循环上下文」，落库位置遵循固定规律：

- **循环结构节点自己的明细**：在进入它的循环前记录上下文，所以顶层循环节点为 `loop_cycles=NULL`、`loop_path=NULL`；轮次信息体现在它的子步骤行上。
- **外层循环的直接子步骤**（包括内层循环节点这一行）：外层第 2 轮落 `loop_cycles=2`、`loop_path="2"`。
- **内层循环体里的步骤**：外 2 内 3 时落 `loop_cycles=3`、`loop_path="2/3"`；若有三层循环、最内第 5 轮，则落 `loop_cycles=5`、`loop_path="2/3/5"`。

页面展示轮次分组时看的是直接子步骤的 `loop_cycles`，不是拆 `loop_path` 字符串：

- 挂树时把循环节点的直接子步骤按相邻且相等的 `loop_cycles` 连续切成轮次组，标签为 `第 {cycle} 轮`。内层循环节点自身 `loop_cycles` 是外层轮次，所以会被正确放进外层对应轮组。
- 右侧「所属轮次」优先取父级路径里最近的轮次组序号，取不到再回落本行 `loop_cycles`。
- 历史数据全部没有轮次标记（`None`）时不分组，平铺展示并提示 `当前明细未按轮次记录，左侧已按原始执行顺序展示 N 步`。

多层嵌套下 `loop_cycles` 只能说明最内层是第几轮，排查串轮要看 `loop_path`（如 `"2/5"` 表示外 2 内 5）。非循环步骤 `loop_path` 为 `NULL`，MySQL 唯一索引允许多个 `NULL` 共存。

## 7. 明细只追加，不反写步骤定义

- **执行阶段不落库**：引擎执行时不持有数据库写事务，只把明细对象追加到内存列表。执行结束后才在短事务里创建报告、批量插入明细、更新用例状态（见[《用例调试与执行结果面板》](./08-debug-execution.md)）。
- **批量插入全有或全无**：任一明细撞唯一约束或数据无效，整批回滚并报 `批量新增明细信息失败, 明细记录重复或关联数据无效`。管理接口虽有更新明细能力（需超级管理员并校验可写范围），但执行和调试链路从不调用它覆盖旧明细。
- **历史快照独立**：每次执行或整树调试都会生成新 `report_code` 和新明细。之后改提取表达式、断言操作符或删步骤，已有报告里的 URL、报文、提取值和断言快照都保持原样。
- **删明细不重算报告**：明细删除接口（`DELETE /autotest/detail/delete`、批量 `POST /autotest/detail/deletes`）不重算报告统计和 `case_state`，删掉失败明细报告仍失败。

## 8. 报告导出与下载

### 8.1 「下载报告」按钮在哪里

后端有 4 个导出 POST 接口，前端也声明了对应方法，但**测试报告主页 `/autotest/report` 没有放导出按钮**。按钮实际位置如下：

| 前端入口 | 按钮位置 | 调用接口 |
| --- | --- | --- |
| 「测试用例 → 历史」抽屉 | 历史列表区域「下载报告」 | `POST /autotest/report/download_script_history` |
| 「测试用例 → 历史」批次下钻区域 | 批次维度「下载报告」 | `POST /autotest/report/download_script_multiple` |
| 任务执行历史弹窗 | 批次列表「下载报告」 | `POST /autotest/report/download_task_history` |
| 任务执行历史弹窗的脚本下钻 | 脚本列表「下载报告」 | `POST /autotest/report/download_task_multiple` |

直调这些 POST 接口也返回 Excel 文件流（Content-Type 为 `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`，`Content-Disposition` 带 UTF-8 文件名）。

### 8.2 页签、列粒度与文件名

Excel 在工作线程中生成，避免阻塞事件循环。不同接口的页签和列数不同：

| 接口尾段 | 工作表名 | 一行代表 | 文件名格式（`xlsx`） |
| --- | --- | --- | --- |
| `/download_script_history` | `执行历史` | 一条执行维度记录（同主页代表行粒度） | `{脚本名}-{case_id}-{YYYYMMDDHHmmss}.xlsx` |
| `/download_script_multiple` | `执行报告` | 批次内一份场景报告（不聚合） | `{脚本名}-{case_id}-{YYYYMMDDHHmmss}.xlsx` |
| `/download_task_history` | `任务执行历史` | 一个任务批次汇总 | `{任务名}_{task_id}_{YYYYMMDDHHmmss}.xlsx`（下划线连接） |
| `/download_task_multiple` | `任务执行列表` | 批次内一个脚本汇总 | `{任务名}_{task_id}_{YYYYMMDDHHmmss}.xlsx` |

文件名里的名称片段会清洗非法字符、截断到 80 字符，缺失时回退「执行历史」「执行报告」「任务执行历史」「任务执行列表」等兜底名；`case_id` 或 `task_id` 缺失时标识段写 `未知`。

列清单差异：

- **脚本类两表（11 列）**：序号、脚本名称、数据源、通过率、执行结果、执行环境（顿号连接）、执行人员、执行耗时、执行时间、批次标识、报告标识。代表行「数据源」写 `N 个数据场景`，单报告写场景名或「未使用数据源」；「执行结果」写「成功/失败」。
- `任务执行历史` 是 **13 列**：序号、任务名称、执行结果、用例数量、成功数量、失败数量、通过率、执行环境、执行人员、执行时间、结束时间、执行耗时、批次标识。
- `任务执行列表` 是 **10 列**：用例ID、用例名称、执行结果、执行次数、通过率、执行环境、执行人员、执行耗时、执行时间、结束时间。

> **注意**：导出**忽略分页参数**（无单独行数上限）并**忽略 `case_state` 过滤**。列表筛「失败」导出的 Excel 仍会有成功行，需按「执行结果」列自筛。`state`、`task_code` 手工过滤和可见范围仍生效。

样式固定：黄表头（`FFFFFF00`）、微软雅黑 12 加粗、居中换行加边框、行高 40、列宽 10～60 自适应。以 `=`、`+`、`-`、`@` 开头的字符串强制按文本写入，防公式注入。下载失败时前端解析 Blob 里的 JSON 报错并提示「下载报告失败」。

## 9. 报告删除：物理级联与权限规则

### 9.1 物理删除，同事务带走明细

报告删除是真实 `DELETE`，不是软删，并同步物理删除该报告下全部明细，**页面无法恢复**：

- **单删**（`DELETE /autotest/report/delete`）：按 `report_id` 或 `report_code` 查未软删报告，再校验创建人删除权限（越权为 HTTP 200、`400403`）。通过后单事务先删关联明细再删报告，不留孤儿明细。
- **批删**（`POST /autotest/report/deletes`）入参支持 `{report_ids: [...]}` 或 `{report_codes: [...]}`：
  - 两个都空报 `批量删除报告失败, 参数[report_ids]或[report_codes]不允许为空`。
  - 两个都给时优先走 `report_ids` 分支；ID/代码先去重。
  - **全有或全无**：先一次查出所有目标，缺任何一个 ID/代码就整批报 `400404`（HTTP 200）失败，一条不删；再逐条校验删除归属，任何一条越权整批返回 `400403`，绝不删一半。
  - 全部通过后，在同一事务里按 `report_code__in` 删明细、按 `id__in` 删报告。返回 `data: {"deleted": 实际删除报告数}` 且 `total` 等于该数量（明细删除条数只写服务日志，不在响应里返回）。
- **不影响其他表**：删除报告不会改写所属用例的 `case_state`（最近执行状态保持原值），也不会触碰[数据源表](./06-datasource-and-extract-assert.md)。

### 9.2 前端按钮显隐与批量预剔除

| 操作 | 前端行为 | 后端接口 |
| --- | --- | --- |
| 行内「删除」（主表和批次抽屉） | 同时满足后端 `can_delete` 与前端归属判断才显示，并叠加 `DELETE /autotest/report/delete` 权限指令；气泡确认后调用单删接口。成功后关闭详情抽屉并刷新主列表（刷新也会关掉批次抽屉） | `DELETE /autotest/report/delete?report_id=...` |
| 工具栏批量「删除」 | 按是否具备 `POST /autotest/report/deletes` 权限显示；未勾选先警告；用批量删除守卫剔除无 `can_delete` 的行，全部被剔除则警告无法删除；确认框按剩余数量确认后提交，成功后清空勾选并刷新列表 | `POST /autotest/report/deletes`，body `{report_ids: 可删ID数组}` |

注意页面和直调 API 的差别：用页面批量删除时，前端已经把无权行过滤掉了；但绕开页面直接调 `/deletes` 接口并在 `report_ids` 里混入越权报告时，后端会**整批拒绝**，不会帮你跳过。

单独删明细接口支持按 `detail_id`、`(report_code, step_code)` 或 `detail_ids` 定位，同样先全量校验存在性与权限再删。抽屉 UI 没有「删单条明细」按钮。

循环步骤多轮共用同一个 `(report_code, step_code)`，手工调接口务必传 `detail_id`。若按 `(report_code, step_code)` 定位，后端 `only_one=True` 实际只取查询首条（`first()`），多轮命中可能误删别的轮次。

## 10. 常见误区与排查表

| 现象或疑问 | 原因 | 处理方法 |
| --- | --- | --- |
| 手动跑了任务，测试报告列表里看不到 | 任务报告 `task_code` 非空，`/report/search` 固定过滤 `task_code` 为空 | 去「任务管理」执行历史弹窗查看 |
| 刚同步跑完用例，筛「同步执行」却没数据 | 用例直接运行接口同步等待，但写死 `report_type="异步执行"` | 改筛「异步执行」，或用 `report_code` 查 |
| 改了断言后看旧报告，结果还是旧的 | 明细只追加不反写，每次执行生成新 `report_code` | 查看新生成的那份报告 |
| 详情右侧「请求信息」「响应信息」空白或不见 | 无请求/响应快照字段，或缺少 `GET /autotest/detail/get` 权限未拉完整明细 | 给角色分配 `/autotest/detail/get` 权限；等待、变量等非请求步骤本就无报文 |
| 找不到步骤响应的 HTTP 状态码 | 明细模型不存 `response_code` 列 | 到「日志信息」搜 `状态代码`；断言状态码改用 Python 步骤或业务字段 |
| 循环里失败 1 次，失败步骤总数只多 1 | 统计按 `step_code` 去重，任一轮失败计 1 个失败步骤 | 展开该步骤查看轮次和明细行（明细行数才是实际执行次数） |
| 勾选「仅查看失败步骤」后轮次总数没变少 | `round_count` 和轮次摘要按裁剪前全量计算 | 属设计口径，列表本身已只显示含失败的轮 |
| 多层循环里分不清「第 2 轮」是内层还是外层 | 轮次标签基于当前层的 `loop_cycles`，不是完整路径 | 沿面包屑外层循环逐层定位，或看 `loop_path`（如 `"2/5"`） |
| 批次删掉一份后，主页那行变成单场景 | 剩余 `dataset_count=1`，`has_multiple_dataset=false` | 正常聚合变化，点「详情」直接看剩余报告 |
| 筛了「执行结果=失败」，导出却有成功行 | 导出接口忽略 `case_state` 和分页 | 导出后用表格软件按「执行结果」列筛选 |
| 在测试报告主页找不到「下载报告」 | 按钮在「测试用例 → 历史」和任务历史弹窗里 | 去对应抽屉/弹窗点「下载报告」 |
| 批删 API 返回 `400403`，一条都没删 | `report_ids` 中混入了不在删除范围的报告 | 移除越权项再提交；用页面批量按钮会自动预剔除 |
| 误删报告想恢复 | 报告和明细都是物理删除，不进软删回收态 | 无法恢复，只能重新执行用例生成新报告和新快照 |
