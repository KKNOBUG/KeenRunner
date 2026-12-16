# KeenRunner 后端

KeenRunner 的接口服务与异步任务端：FastAPI（Starlette + Pydantic 2）对外提供 HTTP API，Tortoise-ORM 持久化到 MySQL，Celery + RedBeat 承载耗时任务与定时调度，性能测试以独立 Locust 子进程施压。配套前端在仓库 `frontend/`（Vue 3 + Vite），本目录不含前端代码。

> 编码规范、模块边界、数据模型与项目红线以仓库根目录 [AGENTS.md](../AGENTS.md) 为准；本文与代码不一致时以代码为事实源，并同步修正本文。

---

## 1. 快速开始

### 1.1 安装依赖

```shell
cd backend
uv sync                                   # 按 pyproject.toml + uv.lock 创建 backend/.venv

# 或使用 pip（二者择一，不要混用）
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
```

- `requirements.txt` 是 `pip list --format=freeze` 生成的全量冻结，比 `pyproject.toml` 多出 Celery / Locust 的传递依赖；部署脚本默认使用 `backend/.venv`。
- 新增/升级依赖必须先按 AGENTS.md 第 10 章说明用途与替代方案并取得确认。

### 1.2 准备配置

```shell
cd backend
cp .env.example .env
vi .env
```

至少核对：`SERVER_PORT`、`SERVER_DEBUG`、`AUTH_SECRET_KEY`、`SECURITY_RSA_PRIVATE_KEY`、`DATABASE_*`、`REDIS_*`、`CELERY_*_DB`。数据库需提前建空库（表结构由启动时 aerich 迁移创建）：

```sql
CREATE DATABASE krun DEFAULT CHARACTER SET utf8mb4;
```

`.env` 是全环境唯一配置且不入 git，修改后需重启服务生效；字段含义见第 6 章。

### 1.3 启动服务

#### 1.3.1 开发（uvicorn 热重载）

```shell
# 仓库根目录
source backend/.venv/bin/activate
uvicorn backend.backend_main:app --reload --host 127.0.0.1 --port 8518
```

- `--port` 必须与 `.env` 的 `SERVER_PORT` 保持一致：Celery 队列名、PID 文件、日志文件名、worker 节点名都按该端口派生，端口不一致会让同机实例互相串扰。
- 此方式下监听地址与端口由命令行决定，`.env` 的 `SERVER_PORT` 只参与上述派生；生产绑定地址取 `SERVER_HOST`。
- 需要单进程直启（不使用 uvicorn CLI 的 host/port）时：

```shell
# 仓库根目录，绑定 SERVER_HOST（本机内网 IP）+ SERVER_PORT
PYTHONPATH=. python backend/backend_main.py
```

首次启动会连接数据库、执行迁移并写入系统必需种子（见第 8、9 章）；启动日志出现 `[权限契约]` ERROR 即为路由契约不合规。

#### 1.3.2 生产（Gunicorn）

```shell
# 仓库根目录（gunicorn 已在 backend/.venv 中）
gunicorn -c backend/gunicorn.conf.py backend.backend_main:app

# 或走部署脚本：停旧 → 拉分支覆盖本地 → 启动 → 状态
bash backend/fastapi_deploy.sh start
```

生产不要用 `--reload`、不要用 `uvicorn` 直跑；进程管理、日志接管与多 worker 共写都由 `gunicorn.conf.py` 负责（脚本细节见第 7 章）。

#### 1.3.3 `gunicorn.conf.py` 的关键行为

| 配置项 | 值 | 行为说明 |
|--------|----|----------|
| `worker_class` | 自定义 `UvicornWorker` | 在 Gunicorn 进程内跑 ASGI（Uvicorn）；类路径由配置内 `f"{__name__}.UvicornWorker"` 动态拼接，`CONFIG_KWARGS` 关闭 uvicorn 自带 `log_config`/`log_level`，日志统一交给 Loguru |
| `bind` | `SERVER_HOST:SERVER_PORT` | 监听本机内网 IP，**不是 `0.0.0.0`**；跨机访问受网卡与防火墙约束 |
| `workers` / `threads` | `4` / `4` | 4 个 worker 进程；`UvicornWorker` 是异步 worker，实际并发由事件循环与 worker 数承担，`threads` 仅在切换到 gthread 类 worker 时生效 |
| `preload_app` | `False` | 每个 worker 独立 import 应用，避免 fork 后连接池、事件循环等状态共享；代价是内存占用更高 |
| `timeout` | `300` | worker 单请求超时 5 分钟，超时由 master 重启该 worker |
| `max_requests` / `max_requests_jitter` | `1000` / `200` | worker 处理满 1000±200 个请求后自动重启，缓解内存泄漏且避免整齐重启 |
| `logger_class` | `InterceptGunicornLogger` | Gunicorn 自身 error 日志丢弃；HTTP 访问由 `uvicorn.access` 经 Loguru 写入应用日志（不混入 `gunicorn.error` 噪声） |
| `post_worker_init` | 重新 `wire_standard_loggers()` | Gunicorn 在 import 应用后会再次覆盖 handler，此处复接 Loguru，保证 worker 内日志不丢不重 |

macOS 本地用 Gunicorn 调试时如遇 fork 相关告警，可加环境变量 `OBJC_DISABLE_INITIALIZE_FORK_SAFETY=YES`。

### 1.4 启动 Celery 与 Beat

Celery 与应用共用同一份 `.env`（队列、库号、键空间均由配置派生），只在需要执行异步任务/定时任务时启动。

#### 1.4.1 开发（前台手工启动，便于看日志）

```shell
# 仓库根目录，两个终端分别执行
source backend/.venv/bin/activate

# Worker：-Q 必须与 .env 端口派生的三个队列一致（示例端口 8518）
celery -A backend.celery_scheduler.celery_worker:celery worker \
    --pool=solo -l INFO --hostname=worker_8518@%h \
    -Q 8518_default,8518_autotest,8518_perf

# Beat：定时扫描任务
celery -A backend.celery_scheduler.celery_worker:celery beat \
    -l INFO --scheduler=redbeat.schedulers:RedBeatScheduler
```

未传 `--logfile` 时日志落到 `output/logs/celery_logs/Worker-{port}.log` / `Beat-{port}.log`；前台非 `--detach` 且 stderr 是终端时，`setup_loggers` 会额外追加终端 sink，便于开发期观察。`--pool=solo` 为单进程串行执行，适合调试与重任务。

#### 1.4.2 生产（部署脚本托管）

```shell
bash backend/celery_deploy.sh start 4      # 停旧 → 启动 Worker(参数为并发数) → 启动 Beat → 状态
bash backend/celery_deploy.sh status
bash backend/celery_deploy.sh restart      # 重启，不重新拉代码
bash backend/celery_deploy.sh stop
```

- 脚本按 `.env` 的 `SERVER_PORT` 生成队列、PID、日志与 `--hostname`，不需要手工拼 `-Q`。
- Worker 以 `--pool=solo --detach` 运行：单进程串行，`--concurrency` 传参不会提高实际并发度；改 prefork 前必须验证 `worker_process_init` 的 Tortoise/事件循环/日志 sink 重置逻辑。
- Celery 与 FastAPI 互不代管：`fastapi_deploy.sh` 不起 Celery，`celery_deploy.sh` 不碰 Gunicorn。

### 1.5 访问入口

FastAPI 默认的 `/docs`、`/redoc` 已关闭，只保留下列自定义路径：

| 入口 | 开发（本机） | 生产（示例） | 说明 |
|------|--------------|--------------|------|
| 根路由 | `http://127.0.0.1:8518/` | `http://<SERVER_HOST>:<SERVER_PORT>/` | 存活探测，返回统一成功响应体 |
| Swagger UI | `http://127.0.0.1:8518/KeenRunner/docs` | `http://<SERVER_HOST>:<SERVER_PORT>/KeenRunner/docs` | 自定义增强脚本 |
| ReDoc | `http://127.0.0.1:8518/KeenRunner/redoc` | 同上替换主机端口 | 分组锚点依赖本地 bundle 的 CJK 补丁（`repair_redoc_slug.py`） |
| OpenAPI | `http://127.0.0.1:8518/KeenRunner/openapi_url` | 同上 | OpenAPI JSON |
| 静态资源 | `http://127.0.0.1:8518/static/*` | 同上 | 头像、swagger-ui、redoc、Python 帮助文档 |

- 开发期前端经 Vite 代理访问：`VITE_BASE_API=/api`，代理会去掉 `/api` 前缀。
- 生产期由网关转发 `/api/v1` 到本服务，路由本身**没有**统一 `/api` 前缀；文档入口是否对外暴露由网关策略决定。
- 直接验证服务是否起来，用 `curl http://127.0.0.1:8518/` 比打文档页更快。

---

## 2. 技术栈与基线

### 2.1 运行环境

| 组件 | 版本 / 要求 | 作用与约束 |
|------|-------------|------------|
| Python | ≥ 3.12（`.python-version` 为 `3.12`） | 全部后端代码；使用 3.12 语法与标准库特性 |
| MySQL | 需预先建库，字符集 `utf8mb4` | 业务主库。连接串固定 `charset=utf8mb4&time_zone=+08:00`，`use_tz=False`、时区 `Asia/Shanghai`；连接池 `minsize=10 / maxsize=40 / pool_recycle=3600` |
| Redis | 需支持密码（用户名可空）与多库 | 业务缓存用库 0；Celery 另用 broker / result / redbeat 三个库，同机多实例靠库号隔离 |
| Oracle Instant Client | 可选 | 仅当用例需要连 Oracle 且 `ORACLE_CLIENT_MODE=thick` 时需要；连 11g 需 Client 19 |
| 操作系统 | 生产 Linux；开发 macOS / Windows | 生产（非 debug + Linux）启动强制迁移；开发迁移受 `DATABASE_AUTO_MIGRATION` 控制 |
| 包管理 | uv（`pyproject.toml` + `uv.lock`）或 pip | 两者择一；`requirements.txt` 为全量冻结 |
| 部署命令 | `git`、`expect`、`gunicorn`、`celery` | `fastapi_deploy.sh start` 用 `expect` 完成交互式 `git fetch` |

