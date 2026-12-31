---
title: 压测报告与对比
category: performance
order: 3
summary: 讲解压测报告筛选分页、详情指标与曲线、错误归因与产物、停止与刷新现状，以及报告对比和基线口径。
updatedAt: "2026-12-31"
keywords: [压测报告, 报告详情, RPS, P95, VictoriaMetrics, 报告对比, 基线钉选, 停止压测]
entryPath: /performance/report
relatedFiles:
  - frontend/src/views/performance/report/index.vue
  - frontend/src/views/performance/report/detail/index.vue
  - frontend/src/views/performance/components/PerfReportCompareModal.vue
  - backend/applications/performance/views/perf_report_view.py
  - backend/applications/performance/services/perf_report_crud.py
  - backend/applications/performance/services/perf_execute_service.py
---

「压测报告」是一次负载预设执行的结论快照。引擎启动前系统就会建一条 `running` 记录并固化当时的负载与编排，跑完再回填指标、SLA 判定、基线对比和终态。之后改场景、改接口定义或改基线，都不会改写这份报告已经存下的快照。

压测报告与功能自动化的[测试报告](../05-autotest/09-test-report.md)完全分开：这里没有步骤明细树，只有全局指标、维度聚合、时序曲线和引擎产物。

## 1. 入口与报告列表

| 入口 | 路由与参数 | 缓存设置 |
| --- | --- | --- |
| 压测报告列表 | `/performance/report` | 可见菜单，KeepAlive 开启 |
| 报告详情页 | `/performance/report/detail?report_code=xxx` | 隐藏菜单，KeepAlive 关闭 |

![压测报告列表页面实景](./images/perf-report-list.png)

列表调 `POST /perf/report/search`，固定带 `state: 0`，自动剔除空字符串和 `null` 条件并给字符串去首尾空格。查询栏有 3 个输入项：

| 查询项 | 字段 | 效果 |
| --- | --- | --- |
| 报告编码 | `report_code` | 模糊匹配（提示「报告编码(模糊)」），正常生效 |
| 场景编码 | `scene_code` | **当前后端漏拼了该过滤条件**，填了也不会按场景缩小结果 |
| 执行状态 | `status` | 精确匹配：执行中 `running`、已完成 `completed`、失败 `failed`、已停止 `stopped` |

后端实际参与过滤的字段只有：`report_id`、`report_code`（模糊）、`preset_id`、`preset_code`、`batch_code`、`status`、`created_user`、`state`。虽然查询 schema 还声明了 `scene_id`、`run_mode` 和日期范围等参数，视图里都没用上。

想按场景找报告，可在列表按「压测场景」列挑，或用已知的 `preset_code` 精确过滤。

分页与列表口径：

- 默认第 1 页、每页 10 条（schema 允许 1～100），默认按 `-started_time`（开始时间）倒序；传非法排序字段会报「排序字段非法」。序号跨页连续。
- 列表只取白名单摘要列，不查 `locust_stats`、`config_snapshot`、`config_fingerprint` 等大字段，曲线和接口维度要进详情看。
- 表格里有复选框列且跨页保留勾选，但**顶部没有批量按钮消费它**；工具栏也没有「新增」和顶部「批量删除」。

主要列展示规则：

| 列 | 口径 |
| --- | --- |
| 报告编码 | 纯文本不是链接，进详情点右侧「详情」 |
| 压测场景、施压模式 | `scene_name` 快照；`single`／`mixed`／`journey` 中文标签 |
| 并发 | `concurrent_users`（阶梯模式存峰值并发） |
| 状态 | 执行中蓝、已完成绿、失败红、已停止黄 |
| 总请求、RPS、失败率 | 总请求为 measured 口径；`error_rate` 已是 0～100，直接加 `%` |
| 平均RT(ms) | `avg_rt` 保留 2 位小数 |
| 操作 | 平铺「详情」「导出」，「更多」内含「对比」「设为基线」 |

## 2. 报告不能删除，导出和基线可用

**压测报告目前没有删除功能**：前端列表无删除按钮、接口层没声明删除方法，后端 `/perf/report` 也只有 7 个只读／导出端点，没有 `DELETE` 路由（数据层注释也说明报告由执行管线独占写入）。

