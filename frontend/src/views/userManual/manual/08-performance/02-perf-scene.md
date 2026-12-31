---
title: 压测场景与负载配置
category: performance
order: 2
summary: 讲解压测场景四步编排、负载预设参数与批量派生、预检与批量下发、Locust 子进程链路及数据集绑定。
updatedAt: "2026-12-31"
keywords: [压测场景, 负载预设, 阶梯加压, RPS, Locust, Celery, 场景预检, 数据集绑定]
entryPath: /performance/scene
relatedFiles:
  - frontend/src/views/performance/scene/index.vue
  - frontend/src/views/performance/scene/edit/index.vue
  - frontend/src/views/performance/scene/components/PerfScenePrecheckModal.vue
  - backend/applications/performance/services/perf_scene_service.py
  - backend/applications/performance/services/perf_execute_service.py
  - backend/celery_scheduler/tasks/task_performance.py
---

「压测场景」解决三件事：打哪些接口（编排）、怎么加压（负载预设）、按什么标准算合格（SLA、熔断和基线）。场景引用[压测接口](01-perf-api.md)和它的数据集，负载预设只管并发、速率、时长这些「打多狠」的参数，不重复存报文和断言。

## 1. 入口与适用模式

| 入口 | 路由 | 说明 |
| --- | --- | --- |
| 压测场景列表 | `/performance/scene` | 可见菜单「压测场景」，开启 KeepAlive |
| 场景编辑页 | `/performance/scene/edit` | 隐藏菜单；编辑带 `?scene_id=xxx`，关闭缓存 |

编辑页按四步向导操作，只支持 `single`（单接口）和 `mixed`（混合流量）。后端 schema 里还有 `journey`（业务链路），但界面不提供它：打开存量 `journey` 场景会提示不支持并退回列表，下发前也会拒绝，现阶段别用它。

## 2. 场景列表：筛选与行操作

![压测场景列表页面实景](./images/perf-scene-list.png)

列表调 `POST /perf/scene/search`，固定带 `state: 0`，默认按 `-updated_time` 倒序。每页 10／20／50／100 条可选（后端限 10～100）。列表不返回 `scene_items` 等大字段，接口数用后端算好的 `item_count`（含停用项）。

筛选项：

| 筛选项 | 字段与规则 |
| --- | --- |
| 场景名称 | `scene_name` 模糊匹配，自动去首尾空格 |
| 所属应用 | `scene_project` 精确匹配，选项值为 `project_id` |
| 施压模式 | `run_mode` 精确匹配，下拉只有 `single` 和 `mixed` |

表格里的「熔断阈值(%)」未配置时显示「未启用」，配了 `0` 会显示 `0`；「断言口径」把 `all` 显示为「逐请求」，`sample_ratio` 显示为「抽样」。操作列平铺「编辑」「删除」，「更多」里有「预检」「跑全部」「复制」：

- **删除（软删）**：确认后调 `DELETE /perf/scene/delete?scene_id=`，场景删除不看 `can_delete`。
  - 名下还有未软删的负载预设时会拒绝，并列出预设名和编码。
  - **删场景不连带删预设**：先在第 4 步删掉预设并保存场景，再回来删。
- **批量删除**：前端 `Promise.all` 并发逐条调单删，不是整批事务。部分失败时请手动查询核对。
- **复制**：调 `POST /perf/scene/copy`（body `{ scene_id }`），名称追加 `-副本_{20位时间戳}`，编排和判定策略照抄。
  - **基线引用清空、负载预设不复制**：副本默认 0 份预设，需进第 4 步补建并保存后才能跑。
- **跑全部**：调 `POST /perf/scene/run_all_presets`（body `{ scene_id }`），含义见第 5 节。

## 3. 四步编辑页与保存方式

![压测场景编辑页（未选场景的新建编辑态）实景](./images/perf-scene-edit.png)

页面左侧是宽 220px 的四步导航，右侧是表单区，底部固定操作栏：第 1 步「基础信息」、第 2 步「接口编排」、第 3 步「判定口径」、第 4 步「负载预设」。