### 2.2 Python 依赖

版本以 `requirements.txt` 冻结值为准，`pyproject.toml` 为声明来源；下表只列主链路依赖，完整清单见 `requirements.txt`。

| 类别 | 依赖（版本） | 作用 |
|------|--------------|------|
| Web 框架 | `fastapi` 0.115.6、`starlette` 0.40.0 | 路由、依赖注入、异常处理、OpenAPI 文档 |
| ASGI 服务器 | `uvicorn` 0.33.0、`gunicorn` 26.0.0、`uvloop` 0.21.0 | 开发热重载；生产由 Gunicorn 管理 UvicornWorker，uvloop 提供事件循环加速 |
| ORM / 迁移 | `tortoise-orm` 0.25.1、`aerich` 0.9.0、`pypika-tortoise` 0.6.5 | 全异步 ORM、模型迁移与 SQL 构建 |
| MySQL 驱动 | `asyncmy` 0.2.11（优先）、`aiomysql` 0.3.2（回落） | Tortoise 异步 MySQL 访问；业务执行池使用 aiomysql |
| 校验 / 配置 | `pydantic` 2.10.6、`pydantic-settings` 2.7.1 | 请求/响应 schema、`.env` → `PROJECT_CONFIG` |
| 任务队列 | `celery` 5.4.0、`celery-redbeat` 2.4.1 | 异步任务、定时调度与分布式锁 |
| 缓存 | `redis` 5.2.1 | 业务缓存、Celery broker/result/redbeat |
| HTTP 客户端 | `httpx` 0.28.1、`requests` 2.32.4 | 主链路异步请求（含调试/第三方同步）；Locust 子进程与同步场景用 requests |
| 加密 / 认证 | `cryptography` 45.0.7、`pyjwt` 2.12.0、`passlib` 1.7.4、`argon2-cffi` 23.1.0 | RSA-2048 传输加密、JWT 签发校验、argon2 口令哈希 |
| 数据 / 文件 | `openpyxl` 3.1.5、`pandas` 3.0.3、`numpy` 2.4.6、`aiofiles` 22.1.0、`python-multipart` 0.0.22 | xlsx 数据源与导入导出、上传下载 |
| 报文处理 | `jsonpath-ng` 1.7.0、`jsonpath` 0.82.2、`lxml` 5.3.0、`xmltodict` 0.14.2、`pyyaml` 6.0.2 | JSONPath/XPath 提取、XML/JSON 报文替换与比对、YAML 解析 |
| 造数 | `faker` 18.10.1、`xpinyin` 0.7.6 | 虚拟数据生成、中文转拼音 |
| 日志 / 序列化 | `loguru` 0.7.3、`concurrent-log-handler` 0.9.25、`orjson` 3.11.6 | 日志、跨进程时间轮转、快速 JSON |
| 压测 | `locust` 2.37.4、`psutil` 7.2.2 | Locust 独立子进程施压、主机指标采集 |
| 数据库客户端 | `oracledb` 3.3.0、`pymysql` 1.1.1 | 执行库 Oracle 连接池、脚本/同步访问 MySQL |

> `gevent`、`flask` 等仅由 Locust 传递引入，不要在主链路直接新增用途。

### 2.3 工程基线

- **包前缀**：所有 Python 导入必须 `from backend.xxx import ...`，运行目录为仓库根；部署脚本会导出 `PYTHONPATH=<仓库根>`。
- **模型发现**：`PROJECT_CONFIG.APPLICATIONS_MODELS` 扫描 `applications/<模块>/models/*_model.py`，末尾追加 `aerich.models`；新增模块目录或改模型文件名属于结构性变更。
- **分层**：`models → schemas → services（*_crud.py 单表持久化 / *_service.py 跨表编排）→ views（只编排）`，跨模块走对方 CRUD/Service。
- **配置唯一**：只有 `backend/.env`，没有多环境文件、没有 `PROGRAM_ENV`；禁止硬编码 host/port/队列名/密钥/路径。
- **依赖锁定**：`pyproject.toml` + `uv.lock` 为 uv 口径，`requirements.txt` 为 pip 全量冻结；升级依赖必须双份同步。
- **时区与字符集**：数据库 `+08:00`、`utf8mb4`；Celery `Asia/Shanghai`；时间字段统一 `YYYY-MM-DD HH:MM:SS`。

---

## 3. 系统架构

### 3.1 分层与运行视图

```text
┌──────────────────────────────────────────────────────────────────────┐
│ 前端 frontend/（Vue 3 + Vite）                                        │
└──────────────────────────────┬───────────────────────────────────────┘
                               │ 开发：Vite 代理 /api（转发时去掉前缀）
                               │ 生产：网关转发 /api/v1
┌──────────────────────────────▼───────────────────────────────────────┐
│ FastAPI 应用（Gunicorn master + 4 × UvicornWorker）                    │
│                                                                      │
│ 中间件：GZip → 请求上下文(trace/span) → 审计日志 → 认证(token) → CORS     │
│ 分层：views → dependencies → services/CRUD → models                   │
│ 横切：RBAC(ResourceTag/action) · 行级 DataScope · 统一响应/异常          │
└───────┬────────────────────────┬────────────────────────┬────────────┘
        │ Tortoise ORM           │ redis.asyncio          │ apply_async / task_routes
┌───────▼────────┐    ┌──────────▼─────────┐    ┌─────────▼──────────────────┐
│ MySQL 业务库    │    │ Redis              │    │ Celery                     │
│（唯一主数据）   │    │ db0：业务缓存       │    │ 队列：{port}_default        │
│                │    │ 另三库：broker /    │    │        {port}_autotest     │
│                │    │ result / redbeat   │    │        {port}_perf         │
└────────────────┘    └────────────────────┘    │ Beat：RedBeat，60s 扫描     │
                                               └─────────┬──────────────────┘
                                                         │ consume
                                          ┌──────────────▼─────────────────┐
                                          │ Worker（solo 池，单进程串行）    │
                                          │ ├ autotest：步骤引擎            │
                                          │ ├ 导入导出：xlsx → download     │
                                          │ └ perf：Locust 子进程           │
                                          └───────┬───────────────┬────────┘
                                                  │ 目标库连接      │ HTTP 施压 / 指标
                                          ┌───────▼───────┐ ┌─────▼───────────────┐
                                          │ MySQL/Oracle  │ │ 被测系统 + 可选 VM   │
                                          │（业务执行库）  │ │（VictoriaMetrics）  │
                                          └───────────────┘ └─────────────────────┘
```

- **纯 HTTP 平面**（Gunicorn/Uvicorn）只做接口编排、查询与结果回写；耗时执行一律交给 Celery，避免请求线程被长任务占满。
- **Celery 平面**与 Web 进程共享同一份 `.env`、同一个 MySQL 与 Redis 实例，靠队列名与三个库号隔离。
- **Worker 直接读写业务库**：执行时读取用例/步骤/环境配置，回写报告/明细/用例状态与执行记录；不经过 HTTP 平面，但使用同一份 `PROJECT_CONFIG`。
- **Locust 子进程**只由压测任务拉起，禁止 import 主包；功能引擎与压测引擎是两套报文替换/提取实现。
- 静态资源与文档由应用自身挂载（`/static/*`、`/KeenRunner/docs`），生产可继续由网关统一转发。

### 3.2 请求处理链

执行顺序由外到内固定，改动顺序会改变认证/审计语义：

| 顺序 | 组件 | 职责 |
|------|------|------|
| 1 | `GZipMiddleware` | 响应压缩 |
| 2 | `request_context_middleware` | 解析/生成 `X-Trace-ID` 与 SpanID，响应头回传；日志自动携带 |
| 3 | `logging_middleware` | 只对需审计的动作与 403 拒绝落 `krun_audit`，查询透传；字段脱敏、下载与大响应只记占位符 |
| 4 | `auth_middleware` | 白名单放行；其余校验 `token`，失败返回 HTTP 401（非 401 认证异常返回 200 + `500500`） |
| 5 | `CORSMiddleware` | 跨域策略（`PROJECT_CONFIG.CORS_*`） |
| 6 | 路由依赖 | `DependPermission`（RBAC）→ `DependTagScope`（行级数据权限）→ 视图 |
| 7 | 视图 → 服务 → CRUD/模型 | 业务编排、事务、持久化；跨模块走对方 CRUD/Service |

返回统一经 `core/responses` 包装、异常经 `core/exceptions` 映射；业务失败默认 HTTP 200，只有认证中间件令牌失败与显式 HTTP 异常使用非 200。

### 3.3 部署视图

| 形态 | 入口 | 进程与端口 | 说明 |
|------|------|-----------|------|
| 开发 | `uvicorn backend.backend_main:app --reload --port <SERVER_PORT>` | 单进程、热重载；Celery 前台手工启动 | 绑 `127.0.0.1`；队列/PID/日志仍按 `.env` 端口派生 |
| 生产 | 网关 → `SERVER_HOST:SERVER_PORT` | Gunicorn master + 4 worker；Celery Worker/Beat 由 `celery_deploy.sh` 托管 | PID、日志、队列名按端口隔离；同机多实例需错开库名与 Celery 库号 |

两种形态的配置都只有 `backend/.env` 一份；启动脚本、日志路径与队列名见第 1、7、10、11 章。

---

## 4. 业务模块

| 模块 | 职责 | 本文覆盖 |
|------|------|----------|
| `autotest` | 用例、步骤、数据源、环境配置、任务调度、报告、明细、调试、TCP 测试、报文比对 | **本章详细展开** |
| `performance` | 压测接口/场景/负载预设/报告/数据集/作业，Locust 子进程施压 | 略（未开发完整，边界见 AGENTS.md 3.2） |
| `base` | 菜单、角色、路由、审计、文件、权限规则、模型脚手架 | 略（基础设施，规则见 AGENTS.md 第 4 章） |
| `user` | 登录/迁移登录、令牌、自身信息、白名单用户 | 略 |
| `department` | 部门树与闭包表 | 略 |
| `toolbox` | 虚拟数据生成、文本解析、辅助工具 | 略 |