这带来一个运维后果：

- 报告数据库记录和磁盘目录 `OUTPUT_PERF_DIR/{report_code}/`（`scene.json`、`locust.log`、`result_{pid}.json`）不会因页面操作清理。
- 长期压测后需运维按保留周期规划清理数据库与目录，不要在生产库手工乱删行。好处是报告不会被误删，历史结论可追溯。

### 2.1 详情与导出

- **详情**：点操作列「详情」跳到 `/performance/report/detail?report_code=<编码>`。
- **导出报告**：调 `GET /perf/report/export?report_code=` 下载 xlsx，行内按钮带防重复 loading。前端保存名为 `压测报告_{报告编码}.xlsx`，后端响应头文件名是 `压测报告_{场景名}_{时间戳}.xlsx`。
- 导出 xlsx 固定含 5 个 sheet：`概要`、`SLA判定`、`接口维度`、`事务维度`、`错误归因`；钉了基线或有 `baseline_diff` 时多一个 `基线对比` sheet。导出不含时序曲线截图。

### 2.2 设为基线

行「更多 → 设为基线」只在 `status === 'completed'` 且 `scene_code` 非空时可选（执行中／失败／已停止置灰），点击弹确认框。确认后调 `POST /perf/scene/pin_baseline`，body 为 `{ scene_code, report_code }`，提示「已将报告钉为场景[...]的基线」。

后端会做三重校验：报告存在未软删、状态为 `completed`、报告的 `scene_code` 与场景完全一致（跨场景报「只能钉选同场景报告」）。成功后更新场景的基线字段。

使用时记住三点：

- **只影响之后新跑的报告**：新报告创建时固化当时的 `baseline_report_code`，跑完自动算 `baseline_diff`；老报告不会因为补钉基线而补算。
- **取消基线**：列表没有取消按钮；去[压测场景](02-perf-scene.md)第 3 步清空「基线报告」保存，或调接口传 `{"scene_code": "...", "report_code": ""}`。
- **别和「对比」弹窗混淆**：自动「基线对比」是跑完时算一次、落库且要求严格同场景同指纹；行内「对比」是你随时点开的两份报告临时对照，不写回报告表。

## 3. 报告详情页：指标、SLA 与基线

### 3.1 加载与顶部按钮

带 `?report_code=` 进入详情页时先出骨架屏，挂载阶段**并行发 3 个请求**，互不影响：

| 请求 | 内容 | 失败表现 |
| --- | --- | --- |
| `GET /perf/report/get` | 报告全量详情（含配置与 Locust 快照） | 弹「报告详情加载失败」，正文提示不存在或加载失败 |
| `POST /perf/report/get_metrics` | 时序指标曲线（body `{ report_code }`） | 只影响曲线区，静态表格不受影响 |
| `GET /perf/report/artifacts` | 原始产物清单 | 前端静默置空，不弹错也不显示产物区 |

顶部三个按钮的作用：

- 「← 返回列表」：关闭当前详情页签并回到相邻页签；「导出报告」：与列表导出同一接口。
- 「查看配置快照」：弹窗展示 `{ config_fingerprint, api_versions, config_snapshot }`，可一键「复制 JSON」。

若地址里缺 `report_code`，页面直接显示「缺少报告编码，无法加载报告详情」。

### 3.2 概要、风险条与 8 张指标卡

概要区（3 列描述列表）展示三组信息：

- **标识与场景**：报告编码、状态、结束原因、压测场景、施压模式、执行人与批次标识 `batch_code`（正式压测等于报告编码）。
- **负载与环境**：负载快照（形如 `50 人 · 计划 5m · 2 进程`，RPS 模式追加目标 RPS）、施压环境（`env_name`／`env_config_name`）、目标地址 `target_host`。
- **时间口径**：开始／结束时间，以及有效时长 `{duration_seconds}s（剔除预热 {warmup_seconds}s）`。

结束原因的中文映射：`completed` 正常完成、`manual` 手动停止、`circuit_break` 熔断触发、`engine_error` 引擎异常、`timeout_kill` 超时强杀。