- **完成打勾规则**：第 1 步看应用已选且场景名非空；第 2 步看至少 1 个接口项；第 3 步始终打勾（可跳过）；第 4 步看至少有一份未标删除且名称非空的预设。
- **切步不校验**：直接点左侧导航任意切换；点底部「下一步 →」只校验当前步，从第 1 步进入第 2 步时会顺带加载已选接口的数据集下拉。
- **保存入口唯一**：底部「保 存」在任何一步都能点。前端先做完整校验，有错自动跳到对应步骤；通过后调 `POST /perf/scene/save_wizard`，提交 `{ scene, presets }`。

后端在同一个事务里处理场景和预设：带 `_delete` 的软删、带定位标识的更新、其余新建，并把预设的归属应用和场景字段强制回写一致。任何一步失败整批回滚，不会只存一半。

新增场景首次保存后，地址栏替换为带 `scene_id` 的地址，并按 `page_size: 200` 重新拉取场景预设（`POST /perf/load_preset/search`）。

## 4. 四步字段怎么填

### 4.1 第 1 步：基础信息

| 字段 | 规则与说明 |
| --- | --- |
| 所属应用 `scene_project` | 新增必填（数字 ID），**编辑态置灰不可改**；决定环境、APP 配置和预设归属 |
| 场景名称 `scene_name` | 必填 ≤255 字符，同应用下唯一；新建遇同应用同名（含软删和启用中的）会覆盖原场景，编辑改名撞名则报错 |
| 施压模式 `run_mode` | `single` 单接口（默认）或 `mixed` 混合流量 |
| 场景描述 `scene_desc` | 选填 ≤2048 字符，留空存 `null` |

后端对编排结构还有几条硬校验（`scene_items` 上限 `PERF_SCENE_ITEMS_MAX=30` 项，`seq` 不重复）：

- 至少 1 个启用（`enabled=true`）的接口项，且启用项里至少 1 个角色是 `measured`（全设成准备／抽查会被拒）。
- `single`：启用项里**只允许 1 个 `measured`**，可以再带若干 `prepare` 或 `verify`。
- `mixed`：启用项里**至少 2 个 `measured`**。权重只在 `mixed` 生效。

### 4.2 第 2 步：接口编排

先选所属应用解锁「+ 添加接口」。弹窗调 `POST /perf/api/list_for_scene` 拉启用接口，支持名称模糊查询、不分页。

候选接口**跨应用共享**，已被当前场景引用的 `api_code` 会被过滤。确认加入的行默认：角色 `measured`、权重 `1`、固定思考 `0ms`、启用、策略 `round_robin`。

| 列与字段 | 取值范围与说明 |
| --- | --- |
| 序号 `seq` | 按行序自动编为 1～N；行尾 `↑`／`↓` 调序，`✕` 移除并重编 |
| 接口名称 | 只读展示；以 `api_code` 引用，保存时后端回查覆盖 `api_id`／`api_name` |
| 角色 `role` | `measured` 被测（计指标）；`prepare` 准备（启动期跑，如登录）；`verify` 抽查（周期验正确性，不计吞吐） |
| 权重 `weight` | 前端 1～100（后端 1～1000）；只在 `mixed` 影响被测抽样 |
| 启用 `enabled` | 默认开；停用行仍保存，但不参与施压和启用统计 |
| 思考时间 | `fixed` 固定 `delay_ms`（0～600000）；`uniform` 随机区间（见下方说明） |
| 事务 `transaction` | 选填 ≤128 字符；同名聚合到报告「事务维度」 |
| 数据集与策略 | 选该接口的 `ds_code`；策略 `round_robin`／`unique`／`random`，清空数据集重置为 `round_robin` |

思考时间切到 `uniform` 时，前端会把 `delay_ms` 归零并清空上下限，保存前要求**所有行**的 `delay_ms_min`、`delay_ms_max` 都填齐；后端同样要求上下限齐备且下限 ≤ 上限。

提取和断言不在这里改，直接沿用压测接口上的配置，要改请去[压测接口](01-perf-api.md)。接口间的参数关联靠会话变量池：前面提取出的变量，后面报文或地址用 `${变量名}` 引用。

后端 schema 支持接口项 `override`（按 key 合并 `request_header` 和 `request_params`），但页面没有这个入口，前端保存固定传 `override: null`。

> **注意** 如果你通过 API 直接提交过 `override`，之后在页面上点一次「保存」，它就会被页面的固定载荷重置为 `null`。

