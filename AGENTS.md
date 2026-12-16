# KeenRunner — Agent 编码手册

> 适用范围：`backend/` 与 `frontend/` 的全部新增与修改。
> 定位：AI Agent 的核心编码规范与仓库事实索引；不是需求文档，也不替代代码。
> 权威顺序：用户显式指令 > 第 10 章红线 > 代码现状 > 本手册其他章节 > README/注释。
> 事实原则：代码是最终事实源；手册与代码冲突时先读代码确认，再修正本手册。不要按过期文档臆造实现。

---

## 1. 技术栈与基线

| 维度 | 后端 |
|------|------|
| 语言 | Python ≥ 3.12 |
| Web | FastAPI + Starlette；gunicorn + uvicorn worker |
| ORM | Tortoise-ORM 0.25.x；aerich 迁移 |
| 校验 | Pydantic v2 |
| 队列 | Celery 5.x + redbeat |
| 数据库 | MySQL（utf8mb4、`Asia/Shanghai`、`use_tz=False`） |
| 缓存 | Redis |
| 日志 | loguru + concurrent-log-handler |
| 序列化 | orjson |
| 依赖管理 | uv（`pyproject.toml` + `uv.lock`），同步维护 `requirements.txt` |
| 部署 | gunicorn + uvicorn worker（`gunicorn.conf.py`） |
| 压测 | Locust 2.x 独立子进程 |

前端 `frontend/` 是 **JavaScript 工程，不使用 TypeScript**：Vue 3 `<script setup>` + Naive UI + pinia + vue-router + vue-i18n；Vite 4；pnpm；sass + UnoCSS；monaco/codemirror、luckysheet、echarts、jsencrypt、axios。

锁定规则：禁止替换框架/ORM/UI/构建工具，禁止升级大版本；禁止引入仓库原本不存在的依赖、CLI、格式化器、lint 规则（确需引入先说明用途与替代方案，取得同意）；前端源码保持 `.js`/`.vue`，不要新增 `.ts`/`tsconfig`；Python 一律 `backend.` 包前缀导入。

---

## 2. 结构与代码模型地图

### 2.1 目录

```text
backend/
├─ backend_main.py          # FastAPI 应用入口（lifespan/路由注册/中间件/异常）
├─ gunicorn.conf.py         # gunicorn 部署配置
├─ celery_deploy.sh         # Celery worker + beat 启停脚本（只管 Celery）
├─ fastapi_deploy.sh        # FastAPI 部署脚本（只管 Gunicorn：start 含强制拉取 GIT_BRANCH，restart 不拉取）
├─ pyproject.toml           # uv 依赖与项目元数据
├─ requirements.txt         # pip 兼容依赖清单
├─ uv.lock                  # uv 锁定文件
├─ .env / .env.example       # 环境配置文件（.env 不入 git，内容由环境部署负责人手动修改，PROJECT_CONFIG 驱动）
│
├─ applications/            # 业务模块（按领域拆分，每个模块独立 models/schemas/services/views）
│  ├─ autotest/             # 接口自动化（用例/步骤/任务/报告/明细/环境/数据源/标签）
│  ├─ performance/          # 性能压测（接口/场景/预设/报告/对比/数据集/作业 + locust 引擎）
│  ├─ base/                 # 基础设施（菜单/角色/路由/审计/权限/脚手架）
│  ├─ user/                 # 用户
│  ├─ department/           # 部门
│  └─ toolbox/              # 工具箱（代码生成等辅助能力）
│
├─ celery_scheduler/        # Celery 应用与任务
│  ├─ celery_base.py        # Celery 实例
│  ├─ celery_task_contract.py # 任务契约（统一入参/出参规范）
│  ├─ celery_worker.py      # worker 启动入口
│  └─ tasks/                # 具体任务（autotest 执行/导出/导入、perf 执行、数据作业等）
│
├─ common/                  # 通用工具（跨模块复用）
│  ├─ cache/                # Redis 连接池（异步/同步）
│  ├─ database/             # 数据库连接池（异步/同步/原生操作）
│  ├─ excel/                # openpyxl + pandas 工具
│  ├─ request/              # HTTP/TCP 请求工具（异步/同步）
│  └─ *.py                  # curl/jsonpath/xpath/yaml/openapi/文件/生成/转换等工具
│
├─ configure/               # 配置集中（.env → PROJECT_CONFIG）
│  ├─ project_config.py     # 项目配置主入口
│  ├─ global_config.py      # 全局常量
│  ├─ database_config.py    # 数据库配置
│  ├─ celery_config.py      # Celery 配置（队列名 = {port}_default / _autotest / _perf）
│  └─ logging_config.py     # loguru 配置
│
├─ core/                    # 框架核心（统一响应/异常/中间件/初始化/装饰器）
│  ├─ responses/            # SuccessResponse/FailureResponse/ParameterResponse/...
│  ├─ exceptions/           # ParameterException/NotFoundException/DataBaseStorageException/...
│  ├─ middlewares/          # app/auth/request_context 中间件
│  ├─ initializations/      # 数据库/路由/中间件/异常注册
│  └─ decorators/           # block/listen 装饰器
│
├─ enums/                   # 枚举集中（autotest/perf/http/menu/app/...）
├─ services/                # 顶层服务（ctx/dependency/file_transfer/password）
├─ migrations/models/       # aerich 迁移产物（版本文件以目录现状为准）
├─ scripts/                 # 运维/迁移/修复脚本（pending 迁移、回填、mode 合并、aerich 对齐等）
├─ static/                  # 静态资源（avatar/pythonHelpDoc/redoc/swagger-ui）
└─ output/                  # 运行时产物（download/logs/jmx/upload 等不入 git；template/ 为部署模板资产）

frontend/
├─ build/ settings/ i18n/   # 构建常量、布局开关、国际化
└─ src/
   ├─ api/                  # 接口集中（src/api/index.js），统一走 request 工具
   ├─ composables/          # useXXX hooks（复杂页面逻辑必须拆到这里）
   ├─ directives/           # v-permission 等全局指令
   ├─ layout/               # 侧边栏/头部/页签/KeepAlive 容器
   ├─ router/               # 基础静态路由 + 守卫；业务路由由后端菜单动态生成
   ├─ store/                # pinia：user/permission/tags/autotest/app
   ├─ constants/ utils/ styles/
   └─ views/                # 页面组件；autotest 模块是全站样式基准模板
```

`PROJECT_CONFIG.APPLICATIONS_MODELS` 自动扫描 `applications/<模块>/models/*model.py`：模型文件必须以 `_model.py` 结尾；新增 `applications/<新模块>` 会自动进入模型发现范围，属于结构性变更，必须先确认。业务功能优先放入既有模块既有目录，禁止随意新建顶层目录。

前端：`build/`（Vite 常量/插件/代理）、`settings/`（布局与主题）、`i18n/`；`src/` 下 `api/index.js`（全部接口）、`components/`、`composables/`、`constants/`、`directives/`、`layout/`、`router/`、`store/modules/`、`styles/`、`utils/`、`views/`。

### 2.2 分层与调用方向

```text
models → schemas → services(CRUD/Service) → views(router)
                                      ↑
                            dependencies.py 注入
```

- `views` 只做参数接收、依赖注入、调 service、统一响应与异常映射。
- `schemas` 只做入参/出参结构与类型校验，不写业务规则；`models` 只做表结构与序列化。
- `services` 承载业务规则、事务、权限、引用校验、跨表编排。
- 跨模块调用走对方既有 `*_crud.py`/`*_service.py`，禁止直接查对方业务表。
- 前端不承担后端业务规则；后端不把业务判断下沉前端。

### 2.3 业务表地图

| 模块 | 表 | 关键点 |
|------|----|--------|
| autotest | `krun_autotest_project` | 应用主数据；用例/标签/环境/任务按 `project_id` 逻辑关联 |
| autotest | `krun_autotest_case` | 用例；`owner_user` 归属；唯一键 `(case_project, case_name, case_type, owner_user)` |
| autotest | `krun_autotest_step` | 步骤树；`parent_step_id` 自关联；`step_no` 同用例唯一；`branch_index` 分支归属 |
| autotest | `krun_autotest_data_source` | 步骤数据源；按 `case_id + step_code` 挂载 |
| autotest | `krun_autotest_env` / `krun_autotest_env_bind` / `krun_autotest_env_config` | 全局环境字典 → 应用×环境×节点类型绑定 → 配置；真实外键链，`config_mode` 为跨环境逻辑键 |
| autotest | `krun_autotest_task` | 任务；`cases_execute_config` 存引用键；结构化定时表达式 |
| autotest | `krun_autotest_record` / `krun_autotest_report` | Celery 执行观测（异步中心与执行历史共用）/ 每用例×场景一条报告，`report_code` 全局唯一 |
| autotest | `krun_autotest_details` | 每步骤×每圈只追加快照；唯一键 `(report_code, case_code, step_code, loop_cycles)` |
| autotest | `krun_autotest_tag` / `krun_autotest_case_transfer` | 标签（归属 created_user）/ 用例转让记录 |
| performance | `krun_perf_api` / `krun_perf_scene` | 压测接口资产（版本自增）/ 场景编排与判定口径 |
| performance | `krun_perf_load_preset` / `krun_perf_report` | 负载预设 / 不可变报告快照 |
| performance | `krun_perf_comparison` / `krun_perf_dataset` / `krun_perf_data_job` | 对比结论 / 数据集 / 造数校验清理作业 |
| base | `krun_menu` / `krun_role` / `krun_role_tags` / `krun_router` / `krun_audit` | 菜单、角色（无 state）、标签范围、接口清单、审计（无 state） |
| user | `krun_user` / `krun_accept_user` | 用户（软删、token_version）/ 白名单用户与长期令牌 |
| department | `krun_dept` / `krun_dept_nest` | 部门（最多两级）/ 闭包表 |