`stat_warnings` 非空时，概要下方逐条显示黄色警告条（如多进程 `unique` 数据复用、低置信提示）。下方 8 张全局指标卡全部是**剔除预热后的 `measured` 被测口径**，`prepare` 和 `verify` 不混入其中：

| 卡片标签 | 取值字段 | 格式与颜色 |
| --- | --- | --- |
| RPS | `rps`（含失败吞吐） | `req/s`，2 位小数 |
| 成功RPS | `success_rps`（业务吞吐） | `req/s`，2 位小数 |
| 总请求 | `total_requests` | 次，千分位格式 |
| 失败率 | `error_rate` | 加 `%`；大于 0 显示红色 |
| 平均RT | `avg_rt` | `ms`，2 位小数 |
| P95 | `p95` | `ms`，2 位小数 |
| P99 | `p99` | `ms`，2 位小数 |
| 标准差 | `std_dev` | `ms`，2 位小数，反映 RT 离散程度 |

卡片里**没有 P50**，尽管数据库保存了 `p50` 字段。

### 3.3 SLA 判定与基线对比区

**SLA 判定表**来自 `target_result`。列有层级、指标、对象（`api_ref` 或「全局」）、判定（如 `>= 80.00`）、实际值、结论、严重级和说明：

- 结论分绿「达标」、红「未达标」、灰「跳过」（`skipped` 时实际值显示 `-`，说明列提示样本量或时长不足）。
- `target_result` 为空时，显示提示「未配置性能验收目标，无法判定是否达标」。

> **提示** **SLA 未达标不会把报告状态改成「失败」**，`status` 仍是 `completed`。「执行结局」和「性能是否达标」是两回事，看验收结果请看 SLA 判定表和基线对比区。

**基线对比**仅当 `report.baseline_diff` 存在时显示，标题带 `baseline_report_code`：

- `comparable === false`：显示黄字「基线不可比：」加原因列表（`incomparable_reasons` 以全角分号连接）。常见原因：
  - 基线不存在、双方状态非 `completed`、基线等于自身或配置指纹不同。
  - 任一方业务请求总数低于显著性闸门 50（提示不具统计意义）。
- 可比时显示 3 个变化值：`P95 变化`（`diff.p95`）、`RPS 变化`（`diff.qps`，实际比的是 `success_rps`）、`错误率变化`（`diff.error_rate`）。
  - P95 和 RPS 是相对百分比 `(cur-base)/base*100`（基线为 0 显示 `-`）。
  - 错误率是**百分点差** `cur-base`（例如 1% → 3% 差值是 2）。页面三个值统一用 `+x.xx` 带正负号格式并标 `%` 后缀，读错误率时请按「百分点」理解。
- 若超出场景设的退化阈值（`p95_degrade_pct` 等），下方逐条显示红色 `violations` 告警。

## 4. 指标趋势曲线：依赖 VictoriaMetrics

曲线数据由后端 `POST /perf/report/get_metrics` 代理查询 VictoriaMetrics，不是直接画 Locust 文件：

- **配置前提**：环境变量 `PERF_VICTORIA_METRICS_URL` 必须以 `/api/v1/import/prometheus` 结尾才视为有效，剥离该路径得到查询基地址；否则返回 `available: false` 和「VictoriaMetrics地址未配置」。
- **查询窗口**：取报告 `started_time` 到 `finished_time`（`running` 用当前时间，无开始时间回退 600 秒）；默认步长 `max((end-start)//120, 1)`。
- **请求方式**：向 `{base}/api/v1/query_range` 发一次查询（超时 10 秒，`VM_HTTP_TIMEOUT=10`），PromQL 按 `report_code` 标签过滤。网络异常返回 `available: false` 和「指标服务不可达: ...」，静态表格照常展示。

前端展示规则：

- `available === false` 时显示黄字「指标服务不可用：{reason}」；只有序列数据点总数大于 0 才渲染「指标曲线」区块（服务正常但 0 个点时直接隐藏，不画空框）。
- ECharts 按 4 个分区纵向排列，共享时间轴、支持滚轮和滑块联动缩放：