### 4.3 第 3 步：判定口径

**SLA 目标（`perf_targets`，最多 20 条）**

不配 SLA 时报告只给统计数字，详情页提示「未配置性能验收目标，无法判定是否达标」。点「+ 添加」默认加一行 `{scope:'global', target:'rps', op:'ge', severity:'warn'}`：

| 字段 | 可选值与必填条件 |
| --- | --- |
| 层级 `scope` | `global` 全局、`api` 接口、`transaction` 事务；切换层级会清空旧接口／事务选择 |
| 指标 `target` | `rps`、`success_rps`、`total_requests`、`avg_rt`、`p90/p95/p99`、`error_rate`（共 8 项无 P50） |
| 判定对象 | `api` 必选编排内 `api_code`；`transaction` 必填事务名（可自定义输入） |
| 运算符与期望值 | `op`：`gt`、`ge`、`lt`、`le`、`eq`；`expect` 数字必填 |
| 严重级 `severity` | `fail` 失败、`warn` 告警（页面默认 `warn`） |

后端还支持每条 SLA 的 `min_total_requests`（最小样本量）和 `min_duration_seconds`（最短时长），不足时该项标 `skipped`（显示「跳过」）。页面没有这两个输入框，页面保存时为 `null`。

**熔断、预热与基线退化**

| 字段 | 前端范围与默认 | 含义 |
| --- | --- | --- |
| 熔断阈值(%) `error_rate_threshold` | `0～100`，可清空（默认 `null`） | `0` 或留空不熔断；触发后引擎提前退出，报告仍为 `completed`，结束原因为 `circuit_break` |
| 预热剔除(秒) `warmup_seconds` | `0～300` 整数，可清空 | `0` 不剔除；留空自动算爬坡或档数时长，再与 300 秒上限取小 |
| 基线报告 `baseline_report_code` | 手填报告编码，非下拉 | 保存时只查报告存在且未软删，不查同场景或 `completed`；留空清空基线引用 |
| P95 退化(%) `baseline_policy.p95_degrade_pct` | `0～100` | 当前 P95 比基线 P95 上升超过该百分比记违规 |
| RPS 退化(%) `baseline_policy.qps_degrade_pct` | `0～100` | 字段名叫 `qps`，实际比较业务吞吐 `success_rps` 的下降幅度 |
| 错误率+(%) `baseline_policy.error_rate_increase` | `0～100` | 比较错误率上升的**百分点差**（如 1% → 3% 为 +2） |

`warmup_seconds` 留空自动派生的具体算法：`fixed/rps` 取 `ceil(并发/spawn_rate)`（爬坡秒数），`stepped` 取档数×档时长，再与上限 `PERF_WARMUP_DEFAULT_MAX=300` 取小。

`baseline_policy` 三项全空时提交 `null`。基线引用在**报告创建那一刻**固化，事后改场景基线不会改写老报告。跑完时若报告为 `completed` 且钉了基线，会自动算基线对比：

- 双方须属于同一压测场景，且配置指纹一致。
- 双方总请求数都达到 50（`PERF_MIN_SAMPLES_FOR_COMPARE`）。细节见[压测报告](03-perf-report.md)。

**断言与标记**

- 断言口径 `assert_mode`：`all` 逐请求断言（默认）或 `sample_ratio` 按比例抽样；选抽样时比例范围 `0.1～100`%（默认 `100`），必须大于 0。
- 压测标记头 `inject_perf_tag`：默认开启。开启后注入 `x-perf-batch` 请求头，值为 `perf_batch_code`（正式执行时同 `report_code`），便于被测端追踪日志或豁免限流。

### 4.4 第 4 步：负载预设

每份预设是一张卡片。点卡片右上「删除」：已落库的预设只是标 `_delete=true`（可点「恢复」撤销），随「保存」才真正软删；未落库的新增预设直接移除。

通用字段：

| 字段 | 说明 |
| --- | --- |
| 预设名称 `preset_name` | 必填 ≤255 字符，自动起名 `{场景名}-预设{序号}`；**同应用唯一**，跨场景也不能重名 |
| 施压环境 `env_name` | 存环境**名称**而非 `env_id`；改名后需重选，切换环境清空 `env_config_name` |
| APP配置 `env_config_name` | 填 `config_name` 作缺省配置；接口 `request_config_mode` 优先，没配才用它 |
| 施压模式 `load_mode` | `fixed` 固定并发（默认）、`stepped` 阶梯加压、`rps` RPS |