关系与删除：

- 物理外键只存在于既有结构：环境链 `env → env_bind → env_config`、M2M through 表、`RoleTags → Role`；其余业务关联一律 BigInt 逻辑关联，**禁止新增物理外键**。
- 软删表查询必须过滤 `state != 1`；`krun_role`、`krun_audit`、`krun_autotest_env` 等没有 `state` 的表不要套软删条件。
- 跨表引用：对外契约与跨模块优先 `*_code`；同一聚合内部或关联表用 `id`，跟随既有字段。

### 2.4 模块职责边界

autotest 管用例/步骤/数据源/环境配置/任务/报告/明细/调试/TCP 测试服务，不管性能施压与系统权限；performance 管压测资产/执行/Locust，不管功能执行与数据权限；base 管菜单/角色/路由/审计/脚手架；user 管登录与白名单；department 管部门树与闭包表；toolbox 只做辅助能力。

---

## 3. 业务模块

### 3.1 autotest — 接口自动化

**核心对象**

- 用例类型：`用户脚本`、`公共脚本`、`公共接口`。公共脚本/公共接口可被引用；自身不能再引用其他脚本、不能挂数据源。公共接口有且仅有一个 HTTP/TCP 请求步骤，不允许打标签。
- 步骤树：`parent_step_id` 自关联；`step_no` 全树前序编号、同用例唯一；条件分支子步骤用 `branch_index` 归属。
- 步骤类型：用户变量、条件分支、等待、循环、TCP、HTTP、Python、数据库、Redis、引用公共脚本、引用公共接口、报文比对、断言、提取。
- 归属：用例 `owner_user`；步骤/数据源跟随所属用例；项目/标签/环境/配置/任务/报告/明细/记录用 `created_user`。

**执行链**

```text
POST /autotest/task/run
  → apply_async(run_autotest_task)            # task_routes → {port}_autotest
  → task_autotest_case._run_autotest_task_impl
  → AutoTestStepCrud.batch_execute_cases      # batch_code；任务级串行/并行
  → _execute_one_case                         # 执行次数 × 数据场景
  → execute_single_case                       # 单场景执行 + 报告/明细落库
  → AutoTestStepExecutionEngine.execute_case  # 七元组
  → finalize_case_execute_state               # 全部轮次成功才成功
```

- `batch_execute_cases` 每次生成新 `batch_code`，贯穿本批报告与明细；任务级 `PARALLEL` 只并行用例，用例内多轮始终串行。
- `execute_case` 返回 `results/logs/report_code/statistics/session_variables/defer_create_report/pending_create_details`；执行阶段不写库，由调用方同事务落报告与明细。
- **用例状态回写**：多轮调用 `execute_single_case(update_case_state=False)`，全部轮次结束后由 `finalize_case_execute_state` 按“全部成功才成功”一次回写 `case_state/case_last_time`；单次执行保持默认 `True`。报告级 `case_state` 只反映本场景，不得覆盖用例级聚合状态。
- 单用例异常在 `_execute_one_case` 内兜底为失败，不中断整批；批量汇总按单用例 `success` 计数，与步骤数无关。

**步骤引擎**（`services/autotest_step_engine.py`）

- `StepExecutionContext`：变量池、占位符解析、日志、Python 受限沙箱、执行配置快照、待落库明细。
- `StepExecutorFactory.EXECUTOR_MAP` 映射 `AutoTestStepType`，未映射的合法类型回落 `DefaultStepExecutor`。
- `BaseStepExecutor.execute()` 统一编排：跳过检查 → 内置变量注入 → `defined_variables` 解析 → `_execute()` → 提取/断言 → 明细快照。
- 执行器：Http/Tcp/DataBase/Redis/Python/Wait/Assert/Extract/UserVariables/QuoteCase/Loop/Condition/DatagramDiff/Default。
- 容器执行器负责 children；引用壳自身不重复计数。`loop_on_error`：`CONTINUE` 下一轮，`BREAK` 只中断循环，`STOP` 置 `stop_case_execution` 逐层上传到根循环，终止本用例剩余步骤；未执行步骤不写明细、不计统计。
- `step_is_skipped` 视为不存在；`details` 只存快照，禁止用明细反改步骤定义。

**TCP 关键边界**（改前读懂 `autotest_runtime/protocol_tcp.py` 与 `common/request/tcp_async_utils.py`）：

- 仅短连接可用；长连接是预留实现，当前按短连接降级，不要新增连接方式选项。主机/端口取自 APP 配置，主机可带 `http(s)://` 并在执行时剥离，端口必须纯数字。
- 帧配置统一由 `resolve_tcp_frame_config` 推导；编码、HEX、长度前缀、结束符非法组合在入口报参数错误。
- 响应读取对齐 JMeter 通讯级：0 字节（读超时/对端关闭）按“连接建立+发送完成”判访达成功；部分字节、非法帧、连接异常仍失败；长度前缀正文阶段 0 字节仍报错。
- 请求体统一走 `select_tcp_payload`，禁止绕过；`exchange` 返回 `(正文字节, 对端是否响应过字节)`，合法空帧算响应过。

**数据源**

链路：`/autotest/data_source/* → DataSourceService（准入/字段同步/矩阵清洗）→ DataSourceMatrixParser（HEAD/BODY/ASSERT_HEAD/ASSERT_BODY 四分区，水平/垂直）→ CRUD`；执行期 `DatasetLoader.load_dataset_for_request_step → get_dataset_scenario(case_id + step_code + dataset_name)`。

- 仅 HTTP/TCP 步骤可挂；用户脚本宿主下的“引用公共接口”壳可挂；公共脚本/公共接口禁止挂。
- BODY 分区：JSON 按 JSONPath、XML 按 XPath 展平；PARAMS/FORM_DATA/X_WWW_FORM_URLENCODED 取键值；RAW/NONE 正文为 XML 时也按 XPath 展平，但不改变纯文本/HEX 语义。
- 引用公共接口壳：数据源归属宿主 `case_id + 壳 step_code`，矩阵与原始值取自被引用用例的唯一根请求步骤；统一走 `resolve_datagram_source_step(s)`。
- `cache_key` 仅落库为 `dataset_{case_id}_{step_code}`，执行期不读 Redis。
- 压测侧有独立副本：`performance/locust_engine/datagram_replace.py`、`request_executor.py` 与前端 `PerfApiDatasetPanel.vue`。契约变更必须同步；Locust 子进程禁止 import backend 主包。

**环境配置（config_mode）**

- `config_mode` 是同应用、同节点类型（app/file/database/redis）下的跨环境逻辑唯一键；同组各环境共享 mode，`config_name` 组内展示名且必须一致。
- 步骤用 `request_config_mode`，压测接口用 `perf_api.request_config_mode`；旧名称列已删除，不要新增。
- 环境链：`env`（全局字典）→ `env_bind`（应用×环境×节点类型）→ `env_config`。`env_type` 创建后固定；`update env` 可改 `env_name/env_desc/project_id`。
- 创建先锁定同（应用+节点类型）启用绑定行再解析 mode：同名启用实例复用 mode，未命中生成 `unique_identify()`；并发不得分裂出两组。改名只同步同 mode 启用实例、mode 不变，禁止并入其他逻辑组；目标名称被其他组占用（含软删）时整体拒绝。
- 删除按 mode 引用校验；同组只要还有启用实例即允许，清空整组时拒绝（至少保留一个）。权限校验先于引用校验，单删/批量同口径。
- 任务 `cases_execute_config` 顶层只有 `env_mode` + 数字用例键，行级只存 `{env_id, config_type, config_mode}`；执行期实时解析。任务保存快照即执行期权威，步骤后改配置不影响已存任务。
- 执行前 `preload_execute_configs` 固定两次查询（配置按 `config_mode IN`、绑定按 `id IN`），执行器只读快照；禁止逐步骤查配置。单步调试统一 `env_id + request_config_mode`，Redis 顶层 `env_id` 必须是 REDIS 绑定，HTTP 绝对地址不依赖配置。

**密码密文契约**