### 4.1 autotest — 接口自动化

#### 4.1.1 执行链路拓扑

```text
手动入口                                    定时入口
POST /autotest/task/run                     Celery Beat 每 60s
（任务 ID + DataScope 校验）                   scan_and_dispatch_autotest_tasks
        │                                          │ 到期任务下发 run_autotest_task
        └──────────────────┬───────────────────────┘
                           ▼
        apply_async(run_autotest_task) → {port}_autotest（__task_id 携带任务主键）
                           ▼
        _run_autotest_task_impl
          ├─ claim_execution：原子抢占执行权（多端点击 / Beat 重投只放行一条）
          ├─ 空用例直接写失败终态，不进入执行
          └─ AutoTestStepCrud.batch_execute_cases(...)
                           ▼
        batch_code = 时间戳-UUID（贯穿本批次全部报告与明细）
          ├─ PARALLEL：asyncio.gather 并发用例（结果保序）
          └─ SERIAL：逐用例串行
                           ▼
        _execute_one_case（单用例异常在此兜底，不中断整批）
          ├─ 执行次数 × 数据场景（dataset_enabled 时按数据源场景展开）
          ├─ 每轮 execute_single_case(update_case_state=False)
          └─ 全部轮次结束后 finalize_case_execute_state（全部成功才算成功）
                           ▼
        AutoTestStepExecutionEngine.execute_case
          返回七元组：(results, logs, report_code, statistics,
                       session_variables, defer_create_report, pending_create_details)
                           ▼
        同一事务落库：krun_autotest_report + krun_autotest_details + 用例状态
```

单用例入口与任务链路的差异：

| 入口 | 行为 |
|------|------|
| `POST /autotest/task/run` | 只做校验与入队，立即返回 `task_id`；真正执行在 Worker |
| `POST /autotest/step/execute_or_debugging`（无 `steps`，无数据场景） | 请求内同步执行已保存步骤树并落库 |
| `POST /autotest/step/execute_or_debugging`（无 `steps`，带 `selected_dataset_names`） | 转 Celery（`execute_step_tree_task`），按数据场景逐轮执行 |
| `POST /autotest/step/execute_or_debugging`（有 `steps`） | 调试执行（报告类型 `DEBUG_EXEC`），同步落库；数据场景最多 1 个 |
| `POST /autotest/step/batch_execute` | 请求内同步批量执行（summary 中的“异步”是旧文案，以代码为准） |

#### 4.1.2 代码模型拓扑

```text
views/（15 个业务视图 + __init__ 聚合出 autotest / autotest_public 两个蓝图）
   │  只做参数接收、异常映射、统一响应
   ▼
dependencies.py（AutoTestServices 聚合 12 个 CRUD）
   + DependTagScope / autotest_scope_guard（用例归属收敛）
   ▼
services/
   ├─ 单表 CRUD ×12
   │    case / step / data_source / env / env_config / task / record /
   │    report / detail / project / tag / case_transfer
   ├─ 领域编排
   │    step_engine（执行内核门面）· step_crud（树保存与批量执行）· step_debug（调试）
   │    data_source_service + data_source_parser · dataset_loader
   │    task_schedule（定时表达式）· report_crud / detail_crud / record_crud
   │    case_excel_service + case_excel_codec · project_sync · tool_service
   └─ autotest_runtime/（执行期，不碰 ORM）
        protocol_http / protocol_tcp / sandbox / builtin_variables / util_kv
        placeholders/ · datagram/ · exchange/ · validation/
   ▼
models/*_model.py（12 张表）→ Tortoise → MySQL

旁路：common/（HTTP/TCP 工具、DB/Redis 连接池、excel、jsonpath）
      celery_scheduler/tasks/（任务执行、单用例执行、4 个导入导出任务；另有压测与示例任务）
      output/（upload / download / xlsx / datagram / logs）
```

- 分层红线：view 只编排；CRUD 管单表持久化；领域服务管跨表与事务；`autotest_runtime` 不访问数据库；Locust 子进程不得 import 主包。
- 数据源链路：`views → DataSourceService（准入/分区采集/字段同步/矩阵清洗）→ DataSourceMatrixParser（方向识别与字符串化）→ CRUD`。

#### 4.1.3 数据模型拓扑

```text
krun_autotest_project（应用主数据，project_code）
   │
   ├─< krun_autotest_case（case_project→project.id，case_code，owner_user，case_tags JSON）
   │      ├─< krun_autotest_step（case_id，parent_step_id 逻辑自关联，
   │      │        step_no，step_code，step_type，branch_index）
   │      │      └─< krun_autotest_data_source（case_id + step_code，step_id，data_source_code）
   │      ├─< krun_autotest_report（report_code 全局唯一，batch_code，round_no，
   │      │        case_state，step_pass_ratio）
   │      │      └─< krun_autotest_details
   │      │            （report_code + case_code + step_code + loop_cycles 唯一）
   │      └─< krun_autotest_case_transfer（prev_owner_user / next_owner_user）
   ├─< krun_autotest_tag（tag_project→project.id，tag_code，tag_mode / tag_name）
   ├─< krun_autotest_task（task_project→project.id，task_case_ids JSON，
   │        cases_execute_config）—— task_case_ids 逻辑指向 case，无外键
   └─< krun_autotest_env_bind（project_id，env_type，env_code）
          ├── env_enum ──物理外键(RESTRICT)──▶ krun_autotest_env
          │                                   （全局字典：无 state、无归属）
          └─< krun_autotest_env_config（env_bind 物理外键，config_mode，
                  config_name，config_password）

krun_autotest_record（task_code / batch_code / case_ids JSON / celery_id /
                     celery_status / task_summary）
   —— 独立记录表，一行对应一条 Celery 消息，按 task_code、batch_code 逻辑关联
```

- **物理外键只存在于环境链**：`env_bind.env_enum → env`、`env_config.env_bind → env_bind`（`on_delete=RESTRICT`）。
- 其余关联一律 BigInt 逻辑关联（`project_id`、`case_id`、`step_id`、`task_code` 等），禁止新增物理外键。
- 对外契约优先 `*_code`；同聚合内部用 `id`。`report_code` 全局唯一，明细唯一键为 `(report_code, case_code, step_code, loop_cycles)`。
- 用例标签以 `case_tags`（标签 ID 列表）落在用例行上，标签表按 `tag_project` 归属应用；转让历史独立存 `krun_autotest_case_transfer`。
- `krun_autotest_env` 是全局共享字典，没有 `state` 与 `created_user`；`krun_autotest_record` 按消息维度记录执行观测，扫描任务不写记录。

#### 4.1.4 步骤种类

`AutoTestStepType` 共 14 种，枚举存储中文值，前端常量与后端枚举必须同步：

| 存储值 | 关键配置 | 说明 |
|--------|----------|------|
| 用户变量 | `defined_variables`（key/value/desc） | 在变量池写入/覆盖自定义变量 |
| 条件分支 | `branch_items`（if/elif/else）、子步骤 `branch_index` | 按序评估、命中即执行；子步骤按 `branch_index` 归属分支 |
| 等待控制 | `wait`（秒） | 暂停执行 |
| 循环结构 | `loop_mode`、`loop_maximums`/`loop_iterable`/`loop_conditions`、`loop_on_error` | 次数/列表/字典/条件四种模式；错误策略见 4.1.5 |
| TCP请求 | `tcp_*`（进制、长度前缀、结束符、连接方式、编码、HEX、读超时） | 长度前缀/结束符/RAW；支持 HEX、GBK |
| HTTP请求 | `request_url`/`request_method`/`request_header`/`request_body`、`request_config_mode` | 相对地址按环境配置解析，绝对地址不依赖配置 |
| 代码请求(Python) | `code` | 受限沙箱：长度、模块白名单、禁改属性、反射逃逸名单 |
| 数据库请求 | `database_operates`（每项含 `config_mode`）、`database_searched` | 执行期按引用配置建池并解密密码 |
| Redis请求 | `redis_operates`（每项含 `config_mode`）、`redis_searched` | 同上，库号与免密开关由配置决定 |
| 引用公共脚本 | `quote_case_id` + children | 复用公共脚本步骤树 |
| 引用公共接口 | `quote_case_id` | 被引用用例必须只有一个 HTTP/TCP 根请求步骤 |
| 报文比对 | `datagram_field_compare` | JSON/XML 字段级差异 |
| 断言 | `assert_validators`（expr/operation/except_value） | 十余种比较方式，命中失败即步骤失败 |
| 提取 | `extract_variables`（name/scope/source/expr/index） | 请求类执行器在 `_execute()` 内完成提取/断言 |

新增或修改步骤类型至少同步 9 处（枚举、步骤/明细模型容器字段、schema 与执行准备、执行器与 `EXECUTOR_MAP`、runtime 校验、步骤 CRUD 规范化、前端树序列化、前端类型/图标/面板、对应控制器），漏一处即断链。

#### 4.1.5 关键契约

| 契约面 | 约束 |
|--------|------|
| 保存 | 数据源必须先于步骤树保存；树保存是整树事务；被淘汰步骤物理删除并同步硬删数据源；`validate_tree` 分结构 → 类型必填 → 变量引用三层；公共族整树递归校验；`step_no` 写完整树后做终态唯一校验 |
| 执行 | `execute_case` 返回七元组且执行阶段不写库；报告/明细/用例状态由调用方同事务落库；多轮调用 `update_case_state=False`，最后由 `finalize_case_execute_state` 统一回写 |
| 循环 | `loop_on_error`：`CONTINUE` 进入下一轮、`BREAK` 只中断循环、`STOP` 置 `stop_case_execution` 逐层上传到根循环；内层已 STOP 时无视本层策略 |
| 明细 | 只追加，执行链不得反写步骤定义；跳过步骤不写明细、不计统计；唯一键 `(report_code, case_code, step_code, loop_cycles)` |
| 数据源 | 仅 HTTP/TCP 步骤与“用户脚本宿主下的引用公共接口壳”可挂，公共族禁止；场景键 `case_id + step_code + dataset_name`；分区键小写 `head/body/assert_head/assert_body`；`cache_key` 仅落库、执行期不读 Redis |
| 环境 | `env → env_bind（应用×环境×节点类型）→ env_config`；`config_mode` 是同应用同节点跨环境的逻辑唯一键；任务 `cases_execute_config` 三级引用（任务级 `env_mode`、用例级次数/环境、步骤级 `{env_id, config_type, config_mode}`）；执行前 `preload_execute_configs` 固定两次查询 |
| 密码 | RSA 密文即存储态，保存只校验格式，仅执行期建 DB/Redis 连接池时解密 |
| 报告 | 每条数据场景独立报告；`report_code` 全局唯一；报告物理删除并同事务级联明细；批次代表行按 `batch_code` 聚合（`case_state=Min`、成功率累积、其余取 `Max(id)`） |
| 记录 | `krun_autotest_record` 一行对应一条 Celery 消息；`task_prerun` 建 RUNNING，终态写 `celery_status`、耗时与 `task_summary`；扫描任务不写记录 |
| 权限 | 步骤/数据源无独立归属，范围跟随所属用例（`scope.for_tag(autotest.case)` + `assert_case_writable`），不能用 `STEP`/`DATASET` 标签判定 |