只要接口配置或缺省配置任一非空，下发前就**必须选 `env_name`**（引用规则见[环境配置引用](../05-autotest/07-env-config-reference.md)）。

新增预设默认 `concurrent_users=1`、`spawn_rate=1`、`run_duration=60`，阶梯参数与 `target_rps` 都是 `null`。后端上限分别为：并发 5000、每秒启动速率 1000、持续时长 28800 秒（8 小时，避免超 broker 可见性超时）、目标 RPS 1000000。

| 模式 | 页面参数（范围） | 计划时长与施压行为 |
| --- | --- | --- |
| `fixed` 固定并发 | 并发 1～5000、速率 1～1000、时长 1～28800 秒 | 时长 = `run_duration`；CLI 传 `--users`、`--spawn-rate`、`--run-time` |
| `rps` RPS | 同 fixed 三项，加 `target_rps`（0.1～1000000，步长 10） | 用户池同 fixed；按 `并发/target_rps` 节流使稳态 RPS 接近目标 |
| `stepped` 阶梯加压 | 起始、递增、档时长、峰值、峰持续 5 项均 ≥1 | 总时长 = 档数×档时长 + 峰持续；峰值并发取 `step_max_users` |

阶梯档数公式为 `max(1, ceil((step_max_users - step_start_users) / step_increment) + 1)`。`stepped` 界面里仍显示并发／速率／时长输入框，但 Locust CLI 对阶梯模式不消费这三项。

填阶梯参数时记住三点：

1. **没有「循环次数」字段**：跑多少轮由时长、思考时间和接口耗时自然决定；想做多个梯度用 `stepped` 或「批量派生」。
2. **前端保存只查预设名非空，不预查阶梯五项**：切成阶梯却留空五个框，点「保存」会被后端拒绝并列出缺失字段。
3. **切模式会清空非本模式参数**：例如从 `stepped` 切回 `fixed`，五个阶梯字段提交为 `null`，避免旧值残留。

**批量派生（拐点测试档位）**

「批量派生」按钮要求至少有一份未标删除的预设：

1. 「基准预设」下拉只列**已落库（有 `preset_id`）且未标删除**的预设，刚加还没保存的不能选。
2. 「并发列表」回车输入正整数；「命名模板」默认 `{name}-{users}人`，支持 `{name}` 和 `{users}` 两个占位符。
3. 点「派生」调 `POST /perf/scene/preset/batch_duplicate`，后端在**同一事务里立刻写库**（复制基准参数，只改并发和名字，全成或全败），前端再把新预设加进列表。

> **注意** 批量派生是**立即落库**的，不等页面底部的「保存」。派生后直接离开编辑页，新档位已经存在于库里并归属于当前场景，只是你页面上其他没保存的场景改动不会落库。同理，向导弹窗里新建预设若与库里已有预设同应用同名，保存时会**直接覆盖那份同名预设**（新建路径不检查它是否正在排队或运行）；只有编辑已有预设改名撞名时才报「已存在」。

## 5. 预检、下发与「跑全部」真相

### 5.1 连通性预检

列表「更多 → 预检」打开预检弹窗：

1. 选「预检环境」（按场景应用查 `env_type='app'` 环境，选项值为 `env_name`，绝对地址接口可留空）和可选的「缺省APP配置」（值为 `config_name`）。
2. 点「开始预检」调 `POST /perf/scene/precheck`，body 为 `{ scene_id, env_name, env_config_name }`（空值传 `null`）。
3. 后端对**每个启用接口项各发 1 次真实请求**，并把结论回写到接口 `debug_state`。汇总返回接口项总数、启用数 `enabled_total`、连通数 `connected_count` 和业务通过数 `success_count`。
4. 明细表按角色列出网络层「连通」、状态码与断言层的「业务」结论、状态码、耗时、请求地址和错误信息；跳过的行这两项显示 `—`。

预检能帮你区分「网络不通」和「业务断言没过」，但下发前校验并不强制要求 `debug_state=success`，所以预检没过不一定拦得住下发（只要 URL 等硬闸门合法）。