- RSA-2048 + PKCS1 v1.5，base64 后 344 字符；前端只加密密码字符串本身，不做信封。
- **密文即存储态**：保存期仅格式校验（base64 可解、344 字符、解码 256 字节）后原样入库；查询原样回传；仅执行期建 DB/Redis 连接池时解密。私钥只来自 `.env` 的 `SECURITY_RSA_PRIVATE_KEY`，公钥由私钥推导，`POST /base/security/get_public_key` 公开。
- 列 `VARCHAR(512)`；新输入明文限 64 字符且 UTF-8 ≤245 字节；编辑未改密码不传该字段；复制场景密文透传。
- 更新：未传/None=不修改，空串拒绝，File/Redis 免密走 `is_no_password=true` + 空串。存量明文由 `scripts/encrypt_env_config_passwords.py` 刷库（默认 dry-run，`--apply` 单事务备份），顺序：后端（含迁移）→ 低峰刷库 → 前端。

**报告、明细、记录**

- 每条数据场景独立报告；明细树由 `/autotest/detail/search_tree` 后端组装。报告读接口：`/report/search`（手工）、`/search_task_batches`、`/search_batch_scripts`、`/search_script_round_reports`、`/search_batch_reports`。
- `/report/search` 批次代表行按 `batch_code` 唯一化：`case_state=Min(case_state)`（全部成功才成功），`step_pass_ratio` 为批内累积通过率，其余字段取批内最后一条（Max(id)）；状态过滤在报告行级生效，批次行按过滤后子集聚合。列表行注入 `can_delete`，前端直接采用。
- `krun_autotest_record` 一行对应一条 Celery 消息：`task_type` 分类，`task_summary` 结果快照（含 `attachments` 信封），`celery_status` 为终态，失败也回填；终态删除时清理产物。
- 异步中心与执行记录共用接口，前端固定带 `task_type_in`；未指定类型时默认排除用例执行类记录。

**调试与 TCP 测试服务**

- 调试不落库，顺序对齐执行：`views → StepDebugService → 注入内置变量 → 解析环境配置 → 占位符替换 → 发请求`。
- `/autotest/tcp_test/*` 只验证 TCP 载荷编码、组包、解帧、响应解析与异常。9093～9101 覆盖长度前缀/结束符/RAW/HEX/GBK/silent/close；echo 直接回写完整 `raw_frame`，不解码/重组；解析失败按 `SO_LINGER(1,0)` RST，读帧超时 3s。蓝图挂 `autotest_public`，白名单 `* /autotest/tcp_test/*`，审计仍落库（无 Token user_id=0）。
- `/autotest/http_xml_test/*` 是历史保险理赔示例，禁止扩展或当模板；`/autotest/project/sync` 走 `THIRD_PARTY_SYNC_APPS_URL`，属外部集成边界。

**行为边界**

- 公共接口不能打标签/挂数据源/多步骤；切换公共类型前必须校验存量数据源。
- 用例删除/批量删除连带步骤；步骤树保存的淘汰步骤物理删除，并清理数据源/数据生成记录。
- `krun_autotest_env` 全局共享，无归属与行级过滤，不要加 `created_user`/`state`。

### 3.2 performance — 性能压测

| 对象 | 职责 |
|------|------|
| `perf_api` | 一个请求 + 提取 + 断言；`api_version` 每次保存自增 |
| `perf_scene` | 打什么、怎么打、判定口径：接口项、链路、SLA、基线、熔断、预热、断言采样 |
| `perf_load_preset` | 打多狠：固定并发/阶梯/RPS、持续时间、施压环境与配置 |
| `perf_report` | 一次施压的不可变结论：快照、指纹、指标、基线对比、产物目录 |
| `perf_comparison` / `perf_dataset` / `perf_job` | 对比汇总 / 数据集（一个接口最多一个）/ 造数校验清理作业 |

执行链：

```text
POST /perf/load_preset/run
  → PerfExecuteService.run_preset      # 完整性校验 + 原子置 queued
  → run_perf_preset.apply_async        # {port}_perf
  → execute_pipeline
      消费闸门 → 建报告 → 组装场景 → 拉起 Locust → 轮询停止/退出
      → 读结果分片 → 聚合 → 报告终态 → 预设终态
停止：/perf/load_preset/stop → stopping → 数秒内杀进程组 → stopped
```

- 状态机：`queued → running → completed/failed/stopped`，`stopping` 为过渡态；消息重投靠 queued 消费闸门防重复施压。
- 结果以 `result_{pid}.json` 分片为准；分片缺失/全损坏为 failed。断言失败、熔断是压测数据，不是管线错误；熔断提前结束仍记 completed（`stopped_reason=circuit_break`）。
- 多进程按 `PERF_MULTIPROCESS_THRESHOLD/MAX_PROCESS/MIN_USERS_PER_PROCESS` 计算；`unique` 数据集在多进程下可能跨进程复用，报告给出警告。报告创建即固化场景/接口版本、基线引用、目标 RPS、环境/配置名、配置指纹，事后改钉基线不影响历史报告。
- 场景编辑页唯一保存入口 `POST /perf/scene/save_wizard`：事务内 upsert scene + diff upsert presets（新增/更新/软删），任一项失败整体回滚；`batch_duplicate_presets`、`run_all_presets` 同属该页操作。预设序列化统一 `PerfLoadPresetCrud.serialize_preset`。
- 环境引用：`/perf/scene/precheck`、`/perf/load_preset/*` 保持“名称”入参（D 级契约），由 `perf_env_binding.py` 在服务层换算 `(env_id, config_mode)`；执行地址接口 mode 优先、预设缺省配置回退。

Locust 引擎（`performance/locust_engine/`）：`perf_locustfile.py`、`request_executor.py`、`datagram_replace.py`、`host_monitor.py`、`metrics_push.py`、`reservoir.py`、`result_writer.py`。子进程不能 import backend 主包；功能自动化与压测的报文替换/提取断言是两套代码，必须双端同步。引擎产物目录保留并供报告页下载，当前没有报告删除入口；性能模块不接入行级数据权限，不要给 perf 路由加 `DependTagScope`。

### 3.3 base — 基础设施

- `ScaffoldModel` 提供 `id` 与异步 `to_dict()`；`StateModel` 提供 `state`；`TimestampMixin/MaintainMixin/ReserveFields` 提供时间/人员/预留字段。按同域模型组合继承，不要假设字段一致。`unique_identify()` 生成“时间戳-大写 UUID” code，仅需稳定对外标识的表使用 `<entity>_code`。
- `krun_role` 无 `state`，物理删除；默认 `select=DEPT_AND_CHILD / update=SELF / delete=SELF`；`RoleTags` 空字段按角色默认范围。角色删除：单删拒绝管理员，批量删跳过管理员，存在未删除用户绑定整体拒绝；`GET/POST /base/role/authorized` 同时管理菜单/接口/标签范围，事务内重建三张关联表，管理员角色不可保存绑定。
- `krun_menu` 的 `(name,path)` 与 `(parent_id,path)` 双唯一；同级 path 重复会让前端同 URL 路由后注册者不可达。菜单 seed 是“表非空即跳过”，存量环境新增页面通过 `/base/menu/create` 补建。
- `krun_router` 只收录 permission 路由；`POST /base/router/refresh` 删除废弃、更新/新增现有，并按规则补绑内置角色，不覆盖角色菜单人工配置。
- 内置角色 `Administrators/Users/Guests`：管理员运行期全量放行；`Users` 与 `Guests` 当前均为“系统域只读、业务域全开”，差异由数据范围/人工配置体现。
- 审计：`derive_action`/`AUDITED_ACTIONS` 是唯一分类源；只对新增/更新/删除/上传/下载/执行/unknown/403 落库，查询透传；凭证与请求头脱敏，非 JSON 请求体不落原文。

### 3.4 user — 用户与白名单

- `krun_user`：`token_version` 吊销全部令牌；单删/批量删均软删并递增；批量删除排除白名单用户。新增密码明文（1-32 位）后 argon2 哈希；修改/重置密码当前仍为明文入参，不走 RSA 契约。
- 登录 `POST /user/login`、`/user/transfer_login` 的 `password` 必须是 RSA 密文（344 字符）；明文只在请求内存，不落库/日志/审计。JWT HS256 默认 120 分钟，必须含 `exp/user_id/token_version` 并校验用户存在、`state != 1`、版本一致。
- `transfer_login` 本地账号不存在时走第三方校验并自动注册；`create_user` 拒绝创建白名单用户。
- 当前用户接口 `get_userinfo/menu/list/get_user_routers/update_password/self_update/upload_avatar` 走 `DependAuth + DependLoginUser`；白名单用户被拒绝。`POST /user/logout` 公开但可选认证：有效 Token 吊销全部会话，失效/无 Token 不修改数据并返回成功。
- 白名单用户由 `/user/accept/*` 创建/续签/注销；令牌服务端签发并存库，认证必须与库中 `token` 精确匹配且未过 `expire_time`。其使用面是 API 调用，不走交互式登录页。
- `transfer_login` 对 `THIRD_PARTY_DEMO_ACCOUNTS` 有本地演示分支（不请求第三方）。这是历史演示代码，未经确认不得依赖、扩展或用于生产。

### 3.5 department 与 toolbox