| 分区 | 指标与中文图例 |
| --- | --- |
| 吞吐 | `krun_perf_rps`（RPS）、`krun_perf_current_users`（并发用户） |
| 响应时间 | `krun_perf_avg_latency_ms`（平均延迟）、`krun_perf_p95_latency_ms`（P95） |
| 错误率 | `krun_perf_failure_rate`（失败率） |
| 施压机资源 | CPU 占用、内存占用、网卡发送 KB/s、网卡接收 KB/s（指标全名见下方） |

「施压机资源」分区对应的 4 个 Prometheus 指标全名：

- CPU 占用：`krun_perf_host_cpu_percent`；内存占用：`krun_perf_host_memory_percent`。
- 网卡发送与接收：`krun_perf_host_net_sent_kb_s` 和 `krun_perf_host_net_recv_kb_s`（单位 KB/s）。

累计请求 `krun_perf_requests_total` 和累计失败 `krun_perf_failures_total` 因为单调递增、与报告卡重复，不放进曲线图。

若返回里带 `series_by_name` 的分接口序列，曲线上方会出现「统计对象」下拉，可切「总口径（全部接口）」或具体接口名。施压机主机指标通常只有总口径，切到单接口后「施压机资源」分区就没有序列了。

## 5. 维度聚合、错误归因与原始产物

详情页中后段区块如下（对应数据为空时多数区块自动隐藏）：

| 区块 | 数据字段与展示 |
| --- | --- |
| 接口维度 | `api_aggregations`：接口、方法、请求／失败数、失败率、RT 各分位、RPS、置信标签（每页 10 条） |
| 事务维度 | `transaction_aggregations`：事务名、圈数、失败圈、平均RT、P95、业务TPS |
| 准备与抽查 | `prepare_metrics`／`verify_metrics`：准备轮数成功率与 Token 池命中；抽查通过率与失败样本表 |
| 错误归因 | `error_breakdown`：接口、方法、错误文本、聚合次数（每页 10 条） |
| 失败原因 | `error_message` 非空时显示红色 Alert（引擎日志尾部或超时原因） |
| 数据作业与备注 | 仅显示非空项：造数／校验作业 ID、校验报告编码、`notes` |

### 5.1 没有逐条失败报文查看器

详情页**看不到每条失败请求的完整响应报文**。你看到的是：

- 「错误归因」：按「接口 + 错误文本」聚合的次数统计；错误文本里可能有状态码或断言摘要。
- 抽查区的 `fail_samples`：抽查失败样本摘要。数据库里存的 `locust_stats` 原始快照页面不直接画表格，主要留作归档。

想查更细的原因，优先下载下面的 `locust.log` 和 `scene.json` 对照现场。

### 5.2 原始产物下载

产物表按白名单匹配工作目录文件（正则 `^(scene\.json|locust\.log|result_\d+\.json)$`），列有类型、文件名、体积和下载按钮：

| 文件 | 标签与用途 |
| --- | --- |
| `scene.json` | 场景快照（排最前）：下发给引擎的完整负载 JSON，含绝对地址和配置参数，下载后勿外发敏感信息 |
| `locust.log` | 引擎日志（第二位，`text/plain`）：排查启动报错、连接超时、熔断退出先看它 |
| `result_{pid}.json` | 结果分片（最后，`application/json`）：每个 Locust worker 进程结束时各写一份 |

下载调 `GET /perf/report/artifact_download?report_code=&name=`，失败时弹「产物下载失败」等具体提示。后端会校验 `report_code` 格式并防目录越界，确认文件在报告目录内才返回流。

产物区块最底部固定有一张 17 条术语的「附录：指标说明」表，解释 RPS、有效时长、P90／P95／P99、低置信、准备与抽查等口径。

## 6. 停止压测与刷新：页面现状和后端接口

### 6.1 页面上没有停止按钮，也不自动刷新