#### 4.1.6 配套能力

| 能力 | 入口 | 代码位置 |
|------|------|----------|
| 辅助函数 / 内置变量 | `GET /autotest/tool/get`、`/autotest/tool/builtin_variables` | `views/autotest_tool_view.py` |
| 单用例执行 / 调试 | `POST /autotest/step/execute_or_debugging`、`/autotest/step/batch_execute` | `views/autotest_step_view.py` |
| 公共接口导入/导出/转脚本 | `/autotest/case/*` 的 4 个 `*_async` + 模板下载 | `views/autotest_case_view.py`、`services/autotest_case_excel_service.py` |
| 数据源 xlsx | 单步/多步上传下载、汇总模板、字段同步、矩阵构建 | `views/autotest_data_source_view.py` |
| 应用同步 | `POST /autotest/project/sync` | `services/autotest_project_sync_service.py` |
| 用例转让 | `/autotest/case/transfer/*` | `views/autotest_case_transfer_view.py` |
| 报文比对 | `POST /autotest/datagram_diff/compare` | `services/autotest_runtime/datagram/datagram_diff.py` |
| TCP 测试服务器 | `/autotest/tcp_test/*`（9091–9099 共 9 个端口） | `views/autotest_tcp_test_view.py` |
| 定时调度 | Beat 60s → `scan_and_dispatch_autotest_tasks` | `celery_scheduler/tasks/task_autotest_case.py` |

#### 4.1.7 行为边界

- **公共族**：公共接口禁止打标签、挂数据源、拆多步骤，且自身不能再引用其他用例；公共脚本可选标签、禁止数据源；用户脚本必须打标签。切换公共类型前要先校验存量数据源与根步骤形态；公共用例被引用时禁止删除。
- **删除**：用例单删为物理删除（连带物理删步骤与数据源），批量删为软删（连带软删步骤）；步骤树保存时淘汰步骤物理删除。批量删除一律“全有或全无”。
- **环境字典**：`krun_autotest_env` 全局共享，没有 `state` 与归属字段，不要按业务表习惯加字段或套软删条件。
- **TCP**：长连接是预留实现，当前按短连接降级；`SEND_ONLY` 只发不收；不要新增连接方式。读超时/对端关闭（0 字节）按“连接建立 + 发送完成”判访达成功。
- **历史与外部集成**：`/autotest/http_xml_test/*` 是历史保险理赔示例，禁止扩展；`/autotest/project/sync` 属外部系统集成边界；明细表另有超管维护接口，业务代码不得使用。
- **跨模块**：性能压测不接行级数据权限，当前也没有压测定时调度；功能与压测的报文替换/提取/断言是两套实现，契约变更必须双端同批同步。
- **遗留字段**：数据源 `cache_key` 只落库不读 Redis；步骤与压测接口的旧名称列已删除，不要再引用 `request_config_name`。

---

## 5. 目录结构

```
┌─backend
│  ├─applications                  - 项目下所有子应用存储目录
│  │  ├─autotest                   - 自动化测试：用例/步骤/数据源/环境/任务/报告/明细/调试
│  │  │  ├─models                  - 数据模型（*_model.py，启动自动发现注册）
│  │  │  ├─schemas                 - Pydantic 请求/响应模型
│  │  │  ├─services                - 业务逻辑与单表 CRUD（*_crud.py / *_service.py）
│  │  │  │  └─autotest_runtime     - 执行内核：协议/占位符/报文替换/提取断言/校验
│  │  │  ├─views                   - 路由与视图函数
│  │  │  └─dependencies.py         - 子应用依赖注入入口
│  │  ├─performance                - 性能压测：接口/场景/负载预设/报告/数据集/作业
│  │  │  ├─models                  - 数据模型
│  │  │  ├─schemas                 - 序列化模型
│  │  │  ├─services                - 压测资产、执行编排、结果聚合
│  │  │  ├─views                   - 路由与视图函数
│  │  │  ├─locust_engine           - Locust 独立子进程引擎（禁止 import 主包）
│  │  │  └─dependencies.py         - 子应用依赖注入入口
│  │  ├─base                       - 菜单/角色/路由/审计/文件/权限规则/脚手架
│  │  ├─user                       - 登录、用户信息、白名单用户
│  │  ├─department                 - 部门树与闭包表
│  │  └─toolbox                    - 便捷工具
│  ├─celery_scheduler              - Celery 实现
│  │  ├─__init__.py
│  │  ├─celery_base.py             - Celery 初始化与 Tortoise 异步基座
│  │  ├─celery_worker.py           - Worker 实现：信号、日志接管、async 任务调度
│  │  ├─celery_task_contract.py    - 任务注册元数据与执行记录信封契约
│  │  └─tasks                      - 各个子应用的任务定义文件存放目录（task*.py 自动 import）
│  ├─common                        - 总项目中的公共方法、公共组件、公共工具类
│  │  ├─cache                      - Redis 异步连接池
│  │  ├─database                   - 业务 MySQL/Oracle 连接池与执行
│  │  ├─excel                      - xlsx 读写
│  │  ├─request                    - httpx/requests 与 TCP 工具
│  │  └─...                        - jsonpath/xpath/xml/yaml/curl/openapi 等工具模块
│  ├─configure                     - 总项目的各个配置文件存放目录
│  │  ├─project_config.py          - .env → PROJECT_CONFIG（唯一配置源）
│  │  ├─celery_config.py           - 队列、broker/result/redbeat、路由、Beat、时限
│  │  ├─logging_config.py          - Loguru 初始化、stdlib 接管、日志轮转与清理
│  │  └─global_config.py           - 全局常量
│  ├─core                          - 核心功能和实现
│  │  ├─decorators                 - 装饰器
│  │  ├─exceptions                 - 业务异常与全局异常处理器
│  │  ├─initializations            - 初始化：数据库/迁移/系统种子/权限契约
│  │  ├─middlewares                - 请求上下文、认证、审计中间件
│  │  └─responses                  - 统一响应处理
│  ├─enums                         - 总项目中的枚举构造：业务枚举、ResourceTag、错误码
│  ├─output                        - 总项目中的输出文件存储目录
│  │  ├─__init__.py
│  │  ├─datagram                   - 报文模板与报文比对数据
│  │  ├─docs                       - 需求/开发/说明类文档存档
│  │  ├─download                   - 导出下载产物（异步任务附件）
│  │  ├─jmx                        - JMeter 脚本目录（预留）
│  │  ├─logs                       - 应用与 Celery 日志
│  │  ├─template                   - 导入/导出模板 xlsx
│  │  ├─upload                     - 上传文件（按用例分目录）
│  │  ├─xlsx                       - 数据源与导入导出中间文件
│  │  ├─media                      - 多媒体文件（配置预留，暂未建目录）
│  │  └─perf                       - 压测产物（配置预留，暂未建目录）
│  ├─services                      - 公共业务底座：依赖注入/数据权限/密码/加密/信号量
│  ├─static                        - 静态资源：swagger-ui/redoc/头像/Python 帮助文档
│  ├─migrations
│  │  └─models                     - aerich 迁移产物（不入 git）
│  ├─scripts                       - 种子 SQL 与运维脚本
│  ├─fastapi_deploy.sh             - FastAPI（Gunicorn）Linux 启动/停止/状态脚本
│  ├─celery_deploy.sh              - Celery Worker/Beat Linux 启动/停止/状态脚本
│  ├─backend_main.py               - 项目的启动文件（app 定义与 lifespan）
│  ├─gunicorn.conf.py              - Gunicorn 进程管理器的配置文件
│  ├─pyproject.toml                - uv 依赖声明
│  ├─uv.lock                       - uv 依赖锁定
│  ├─requirements.txt              - pip 全量冻结依赖清单
│  ├─.env.example                  - 环境配置模板（.env 同名文件不入 git）
│  └─README.md                     - 项目的说明文档
```

- `services/*_crud.py` 负责单表持久化、`*_service.py` 负责跨表编排与事务；`views` 只做参数接收与响应，不写业务规则。
- `output/` 是运行产物目录（日志、下载、上传等不入 git），`output/template/*.xlsx` 是随仓库交付的模板资产。
- `migrations/models/*.py` 由运行环境生成、被 `.gitignore` 忽略，磁盘编号不连续属正常现象。

---

## 6. 环境配置（`backend/.env`）

唯一配置源：全环境共用一份 `.env`，由部署负责人按目标机器填写，**修改后重启生效**。`configure/project_config.py` 用 Pydantic Settings 加载该文件构建 `PROJECT_CONFIG` 单例，启动时校验必填项并组装连接串。

### 6.1 服务与安全