- 部门最多两级；闭包表 `krun_dept_nest` 由 CRUD 维护。单删物理、批量软删；都拒绝存在启用子部门或在用用户的部门，并在事务内清理闭包关系。
- 工具箱只有虚拟数据生成等辅助能力，无独立模型；前端 `toolbox/databaseSearch` 等页面可能只是占位。

### 3.6 跨模块协作

- 压测复用 autotest 环境 CRUD/调试服务，不直接查 `krun_autotest_*` 表；autotest 不调用性能执行链。
- 公共枚举可被 performance 复用；Locust 子进程内的副本必须独立同步。
- 用户/部门被其他模块依赖时走 CRUD 或受控查询，不复制权限判断。
- 禁止为“以后可能用到”在跨模块层预留字段、参数、回调。

---

## 4. 框架核心

### 4.1 启动与初始化

`backend/backend_main.py`：

1. import 时 `loguru_logging()` 初始化应用日志与 stdlib 接管。
2. 构造 `FastAPI`（关闭默认 docs，自定义 Swagger/ReDoc），注册异常/中间件/路由/静态目录/根路由。
3. lifespan：`bind_route_contracts` → `validate_route_contracts`（只报 ERROR 不阻断）→ `register_database`（Tortoise + aerich `init_db(safe=True)` + 迁移/升级）→ `init_database_table`（菜单→路由→角色→部门→用户）。
4. 关停：释放业务 DB/Redis 连接池，`Tortoise.close_connections()`。

迁移行为：生产（`SERVER_DEBUG=False` 且 Linux）始终尝试迁移；开发仅在 `DATABASE_AUTO_MIGRATION=True` 时迁移。迁移文件不纳入 git（`.gitignore` 忽略 `migrations/models/*.py`），由运行目录现状决定，不要用磁盘编号推断线上版本。改模型字段会触发启动期自动 DDL，因此“改表”必须遵守第 10 章红线。

### 4.2 统一响应

响应体固定：

```json
{"code": "000000", "status": "success", "message": "请求成功", "data": {}, "total": null}
```

- 成功 `code='000000'`、`status='success'`；通用失败 `FailureResponse` 为 `999999`/`failure`。
- 响应类：`SuccessResponse`、`FailureResponse`、`ParameterResponse`、`NotFoundResponse`、`DataBaseStorageResponse`、`DataAlreadyExistsResponse`、`BadReqResponse`、`ForbiddenResponse`、`UnauthorizedResponse`、`InternalErrorResponse` 等。
- 业务失败码粒度粗：`ParameterResponse`/`DataBaseStorageResponse`/`DataAlreadyExistsResponse` 均可能 `400400`；`NotFoundResponse=400404`；`ForbiddenResponse=400403`；`UnauthorizedResponse=400401`。前端除 401/403 外以 `message` 为准。
- 业务异常默认 HTTP 200；认证中间件令牌校验失败返回 HTTP 401；登录业务失败仍为 HTTP 200 + `400401`。`NoPermissionException` 返回 HTTP 200 + `400403`。

### 4.3 异常与全局处理器

业务异常均继承 `BaseExceptions`：`ParameterException`、`NotFoundException`、`DataAlreadyExistsException`、`DataBaseStorageException`、`NoPermissionException`、`NoAuthenticateException`、`NotImplementedException`、文件/序列化/超时等。

视图标准捕获顺序：

```python
try:
    ...
except NoPermissionException:
    raise                     # 必须最先重抛，交给全局 403
except NotFoundException as e:
    return NotFoundResponse(message=str(e.message))
except ParameterException as e:
    return ParameterResponse(message=str(e.message))
except DataAlreadyExistsException as e:
    return DataAlreadyExistsResponse(message=str(e.message))
except DataBaseStorageException as e:
    return DataBaseStorageResponse(message=str(e.message))
except Exception as e:
    LOGGER.error(...)
    return FailureResponse(message="暂时无法...，请稍后重试")
```

全局处理器：

- 请求/响应校验失败 → `ParameterResponse`（汇总字段路径）；`HTTPException` 按 401/403/404/405/408/429/500/502/504 映射，403 写 `request.state.audit_denied`。
- `NoPermissionException` → `ForbiddenResponse` + 审计拒绝标记；`DoesNotExist` → 404。
- 未捕获 `BaseExceptions` → 只记 WARNING，返回通用 `FailureResponse`（**丢失子类业务码**）。预期业务异常必须在视图捕获映射，不能依赖全局 handler 保留错误码。其他未预期异常 → ERROR + `traceback.format_exc()`，返回通用文案，不暴露堆栈/异常原文。

### 4.4 中间件、审计与追踪

执行顺序（外→内）：GZip → 请求上下文 → 审计日志 → 认证 → CORS → 路由。

- `request_context_middleware`：解析/生成 `X-Trace-ID`、分配 SpanID，响应头回传；日志自动带 trace/span。
- `auth_middleware`：非白名单先认证，不做 RBAC（在 `DependPermission`）；Token 从请求头 **`token`** 读取。认证失败返回 HTTP 401；非 401 的认证异常返回 HTTP 200 + `500500`（避免前端误登出）。白名单：登录、`POST /base/security/get_public_key`、根路径、docs/redoc/openapi、`/static/*`、`/autotest/tcp_test/*`；`POST /user/logout` 走可选认证。
- `logging_middleware`：只对 `AUDITED_ACTIONS`、`unknown` 或 403 拒绝落审计，查询透传；请求头/字段级脱敏；下载只记 `<FILE DOWNLOAD>`，HTML/图片/大响应只记占位符，非 JSON 请求体不落原文；排除 `/`、`/base/audit/list|search`、静态、docs，403 即使在排除路由也留痕；用户信息复用 `request.state.current_user`。

### 4.5 认证模式与接口契约

启动时 `permission_contract.py` 为每个路由绑定：

- `resource`：按 `tags` 与 `ResourceTag.desc` 精确匹配；未登记为 `None`（审计归 `legacy`）。
- `action`：`common/permission_action.derive_action`。
- `auth_mode`：含 `DependPermission` → `permission`；含 `DependAuth` → `self`；都无 → `public`。
- `available_only_admin`：依赖树出现 `DependSuperUser` 即真。

规则：

- 视图注册必须 `tags=[ResourceTag.X.desc]`，禁止手写中文标签；code 是持久化/判定口径，desc 只用于 tags 与展示。
- 路径即行为契约：DELETE 一律删除；末段按 `_` 分词取位置最后的已知动词；GET 无动词回落查询，其余无动词为 `unknown`。`query_export` 判下载，`export_query` 判查询。
- 新增接口必须让路径末段带已知动词，否则不参与审计、启动输出 ERROR；公开/仅认证路由不写入 `krun_router`。
- 管理员专属接口在 `DependPermission` 外叠加 `DependSuperUser`；`available_only_admin` 只影响权限配置面，运行期仍由 `DependSuperUser` 决定。当前包括白名单用户管理、角色授权、路由刷新、报告/明细写接口等，以启动契约为准，禁止手改库中该字段。
- `DependLoginUser` 额外拒绝白名单用户。新增/改名接口后执行 `POST /base/router/refresh`，确认启动日志无 `[权限契约]` ERROR。

### 4.6 数据权限（仅 autotest 行级）

- 枚举 `DataScopeEnum`：`ALL/DEPT_AND_CHILD/DEPT/SELF`；角色默认 `select/update/delete_scope`，标签覆盖 `RoleTags`（空字段回落角色默认）。超管与管理员固定全量；其余按“标签覆盖 > 角色默认”，多角色取最宽，再解析为部门 ID 集合（`None`=不限，空集=仅本人），`DEPT_AND_CHILD` 走闭包表。
- 写/删 ≤ 读：运行期 `_clamp_to_read` 收敛，保存期 `RoleCrud` 拒绝超范围配置。
- `scope_aware=True` 的资源族才进入标签范围配置：`application.project/env/env_config/tag`、`autotest.case/report/detail`、`task.task`。步骤与数据源无独立归属，范围跟随用例，统一用 `assert_case_writable`（按 `autotest.case`），禁止用 `STEP/DATASET` 标签判定。
- 列表过滤 `read_q(owner_field)`；单条判定先 `await scope.load_owners([...])` 再 `can_read/can_write/can_delete(owner)`，未预取会告警并按不在范围处理。内部可信路径用 `DataScope.system()`；视图用 `DependTagScope`，每请求只解析一次；列表响应在 view 层注入 `can_delete`。
- 父资源校验走 `autotest_scope_guard.py` 的 `load_readable_project/assert_parent_readable`；用例、任务、标签、环境、环境配置的创建/配置更新都要校验所属项目/环境可读。
- service 的写方法（create/update/delete/copy/子资源写入）必须把 `scope: DataScope` 设为必填；只读查询可为 `Optional`，仅供内部可信路径。视图 `except NoPermissionException: raise` 必须在 `except Exception` 之前。

**删除语义矩阵**

