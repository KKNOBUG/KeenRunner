---
title: 执行记录
category: task
order: 2
summary: 说明执行记录的来源与状态口径、八项筛选条件、结果与附件查看下载、终态删除清理产物及行级数据权限范围。
updatedAt: "2026-12-31"
keywords: [执行记录, krun_autotest_record, Celery, 执行状态, 附件下载, 终态删除, 数据权限, 任务历史]
entryPath: /task/record
relatedFiles:
  - frontend/src/views/task/record/index.vue
  - frontend/src/views/task/list/components/TaskHistoryModal.vue
  - backend/applications/autotest/views/autotest_task_view.py
  - backend/applications/autotest/services/autotest_record_crud.py
  - backend/celery_scheduler/celery_worker.py
  - backend/celery_scheduler/celery_task_contract.py
---

「执行记录」记的是**任务列表里多用例任务每次执行的过程和结果**：起止时间、状态、环境参数快照和附件。它存在任务执行记录表（`krun_autotest_record`）里，只能由 Celery Worker 自动写入，页面不能手工新增。

从「任务管理」→「执行记录」（路由 `/task/record`）进入，页内卡片标题是「任务记录」。查询固定带 `task_type_in: ['多个用例执行']`，导入导出类记录请到[异步中心](03-async-center.md)看。

## 1. 一条记录怎么产生、怎么收尾

一条记录对应一条 Celery 任务消息（以 `celery_id` 标识消息 UUID）。队列名由部署端口 `SERVER_PORT` 自动拼成 `{SERVER_PORT}_autotest`，所以同机不同端口部署的实例不会串队列。

### 1.1 开始执行时建行

Worker 在跑任务体前插入一行「正在执行」记录，写入 `celery_id`、`celery_start_time`（本地当前时间）、`celery_node`（注册任务名）和 `celery_trace_id`。每 60 秒一次的扫描任务不建行。

记录里的几个关键字段：

- **触发来源**：按消息 `report_type`（取 kwargs 或位置参数）判断，只有「异步执行」算手动：
  - 传了「异步执行」（手动点执行）：`trigger_type` 存「手动执行」，`report_type` 存「异步执行」。
  - 其他情况（含扫描未传）：两者都存「定时执行」。`trigger_type` 只有这两种值。
- **任务信息**：按 `__task_id`（业务任务主键）回读任务表，补齐 `task_id`、`task_code`、`task_name`、`task_type`、`task_project`、`case_ids` 和 `exec_snapshot`。
- **归属人 `created_user`**：决定行级数据权限。优先取消息携带的 `created_user`（手动触发人），为空时依次回退任务表的 `created_user`（创建人）和 `updated_user`（更新人）。

> **提示** 定时执行的任务，执行记录里的 `created_user` 优先回退到**任务创建人**，不一定是最新维护人；而任务表上的「最后执行人」`last_execute_user` 定时触发时取的是维护人。看到两列人名不一样是正常的。

### 1.2 执行结束后回写

Worker 在任务成功或失败回调里按 `celery_id` 找回这行记录并更新：

1. **算终态**：含 `total_cases` 或 `success_cases` 时按业务计数算（成功数等于总数且 >0 为成功；成功 ≥1 为部分成功；否则失败），否则按管道成败记成功／失败；返回显式 `success: False` 也算失败。
2. **写字段**：更新状态、`celery_end_time`、耗时 `celery_elapsed`（形如 `"12.34s"`）、`batch_code`、`task_summary` 和 `task_error`（全成功时为 `None`）。
3. **结果信封**：统一含 `success`、`error`、`message`、`batch_code`、`attachments`、`raw` 六键，原始返回放 `raw`。失败时异常文本进信封 `error`，堆栈优先写 `task_error`。
4. **容错**：回写时找不到记录只记 ERROR 日志，不影响任务结果；若 Worker 建行前崩溃或记录被清理，列表可能查不到该行。

### 1.3 状态与触发来源枚举

| 字段 | 后端枚举成员 | 库中与页面显示的中文值 |
| --- | --- | --- |
| `celery_status`（执行状态） | `PENDING`／`RUNNING`／`SUCCESS`／`FAILURE`／`PARTIAL_SUCCESS` | 等待执行／正在执行／成功／失败／部分成功 |
| `trigger_type`（触发来源） | `MANUAL`／`SCHEDULE` | 手动执行／定时执行 |

虽然枚举里有 `PENDING`（等待执行），但 Worker 建行时直接写的是 `RUNNING`（正在执行），正常链路里很少见到「等待执行」行；下拉筛选仍然给全 5 个状态。

## 2. 筛选、分页与列表字段

![执行记录（页内标题任务记录）页面实景](./images/task-record-page.png)

查询栏共 8 项，主按钮是「搜索」，右侧下拉菜单有「重置」和「删除」（需 `POST /autotest/task/record/deletes` 权限）。