| 字段 | 必填 | 默认 | 功能与用途 |
|------|------|------|------------|
| `SERVER_PORT` | 是 | — | 服务监听端口（1–65535）。派生 Celery 三个队列名、PID 文件名、日志文件名、worker 节点名与 Gunicorn 进程名；同机多实例必须不同 |
| `SERVER_DEBUG` | 是 | — | 调试开关。`true`：额外输出彩色控制台日志、FastAPI 调试异常页、Tortoise 异常处理；`false`：只写文件日志，生产（非 debug + Linux）强制迁移 |
| `AUTH_SECRET_KEY` | 是 | — | JWT 签名密钥（≥ 64 位）。登录/迁移登录令牌的签发与校验都用它，更换后所有已发令牌立即失效；与 RSA 私钥相互独立 |
| `AUTH_JWT_ALGORITHM` | 否 | `HS256` | JWT 签名算法，一般不改；改动需前后端与运维同步 |
| `AUTH_JWT_ACCESS_TOKEN_EXPIRE_MINUTES` | 否 | `120` | 访问令牌有效期（分钟），写入 JWT 的 `exp`；白名单用户以元数据过期时间为准 |
| `SECURITY_RSA_PRIVATE_KEY` | 是 | — | 传输加密 RSA-2048 私钥（PEM 的单行 base64）。登录密码与环境配置密码解密共用，缺失会导致登录失败；启动只校验 base64/PEM 结构，位数在首次使用时校验 |
| `THIRD_PARTY_USER_AUTH_URL` | 是 | — | 第三方/迁移用户校验地址，供 `POST /user/transfer_login` 调用 |
| `THIRD_PARTY_SYNC_APPS_URL` | 是 | — | 第三方应用信息同步地址，供 `POST /autotest/project/sync` 调用 |

### 6.2 MySQL

| 字段 | 必填 | 默认 | 功能与用途 |
|------|------|------|------------|
| `DATABASE_HOST` | 是 | — | 业务库 MySQL 主机地址 |
| `DATABASE_PORT` | 是 | — | 业务库 MySQL 端口 |
| `DATABASE_NAME` | 是 | — | 业务库库名；同机多实例必须不同 |
| `DATABASE_USERNAME` | 是 | — | 业务库账号 |
| `DATABASE_PASSWORD` | 是 | — | 业务库密码；只写入 `.env`，不得进日志或仓库 |
| `DATABASE_AUTO_MIGRATION` | 否 | `True` | 开发环境启动是否执行 aerich 迁移；仅 `SERVER_DEBUG=True` 时生效，生产（Linux）无条件迁移 |

> `DATABASE_URL` / `DATABASE_CONNECTIONS` 由上述字段自动组装：连接名 `default`、`charset=utf8mb4`、`time_zone=+08:00`、池 `10/40`、`pool_recycle=3600`。

### 6.3 Redis 与 Celery

| 字段 | 必填 | 默认 | 功能与用途 |
|------|------|------|------------|
| `REDIS_HOST` | 是 | — | Redis 主机；业务缓存与 Celery 共用该实例 |
| `REDIS_PORT` | 是 | — | Redis 端口 |
| `REDIS_USERNAME` | 否 | 空 | Redis ACL 用户名，无 ACL 时留空 |
| `REDIS_PASSWORD` | 是 | — | Redis 密码；进入连接串时做 URL 编码 |
| `CELERY_BROKER_DB` | 是 | — | Celery broker（任务消息）库号；同机多实例须错开 |
| `CELERY_BACKEND_DB` | 是 | — | Celery result backend（任务结果）库号；建议与 broker 分开 |
| `CELERY_REDBEAT_DB` | 是 | — | RedBeat 调度与分布式锁库号；同机多实例**必须**错开，否则定时任务会重复/互抢 |

> 业务缓存固定使用库 0（`REDIS_URL` 由代码组装）；三个 Celery 库号互不相同，避免消息、结果与调度锁相互污染。

### 6.4 Oracle

| 字段 | 必填 | 默认 | 功能与用途 |
|------|------|------|------------|
| `ORACLE_CLIENT_MODE` | 否 | 空（按 `thick`） | Oracle 连接模式，仅允许 `thick` / `thin`；`thin` 不兼容 11g 与部分 12.1，连 11g 需 `thick` + Instant Client 19 |
| `ORACLE_CLIENT_PATH` | 否 | 空 | `thick` 模式的 Instant Client 目录（`lib_dir`）；macOS/Windows 一般必填，Linux 可依赖 `ldconfig` / `LD_LIBRARY_PATH` |

### 6.5 日志

| 字段 | 必填 | 默认 | 功能与用途 |
|------|------|------|------------|
| `LOGGER_RETENTION_DAYS` | 否 | `30` | 启动时按文件最后修改时间清理应用/Celery 历史日志（含归档）；`0` 不清理 |
| `LOGGER_ROTATION_BACKUP_COUNT` | 否 | `30` | 每天零点轮转后保留的归档个数（`执行日志.log.YYYY-MM-DD`） |
| `LOGGER_FILE_NAME_PREFIX` | 否 | `执行日志` | 应用日志文件名前缀，决定 `output/logs/{前缀}.log`；一般无需修改 |

### 6.6 性能压测

| 字段 | 必填 | 默认 | 功能与用途 |
|------|------|------|------------|
| `PERF_VICTORIA_METRICS_URL` | 否 | 空 | 压测指标写入地址（如 `http://127.0.0.1:8428/api/v1/import/prometheus`）；留空则不上报时序指标 |
| `PERF_METRICS_PUSH_INTERVAL` | 否 | `5` | 施压过程中指标上报周期（秒） |
| `PERF_MULTIPROCESS_THRESHOLD` | 否 | `100` | 并发用户数超过该阈值时启用多进程施压 |
| `PERF_MAX_PROCESS` | 否 | `4` | 多进程施压的进程数上限 |
| `PERF_MIN_USERS_PER_PROCESS` | 否 | `50` | 多进程模式下单进程最少承载的用户数（用于计算进程数） |
| `PERF_LOCUST_MASTER_PORT_BASE` | 否 | `9600` | 多进程模式下 Locust master 的 ZMQ 通信端口基数，按批次顺延分配避免冲突 |
| `PERF_STOP_POLL_INTERVAL` | 否 | `2.0` | 执行管线轮询停止指令的间隔（秒） |

### 6.7 派生内容与代码内默认

| 派生项 | 规则 |
|--------|------|
| `DATABASE_URL` / `DATABASE_CONNECTIONS` | 由 `DATABASE_*` 组装，连接名 `default` |
| `REDIS_URL` | 由 `REDIS_*` 组装，固定库 0 |
| Celery `broker_url` / `result_backend` / `redbeat_redis_url` | 分别使用 `CELERY_BROKER_DB` / `CELERY_BACKEND_DB` / `CELERY_REDBEAT_DB` |
| 队列名 | `{SERVER_PORT}_default`、`{SERVER_PORT}_autotest`、`{SERVER_PORT}_perf` |
| PID / 日志 / 进程名 | `gunicorn_{port}.pid`、`celery_worker_{port}.pid`、`celery_beat_{port}.pid`、`backend_main_{port}.log`、`Worker-{port}.log`、`Beat-{port}.log` |
| 监听地址 | `SERVER_HOST` 取本机内网 IP（`ShellUtils.acquire_localhost`），**不是 `0.0.0.0`** |

- 应用标题/版本、文档路径（`/KeenRunner/docs` 等）、CORS、上传大小与后缀、分页默认值等是代码内默认，不通过 `.env` 配置；确需变更按代码修改流程处理。
- `.env.example` 未列出 `AUTH_JWT_*`、`DATABASE_AUTO_MIGRATION`、`LOGGER_ROTATION_BACKUP_COUNT`、`LOGGER_FILE_NAME_PREFIX`、`PERF_*`（除指标地址外），不写即按上表默认值生效，需要调整时自行补充。

---

## 7. 部署脚本

两个脚本都从 `.env` 读取 `SERVER_PORT`，自动 `cd` 到脚本所在目录、导出 `PYTHONPATH`（仓库根），并在未激活虚拟环境时自动激活 `backend/.venv`。

### 7.1 `fastapi_deploy.sh`

```shell
bash backend/fastapi_deploy.sh start     # 停旧 → 拉分支覆盖本地 → 启动 → 状态
bash backend/fastapi_deploy.sh restart   # 停旧 → 启动（不拉代码）
bash backend/fastapi_deploy.sh stop
bash backend/fastapi_deploy.sh status
```

- `start` 执行 `git fetch origin <GIT_BRANCH>` + `git reset --hard origin/<GIT_BRANCH>`，**放弃本地未提交改动**；不想拉代码用 `restart`。
- 脚本内 `GIT_BRANCH`、`GIT_USERNAME`、`GIT_PASSWORD` 为占位值，首次使用前按实际分支与账号填写（不要提交真实凭据）。
- 停止前校验 PID 对应进程确为 gunicorn，PID 被无关进程复用时只清理过期 PID 文件，不误杀。
- 产物：`backend/gunicorn_{port}.pid`、`backend/backend_main_{port}.log`。

### 7.2 `celery_deploy.sh`

```shell
bash backend/celery_deploy.sh start [并发数]        # 停旧 → Worker → Beat → 状态
bash backend/celery_deploy.sh restart [并发数]
bash backend/celery_deploy.sh stop
bash backend/celery_deploy.sh status
bash backend/celery_deploy.sh start-worker [并发数] | stop-worker
bash backend/celery_deploy.sh start-beat          | stop-beat
```

- Worker 以 `--pool=solo --detach` 启动，`-Q` 默认覆盖三个队列，`--hostname=worker_{port}@%h`。
- `--pool=solo` 为单进程串行执行，并发数参数不会提高实际并发度；若改用 prefork，必须验证 `worker_process_init` 中 Tortoise / 事件循环 / 日志 sink 的重置逻辑（见 AGENTS.md 6.1）。
- 产物：`celery_worker_{port}.pid`、`celery_beat_{port}.pid`、`output/logs/celery_logs/Worker-{port}.log`、`Beat-{port}.log`。

### 7.3 同机多实例

一份代码目录只能有一份 `.env`，因此同机双环境需要**两份独立目录**（各自完整代码 + 各自 `.env`）。第二份 `.env` 至少错开：