| 资源 | 单删 | 批量删 | 额外约束 |
|------|------|--------|----------|
| 审计/报告/明细/执行记录 | 物理 | 物理 | 报告同事务级联明细；记录仅终态并清理产物；批量全有或全无 |
| 应用/标签/环境/环境配置/用例/步骤 | 物理 | 软删 | 先全量校验引用；用例单删连带物理删步骤，批量连带软删步骤 |
| 角色 | 物理 | 物理 | 管理员保护；存在用户绑定整体拒绝 |
| 用户 | 软删 | 软删 | 递增 `token_version`；批量排除白名单用户 |
| 部门 | 物理 | 软删 | 拒绝子部门/在用用户；清理闭包表 |
| 菜单/路由 | 物理 | 无 | 菜单有子菜单拒绝；路由角色绑定随外键级联 |
| 白名单用户 | 软删 | 软删 | 同时吊销令牌 |

批量删除一律“全有或全无”：先全量校验行级 `can_delete` 与引用，再单次落库。步骤树保存的淘汰步骤为物理删除并清理数据源/数据生成记录。

### 4.7 数据库约定

- 主键统一 `BigInt` 自增 `id`；业务对外标识用 `<entity>_code`。
- 常规业务表继承 `ScaffoldModel + StateModel + TimestampMixin + MaintainMixin + ReserveFields`；无软删/无归属的表按同域现状裁剪，不要机械照抄。
- `state`：0 启用/1 禁用（软删），查询必须过滤。`created_time/updated_time` 自动维护；`created_user/updated_user` 为 16 位大写账号，服务层填充。
- 跨表引用优先 `*_code`；同聚合内用 `id`。
- 业务持久层禁止裸写原生 SQL；执行引擎按用户配置执行外部数据库 SQL 属功能能力，不受此限。
- 禁止新增物理外键；既有外键保持现状。
- 新增字段/索引/表必须走 Tortoise Model + aerich，并按第 10 章先取得确认。
- 报告 `report_code` 全局唯一；明细唯一键 `(report_code, case_code, step_code, loop_cycles)`；明细只追加，禁止反改步骤定义。

---

## 5. 配置、日志与启动

### 5.1 环境配置

唯一文件 `backend/.env`（不入 git，模板 `.env.example`）；全环境共用，内容由部署负责人按机器修改，重启生效。禁止按主机/端口/字段名推断环境。

| 变量 | 用途 |
|------|------|
| `SERVER_PORT` | 端口；派生队列名、PID、日志、worker 节点名、Gunicorn 进程名 |
| `SERVER_DEBUG` | 调试开关；影响控制台日志与自动迁移 |
| `AUTH_SECRET_KEY` | JWT 密钥，≥64 位 |
| `SECURITY_RSA_PRIVATE_KEY` | RSA-2048 私钥（PEM 单行 base64） |
| `THIRD_PARTY_USER_AUTH_URL` / `THIRD_PARTY_SYNC_APPS_URL` | 第三方用户校验 / 应用同步 |
| `DATABASE_*` / `REDIS_*` | MySQL / Redis 连接 |
| `CELERY_BROKER_DB/BACKEND_DB/REDBEAT_DB` | 三个 Celery Redis 库号 |
| `LOGGER_RETENTION_DAYS` | 日志保留天数，0=不清理 |
| `PERF_VICTORIA_METRICS_URL` | 压测指标写入地址，空=不上报 |

`configure/project_config.py` 用 Pydantic Settings 直接加载 `backend/.env` 构建 `PROJECT_CONFIG` 单例，启动校验必填项并组装数据库/Redis URL。禁止硬编码 host/port/队列名/密钥/路径。`configure/celery_config.py` 派生三个队列、broker/result/redbeat URL、任务路由、Beat 调度、时限、可见性超时。

### 5.2 日志

- 应用日志：`output/logs/执行日志.log`（固定名），INFO+；每天零点轮转，归档 `执行日志.log.YYYY-MM-DD`；Gunicorn 各 worker 共写同一文件，靠 `ConcurrentTimedRotatingFileHandler` 跨进程锁协调。
- Celery：`output/logs/celery_logs/Worker-{port}.log`、`Beat-{port}.log`（固定名，零点轮转）；`--logfile`/`CELERY_LOGFILE` 可覆盖。`setup_loggers` 会清空并重建 sink，prefork 子进程安全。
- Gunicorn nohup：`backend_main_{port}.log`（backend 根目录，部署脚本产生）。
- `LOGGER` 只是 loguru 引用，import 无副作用；应用由 `backend_main.py` 初始化，Celery 由 `setup_logging` 信号初始化。不要让 Celery 写“执行日志”，也不要重复 `logger.add`。
- 启动按 `LOGGER_RETENTION_DAYS` 以 mtime 清理过期日志/备份，跳过 `*.lock`。日志自动注入 trace_id/span_id；Gunicorn error 日志丢弃，HTTP 访问由 uvicorn.access 进入应用日志。

### 5.3 启动与部署

| 场景 | 命令 |
|------|------|
| 后端开发 | 仓库根目录 `uvicorn backend.backend_main:app --reload` |
| 后端直启 | 仓库根目录 `PYTHONPATH=. python backend/backend_main.py` |
| 生产 Gunicorn | 仓库根目录 `gunicorn -c backend/gunicorn.conf.py backend.backend_main:app` |
| 部署脚本 | `bash backend/fastapi_deploy.sh start`（停旧→拉分支→启动；`restart` 不拉） |
| Celery | `bash backend/celery_deploy.sh start|restart|stop|status` |
| 手工 Worker | `celery -A backend.celery_scheduler.celery_worker:celery worker --pool=solo -Q {port}_default,{port}_autotest,{port}_perf -l INFO --hostname=worker_{port}@%h` |
| 手工 Beat | `celery -A ...:celery beat -l INFO --scheduler=redbeat.schedulers:RedBeatScheduler` |
| 依赖 | `cd backend && uv sync`；或 `pip install -r requirements.txt` |
| 前端 | `cd frontend && pnpm install && pnpm dev`；`pnpm build` |
| 种子 | 系统必需种子启动自动初始化；业务示例手动执行 `scripts/data_initialization.sql` |

部署脚本按 `.env` 的 `SERVER_PORT` 隔离 PID、日志、进程名与队列；同机多实例必须错开端口、`DATABASE_NAME`、三个 Celery 库号（共用 Redis 时）。

---

## 6. Celery 定时与异步

### 6.1 队列纪律

- 队列名只能由 `configure/celery_config.py` 派生：`{port}_default`、`{port}_autotest`、`{port}_perf`。
- 生产者必须经 `task_routes` 路由；`apply_async` 禁止硬编码 `queue`。
- Worker `-Q` 必须与配置一致；部署脚本默认覆盖三个队列。
- `visibility_timeout=36000` 必须大于最长任务硬时限，防止 unacked 消息重投导致重复执行。
- 部署脚本使用 `--pool=solo`；若改 prefork，必须验证 `worker_process_init` 的 Tortoise/事件循环/日志 sink 重置逻辑，并重评并发与内存。

### 6.2 任务清单与注册

| 任务 | 注册名 | 队列 | 时限（软/硬） |
|------|--------|------|--------------|
| 用例任务执行 | `task_autotest_case.run_autotest_task` | `{port}_autotest` | 25200/28800 |
| 单用例步骤树 | `task_execute_assign_case.execute_step_tree_task` | `{port}_autotest` | 全局 3300/3600 |
| Beat 扫描 | `task_autotest_case.scan_and_dispatch_autotest_tasks` | `{port}_default` | 全局 |
| 公共接口报文导出 | `task_export_case_datagram.export_testcases_task` | `{port}_default` | 全局 |
| 公共接口脚本导出 | `task_export_case_script.export_case_scripts_task` | `{port}_default` | 全局 |
| 公共接口脚本导入 | `task_import_case_script.import_case_scripts_task` | `{port}_default` | 全局 |
| 公共接口转脚本 | `task_public_api_to_script.generate_case_scripts_task` | `{port}_default` | 全局 |
| 压测执行 | `task_performance.run_perf_preset` | `{port}_perf` | 32400/36000 |
| 压测数据作业 | `task_perf_data_job.run_perf_data_job` | `{port}_perf` | 32400/36000 |

新增任务必须：① 在 `celery_scheduler/tasks/` 以 `task*.py` 命名（自动 import）；② 用 `@celery.task(name="backend.celery_scheduler.tasks....")` 显式注册；③ 在 `celery_task_contract.py` 的 `CELERY_TASK_META` 登记 `task_type/task_name`；④ 独立队列先在 `task_routes` 注册；⑤ 返回 JSON 可序列化结果。

### 6.3 执行记录契约

- `task_prerun`：非扫描任务创建 `krun_autotest_record`（RUNNING），回填 `celery_id/node/trace_id/trigger_type/report_type/exec_snapshot`；`__task_id` 消息属性携带业务主键。
- `on_success`/`on_failure`：写终态 `celery_status`、`celery_end_time`、`celery_elapsed`、`task_summary`、`task_error`；终态与错误摘要同一出口生成。
- `task_summary` 为统一信封：`success` 只表示业务全部成功；失败/部分成功的错误同时写 `task_error` 与 `task_summary.error`；`raw` 保留原始返回。
- 附件以 `task_summary.attachments` 信封保存 `storage_key`；删除记录时清理 `output/download` 下产物。
- 扫描任务不写记录；异步中心类型由 `ASYNC_CENTER_TASK_TYPES` 决定，展示名按“类型-时间戳”生成。