### 5.2 页面执行入口与「跑全部」语义

页面上只有两个执行入口，调的是同一个接口 `POST /perf/scene/run_all_presets`：

| 按钮 | 位置 | 禁用条件 |
| --- | --- | --- |
| 跑全部 | 列表「更多 → 跑全部」 | 无额外禁用 |
| 一键跑全部 | 编辑页第 4 步卡片右上 | 未保存的新场景（`!isEdit`）或预设列表为空 |

后端执行顺序与规则：

1. 查出该场景下所有未软删预设（按 `id` 升序）。**一份都没有直接报参数错误**「场景[...]下没有可执行的负载预设」，不会返回成功提示。
2. 逐条处理：`queued`、`running`、`stopping` 状态的标 `skipped` 跳过；其余调用单预设下发逻辑做下发前校验并置 `queued`，随后立即投递 Celery 消息。
3. 单条失败只记该条 `failed` 和原因，**不阻塞后面的预设，也不回滚已投递的**。返回 `total`、`dispatched`、`skipped`、`failed` 和逐条 `items` 明细。

> **注意** 「跑全部」是**把所有档位一次性投进队列**，不是串行执行。
>
> - 不是「跑完第 1 档出报告再跑第 2 档」；多档能否同时打到同一目标取决于 Worker 并发度。
> - 消费 `{port}_perf` 队列的 Worker 用 `solo` 池或并发为 1 时逐条消费。
> - prefork 多并发时多个 Locust 进程组并行压；做拐点梯度测试前先确认并发，避免多档叠加失真。

### 5.3 单预设 run／stop（页面暂无按钮）

后端提供了完整的单预设接口：

- `POST /perf/load_preset/run`：按 `preset_id` 或 `preset_code` 定位。先做下发前校验（失败直接报错，不入队也不建报告），再原子置 `queued` 并投递到 `{port}_perf`。
- `POST /perf/load_preset/stop`：把 `queued/running` 改为 `stopping`；已是 `stopping` 幂等成功；其他状态报「不在执行中」。

前端接口封装里虽然声明了这两个方法，但**场景页、编辑页、报告页目前都没接按钮**。界面上只能按场景「跑全部」；要单跑或停单份预设，可通过 Swagger 或脚本调上面两个接口（自行控制频率与并发）。

## 6. 从下发到报告：Locust 子进程链路

一次压测在后台按下面的链路跑完（下发前硬闸门任一不过，当场报错、预设置 `failed`，**不建报告**）：

1. **投递队列**：任务 `run_perf_preset` 经 `task_routes` 进入 `{SERVER_PORT}_perf`。Worker `-Q` 必须包含 `{port}_perf`。
2. **排队消费**：任务失败／超时即 ack 不重试（`acks_on_failure_or_timeout=True`），进程崩溃被杀才重投；软／硬时限 32400／36000 秒。
3. **状态抢占**：管线要求预设为 `queued`：若是 `stopping` 直接置 `stopped` 不跑；其他状态记日志跳过，防重投重复压测。通过后改为 `running` 并写 `celery_id`。
4. **装载硬闸门**：只取启用项并按 `seq` 排序，拒绝 `journey` 和 TCP，要求有 `measured`，接口和数据集引用存在且启用。
5. **数据与环境闸门**：`unique` 场景数 ≥ 峰值并发；有配置引用时 `env_name` 必填；拼出的 URL 必须是带 hostname 的 `http(s)`。
6. **建工作文件**：在 `OUTPUT_PERF_DIR/{report_code}/` 写 `scene.json`（避免环境变量超 Linux 单变量 32KB 限制），并先落库 `running` 报告。
7. **固化快照**：建报告时保存负载计划、`config_snapshot`、`scene_items_snapshot`、`api_versions`、配置指纹、峰值并发、环境及 `target_host`。
8. **拉起 Locust**：本机无头运行（`--headless --only-summary --stop-timeout 5`），`stepped` 由阶梯形状接管，其余传并发、速率、时长。
9. **多进程判断**：并发 ≥ `PERF_MULTIPROCESS_THRESHOLD`（默认 100）时多进程运行，进程数公式见下方。
10. **日志与监控**：`stdout/stderr` 写入 `locust.log`；每 2 秒（`PERF_STOP_POLL_INTERVAL`）检查一次 `stopping`、主进程退出或超时强杀。
11. **合并出报告**：合并各进程的 `result_{pid}.json`，算剔除预热后的指标、接口／事务聚合、准备抽查、错误归因、SLA 与基线对比。