| 字段 | 要求 |
|------|------|
| `SERVER_PORT` | 必须不同（队列、PID、日志、进程名随之错开） |
| `DATABASE_NAME` | 必须不同；MySQL 实例也不同时，`DATABASE_HOST/PORT/USERNAME/PASSWORD` 一并对齐 |
| `CELERY_BROKER_DB` / `CELERY_BACKEND_DB` / `CELERY_REDBEAT_DB` | 共用同一 Redis 实例时必须错开（如 7/8/9 → 10/11/12）；各自独立 Redis 时可相同 |
| `AUTH_SECRET_KEY` / `SECURITY_RSA_PRIVATE_KEY` | 建议各自独立，避免两环境令牌互通 |
| `REDIS_HOST` / `REDIS_PORT` / `REDIS_PASSWORD` | 建议独立实例；共用时靠上面的库号隔离 |

之后在各自目录执行 `bash fastapi_deploy.sh start` 与 `bash celery_deploy.sh start`，命令完全一致。

---

## 8. 数据库与迁移

### 8.1 启动时的实际动作

`lifespan` 依次执行：绑定路由契约 → 校验契约（只报 ERROR 不阻断）→ `register_database` → `init_database_table`。其中 `register_database`：

1. `register_tortoise(..., generate_schemas=False)`，业务库连接名 `default`；
2. `aerich init_db(safe=True)`：aerich 表或业务表已存在则跳过建表；
3. `aerich init()`；
4. 满足迁移条件时 `migrate(name="auto_migrate", no_input=True)`，再 `upgrade(run_in_transaction=True)`。

`no_input=True` 保证无人值守启动不会因 aerich 的交互确认卡住；同类型删列+增列的自动判定按 rename 处理，**改模型字段前必须按 AGENTS.md 第 10 章声明并取得确认**。

### 8.2 迁移何时执行

| 场景 | 是否迁移 |
|------|----------|
| `SERVER_DEBUG=False` 且 `SERVER_SYSTEM=Linux` | 始终执行，不提供关闭选项 |
| `SERVER_DEBUG=True` 且 `DATABASE_AUTO_MIGRATION=True`（默认） | 执行 |
| `SERVER_DEBUG=True` 且 `DATABASE_AUTO_MIGRATION=False` | 跳过，启动日志打印 WARNING |

### 8.3 迁移文件管理

- `migrations/models/*.py` 被 `.gitignore` 忽略，**不纳入 git**；当前磁盘文件编号 0–37 且缺 4、5，编号不连续属正常现象，不能用它推断线上版本。
- 生产迁移以运行目录现状为准；迁移元数据（aerich 表）与磁盘文件对不上时，停掉应用后执行 `scripts/repair_aerich_alignment.py` 对齐，不要手工改 aerich 表。
- `scripts/repair_legacy_config_data.py` 用于历史数据纠正（`config_name` → `config_mode`、任务/步骤引用键化等），只改数据不改表结构。

---

## 9. 种子数据

### 9.1 系统必需种子（启动自动写入）

由 `core/initializations/data_initialization.py` 在每次启动时执行，按「表非空即跳过」保证幂等：

| 分类 | 表 | 内容 |
|------|-----|------|
| 菜单 | `krun_menu` | 7 个目录 + 33 个子菜单 + 1 个一级菜单 |
| 路由 | `krun_router` | 与 FastAPI RBAC 路由同源（`refresh_router` 写入） |
| 角色 | `krun_role` + `krun_role_menus` + `krun_role_routers` | 管理员 / 普通用户 / 访客用户三个内置角色及其数据范围、菜单与路由绑定 |
| 部门 | `krun_dept` + `krun_dept_nest` | `SYSTEM_DEPT`、`AUTOTEST_DEPT` 与闭包表 |
| 用户 | `krun_user` + `krun_user_role` | `admin`（超管）、`tester`、`guest`，初始密码 `KFuser01@!`，首次登录后请立即修改 |

角色已存在时不会重建，但会把管理员角色的数据范围校正为 `ALL`；用户为空而角色/部门未就绪时会报错并跳过，需确认前面的初始化是否成功。

### 9.2 业务示例种子（可选）

应用/标签/环境等示例数据**不随启动灌入**，需要时手工执行 `scripts/data_initialization.sql`：

```shell
mysql -h <host> -P <port> -u <user> -p <database> < backend/scripts/data_initialization.sql
```

- 共 5 个分类：应用 → 标签 → 环境字典 → 环境绑定 → 环境配置，分类编号即依赖顺序；
- 全部语句按自然键 `NOT EXISTS` 防重，可重复执行，不覆盖已有数据；
- 前提：库表已由 aerich 创建，且应用至少启动过一次（负责人账号由启动种子创建）；
- 环境配置（UAT1–UAT3 × APP/DB/FILE）的地址与凭据是占位值，执行后需按真实环境修正；
- 该 SQL 为手工维护资产，仓库中**不存在**自动生成脚本；种子口径调整后直接改文件并保持分类顺序。

---

## 10. Celery 与异步任务

### 10.1 队列与路由

队列名只能由 `configure/celery_config.py` 派生：`{port}_default`、`{port}_autotest`、`{port}_perf`。生产者必须经 `task_routes` 路由，禁止在 `apply_async` 中硬编码 `queue`。

| 任务注册名 | 队列 | 时限（软/硬，秒） |
|-----------|------|------------------|
| `backend.celery_scheduler.tasks.task_autotest_case.run_autotest_task` | `{port}_autotest` | 25200 / 28800 |
| `backend.celery_scheduler.tasks.task_execute_assign_case.execute_step_tree_task` | `{port}_autotest` | 3300 / 3600（全局） |
| `backend.celery_scheduler.tasks.task_performance.run_perf_preset` | `{port}_perf` | 32400 / 36000 |
| `backend.celery_scheduler.tasks.task_perf_data_job.run_perf_data_job` | `{port}_perf` | 32400 / 36000 |
| `...task_export_case_datagram.export_testcases_task` | `{port}_default` | 3300 / 3600（全局） |
| `...task_export_case_script.export_case_scripts_task` | `{port}_default` | 3300 / 3600（全局） |
| `...task_import_case_script.import_case_scripts_task` | `{port}_default` | 3300 / 3600（全局） |
| `...task_public_api_to_script.generate_case_scripts_task` | `{port}_default` | 3300 / 3600（全局） |
| `...task_autotest_case.scan_and_dispatch_autotest_tasks` | `{port}_default` | 3300 / 3600（Beat 触发） |

另有 `task_example.task_example` 示例任务（无显式注册名、不参与业务）。任务文件按 `celery_scheduler/tasks/task*.py` 自动 import，新增任务还需在 `celery_task_contract.py` 的 `CELERY_TASK_META` 登记（压测两个任务刻意不登记，观测走 report/job 表）。

### 10.2 关键运行参数

| 参数 | 值 | 影响 |
|------|----|------|
| `task_acks_late` | `True` | 任务执行完才 ack |
| `task_acks_on_failure_or_timeout` | `False`（全局） | 失败/超时不 ack，配合 `acks_late` 会重投；三个长任务单独设为 `True` 以终结消息 |
| `task_reject_on_worker_lost` | `True` | worker 崩溃时重投 |
| `visibility_timeout` | `36000` | 必须大于最长任务硬时限，防止长任务执行中被判失联重投 |
| `worker_prefetch_multiplier` | `1` | 一次只预取一个任务 |
| `result_expires` | `3600` | 结果 1 小时过期 |
| `beat_schedule` | `scan-autotest-tasks`，60 秒 | 扫描到期定时任务并下发到 default 队列 |

执行记录 `krun_autotest_record` 由 `task_prerun` / `on_success` / `on_failure` 信号维护：创建时回填 `celery_id`、节点名、trace_id、触发方式、报告类型与执行快照，终态写 `celery_status`、耗时、`task_summary` 与 `task_error`；扫描任务不写记录。

---

## 11. 日志

| 服务 | 位置 | 轮转与保留 |
|------|------|-----------|
| 应用 | `output/logs/执行日志.log`（固定名，INFO 及以上） | 每天零点轮转，归档为 `执行日志.log.YYYY-MM-DD`；归档个数 `LOGGER_ROTATION_BACKUP_COUNT` |
| Celery | `output/logs/celery_logs/Worker-{port}.log`、`Beat-{port}.log`（或 `--logfile` / `CELERY_LOGFILE` 指定） | 同上，零点轮转；prefork 子进程会重建 sink |
| Gunicorn nohup | `backend/backend_main_{port}.log` | 由部署脚本重定向，不轮转，按需人工清理 |

- 应用日志由 `ConcurrentTimedRotatingFileHandler` 跨进程加锁，多个 Gunicorn worker 共写同一文件；
- 启动时按文件最后修改时间清理超过 `LOGGER_RETENTION_DAYS` 的应用日志与 Celery 日志（含归档、旧命名存量），跳过 `*.lock`；
- 每条日志自动携带 `trace_id`/`span_id`，响应头回传 `X-Trace-ID`；`SERVER_DEBUG=True` 时额外输出到 stdout；
- Celery 日志不写「执行日志」，应用日志也不接管 Celery 自己的文件 sink。

---

## 12. 接口约定

### 12.1 统一响应

```json
{"code": "000000", "status": "success", "message": "请求成功", "data": {}, "total": null}
```

| 场景 | code / status | HTTP |
|------|---------------|------|
| 成功 | `000000` / `success` | 200 |
| 通用失败 | `999999` / `failure` | 200 |
| 参数校验失败 | `400400` | 200 |
| 认证失败 | `400401` | 200（认证中间件令牌校验失败为 401） |
| 无权限 | `400403` | 200 |
| 资源不存在 | `400404` | 200 |

视图异常必须按 `NoPermissionException → NotFoundException → ParameterException → DataAlreadyExistsException → DataBaseStorageException → Exception` 的顺序映射到 `core/responses` 的响应类；全局处理器只兜底，会丢失子类业务码。前端除 401/403 外以 `message` 为准。

### 12.2 认证与白名单