### 6.4 时限与幂等

- 全局 `task_soft_time_limit=3300`、`task_time_limit=3600`，任务级可覆盖。
- `run_autotest_task`、`run_perf_preset`、`run_perf_data_job` 设 `acks_on_failure_or_timeout=True`：失败/超时即 ack 终结消息，避免重复执行；worker 崩溃由 `task_reject_on_worker_lost` 重投。
- 压测 `execute_pipeline` 有 queued 消费闸门：状态非 `queued` 直接跳过；停止指令置 `stopping`，管线轮询后杀进程组。
- 用例批量执行依赖 `batch_code` 与 `record`；`task_summary.success` 不能判断单条记录终态，终态以 `celery_status` 为准。
- 不使用自动重试处理业务失败；真实可重试的外部瞬断需单独论证。

### 6.5 Beat 与任务调度

- Beat 使用 redbeat，持久化在 `CELERY_REDBEAT_DB`；`beat_schedule` 只有 `scan-autotest-tasks`，每 60 秒执行。
- 扫描只处理 `state=0`、`task_enabled=True`、`task_type=MULTIPLE_CASE_EXECUTE` 且有 `task_schedule_expr` 的任务；按表达式与 `last_execute_time` 判断到期，经 default 队列下发 `run_autotest_task`。
- 结构化定时：`ONLY_ONCE`（`trigger_dates/trigger_month/trigger_times`）与 `UNBOUNDED`（`trigger_cycle daily/weekly/monthly`、`trigger_weeks/month/times`）；时间点最多 3 个；落库前 `normalize_schedule` 唯一校验，运行期 `TaskSchedule` 容错解析。
- `ONLY_ONCE` 执行结束后，若已越过最后一个触发点则关闭 `task_enabled`；不要在前端模拟调度语义。
- `last_execute_user` 是真实触发人（手动=点击者，定时=回退维护人），`updated_user` 是最后修改/启停人，语义不同。
- 当前没有压测定时调度；`performance/schedule` 是占位页。不要为压测预设新增 Beat 扫描，除非需求明确并完成队列/状态闸门设计。

---

## 7. 前后端交互契约

### 7.1 传输与认证

- 后端路由无统一 `/api` 前缀；开发 `VITE_BASE_API=/api`，Vite 代理去掉 `/api`；生产 `/api/v1`，由网关转发。
- 认证头字段是 **`token`**，不是 `Authorization: Bearer`。
- 登录/迁移登录提交 RSA 密文 `password`；前端用 `encryptPassword`，不提交明文。
- 下载使用裸 axios 并带 `token`，不套默认响应拦截器。

### 7.2 响应与错误

- 成功判定：`code === '000000' && status === 'success'`。
- 失败由全局响应拦截器统一 `$message.error`；页面 `catch` 不再重复弹失败提示。
- 401 或 `400401`：前端 `clearSession` 本地清理并跳登录，**不得再调用 `/logout`**，避免循环请求。
- 主动退出：调用 `/logout`，在 `finally` 清理本地会话。
- 业务失败 HTTP 200；认证中间件令牌失败 HTTP 401。不要用 HTTP 状态码区分所有业务错误。

### 7.3 列表与分页

- `GET /xxx/list`、`GET /xxx/get` 用 Query；`POST /xxx/search` 用 Body。
- 分页字段：`page`（默认 1）、`page_size`（默认 10，列表通常允许 10~99999）、`order`（字段数组，`-` 倒序）。
- 响应 `total` 为总条数，`data` 为当前页列表或对象。
- 行级删除权限由后端注入 `can_delete`；前端不要自行推断部门范围。

### 7.4 路径与动作

- 单条：`POST /create`、`POST /update`、`DELETE /delete`、`GET /get`。
- 批量：`POST /deletes`，Body 支持 `xxx_ids` 或 `xxx_codes` 二选一。
- 单删定位：Query 传 `xxx_id` 或 `xxx_code`。
- 新增/复制/执行/调试/导出/导入等动词必须出现在路径末段，遵循 4.5。
- 返回对象主键按资源别名：`user_id`、`case_id`、`task_id`、`report_id`、`preset_id` 等；不要直接暴露脚手架字段。

### 7.5 字段与时间

- 枚举值以存储中文/英文原值为准，前端常量与后端枚举同步（`AutoTestTaskType`、`AutoTestStepType`、`DataScopeEnum`、性能系列）。
- 日期时间统一 `YYYY-MM-DD HH:MM:SS`；`to_dict()` 已格式化。
- 允许显式 `null` 清空的 JSON 容器字段，schema/服务层要显式保留，不能一律 `exclude_none` 吞掉。
- 布尔状态用 `0/1`（`state`）或 `true/false`（业务布尔）跟随现有字段，不混用。

### 7.6 异步任务与文件

- 异步导入/导出/脚本生成返回 `celery_task_id` 等标识；结果写 `krun_autotest_record`，前端到异步中心/执行记录查询，不在请求内等待。
- 导出统一返回 xlsx 文件流，异常时返回 JSON 错误体；前端用 `downloadBlobResponse`/`handleDownloadError`。
- 上传 `multipart/form-data`；大小/后缀/模板校验在服务层，前端校验不能替代。
- 附件下载 `/autotest/task/record/{record_id}/attachments/{key}/download`，必须带 token。

---

## 8. 前端手册

### 8.1 启动与动态路由

```text
main.js
  → setupStore
  → setupRouter
      → 有 token：getUserInfo → /user/menu/list 生成路由
                  → /user/get_user_routers 生成接口权限键
      → 无 token：只挂 EMPTY_ROUTE + 登录守卫
  → setupDirectives(v-permission) → mount
```

- 业务路由不是手写静态表，由 `/user/menu/list` 下发；组件路径 `/src/views{component}/index.vue`，由 `import.meta.glob` 解析。
- 路由名由“全路径 + menu_id”派生（`/path#id`）保证唯一；不要依赖菜单名做路由名。
- KeepAlive 的 `include` 匹配组件名：页面必须 `defineOptions({ name: '菜单名' })`，且与菜单记录 `name` 完全一致；`meta.componentName` 由菜单名注入。
- 菜单 `path` 同父级唯一；新增页面必须同步 `krun_menu`，否则无路由。
- `AppMain` 以 `route.path` 作为 KeepAlive 重置键；用例编辑页按 `_tid` 缓存独立实例。

### 8.2 HTTP 与 API

- 统一 `src/utils/http` 的 `request` 实例；禁止新建 axios 实例或绕过拦截器。
- 接口集中声明在 `src/api/index.js`，按业务域分区；新增接口必须在此登记，禁止页面散写 URL。
- 请求拦截器自动加 `token`；`noNeedToken: true` 仅用于登录/公钥等公开接口。
- 成功判定、错误提示、401 清理都在拦截器层完成；页面只处理成功后的 UI 与业务分支。
- 文件下载用裸 axios + `downloadBlobResponse` + `handleDownloadError`。

### 8.3 权限与删除显隐

- 接口权限键 `apiPermissionKey(method, path)` = `method + VITE_BASE_API + path`；后端下发键经 `normalizeBackendApiPermissionKey` 归一。
- 按钮级用 `v-permission="apiPermissionKey(...)"` 或 `useApiPermission().hasApiPermission(method, path)`。
- 行级删除用 `userStore.canDeleteData(owner, row.can_delete)`：优先采用后端 `can_delete`；缺失时才回落归属账号比对。
- 批量删除必须经 `useBatchDeleteGuard().pickDeletableIds` 过滤后再提交；跨页勾选不可本地确认，提示分页删除。
- 超管与管理员角色直通；受限角色不应看到必然 403 的新增/批量删除/导入导出/下载入口。

### 8.4 用例编辑关键链路

```text
用例列表 → /autotest/steps?case_id&case_code&_tid
  → /autotest/step/tree
  → 前端树编辑/校验（步骤名、JSON/XML、DB/Redis、提取断言、公共接口约束）
  → 先保存数据源（新步骤无 step_code 时 skipped）
  → buildUpdateOrCreateTreePayload → /autotest/step/update_or_create_tree
  → 用 success_detail 回写 step_id/step_code
  → 被跳过的数据源拿到 step_code 后补存
  → 清步骤树缓存并重新加载
```

- 保存前等待表单防抖（约 320ms）落盘到 `step.config`，避免读到过期提取/断言。
- 数据源必须先于步骤树保存；否则树接口看到旧 `data_source_id`，会出现首次放过、二次失败。
- 新步骤数据源 `skipped` 时，步骤落库拿到 `step_code` 后补存；公共脚本/公共接口树保存成功后解绑数据源。
- 步骤树保存是整树事务：淘汰步骤物理删除；`step_no` 必须全树唯一。
- 离开页签由 `useDirtyCheck` 拦截；脏状态同步 `stepEditor` store 分桶注册表；KeepAlive 休眠实例不卸载，需在页签关闭时自清。

### 8.5 引用/复制批量步骤树