| 查询项（标签原文） | 传入字段 | 匹配方式与注意点 |
| --- | --- | --- |
| 调度ID | `celery_id` | 精确匹配 Celery UUID（占位提示「请输入调度ID」） |
| 任务ID | `task_id` | 精确匹配整数，必须 ≥1；输非数字、0 或负数会触发参数校验失败 |
| 任务标识 | `task_code` | 精确匹配业务编码 |
| 任务名称 | `task_name` | 模糊包含匹配 |
| 触发来源 | `trigger_type` | 下拉单选「手动执行」或「定时执行」 |
| 执行状态 | `celery_status` | 下拉单选 5 种中文状态之一 |
| 开始时间 | `celery_start_time_begin` | 普通文本框（不是日期选择器），筛 `celery_start_time >=` 该值 |
| 结束时间 | `celery_start_time_end` | 普通文本框，**筛的是 `celery_start_time <=` 该值**，即开始时间的上限，不是结束时间 |

时间格式要求 `YYYY-MM-DD HH:MM:SS`（如 `2026-12-31 09:00:00`），后端取去空格后的前 19 位解析。

> **注意** 时间文本解析失败会被后端**静默忽略**：不报错，也不加这条时间条件。筛选结果看着没按时间过滤时，先检查格式。

列表展示与排序规则：

- 固定排除软删行（`state__not=1`），按当前用户对「任务管理:任务」的读范围过滤 `created_user`；默认按 `celery_start_time` 倒序、`id` 倒序。
- 默认每页 10 条（可选 10/20/50/100，最小 10），表格较宽可横向滚动。

主要列口径：

| 列 | 展示方式 |
| --- | --- |
| 触发来源 | 手动执行蓝标签、定时执行黄标签 |
| 用例ID | 逗号连接，超 40 字符截断加省略号，悬停看全量 |
| 执行状态 | 成功绿、失败红、部分成功黄、正在执行蓝、等待执行灰 |
| 执行参数／执行结果 | 点摘要弹 JSON 预览；结果优先显示 `task_summary.raw`（无 `raw` 显示全对象） |
| 错误信息 | 超 80 字符截断，鼠标悬停看全文 |
| 其余列 | 任务名称、类型、附件、耗时、起止时间、创建／维护人、`batch_code`、`task_code`、记录／任务／调度 ID |

## 3. 怎么看详情、找测试报告和下载附件

### 3.1 本页没有行按钮，步骤报告要去「历史」看

本页行内**没有「详情」「查看报告」「删除」按钮**，查看和追溯靠下面几个入口：

- **看完整入参和结果**：点「执行参数」或「执行结果」单元格里的蓝色摘要文字（悬停提示「点击查看完整内容」），打开只读预览弹窗（Monaco 展示格式化 JSON，支持复制）。格式化后为空会提示「暂无内容」而不弹窗。
- **看步骤级测试报告**：去[任务列表](01-task-list.md)点「更多 → 历史」，按「批次 → 脚本 → 轮次」点「查看」（见[测试报告与执行明细](../05-autotest/09-test-report.md)）。
  - 「API 自动化 → 测试报告」菜单只查 `task_code` 为空的非任务报告，任务跑出的报告带 `task_code`，在那里搜不到。
- **删记录不影响报告**：在本页删除执行记录，不会连带删除已经生成的测试报告和步骤明细。

### 3.2 附件下载规则

「附件」列读取 `task_summary.attachments`（含 `key/name/storage_key` 等），兼容旧格式顶层 `file_path`／`file_name`（折算为 `key='main'`）。这一列不限状态，有附件且有权就能点：

- 无附件或当前账号没有下载权限（`GET /autotest/task/record/{record_id}/attachments/{key}/download`）时，整格显示 `-`。
- 只有 1 个附件时直接显示文件名按钮（超 18 字符截断），点击即下；多个附件显示「附件(N)」，点开下拉按文件名选。
- 前端用带登录 Token 请求头的二进制流下载（不是浏览器直接开链接），保存文件名取附件 `name`，失败默认提示「下载失败」。

后端下载的安全与鉴权规则：

1. 记录不存在或已软删返回「执行记录不存在: record_id=…」。
2. 按记录 `created_user` 做行级读范围校验；归属人不在你的可见范围内时，返回 HTTP 200、业务码 `400403`（并记入权限拒绝审计事件）。
3. 按路径里的 `key` 匹配 `attachments[].key`；只有 1 个附件且请求 `key=main` 时兜底取那唯一一项。找不到报「附件不存在: key=…」。
4. 路径按 `storage_key` 解析到下载根目录（`OUTPUT_DOWNLOAD_DIR`，默认 `backend/output/download/`）内。空键、含 `..` 或越界键报「非法 storage_key」／「storage_key 越界」；文件不在报「附件文件不存在或已过期清理」。
5. 响应头带 `Cache-Control: no-store`，禁止浏览器缓存产物，防止权限变更后读到旧缓存。

## 4. 终态才能删：清理产物且不可恢复

允许删除的终态只有 **`成功`、`失败`、`部分成功`**，「等待执行」和「正在执行」一律不能删。

### 4.1 页面上的批量删除流程

本页唯一删除入口是顶部批量删除，步骤如下：