- 令牌放在请求头 **`token`**（不是 `Authorization: Bearer`）；
- 公开白名单（`auth_middleware.PUBLIC_WHITELIST`）：`POST /user/login`、`POST /user/transfer_login`、`POST /base/security/get_public_key`、`GET /`、`/KeenRunner/docs`、`/KeenRunner/redoc`、`/KeenRunner/openapi_url`、`/static/*`、`/autotest/tcp_test/*`；
- `POST /user/logout` 走可选认证（允许失效令牌完成本地退出）；
- 认证在中间件完成，RBAC 由路由依赖 `DependPermission` 完成；管理员专属接口再叠加 `DependSuperUser`。

### 12.3 路径与行为

接口行为由**路径末段动词**决定（`common/permission_action.derive_action`），不看 `summary`：

1. `DELETE` 一律判为删除；
2. 末段按 `_` 分词，取位置最后的已知动词（`query_export` → 下载，`export_query` → 查询）；
3. `GET` 无动词回落为查询；
4. 其他方法无动词为 `unknown`：审计不记录、启动日志输出 ERROR。注意它**不会**让路由失效——`unknown` 路由仍会写入 `krun_router` 并按资源族补绑，不能指望它起收紧作用，必须修正。

| 行为 | 动词 |
|------|------|
| 新增 | `create`、`add`、`copy`、`duplicate`、`generate`、`register`、`sync` |
| 更新 | `update`、`save`、`move`、`pin`、`bind`、`unbind`、`transfer`、`authorized`、`reset`、`renew`、`assign`、`enable`、`disable` |
| 删除 | `delete`、`deletes`（批量）、`remove`、`clear`、`logout`、`revoke` |
| 上传 | `upload`、`import`、`parse` |
| 下载 | `download`、`export` |
| 执行 | `run`、`start`、`stop`、`debug`、`debugging`、`execute`、`compare`、`precheck`、`test`、`connection`、`login` |
| 查询 | `search`、`list`、`get`、`query`、`validate`、`build`、`read`、`fetch` |
| 运维 | `refresh` |

新增动词必须同时改 `common/permission_action.py` 的 `VERB_ACTIONS` 与上表。

### 12.4 模块前缀

| 前缀 | 挂载方式 | 说明 |
|------|----------|------|
| `/base` | `router_secure` / `menu_secure` / `role_secure` / `audit_secure` / `file_secure`，均 `DependPermission` | 系统管理：路由、菜单、角色、审计、文件 |
| `/base/security` | `security_public`，无权限依赖 | 传输加密公钥（白名单放行） |
| `/user` | `user_public` / `user_self`（`DependAuth` + `DependLoginUser`）/ `user_secure`（`DependPermission`）/ `accept_user_secure`（`DependPermission` + `DependSuperUser`） | 登录、自身信息、用户管理、白名单用户 |
| `/dept` | `DependPermission` | 部门树 |
| `/toolbox` | `DependPermission` | 便捷工具 |
| `/autotest` | `DependPermission`；`/autotest/tcp_test` 由公开蓝图挂载 | 自动化测试 |
| `/perf` | `DependPermission` | 性能压测 |

`/autotest/tcp_test/*` 与公开白名单同时生效：无需令牌、审计按 `user_id=0` 记录，仅用于 TCP 测试服务器管理。

### 12.5 资源族与权限模式

**契约绑定（启动时一次性完成）**：`permission_contract.bind_route_contracts` 遍历每个 `APIRoute`，绑定四个属性；下游（路由刷新、权限判定、审计、数据范围）只读绑定结果，不再解析 tags 或路径。

| 绑定属性 | 取值来源 | 用途 |
|----------|----------|------|
| `resource` | `ResourceTag.of_tags(route.tags)`，按 `desc` 精确匹配；未命中为 `None` | 资源族判定、内置角色分配、行级数据权限、审计归类（未登记归 `legacy`） |
| `action` | `derive_action(method, path)`（12.3 的动词表） | 审计、角色规则（`ops` 不向非管理员内置角色放行） |
| `auth_mode` | 依赖树：含 `PermissionControl.has_permission` → `permission`；含 `AuthControl.is_authed` → `self`；都无 → `public` | 决定是否入库 `krun_router`、是否参与 RBAC |
| `available_only_admin` | 依赖树出现 `get_superuser`（`DependSuperUser`） | 标记管理员专属，不自动绑定非管理员角色，刷新时回收残留 |

**资源族注册表（`enums/resource_enum.py` 的 `ResourceTag`）**：

| code | 路由 tags（`desc`） | 资源域 | 行级数据权限（`scope_aware`） |
|------|--------------------|--------|------------------------------|
| `system.user` | 系统管理:用户 | 系统管理 | 否 |
| `system.router` | 系统管理:路由 | 系统管理 | 否 |
| `system.menu` | 系统管理:菜单 | 系统管理 | 否 |
| `system.role` | 系统管理:角色 | 系统管理 | 否 |
| `system.audit` | 系统管理:审计 | 系统管理 | 否 |
| `system.file` | 系统管理:文件 | 系统管理 | 否 |
| `system.dept` | 系统管理:部门 | 系统管理 | 否 |
| `system.security` | 系统管理:安全 | 系统管理 | 否 |
| `application.project` | 应用管理:项目 | 应用管理 | 是 |
| `application.env` | 应用管理:环境 | 应用管理 | 是（指环境绑定 `krun_autotest_env_bind`，不是环境字典） |
| `application.env_config` | 应用管理:环境配置 | 应用管理 | 是 |
| `application.tag` | 应用管理:标签 | 应用管理 | 是 |
| `autotest.case` | 自动化测试:用例 | 自动化测试 | 是 |
| `autotest.step` | 自动化测试:步骤 | 自动化测试 | 否（范围跟随所属用例） |
| `autotest.report` | 自动化测试:报告 | 自动化测试 | 是 |
| `autotest.detail` | 自动化测试:明细 | 自动化测试 | 是 |
| `autotest.tool` | 自动化测试:工具 | 自动化测试 | 否 |
| `autotest.dataset` | 自动化测试:数据源 | 自动化测试 | 否（范围跟随所属用例） |
| `autotest.debug` | 自动化测试:调试 | 自动化测试 | 否 |
| `task.task` | 任务管理:任务 | 任务管理 | 是 |
| `toolbox.toolbox` | 便捷工具:工具箱 | 便捷工具 | 否 |
| `toolbox.http_compare` | 便捷工具:报文比对 | 便捷工具 | 否 |
| `perf.api` | 性能测试:接口 | 性能测试 | 否 |
| `perf.dataset` | 性能测试:数据集 | 性能测试 | 否 |
| `perf.scene` | 性能测试:场景 | 性能测试 | 否 |
| `perf.preset` | 性能测试:负载预设 | 性能测试 | 否 |
| `perf.job` | 性能测试:作业 | 性能测试 | 否 |
| `perf.report` | 性能测试:报告 | 性能测试 | 否 |
| `perf.compare` | 性能测试:对比 | 性能测试 | 否 |
| `perf.diagnosis` | 性能测试:诊断 | 性能测试 | 否 |

新增资源族只需在 `ResourceTag` 登记一次（code、desc、domain、`scope_aware`），路由注册、权限判定、审计展示、标签范围配置与前端选项即全量生效。

**认证模式与路由入库**：

| `auth_mode` | 路由依赖 | 写 `krun_router` | 典型场景 |
|-------------|----------|------------------|----------|
| `public` | 无认证/权限依赖 | 否 | 登录、公钥、根路由、文档、TCP 测试 |
| `self` | `DependAuth`（可叠加 `DependLoginUser`） | 否 | 当前用户自身操作：改密、登出、菜单、权限键 |
| `permission` | `DependPermission` | 是 | 业务接口，参与角色绑定与审计 |
| `permission` + 超管 | `DependPermission` + `DependSuperUser` | 是（`available_only_admin=true`） | 白名单用户管理、角色授权、路由刷新、报告/明细写接口等 |

**内置角色路由分配规则（`applications/base/services/permission_rule.py`）**：

- 管理员（`Administrators`）：全部放行，运行期不做 RBAC 拦截，`ops` 路由、管理员专属路由与未登记资源族的路由也都绑定给它；
- 普通用户（`Users`）：业务域（应用/自动化/任务/工具/性能）全开，系统域仅 `read`；不获得 `ops` 路由、管理员专属路由与未登记资源族的路由；
- 访客用户（`Guests`）：同上，业务域全开（删除由行级数据权限按归属收口），系统域仅 `read`；
- `available_only_admin` 路由不绑定非管理员角色，刷新时从非管理员角色上回收残留（`drop_available_only_admin_bindings`）；补绑整体只追加不回收，回收仅限这一例外；
- 角色菜单是管理员人工配置，路由刷新不会覆盖。

**示例：新增接口时路径动词或 tags 未命中**

需求：给压测报告增加“按场景汇总查询”接口。第一版这样写（视图挂在 `prefix="/report"` 下，且有人把 tags 写成了中文标签）：

```python
# applications/performance/views/perf_report_summary_view.py
@perf_report_summary.post("/summary", summary="查询按场景汇总对比", description="按场景汇总多份报告的核心指标")
async def search_report_summary(...):
    ...

# applications/performance/views/__init__.py —— 错误写法：手写中文标签
performance.include_router(perf_report_summary, prefix="/report", tags=["性能测试:报告汇总"])
```

问题一：`tags` 未命中 `ResourceTag.desc`，`resource=None`；问题二：`POST /perf/report/summary` 末段 `summary` 不是已知动词，`action=unknown`。启动日志会同时报两条：

```text
[权限契约] 资源族未登记 tags=['性能测试:报告汇总'] POST /perf/report/summary
[权限契约] 路径末段不符 缺少预定义词根 POST /perf/report/summary
[权限契约] 共 2 项待修正，启动继续；
```

刷新路由（或在角色补绑阶段）还会再报：

```text
[权限规则]路由资源族未登记, method=POST, path=/perf/report/summary, tags='性能测试:报告汇总'。
[权限规则]路由路径末段缺少已知动词, method=POST, path=/perf/report/summary, tags='性能测试:报告汇总'。
```

两种问题的后果不同，别混为一谈：