- “引用公共脚本/公共接口”多选：确认后一次插入 M 个引用壳，再 `POST /autotest/step/build_batch_tree`（`case_ids`/`case_codes` 二选一）批量拉取内部步骤；禁止循环逐个请求 `/tree`。
- `build_batch_tree` 返回 `[[...], ...]`，每个内层与单用例 `/tree` 的 `data` 同构、按入参保序；内层解析可复用单用例逻辑。
- `build_splice_tree` 返回 `{details, indexes}`，仅供任务多用例调试 `ExecConfigModal` 按下标切片注入环境绑定。
- “复制指定脚本”多选：`POST /autotest/step/batch_copy_tree` 返回 `[{case, steps}]`；整批全有或全无。
- 引用内部步骤展示优先从已内嵌 `quote_steps` 的树响应零请求填充；仅调试打开时用一次 `build_batch_tree` 刷新。

### 8.6 性能页面

- 场景列表 → `/performance/scene/edit?scene_id=`；保存只调 `POST /perf/scene/save_wizard`，聚合 scene + presets 一次提交。预设执行/停止用 `/perf/load_preset/run|stop`，报告页轮询/查询状态，不自行推断终态。
- 指标曲线 `/perf/report/get_metrics` 代理 VictoriaMetrics，无数据按空处理；对比/汇总走 `/perf/comparison/*`，产物下载走 `/perf/report/artifacts` 与 `/artifact_download`。
- `performance/schedule`、`performance/machine` 是占位页，不要实现菜单暗示但后端不存在的功能。

### 8.7 UI 与样式

- `views/autotest` 是全站样式基准；优先复用 `styles/autotest-theme.scss` 的全局类（`.step-editor-card`、`.log-item`、`.debug-loading` 等），禁止在 scoped 中重复定义；样式调整后同步删除无用 import/类/选择器/变量。
- 弹层：`NModal preset="card"` 根节点用 `:global(.xxx.n-card)` 声明 26px 圆角、`corner-shape: squircle`、`overflow: hidden`；嵌套卡片 16px，栏头 `border-radius: 0`，由父卡片裁切；禁止再叠 `clip-path` 或独立圆角。
- 颜色用 Naive UI 主题变量并适配深色（info 深色可用 `--info-color-suppl`）；说明文字 11px 主题灰；间距 8px。复用 `CommonPage/AppPage/CrudTable/CrudModal/QueryBar/KeyValueEditor` 等，不重复造轮子。

### 8.8 前端编码规则

- Vue 3 `<script setup>`；复杂页面逻辑拆 `composables/useXXX.js`。Vue/vue-router API 由 `unplugin-auto-import` 注入，Naive UI 组件由 resolver 自动注册；新增文件跟随同目录 import 风格。
- `defineOptions({ name })` 必须与菜单名一致；注释中文、简短。不新增 TypeScript、状态管理库、UI 库、axios 实例。
- 错误提示交给全局拦截器；页面 catch 只 `console.error` 或空捕获，成功提示由页面负责。列表删除/批量删除必须使用 `can_delete` 与 `useBatchDeleteGuard`。
- 修改接口时同步更新 `api/index.js` 注释与调用方；删除接口时全局搜索旧方法名。不要依据 `views/ai_manage`、`views/autotest/ui`、`views/system/database|redis`、`views/performance/schedule|machine`、`views/toolbox/databaseSearch` 等占位页推断后端能力。

---

## 9. 编码准则

> 约束新增与被修改代码，不据此大规模重构存量；修改到哪，顺手清理哪的过时注释与死代码。

### 9.1 风格与结构

- 服务文件用分区注释组织；常量、枚举、注册表独立声明，不内联在业务函数。
- 读写分离：单资源持久化放 `*_crud.py`；跨资源编排/领域规则放 `*_service.py`。新增写操作挂到该资源既有入口。
- 视图只编排：参数接收 → 调 service → 统一响应；禁止在 view 写业务规则、事务、跨表查询。
- 主函数保留主干（定位、校验、执行、落库一眼可读）；分支多、判断冗长的校验下沉子函数。
- 一个函数承担一个业务动作；编排函数可调多个动作，但不要同时兼任参数清洗、权限判断、SQL 拼装。
- 事务在 service 写入口开启并闭环；视图不管理事务；跨服务编排由最外层 service 持事务。
- 数据流单向：入口校验后的数据在内部视为已定型，下游不再重复判空、strip、类型转换。
- 禁止循环内查库/远程请求：优先批量 `__in`、预取、一次事务；确有顺序依赖时先说明原因。

### 9.2 校验与异常

- 外部输入只在入口校验：schema 管结构/类型/长度/枚举；service 管业务规则（唯一性、引用、权限、状态机），两者不重复做同一件事。
- 禁止滥用 `try/except`：只捕获可归因的具体异常（`IntegrityError`/`OperationalError`/`DoesNotExist`），转换为统一业务异常；不写捕获后原样抛出的空壳。
- 真实路径不豁免：唯一键冲突、并发死锁、软删恢复冲突按既有异常体系转换并记录，不能吞掉。
- 禁止无证据防御：没有复现路径/日志/设计约束的低概率竞态，不加锁、不重试、不双检、不写兜底分支。确需防御先给证据、风险、代价，取得同意后写，并在注释写明依据。
- 视图异常映射按 4.3；`NoPermissionException` 必须重抛。预期业务异常不要依赖全局 handler 保留错误码。
- 用户文案与日志分离：响应不暴露表名、SQL、异常类名、堆栈、密码、令牌；详细异常只进 `LOGGER`。

### 9.3 抽象与复用

- 逻辑简短、仅单次调用、无复用价值的函数不强行抽；可内联。
- 校验分支多、严重污染主函数可读性时，允许抽一次性校验子函数；docstring 一句话说明用途，不再强制固定标注。
- 出现第二处调用即提升为通用函数；禁止为“将来可能用到”预留参数、字段、扩展点。
- 跨模块复用走既有 service/crud 入口，不复制逻辑。

### 9.4 docstring 与注释（重要）

- **docstring 只说明用途**：一句话事实描述；参数含义不直观时再写 `:param:`，返回结构复杂时再写 `:return:`；不要机械补类型说明，不写开发思想、设计背景、历史沿革、方案对比、迁移过程、故障复盘。
- **注释只解释非显而易见的意图/原因**：复杂分支、反直觉顺序、兼容性约束可写 1-2 行；简单代码不写；不复述代码做了什么，不堆装饰符号或 ASCII 分隔大段。
- 修改代码时同步删除过时注释、失效示例、历史遗留说明；注释与代码不一致视为缺陷。中文注释、短句；存量冗长 docstring 不专项重构。

### 9.5 命名、测试、依赖与判断

- 命名见名知意，跟随仓库既有命名；禁止随意缩写。缓存键/复合键/快照结构写一行目的注释。
- 测试优先真实逻辑（真实库/接口/Celery 链路）；mock 仅用于外部不可控依赖（第三方平台、VictoriaMetrics 等）。
- 不引入仓库原本不存在的工具/依赖；确需引入先给理由与替代方案对比，取得同意。保持独立判断：结论核对代码、实测、日志；发现需求与事实冲突直接指出并说明风险；主动提示变量影响、改造成本、行为偏差、线上兼容、数据不可逆。

### 9.6 后端专项同步点

- **新增/修改步骤类型**至少同步：① `enums/autotest_enum.py`；② step/detail model 容器字段；③ step/detail schema 与执行准备函数；④ 引擎执行器与 `EXECUTOR_MAP`；⑤ runtime validation；⑥ `autotest_step_crud.py` 规范化；⑦ 前端 `useStepTreeSerialization.js`；⑧ 前端 `stepSourceJson.js`/`stepTreeMap.js`/`stepIcons.js`/`steps/index.vue` 类型定义；⑨ 对应控制器/面板。遗漏任一处即断链。
- **新增接口**：路径末段带动词、`tags` 用 `ResourceTag.desc`、同步 `api/index.js`、必要时刷新路由与补菜单；异步任务还要登记 `CELERY_TASK_META`。
- **修改报文/数据源契约**：同步 autotest 与 performance 两套替换/提取实现及前端面板。
- **修改环境配置引用**：同步步骤 schema、任务 `cases_execute_config`、压测 `perf_env_binding`、前端执行弹窗/环境配置面板。
- **修改密码/加密**：同步后端 schema、连接池解密、前端 `utils/crypto`、环境配置弹窗与发布顺序。

### 9.7 错误提示文案

- 未预期兜底：`暂时无法{动作}{对象}，请稍后重试`。不叠加“失败”，不写“暂时无法完成…”，不追加“请刷新页面”等第二建议。
- 可归因业务失败：`{动作}失败，{原因}`（如 `新增失败，用户已存在`、`登录失败，请稍后重试`、`旧密码验证失败`）。
- 记录不存在：`未找到[{字段}={值}]的{对象}记录，请稍后重试`。
- 同一资源族动作/对象用词固定：新增/删除/更新/查询 + 用户信息/用户密码/访问令牌；不用“获取数据”“完成创建”。
- 统一中文全角标点；禁止在用户文案拼接 `异常描述: {e}`、异常类名、SQL、堆栈。
- 真实异常与关键字段只进 `LOGGER.error`；对外文案与日志文案分开维护。