- **无停止入口**：报告列表、详情、场景页都没有「停止压测」按钮，停止接口没人调用。
- **列表不轮询**：只在首次进入、点「查询」／「重置」、翻页时请求。列表菜单 KeepAlive 开启，切走再切回来可能是旧缓存，请手动点「查询」或刷新页面。
- **详情不轮询**：只在挂载时加载一次，页面也没有手动「刷新」按钮。看 `running` 报告时数字不会自己涨；详情页签 `keepalive=False`，关闭后从列表重新点「详情」或刷新浏览器才能拿到最新状态。

### 6.2 通过接口停止与状态收敛规则

停止接口为 `POST /perf/load_preset/stop`（传 `preset_id` 或 `preset_code` 之一）：

1. 原子把 `queued` 或 `running` 的预设改为 `stopping`；已是 `stopping` 幂等成功；其他状态报「不在执行中」。
2. **排队时停止**：Worker 消费时发现状态不是 `queued`，直接收敛为 `stopped` 且不执行，**不会创建压测报告**，列表里找不到对应新报告属正常。
3. **施压中停止**：监控循环每 2 秒（`PERF_STOP_POLL_INTERVAL` 默认 `2.0`）发现 `stopping` 后停整个进程组（优雅等待上限 10 秒）。随后合并已产出的分片，报告落 `stopped`＋`manual`，通常数秒内结束。
4. **和熔断区分**：人工停止是 `stopped`＋`manual`；熔断提前退出是 `completed`＋`circuit_break`；硬超时强杀是 `failed`＋`timeout_kill`。

手工通过接口停止时按这两步走：

1. 从 `POST /perf/report/search` 的行数据或 `GET /perf/report/get` 的 `data.preset_code` 拿到预设编码（列表白名单包含 `preset_code`）。
2. 带有效令牌调 `POST /perf/load_preset/stop`，body 如 `{"preset_code": "你的预设编码"}`，几秒后重新进报告详情核对状态与结束原因。

## 7. 两份报告对比弹窗

点行内「更多 → 对比」打开「报告对比」弹窗，这是页面上可直接用的两份报告对照功能。

### 7.1 怎么选基线报告

- **当前报告**：固定为你点「对比」的那一行，右上角显示 `当前：{report_code}（{场景名}）`，弹窗内换不了。想反过来比就关掉换另一行打开。
- **基线候选**：下拉提示「选择基线报告(默认同场景已完成报告)」，支持过滤和清空。前端请求报告列表并剔除当前报告自身，请求参数见下方说明。

```json
{ "state": 0, "scene_code": "当前行.scene_code", "status": "completed", "page": 1, "page_size": 100 }
```

候选列表有两个坑要注意：

1. 后端忽略 `scene_code`（见第 1 节），所以候选可能是**全场景前 100 条 `completed` 报告**，会混进别的场景；若当前报告 `scene_code` 为空，则不加载候选。
2. 下拉标签是 `{report_code}（并发{concurrent_users} · {创建时间}）`，没有场景名，且不能自由输入标签外的新编码。不在前 100 条候选里的报告选不到，请先用列表找到它的编码。

选好点「开始对比」，调 `GET /perf/report/snapshot_diff?report_code={当前}&baseline_code={基线}`。query 参数名就是 `report_code` 和 `baseline_code`（不是 `current_code`），写错会返回参数校验错误。后端对比边界：

- 两份报告须存在未软删，且不能是同一条记录（报「报告对比失败, 两份报告不能是同一条记录」）。
- **不强制当前报告已跑完**：`running/failed/stopped` 也能比，只是当前指标可能还没长全。

### 7.2 顶部提示与 11 行指标表

返回 `diff` 后按顺序提示：

1. 跨场景（`!same_scene`）：黄色警告「两份报告不属于同一压测场景……指标差异包含场景口径因素。」后端允许跨场景比，结论需自己判断。
2. 同场景但指纹不同（`!fingerprint_same`）：蓝色提示负载／编排口径不一致，差异可能来自配置变更而非性能退化。

指标对照表固定 11 行，列是「指标、当前报告、基线报告、差异」：