| 问题 | 实际后果 | 是否直接 403 |
|------|----------|--------------|
| tags 未命中资源族 | 非管理员内置角色不会绑定该路由；审计归 `legacy`；行级数据权限无法按资源族配置 | 是（普通/访客用户调用 403，管理员与超管不受影响） |
| 末段动词未命中（POST） | `action=unknown`，审计不落库；但路由仍写入 `krun_router`（资源族已登记时按业务域补绑） | 否（接口能调，但权限与审计不可依赖，必须修正） |

修正方式：

1. **动词挪到末段并选对语义**。POST 查询接口用 `search`/`list`/`get`/`query`/`read`/`fetch` 收尾；不要用 `summary`、`detail`、`status` 这类非动词收尾（GET 无动词会回落为查询，POST 不会）：

```python
@perf_report_summary.post("/summary_search", summary="查询按场景汇总对比", description="按场景汇总多份报告的核心指标(只读)")
async def search_report_summary(...):
    ...
```

2. **tags 复用已登记的资源族**，禁止手写中文字面量：

```python
from backend.enums import ResourceTag

performance.include_router(perf_report_summary, prefix="/report", tags=[ResourceTag.PERF_REPORT.desc])
```

3. 改完先本地验证判定，不必先起服务：

```shell
PYTHONPATH=. backend/.venv/bin/python - <<'PY'
from backend.common.permission_action import derive_action
from backend.enums import ResourceTag

for path in ("/perf/report/summary", "/perf/report/summary_search"):
    print("POST", path, "->", derive_action("POST", path))
print("tags ->", ResourceTag.of_tags(["性能测试:报告汇总"]))
print("tags ->", ResourceTag.of_tags([ResourceTag.PERF_REPORT.desc]))
PY
```

```text
POST /perf/report/summary -> unknown
POST /perf/report/summary_search -> read
tags -> None
tags -> ResourceTag.PERF_REPORT
```

4. 启动服务确认 `[权限契约]` 无 ERROR，再执行 `POST /base/router/refresh`，确认 `[权限规则]` 无 ERROR、新路由已入库并按业务域补绑给普通/访客角色。

几个容易踩的判定细节：

- **顺序决定语义**：按 `_` 分词后取**位置最后**的已知动词，`query_export` → 下载、`export_query` → 查询、`summary_compare` → 执行（`compare` 命中）。想表达“查询”就把查询动词放最后。
- **语义错位同样算错**：`/summary_compare` 虽然能命中 `compare`，但会被判成执行类并进审计；只读接口应改成 `/compare_search`。
- **`summary` / `description` 不参与判定**：写得再规范也救不了路径；它们只用于文档展示。
- **`unknown` 不是安全兜底**：资源族正常登记时它不会阻断访问，只会让审计缺失、权限语义失真；它也不能替代修正路径。
- **写操作必须命中写动词**：只有 `create`/`update`/`delete`/`upload`/`download`/`execute` 会进审计（`AUDITED_ACTIONS`），查询类不进。

如果确实没有可复用的资源族或动词：

- **新增资源族**：在 `enums/resource_enum.py` 登记，如 `REPORT_SUMMARY = ("perf.report_summary", "性能测试:报告汇总", ResourceDomain.PERFORMANCE, True)`。`desc` 必须与路由 `tags` 完全一致（含半角冒号）；`scope_aware=True` 时还要按 12.6 接入 `DataScope` 与归属过滤，否则只做接口级权限。之后同样执行 `POST /base/router/refresh`；若前端有本地资源族常量或文案表，需同批补齐。
- **新增动词**：在 `common/permission_action.py` 的 `VERB_ACTIONS` 登记，一个动词只能归属一种行为；同时更新 12.3 的动词表并自测 `derive_action`。能复用现有动词就不要新增。

**自检**：

- 启动日志出现 `[权限契约]` / `[权限规则]` ERROR 即路径末段缺动词、tags 未命中资源族或依赖声明不合规，按 12.3/12.5 修正；
- 新增/改名接口后执行 `POST /base/router/refresh`，确认日志无新增 ERROR，且角色补绑符合预期；
- 公开或仅认证路由**不会**写入 `krun_router`，因此不会出现在角色授权列表里。

### 12.6 行级数据权限（与接口权限正交）

接口权限回答“能不能调这个接口”，行级数据权限回答“能看/改/删哪些行”，只对 `scope_aware=True` 的资源族生效：

- 角色有三个默认范围：`select_scope`（可见）、`update_scope`（可写）、`delete_scope`（可删）；`RoleTags` 按资源族逐字段覆盖，空字段回落角色默认；
- 多角色合并取**最宽**范围（`ALL > DEPT_AND_CHILD > DEPT > SELF`）；`ALL` 不限，`DEPT_AND_CHILD` 走 `krun_dept_nest` 闭包表，空集表示仅本人；
- 写/删范围不得超过读范围：运行期 `_clamp_to_read` 收敛，保存期 `RoleCrud._assert_scope_order` 拒绝超范围配置；
- 超管（`is_superuser`）使用 `DataScope.system()` 不受限；管理员角色运行期固定 `ALL`，无视角色字段与标签覆盖；
- 步骤/数据源没有独立归属，范围统一跟随所属用例（`scope.for_tag(autotest.case)` + `assert_case_writable`），禁止用 `STEP`/`DATASET` 标签判定；
- 列表接口对本页数据 `load_owners` 后注入 `can_delete`，前端行删/批删以此为准，不自行推断部门范围。

**新增受控资源照此接入**：登记 `ResourceTag`（需要行级则 `scope_aware=True`）→ 路由 `tags=[ResourceTag.X.desc]` → 视图注入 `DependTagScope`，列表 `q &= scope.read_q(owner_field)` → 单条先 `load_owners` 再 `can_read/can_write/can_delete` → service 写方法必传 `scope`（内部可信路径用 `DataScope.system()`）→ 验证 `ALL/DEPT_AND_CHILD/DEPT/SELF` × 读/写/删 × 本人/同部门/跨部门/无部门 矩阵。

### 12.7 列表与分页

- `GET /xxx/list`、`GET /xxx/get` 用 Query；`POST /xxx/search` 用 Body；
- 分页字段 `page`（默认 1）、`page_size`（默认 10；主列表一般为 `10–99999`，明细/子列表按各自 schema 收紧，如 `1–100`、`1–200`）、`order`（字段数组，`-` 表示倒序）；
- 响应 `total` 为总条数，`data` 为当前页列表或对象；行级删除权限由后端在列表项注入 `can_delete`。

---

## 13. 密码与传输加密

- 算法：RSA-2048 + PKCS1 v1.5，base64 后固定 344 字符；私钥只来自 `.env` 的 `SECURITY_RSA_PRIVATE_KEY`，公钥由私钥推导，通过 `POST /base/security/get_public_key` 下发前端。
- 登录：前端用公钥加密 `password` 提交，后端在 schema 层解密后做口令哈希校验，明文不落库、不写日志。
- 环境配置密码：**密文即存储态**，保存期只校验格式后原样入库，查询原样回传，仅在执行期建 DB/Redis 连接池时解密；列宽 `VARCHAR(512)`。
- 密钥轮换会让旧密文无法解密，必须同步重刷存量；`SECURITY_RSA_PRIVATE_KEY` 与 `AUTH_SECRET_KEY` 相互独立。

生成密钥对：

```shell
# 每台部署机器独立生成，私钥不入 git
openssl genrsa -out private.pem 2048
base64 -w0 private.pem                  # Linux：单行 base64
base64 -i private.pem | tr -d '\n'      # macOS
# 将输出填入 .env 的 SECURITY_RSA_PRIVATE_KEY
```

存量明文刷库（仓库根目录，先执行扩列迁移，脚本启动会校验列宽 ≥ 512）：

```shell
backend/.venv/bin/python -m backend.scripts.encrypt_env_config_passwords          # dry-run，只打印计划
backend/.venv/bin/python -m backend.scripts.encrypt_env_config_passwords --apply  # 单事务写库，写前备份到 output/
```

幂等：已是密文的行跳过，可重跑；超过 245 字节的明文无法单块加密，会按行跳过并列入清单。发布顺序硬约束：后端上线（含迁移）→ 低峰刷库 → 前端上线。

---

## 14. 注意事项

- **配置只有一个**：全部来自 `backend/.env`，没有多环境文件、没有 `PROGRAM_ENV`；不要按主机名或端口推断环境。
- **端口即隔离**：`SERVER_PORT` 决定队列、PID、日志与进程名；同机并存实例必须错开端口、库名与 Celery 库号。
- **不存在 `full_deploy.sh`**：部署只用 `fastapi_deploy.sh`（FastAPI）与 `celery_deploy.sh`（Celery），两者互不代管。
- **迁移文件不入 git**：`migrations/models/*.py` 由运行环境生成，编号不连续属正常现象；判断线上版本看 `aerich` 表记录，不看文件名。
- **改表结构是红线**：新增字段/索引/表必须先声明变更内容与影响并取得确认，再改模型与执行迁移；启动期自动 DDL 会直接把变更打到目标库。
- **不要使用遗留示例**：`configure/database_config.py`、`common/database/database_async_pool.py` 是未被主链路引用的硬编码示例；`enums/program_env_enum.py` 是重复枚举，不要从此处导入。
- **占位页面不代表后端能力**：`performance/schedule`、`performance/machine`、`autotest/ui`、`system/database`、`system/redis`、`toolbox/databaseSearch`、`ai_manage` 均未接入，压测当前没有定时调度。
- **时区**：数据库连接固定 `+08:00`，Celery `Asia/Shanghai`，时间字段统一 `YYYY-MM-DD HH:MM:SS`。
- **`SERVER_HOST` 为本机内网 IP**：Gunicorn 不从 `0.0.0.0` 监听，跨机访问需确认网卡与防火墙。
- **文档契约**：新增页面/接口要同步菜单、路由与 `POST /base/router/refresh`；改前后端契约（路径、字段、枚举、状态码、权限键）必须双端同批改动。
- **运维脚本**：`scripts/` 下另有 `encrypt_env_config_passwords`、`repair_aerich_alignment`、`repair_legacy_config_data`、`repair_redoc_slug` 四个脚本，均先 dry-run 再写库，使用前读脚本头部说明。