1. 没勾选记录时提示「请先勾选执行记录」。
2. 前端先按行级删除权限和 `can_delete` 剔除你无权删除的行。
3. 再剔除非终态行：有剔除时提示「已过滤 N 条未到终态的执行记录」；如果剩下的可删集合为空，提示「选中的执行记录均不可删除(非终态或不在可删范围)」并中止。
4. 确认文案为「确定删除选中的 N 条执行记录吗？将同时清理产物文件，删除后不可恢复」，确认调 `POST /autotest/task/record/deletes`（body `{"record_ids": [...]}`），成功提示「删除成功」。

### 4.2 后端原子预检与文件清理顺序

后端做的是**整批全量预检、全过才删**，和前端「先过滤再提交」的行为不同：

- **全量预检**：ID 去重查库，有不存在（或已删）的 ID 整批报错；任一条创建人不在你的删除范围报无权限；任一条非终态报「…未到终态(当前状态: …)」。
- **一次硬删**：全部通过才执行一次物理删除，不留软删行、不可恢复。直接调 API 混入非终态 ID 会整批被拒，不像页面帮你预过滤。
- **单删同规则**：`DELETE /autotest/task/record/delete?record_id=...`（异步中心用）规则相同，报错前缀为「删除执行记录失败」。
- **先删行、后清文件**：提交删除后再按 `storage_key` 删磁盘文件，避免「文件没了但记录没删成」。单文件异常只记 WARN，不回滚记录；残留文件找运维清理。

## 5. 执行参数与执行结果示例

`exec_snapshot` 是**任务开始执行那一刻的配置快照**，之后改任务不会改它；`task_summary` 是**本次跑完交回来的结果包裹**。这两列在「执行参数」「执行结果」里点开看。

多用例任务的 `exec_snapshot` 结构示例（数值仅为示意）：

```json
{
  "report_type": "异步执行",
  "task_kwargs": {
    "case_ids": [1001, 1002],
    "initial_variables": [{ "key": "envTag", "value": "smoke", "desc": "演示变量" }]
  },
  "cases_execute_config": {
    "env_mode": "single",
    "1001": { "execute_count": 1, "involve_env_ids": [12], "steps_execute_config": {} }
  },
  "task_schedule_expr": null,
  "task_periodic_expr": "执行N次",
  "task_enabled": false,
  "dataset_enabled": false
}
```

从里面能看出这一次执行用了哪些环境（`cases_execute_config`）、每个脚本跑几次、开了数据源没有、定时开关当时是什么状态。

「执行结果」列弹窗展示的是信封里的 `raw` 原文。部分成功时原始返回类似：

```json
{
  "success": true,
  "task_id": 88,
  "batch_code": "1767195000-A1B2C3D4E5F6",
  "total_cases": 2,
  "success_cases": 1,
  "failed_cases": 1,
  "success_rate": 50.0,
  "results": []
}
```

读这份 JSON 注意两点：

- `success_rate` 是百分比数值，`50.0` 表示 50%，不是 0～1 的小数；`results` 数组里装着每个用例的详细执行返回。
- `raw.success` 表示流程没抛异常，部分成功时也是 `true`；信封外层 `task_summary.success` 会按终态对齐（部分成功、失败都是 `false`）。**判断结果看列表「执行状态」列，别看 `raw.success`。**

三个常用排查场景：

1. **定时任务没跑**：「触发来源」选「定时执行」搜预定时段；无记录多半是 Beat 或队列问题，再去[任务列表](01-task-list.md)看「启动状态」是否未启动。
2. **按批次码找一批结果**：查询栏没有批次码输入框，先用「任务名称」和「开始时间／结束时间」文本缩小范围，再在「批次标识」列核对 `batch_code`。
3. **手头有 Celery UUID**：直接粘贴进「调度ID」精确命中那一行，点「执行结果」查看 `results` 明细摘要。

## 6. 权限范围与常见问题

查询、单删、批删和附件下载接口都在 `/autotest/task` 下，共用资源族 `task.task`（「任务管理:任务」）的行级权限：

- 角色读、写、删范围可配 `ALL`、`DEPT_AND_CHILD`、`DEPT`、`SELF`（见[角色管理与数据权限](../02-system/02-role-management.md)），管理员角色与超管固定全部范围。
- 前端显隐和 `can_delete` 只是提前隐藏按钮；直接调接口仍会被后端拦截，返回 HTTP 200、业务码 `400403`。

常见问题：

- **搜不到刚跑完的任务**：检查「触发来源」是否误选了手动，或时间文本格式不对。导入导出在[异步中心](./03-async-center.md)；「单个用例执行」两边列表都不显示，去「测试报告／用例历史」查报告。
- **删除提示未到终态**：记录还在「正在执行」（也可能是 Worker 异常退出残留），到终态前不能删。页面批删提示过滤 N 条时，说明这 N 条被剔掉、其余仍会提交；想严格整批删请先取消勾选非终态行。
- **创建人员为什么不是启停人**：手动执行归属人取触发人；定时执行没传 `created_user`，回退取任务创建人（没有再取更新人），不一定是最近维护人。
- **附件列 `-` 或下载报不存在**：先确认有下载权限；若报「文件不存在或已过期清理」，说明文件已清理或迁移部署时 `backend/output/download/` 历史文件未同步。