### 9.8 容易误读的表述与本手册口径

| 容易误读的表述 | 本手册口径 |
|----------------|-----------|
| “每个函数都必须写完整 reST docstring” | 公共/复杂函数一句话概述，必要时补 `:param:`/`:return:`；简单私有函数一句话或省略；禁止长篇设计说明 |
| “一个函数只能做一件事” | 编排函数可串多个动作，但职责单一；不要混参数清洗、权限、SQL、响应拼装 |
| “禁止防御代码”/“外部输入只校验一次” | 禁止无证据防御；有复现路径/日志/设计约束的真实风险必须处理；schema 管结构，service 管业务规则 |
| “异常记录后返回 FailureResponse” | 预期业务异常在视图按类型映射；全局 handler 只兜底且会丢子类业务码 |
| “所有业务表继承脚手架全部字段” | 按同域组合 `ScaffoldModel/StateModel/TimestampMixin/MaintainMixin/ReserveFields` |
| “禁止裸写原生 SQL”/“禁止新增物理外键” | 业务持久层禁止裸 SQL；执行引擎外部 SQL 属功能；既有外键保持，新增关联 BigInt + 业务校验 |
| “一次性校验子函数必须写固定标注”/“配置不能硬编码” | 固定标注不再强制，docstring 一句话说明用途；后端配置一律 `.env`，前端 `build/constant.js` 开发代理/头像基址是已知例外 |

---

## 10. 项目红线

1. **数据库表结构（最高优先级）**：非万不得已不可修改表结构。确需修改时，必须先声明表名、字段、类型、长度、默认值、是否可空、索引/唯一键、外键、存量数据影响、兼容/回滚方案、迁移步骤；**得到用户明确确认后**才可改模型、生成迁移、执行 DDL。未确认前禁止改 `models/` 字段、禁止 `aerich migrate/upgrade`、禁止手工 `ALTER TABLE`。仅新增查询索引也不能绕过。
2. 禁止大规模重构、整模块重写、删除既有业务逻辑/常量/枚举（除非明确指令）。
3. 禁止未经确认新增/升级第三方依赖、工具、构建链。
4. 禁止 Celery 队列漂移：队列名、`task_routes`、worker `-Q` 必须一致；`apply_async` 禁止硬编码 queue。
5. 禁止绕过 `core/responses`/`core/exceptions` 自造响应或错误结构；禁止改成功码/字段名而不改前端。
6. 禁止硬编码 host/port/队列名/密钥/路径/环境判断；配置只来自 `backend/.env`。
7. 禁止业务持久层裸写原生 SQL；禁止新增物理外键。
8. 禁止跨模块直接查对方业务表；走对方 CRUD/Service。
9. 禁止循环内查库/远程请求（含逐行查配置、逐用例请求 tree/copy_tree）。
10. 禁止把密码、令牌、密文、私钥、完整请求头写入日志、审计、响应或 git。
11. 禁止单方面改前后端契约：路径、字段名、枚举值、状态码、分页、权限键；必须双端同批改。
12. 禁止新增页面/接口未同步菜单与路由表即上线；禁止未跑契约校验就交付。
13. 禁止死代码、透传函数、为未使用场景预留字段/参数、重复抽象。
14. 禁止用 mock 替代可直接跑的真实逻辑；禁止未确认引入仓库外工具。
15. 禁止把大二进制、压缩包、运行日志、下载产物写入 git；`output/template/*.xlsx` 是模板资产，按要求交付。
16. 禁止依赖/扩展历史演示分支：`THIRD_PARTY_DEMO_ACCOUNTS`、`/autotest/http_xml_test/*`、未接入的 `ai_manage`。
17. 禁止在共享/生产环境执行未经确认的修数/刷库/批量删除；脚本必须先 dry-run 并备份。
18. 禁止把 `.env`、私钥、真实账号密码提交仓库或写入文档示例。

---

## 11. 关键文件速查

- 入口/配置：`backend/backend_main.py`、`configure/project_config.py`、`celery_config.py`、`logging_config.py`。
- 框架：`core/responses/http_response.py`、`core/exceptions/http_exceptions.py`、`core/middlewares/auth_middleware.py`、`core/middlewares/app_middleware.py`、`core/initializations/app_initialization.py`、`permission_contract.py`、`data_initialization.py`、`services/dependency.py`、`services/data_scope.py`、`services/transport_crypto.py`。
- 基础模块：`applications/base/services/scaffold.py`、`permission_rule.py`、`role_crud.py`、`user/views/user_view.py`、`user/services/user_crud.py`、`user/services/accept_user_service.py`。
- autotest：`autotest_step_engine.py`、`autotest_step_crud.py`、`autotest_data_source_service.py`、`autotest_env_config_crud.py`、`autotest_task_schedule.py`、`autotest_record_crud.py`、`autotest_step_debug_service.py`、`autotest_tcp_test_service.py`。
- performance/Celery：`perf_execute_service.py`、`perf_result_aggregator.py`、`perf_scene_service.py`、`celery_scheduler/celery_worker.py`、`celery_task_contract.py`、`tasks/task_autotest_case.py`。
- 前端：`src/api/index.js`、`src/router/index.js`、`src/utils/http/interceptors.js`、`src/store/modules/permission/index.js`、`src/composables/step-editor/useStepTreeSerialization.js`、`src/views/autotest/steps/index.vue`、`src/layout/components/AppMain.vue`、`src/styles/autotest-theme.scss`、`build/constant.js`。

---

## 12. 改动检查清单

**动手前**

1. 读第 2、3 章相关模块与同目录 2-3 份源码，确认命名、分层、异常/响应、注释风格。
2. 画出完整链路：前端页面 → `api/index.js` → view → service/CRUD → DB/Celery → 前端反馈。
3. 列出受影响文件、接口、表、队列、菜单、权限点、报告/明细行为。
4. 判断是否涉及表结构、依赖、契约、队列、权限；涉及表结构必须先按第 10 章声明并等待确认。
5. 评估线上兼容与数据不可逆风险；有影响先说明。

**编码中**

6. 复用 `core/responses`/`core/exceptions`；按 4.3 顺序映射异常，`NoPermissionException` 重抛。
7. 写操作在 service 入口持事务；受数据权限管控的写方法必传 `scope`，视图注入 `DependTagScope`。
8. 配置来自 `.env`；队列走 `task_routes`；不新增物理外键/裸 SQL。
9. docstring/注释按 9.4：一句话用途，不长篇论述；修改处清理过时注释。
10. 新增接口路径末段带已知动词；`tags` 用 `ResourceTag.desc`；前端 `api/index.js` 同步。
11. 新异步任务登记 `CELERY_TASK_META`，写 `task_type/task_summary/attachments`，纳入对应列表过滤。
12. 新页面同步菜单记录，`defineOptions({ name })` 与菜单名一致；KeepAlive 组件路径正确。

**交付前**

13. 后端 `py_compile`/导入冒烟；涉及启动/契约时检查启动日志无 `[权限契约]` ERROR。
14. 前端 `pnpm build`（或等价编译检查）；确认无旧方法名、旧字段、死代码残留。
15. 契约验证：成功/失败响应结构、分页、权限键、删除显隐、下载/异步任务链路。
16. 边界验证：空值、非法入参、不存在、重复、越权、软删恢复、并发冲突、任务失败/超时。
17. 影响声明：改动文件、是否新增依赖（无则写明）、是否改表（无则写明）、线上兼容、回滚方式。
18. 文档同步：接口契约、菜单/权限、队列、定时表达式、模板资产变化时同步更新本手册。

---

## 13. 已失效口径与占位内容（避免误用）

- 日志是固定名 `执行日志.log` / `Worker-{port}.log` / `Beat-{port}.log` 零点轮转，不是日期前缀命名；不存在 `full_deploy.sh`、`scripts/generate_data_initialization.py`、`ensure_autotest_detail_menu`；部署用 `fastapi_deploy.sh` + `celery_deploy.sh`，菜单 seed 为“表非空即跳过”。
- 迁移文件不纳入 git；不要把磁盘 29~37 编号当线上版本依据。`backend/` 根目录没有设计 md，`backend/output/docs/` 也不属于 git 版本化契约。
- `configure/database_config.py`、`common/database/database_async_pool.py` 是遗留硬编码示例，未被主链路引用；禁止使用/扩展或写入真实凭据。`enums/program_env_enum.py` 是遗留重复枚举，不要从这里导入。
- 占位/未接入：`performance/schedule`、`performance/machine`、`views/autotest/ui`、`views/system/database|redis`、`views/toolbox/databaseSearch`、`views/ai_manage`。压测没有定时调度，不要按菜单推断能力。
- `/autotest/http_xml_test/*` 是历史保险理赔示例；TCP 测试服务器只有 9093～9101；`cache_key` 只落库不读 Redis；步骤/压测接口旧名称列已删除（明细快照字段仅展示）；环境变量只有 `backend/.env`，没有 `PROGRAM_ENV`/多环境文件。