多进程时的进程数公式：

- `max(2, min(cpu_count, PERF_MAX_PROCESS[默认4], users // PERF_MIN_USERS_PER_PROCESS[默认50]))`。
- 开启后追加 `--processes` 和 `--master-bind-port`；子进程经 `PERF_SCENE_FILE`、`PERF_RESULT_FILE` 等环境变量读文件路径。

两点统计口径提醒：

- 多进程下各进程独立分配 `unique` 行，跨进程可能复用数据，报告 `stat_warnings` 会追加 `unique_multiprocess` 警告。
- 全局指标含 RPS、成功RPS、总请求、失败率、平均RT、P50／P90／P95／P99、标准差；上下行 `sent_kb_s`／`received_kb_s` 当前固定落 `0.0`。人工优雅停止的等待上限为 `GRACEFUL_STOP_TIMEOUT=10.0` 秒。

报告最终状态按运行结局落库：

| 运行条件 | 报告 `status` | `stopped_reason` | 说明 |
| --- | --- | --- | --- |
| 正常跑完 | `completed`（已完成） | `completed` | 断言失败属于压测数据，不改运行状态 |
| 触发熔断提前结束 | `completed`（已完成） | `circuit_break`（熔断触发） | 已产出的分片数据有效 |
| 人工停止（含排队撤销） | `stopped`（已停止） | `manual`（手动停止） | 排队期撤销也收敛为 `stopped` |
| 超期强杀 | `failed`（失败） | `timeout_kill`（超时强杀） | 超过管线预期截止时间 |
| 分片缺失损坏、非零退出且零请求或引擎异常早退 | `failed`（失败） | `engine_error`（引擎异常） | `error_message` 写入日志尾部等失败原因 |

收尾时先写报告终态，再独立算基线对比（基线计算失败只记日志，不改运行结局），最后回填预设的 `last_execute_state` 和执行时间／错误。

## 7. 数据集：别再找独立管理页

- **入口只有接口编辑页**：默认菜单里没有「数据集」管理页或管理弹窗，增删改都在[压测接口](01-perf-api.md)编辑页的 DataSource 卡完成。
- **只支持 `.xlsx`**：前端选择器和后端 `/perf/dataset/upload` 都硬校验后缀，CSV 报「仅支持.xlsx后缀的数据集文件」。
  - 手里是 CSV 时，先用表格工具按模板另存为 `.xlsx`（改后缀名没用）；导出和模板同样是 `.xlsx`。
- **绑定分两层**：数据集用 `bind_api_id` 唯一归属一个接口；场景接口项再用 `ds_code` 引用并设分配策略。
  - 被场景引用的数据集不能解绑。矩阵与提取断言基础见[数据源、变量提取与断言](../05-autotest/06-datasource-and-extract-assert.md)。

## 8. 可照填示例：单接口场景 + 两份预设

下面是一份可直接提交的 `POST /perf/scene/save_wizard` 载荷示例：

- 前置假设：应用 ID 为 `1`，环境里有 APP 环境 `test` 和配置 `order_app`。
- 两个 `api_code` 请换成你环境里真实启用的 HTTP 压测接口编码。
- 场景为 `single`：只放 1 个 `measured` 下单接口，外加 1 个 `prepare` 登录准备接口。