| 分组 | 行与字段 |
| --- | --- |
| 负载规模 | 并发 `concurrent_users`、目标RPS `target_rps`、计划与有效时长 |
| 请求与吞吐 | 总请求 `total_requests`、`rps`、`success_rps` |
| 时延与失败 | `error_rate`、`avg_rt`、`p95`、`p99` |

数值与差异公式：当前值和基线值保留 2 位小数（空值显示 `-`）；差异列统一算 `((current - baseline) / baseline) * 100` 加 `%`，非负带 `+`，基线为 0 或空时显示 `-`。

> **注意** 对比弹窗里**失败率也算相对百分比**：基线 1.00%、当前 2.00% 时差异列显示 `+100.00%`（翻一倍），**不是上升 1 个百分点**。百分点差只在详情页的自动「基线对比（`baseline_diff`）」里出现。弹窗也不直接下「通过／退化」结论。

### 7.3 配置差异明细与两个显示陷阱

指标表下方展示四列「类别、对象、基线、当前」的配置差异明细：

- `detailRows` 为空时显示绿色提示「配置完全一致，指标差异可归因于运行波动。」
- **全局标量差异**（`field_diffs`，类别「全局配置」）定义了 10 项：环境、缺省APP配置、目标 host、峰值并发、目标RPS、计划时长、断言口径、采样比、预热秒数、熔断阈值。
- **接口项差异**（`item_diffs`，按 `scene_items_snapshot` 的 `api_code` 对齐）：
  - 新增行显示基线「不存在」、当前「新增」；移除行相反。
  - 两边都有则比角色、权重、事务、思考时间、接口版本 `api_version`、数据集策略与场景数（不比矩阵每行内容）。

当前有两个已知边界，读结果时留意：

1. 全局对比读报告表独立列。`assert_mode`、`sample_ratio`、`error_rate_threshold` 只在 `config_snapshot` JSON 里、不是表列，所以这三项在 `field_diffs` 里永远比不出差异，其余 7 项正常。
2. 如果只改了这三个参数导致配置指纹不同，顶部会提示「指纹不同」，下方却又显示绿色「配置完全一致」。**遇到矛盾提示时，请点「查看配置快照」核对 `config_snapshot` 或指纹**，别只信绿色提示。

## 8. 多记录对比页（默认菜单未开放）

系统另有一套多报告对比／汇总实现，接口在 `/perf/comparison/*`（`create`、`detail`、`search`、`delete`）。但它**不在默认菜单和静态路由里**，侧边栏默认看不到，直接输 URL 也不命中路由。

若管理员想开放它，按下面配置并刷新路由：

1. 在「系统管理 → 菜单」手工新增菜单，组件路径填 `/performance/comparison`，菜单名称和组件名都为 `多记录对比`（见[菜单与路由管理](../02-system/03-menu-and-router.md)）。
2. 给角色授权并刷新路由（见[角色管理与数据权限](../02-system/02-role-management.md)）。开放后的主要口径：

- **模式与规模**：`compare` 横向对比、`merge` 汇总合并、`hybrid` 两者兼出；选 **2～20 份** `completed` 报告，创建时算好 `result_snapshot` 落库，不可编辑。
  - `compare` 看 7 项指标的相对变化，另附 `error_rate_pp`（失败率百分点差）和总请求差。
- **同场景限制**：`merge`／`hybrid` 要求全部报告同场景，`compare` 不限；`compare`／`hybrid` 必须选基准报告。
- **merge 算法**：计数与速率累加，时长取最大，失败率重算；延迟按总请求加权平均，`warnings` 会注明「分位为加权均值而非样本级真分位」。
- **显示瑕疵**：merge 结果放在 `snapshot.merge.merged` 下，详情抽屉却读平铺字段 `snapshot.merge.total_requests`，导致概要网格数值显示 `-`（`warnings` 和接口聚合表正常），修好前别拿这些格子当结论。

## 9. 操作示例：检索、对比与停止

以下编码和 ID 都是演示值，请换成实际返回值。页面内请求会自动带 Token；手工调 Swagger（见[接口文档](../04-interface/01-api-docs.md)）或脚本时需自己带 `Authorization: Bearer <令牌>`。

### 9.1 按状态查报告，再用预设编码精确筛

```http
POST {VITE_BASE_API}/perf/report/search
Content-Type: application/json
Authorization: Bearer <令牌>

{
  "state": 0,
  "status": "completed",
  "page": 1,
  "page_size": 20
}
```

返回 `data` 含 `report_id`、`report_code`、`scene_code`、`preset_code` 等。由于 `scene_code` 过滤不生效，若已知预设编码，改用 `preset_code` 精确查更准：

```json
{
  "state": 0,
  "preset_code": "替换为场景预设编码",
  "status": "completed",
  "page": 1,
  "page_size": 50
}
```

### 9.2 读懂两份报告的对比数字

假设当前报告 `RC_CUR` 和基线报告 `RC_BASE` 来自同一接口场景：

| 指标 | 基线 `RC_BASE` | 当前 `RC_CUR` | 弹窗「差异」列 |
| --- | --- | --- | --- |
| 并发用户 | 50 | 50 | `0.00%` |
| RPS(含失败) | 100 | 112.5 | `+12.50%` |
| 业务吞吐RPS | 99 | 109.69 | `+10.80%` |
| 平均RT(ms) | 80 | 96 | `+20.00%`（延迟上升，变差） |
| 失败率(%) | 1.00 | 2.00 | `+100.00%`（相对翻倍，百分点差是 +1.00） |

对应接口：`GET {VITE_BASE_API}/perf/report/snapshot_diff?report_code=RC_CUR&baseline_code=RC_BASE`。

### 9.3 钉基线与停止压测

```http
POST {VITE_BASE_API}/perf/scene/pin_baseline
Content-Type: application/json
Authorization: Bearer <令牌>

{ "scene_code": "你的场景编码", "report_code": "RC_BASE" }
```

取消钉选只需把上面 body 里的 `report_code` 改成 `""`。

停止某份运行中的预设用下面调用：

```http
POST {VITE_BASE_API}/perf/load_preset/stop
Content-Type: application/json
Authorization: Bearer <令牌>

{ "preset_code": "运行报告的 preset_code" }
```

看到「停止指令已下发，负载预设将在数秒内终止」后，稍等几秒重新进报告详情，确认状态变为「已停止」、结束原因为「手动停止」。

## 10. 常见问题速查

| 现象或疑问 | 原因与处理建议 |
| --- | --- |
| 找不到删除按钮、勾选没反应 | 压测报告未实现删除；报告与磁盘产物需运维按周期清理 |
| 「场景编码」筛选不过滤 | 后端未拼该条件；改用 `preset_code` 查或在列表按场景名称挑 |
| 对比下拉里混进别的场景报告 | 同为 `scene_code` 忽略所致；跨场景可比但会有黄字口径警告 |
| 详情一直停在「执行中」、数字不涨 | 详情不轮询也无刷新按钮；关闭页签重新进或刷新浏览器 |
| 切回列表还是旧状态 | 列表 KeepAlive 缓存；点一次「查询」或刷新页面 |
| 页面找不到「停止压测」 | 页面未接按钮；拿 `preset_code` 调 `/perf/load_preset/stop` |
| 停止接口报「不在执行中」 | 预设已终态；`stopping` 重复调会幂等成功 |
| 排队时停止却没生成报告 | 正常设计：消费前取消不建报告记录 |
| 状态「已完成」但 SLA 有红项 | SLA 结论不改运行状态 `completed` |
| 提示「指标服务不可用」 | 查 `PERF_VICTORIA_METRICS_URL` 后缀是否为 `/api/v1/import/prometheus` 及 VM 可达性 |
| 没报不可用却看不到曲线 | VM 返回窗口内无数据点（压测太短或标签没推上），前端自动隐藏空图 |
| 基线对比区块不显示 | 只有跑完时场景已钉基线且报告 `completed` 才算 `baseline_diff`，事后补钉不补算 |
| 失败率在弹窗显示 +100% 而详情是 +1 | 弹窗按相对百分比，详情基线对比按百分点差 |
| 想比 3 份以上报告 | 行内弹窗只比两份；多记录页需管理员手工挂菜单，并注意 merge 抽屉字段错位问题 |