```json
{
  "scene": {
    "scene_project": 1,
    "scene_name": "下单接口基线压测",
    "scene_desc": "演示：单被测接口加登录取 token 准备段",
    "run_mode": "single",
    "scene_items": [
      {
        "seq": 1,
        "api_code": "demo_login_api_code",
        "role": "prepare",
        "weight": 1,
        "delay_mode": "fixed",
        "delay_ms": 0,
        "transaction": null,
        "ds_code": null,
        "dataset_strategy": "round_robin",
        "enabled": true
      },
      {
        "seq": 2,
        "api_code": "demo_create_order_api_code",
        "role": "measured",
        "weight": 1,
        "delay_mode": "uniform",
        "delay_ms_min": 50,
        "delay_ms_max": 150,
        "transaction": "下单事务",
        "ds_code": null,
        "dataset_strategy": "round_robin",
        "enabled": true
      }
    ],
    "perf_targets": [
      {
        "scope": "global",
        "target": "success_rps",
        "op": "ge",
        "expect": 80,
        "severity": "warn",
        "api_code": null,
        "transaction": null
      },
      {
        "scope": "api",
        "target": "p95",
        "api_code": "demo_create_order_api_code",
        "op": "le",
        "expect": 300,
        "severity": "fail",
        "transaction": null
      }
    ],
    "error_rate_threshold": 5,
    "warmup_seconds": null,
    "baseline_report_code": null,
    "baseline_policy": null,
    "assert_mode": "all",
    "sample_ratio": 100,
    "inject_perf_tag": true
  },
  "presets": [
    {
      "preset_name": "下单接口基线压测-固定50人",
      "env_name": "test",
      "env_config_name": "order_app",
      "load_mode": "fixed",
      "concurrent_users": 50,
      "spawn_rate": 5,
      "run_duration": 300
    },
    {
      "preset_name": "下单接口基线压测-阶梯",
      "env_name": "test",
      "env_config_name": "order_app",
      "load_mode": "stepped",
      "concurrent_users": 50,
      "spawn_rate": 10,
      "run_duration": 60,
      "step_start_users": 10,
      "step_increment": 10,
      "step_duration": 30,
      "step_max_users": 50,
      "step_sustain_duration": 120,
      "target_rps": null
    }
  ]
}
```

算一算这两份预设：

- 阶梯档数 `ceil((50-10)/10)+1 = 5` 档，总时长 `5*30 + 120 = 270` 秒，峰值并发 50。
- 固定并发那份的自动预热为 `ceil(50/5) = 10` 秒。

保存后点「跑全部」（或拿返回的 `scene.scene_id` 调 `run_all_presets`）即可下发，`running` 报告在引擎启动前就会出现在报告列表里。

压测预设本身没有页面定时入口；想定时跑接口自动化用例，见[任务列表与定时调度](../09-task/01-task-list.md)。

## 9. 常见问题速查

| 现象或报错 | 原因与处理 |
| --- | --- |
| 报「单接口模式只允许1个measured项」 | 改 `mixed`，或把前置接口角色改成 `prepare`、抽查改成 `verify` |
| 报「混合流量模式需要至少2个measured项」 | 只有一个被测接口就换 `single`；或再启用一个 `measured` 接口 |
| 报缺少启用项或 measured 项 | 所有行被停用或全是准备／抽查角色；至少启用 1 个 `measured`，总数不超过 30 |
| 报阶梯字段缺失或 `target_rps` 非法 | 前端没预拦阶梯空值；补齐 5 个正整数阶梯参数，RPS 模式填 >0 的 `target_rps` |
| 新建预设把同名旧预设覆盖了 | 预设按同应用名称唯一，新建命中同名（含启用中）直接覆盖；命名前先查重 |
| 报预设名已存在或状态禁止改删 | 更新改名撞名报已存在；`queued/running/stopping` 禁改删，等终态或先停（向导整批回滚） |
| 跑全部提示没有可执行的负载预设 | 场景下没有未软删预设；进第 4 步加预设并点「保 存」（只标删除没保存不算执行时校验口径） |
| 跑全部后部分跳过或失败 | 跳过是状态已锁定；失败看接口返回 `items[].error` 里的单预设闸门原因 |
| 下发后一直停在 `queued` | Worker 没启动或 `-Q` 未包含 `{port}_perf`，检查端口与 `SERVER_PORT` 一致 |
| 报缺目标 host 或未选施压环境 | 配了接口／预设 APP 引用却没选 `env_name`，或环境 APP 配置里 `host` 为空且接口是相对地址 |
| 报 TCP 施压相关错误 | 启用项里引用了 TCP 接口；当前引擎只压 HTTP，移除 TCP 项并保存 |
| 复制的场景跑全部报错 | 复制不带负载预设；进副本第 4 步新建预设并保存 |
| 删除场景报被负载预设引用 | 先在场景第 4 步删除这些预设并保存，再删场景 |
| 基线对比显示「基线不可比」 | 查是否同场景、配置指纹是否一致、双方请求数是否 ≥50、基线是否 `completed` |
