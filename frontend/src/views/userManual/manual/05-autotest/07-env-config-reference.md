---
title: 环境配置引用（config_mode）
category: autotest
order: 7
summary: 讲清配置逻辑标识、环境绑定优先级、执行前快照机制与缓存键落库事实。
updatedAt: "2026-12-31"
keywords: [config_mode, request_config_mode, steps_execute_config, 环境绑定, 逻辑标识, preload_execute_configs, ExecConfigModal, 配置快照]
entryPath: /autotest/testcase
relatedFiles:
  - backend/applications/autotest/schemas/autotest_step_schema.py
  - backend/applications/autotest/models/autotest_env_config_model.py
  - backend/applications/autotest/services/autotest_step_engine.py
  - backend/applications/autotest/services/autotest_step_crud.py
  - backend/applications/autotest/services/autotest_data_source_crud.py
  - frontend/src/views/api_automation/steps/components/ExecConfigModal.vue
---

## 1. 先用大白话理解这套引用

环境配置引用把「选哪套逻辑配置」和「本次连哪台机器」拆开存：

- **步骤表**只记 `request_config_mode`（逻辑标识），例如「订单服务」这组配置跨环境共用的标识。
- **环境配置行**记具体环境里的主机、端口、账号和密码，并通过环境绑定关联到「哪个应用 + 哪个环境 + 哪类节点」。
- **本次执行参数 `steps_execute_config`** 告诉引擎：每个步骤这次去哪个环境绑定（`env_id`）下取这个逻辑标识。

由此得到四条核心结论：

1. **`request_config_mode` 不是模式枚举**：不存在 `auto` 或 `manual` 取值，它是长度 1～64 字符的逻辑标识字符串，来自环境配置表。
2. **步骤表不存本次环境绑定 ID，也不存 `request_config_name`**：具体主机、端口、名称和凭据由执行参数三元组 `env_id + config_type + config_mode` 在运行时解析。
3. **引擎只读启动时预加载的配置快照**：不会拿步骤上的 `request_config_mode` 单独去查库兜底，也不会按 `request_config_name` 查配置。
4. **`request_config_name` 只是明细里的历史名字副本**：配置以后改名或删除，历史报告仍显示当时的名字，不能拿它当查找键。

日常维护环境绑定与配置行的入口见[《环境管理》](../03-program/02-environment-management.md)。

## 2. 字段与模型关系

### 2.1 步骤与执行参数中的字段

| 字段位置 | 类型与约束 | 含义与用途 |
| --- | --- | --- |
| 步骤 `request_config_mode` | `Optional[str]`，`max_length=64` | 逻辑标识；HTTP/TCP/文件传输步骤存在此字段，UI 下拉显示 `config_name`、提交 `config_mode` |
| `database_operates[i].config_mode` | `str`，必填，`max_length=64` | 第 `i` 条数据库操作引用的逻辑标识；同一步不同 SQL 可选不同数据库配置 |
| `redis_operates[i].config_mode` | `str`，必填，`max_length=64` | 第 `i` 条 Redis 操作引用的逻辑标识 |
| `database_operates[i].config_id` | `Optional[int]`，`ge=1` | 数据库配置行 ID，仅作展示引用；执行定位仍看 `config_mode` |
| `steps_execute_config` | 字典：映射键 → 引用三元组 | 执行/调试请求传入的「步骤映射键 → 配置引用」映射 |
| 三元组 `env_id` | `int`，`ge=1`，必填 | **环境绑定表主键 `id`**，不是环境名称枚举 ID，也不是配置行 ID |
| 三元组 `config_type` | 枚举 `app`、`database`、`redis`、`file` | 期望的配置节点类型（应用/数据库/Redis/文件 SFTP） |
| 三元组 `config_mode` | `str`，`min_length=1`、`max_length=64` | 目标环境下要匹配的逻辑标识，引擎解析时去首尾空白 |

### 2.2 环境绑定与 `config_mode` 分组规则

- **环境绑定表**：`(env_enum, project_id, env_type)` 三元组唯一。主键 `id` 就是 `env_id`。同一个应用下，「SIT 的 APP 绑定」和「SIT 的数据库绑定」是两行不同 `id` 的记录。
- **环境配置表**：挂在 `env_bind_id` 下，`(env_bind_id, config_name)` 与 `(env_bind_id, config_mode)` 各自唯一。同一绑定下同一个 `config_mode` 至多一行。
- **跨环境共享 `config_mode`**：同一 `project_id`、同一节点 `env_type` 下，同名配置（忽略大小写，即 `config_name__iexact`）复用已有组的 `config_mode` 与统一名称；首次建组才生成新标识。
- **别和 `env_mode` 混淆**：任务的 `env_mode` 是环境选择方式（`single`/`multiple`），`config_mode` 是逻辑标识，二者无关。

## 3. 各步骤类型的配置要求与保存校验

![环境管理页面中的配置名称与配置组实景（环境配置引用来源）](./images/env-config-list.png)

`request_config_mode` 虽然没有固定枚举，但不同步骤对节点类型有明确要求。保存步骤时会批量校验引用合法性：

| 步骤类型 | 字段位置 | 期望 `config_type` / 节点类型 | 校验要点 |
| --- | --- | --- | --- |
| HTTP 请求 | `request_config_mode` | `app` | 前端「配置名称」必填，空值提示「请选择配置名称」 |
| TCP 请求 | `request_config_mode` | `app` | 目标主机与端口从 APP 配置快照解析，步骤里不另存地址 |
| 文件传输 | `request_config_mode` | `file` | 对应 SFTP 等文件节点配置，并同时校验文件传输载荷（见[《文件传输步骤（SFTP）》](./05-file-transfer-step.md)） |
| 数据库请求 | `database_operates[i].config_mode` | `database` | 每条操作单独校验标识存在与类型匹配；保存期不校验归属应用，运行期强校验 |
| Redis 请求 | `redis_operates[i].config_mode` | `redis` | 与数据库相同：保存期只查标识和节点类型，运行期核对应用归属 |

保存时的校验细节：

- **批量查询，不循环查库**：按 `config_mode__in` 一次查出 `state=0` 的配置行，在内存比对标识与 `env_type`。
- **保存期核对应用归属的规则**：
  - HTTP、TCP、文件传输带步骤 `project_id` 比对配置归属。
  - 数据库、Redis 在保存校验里**不比对 `project_id`**，因此保存期允许填其他应用的 DB/Redis `config_mode`。
  - 运行期会强制核对应用归属，不一致时报 `执行配置[...]所属应用与操作应用(project_id=...)不一致，请重新选择配置`。
- **显式提交才校验步骤级标识**：
  - 整树更新时，HTTP/TCP/文件传输的 `request_config_mode` 只有在本次显式提交时才做引用校验；未提交沿用库内旧值。DB/Redis 操作里的 `config_mode` 每次都检查。
  - 前端 HTTP 表单始终要求「配置名称」非空；`/autotest/step/validate_tree` 也检查 HTTP/TCP/文件传输的 `request_config_mode` 非空（绝对 URL 也要填）。

校验失败统一抛出参数异常，消息前缀为 `步骤环境配置校验失败: `，多条问题用 `；` 连接，最多列前 5 条，超出追加 `；等共N项`。例如：

```text
步骤环境配置校验失败: 步骤[xxx]的请求环境配置引用的环境配置在[APP]节点下不存在(标识=...)；...
```

若提交的是空字符串或未填标识，对应问题文案为 `步骤[xxx]的请求环境配置不允许为空`；标识不存在则提示 `引用的环境配置不存在或已删除(标识=...)`。

## 4. 「脚本执行配置」弹窗如何决定 `env_id`

这一节分两步：前端弹窗先决定每行用哪个环境绑定 `env_id`，后端引擎再在该 `env_id` 下找 `config_mode`。

### 4.1 行聚合与行环境优先级

弹窗会汇总当前树里的配置引用（含引用步骤内展开的步骤）：

- HTTP、文件传输按步骤聚合；数据库、Redis 按单条操作聚合。
- 有 `config_mode` 的行按 `p:{project_id}|m:{config_mode}` 分组（各自归入 API、文件、DB、Redis 列表），同组共用一行环境选择；无 `config_mode` 时按步骤或操作序号分行。
- 行上展示的配置名称会随所选环境实时反查：切环境时按当前环境的配置字典查出该 `config_mode` 对应的名称。

每行最终生效的 `env_id` 按下表顺序决定：

| 弹窗模式 | 优先级（从高到低） | 适用场景 |
| --- | --- | --- |
| 多环境模式（UI `multi`，保存 `env_mode="multiple"`） | 1. 行级手选的 `row.env_id`（正整数）<br>2. 全局环境绑定<br>3. 回显已保存的 `row.env_id` | 不同接口指向不同环境，或不同应用各自选环境 |
| 单环境模式（UI `single`，保存 `env_mode="single"`） | 1. 全局环境绑定（须直接属于该行 `project_id` 和节点类型）<br>2. 按**环境名称**换算到该行 `project_id` + 节点类型下的同名绑定<br>3. 全局为空时回落回显的 `row.env_id` | 选「SIT」后，让各应用、各节点对齐各自的「SIT」绑定；换算不到同名绑定则视为未选 |

全局环境只在弹窗内用于批量刷行和生成映射，**不会作为独立字段传给后端引擎**。后端收到的只有最终展开好的 `steps_execute_config` 字典。

弹窗确认执行或调试前有三道前端拦截：

1. 存在配置行且当前不是多环境模式时，若全局环境和所有行级环境都为空，警告「请选择全局环境」。
2. 先校验数据源场景选择（规则见[《数据源、变量提取与断言》](./06-datasource-and-extract-assert.md)）：参数化调试最多选 1 条场景，运行可多选。
3. 逐行检查配置完整性，缺失原因分别为 `配置未选择`、`环境未选择`、`该环境未配置`。存在缺失时提示 `存在N条配置未完成：API:...；数据库:...` 并阻止发送。

只有 `env_id`、`config_mode` 非空且当前环境桶内确有该 `config_mode` 的条目才会写入 `steps_execute_config`。值严格只有 `{env_id, config_type, config_mode}` 三键，不带名称或 IP。

### 4.2 映射键（key）命名规则

执行器从 `steps_execute_config` 找配置时按固定键名匹配，键名必须对得上：

| 步骤情况 | 映射键格式 | 示例 |
| --- | --- | --- |
| 已落库、有 `step_id` 的步骤 | `step_id` 的字符串形式 | `"128"` |
| 无 `step_id` 但有名称的草稿步骤 | `"@@" + step_name`（名称去首尾空白） | `"@@查询订单"` |
| 数据库/Redis 的第 `i` 条操作 | 基础键后拼 `_@@{i}`，`i` 从 0 开始 | `"128_@@0"`、`"128_@@1"` |

手工调 `/autotest/step/execute_or_debugging` 时，若漏写 `_@@0` 或映射键写错，该步骤就找不到配置快照。正常使用前端弹窗会自动生成正确的键。

若多个**未落库（无 `step_id`）的草稿步骤同名**，映射键同为 `@@<step_name>` 会相互覆盖（文件传输、提取、断言等豁免重名的类型更容易出现同名）。先保存用例让步骤拿到 `step_id`，键就全局唯一不再受同名影响。

下面是一段可直接用于 `/autotest/step/execute_or_debugging` 的 `steps_execute_config` 示例（ID 均为演示值）：

```json
{
  "101": {
    "env_id": 11,
    "config_type": "app",
    "config_mode": "demo-order-app-mode-0001"
  },
  "102": {
    "env_id": 12,
    "config_type": "app",
    "config_mode": "demo-pay-app-mode-0002"
  },
  "103_@@0": {
    "env_id": 21,
    "config_type": "database",
    "config_mode": "demo-order-db-mode-0003"
  },
  "103_@@1": {
    "env_id": 22,
    "config_type": "redis",
    "config_mode": "demo-cache-redis-mode-0004"
  },
  "104": {
    "env_id": 31,
    "config_type": "file",
    "config_mode": "demo-sftp-file-mode-0005"
  }
}
```

`config_type` 要与目标节点类型一致。给 HTTP 步骤传数据库配置时，即使写了 `"app"`，预加载也会按配置行真实 `env_type` 纠正为 `database`，随后 APP 类型检查不通过，报「执行配置缺失……在[APP]节点下不存在」。

## 5. 执行前快照机制与只读规则

### 5.1 加载时机与批量查询

每个单用例开始执行、跑任何根步骤之前，引擎固定预加载一次配置快照（对应 `preload_execute_configs` 机制）。整树调试、运行和 Worker 执行都走同一入口，一个用例执行周期共享同一份快照。

加载过程不做循环查库：

1. 解析 `steps_execute_config` 里所有引用，收集去重后的 `env_ids` 和 `config_modes` 集合。映射为空直接返回空快照。
2. 按 `config_mode__in` 且 `state__not=1` 一次查出未软删配置行，按 `(env_bind_id, config_mode)` 建立索引。密码此时仍是库内 RSA 密文，建池连接前才解密。
3. 按 `id__in` 且 `state__not=1` 一次查出环境绑定，连同环境名称 `env_enum__env_name` 和 `project_id` 建立索引。
4. 逐条引用生成解析快照存入执行上下文，并汇总命中的 `env_id → env_name` 映射（报告 `involve_envs` 就取自这里的有效环境名集合）。

### 5.2 快照字段与缺失标记 `missing_error`

| 快照字段 | 取值规则 |
| --- | --- |
| `env_id`、`env_name`、`project_id` | `env_id` 取自引用；绑定命中时取绑定表的 `project_id` 和环境枚举名称，绑定不存在时名称为 `None` |
| `config_type` | 初始取引用类型；命中配置行后**以配置行的 `env_type` 为准** |
| `config_mode` | 引用里的逻辑标识（已去首尾空白） |
| `config_name`、`config_host`、`config_port` | 取当前数据库配置行的值；主机去空白，端口转字符串 |
| `database_name`、用户名、密码、`is_no_password` | 取当前配置行的值，密码此处仍是密文 |
| `missing_error` | `None` 表示命中可用配置；`"empty"` 表示 `env_id`、`config_type`、`config_mode` 任一缺失；`"missing"` 表示环境绑定不存在/已删，或该环境下没有对应 `(env_id, config_mode)` 配置行 |

若某环境下找不到配置、但同一 `config_mode` 在其他环境有名称，快照会借来 `config_name` 仅供报错文案展示，而 `missing_error` 仍为 `"missing"`，**绝不会**拿别的环境的主机或端口去发请求。

### 5.3 执行器只读快照，不回退查库

> **注意**：引擎不会拿步骤上的 `request_config_mode` 兜底查库。`steps_execute_config` 缺映射时，即使步骤存了标识也报 `【HTTP请求】参数[request_config_mode]不能为空，请重新选择配置`。先查映射，别查步骤表。

其余两类常见报错：

- 引用了快照但配置不存在、已删或节点类型不符：`【HTTP请求】执行配置缺失: 配置[配置名] 在环境[环境名]的[APP]节点下不存在`。
- 配置命中但主机为空：`在环境[...]的[APP]节点下配置不完整(缺少主机地址)`。

HTTP 绝对地址与相对地址的差异：

| 对比项 | 相对地址（不以 `http://`/`https://` 开头） | 绝对地址（去空白转小写后以 `http://`/`https://` 开头） |
| --- | --- | --- |
| 是否必须有 APP 配置快照 | 必须有，否则报配置为空或缺失 | 不强制；快照缺失或带 `missing_error` 时按未选配置处理，继续发请求 |
| URL 如何生成 | 用快照 `config_host` + 端口拼接相对路径：host 无协议默认补 `http://`，`https://` 保留，清理多余斜杠后用单个 `/` 连接 | 直接使用步骤里的 `request_url`，不拼 `config_host` |
| 配置信息用途 | 决定目标主机、端口，并写入日志和明细元数据 | 快照有效且为 `app` 类型时，仅把环境名、配置名、标识写进日志和元数据，不改变请求 URL |

单步调试 `/http_debugging` 不走上述预加载快照，而是前端先弹「选择调试环境」拿 `env_id`，后端实时查库并校验应用和配置创建人可见范围：

- 绝对 URL 不查配置，也不注入 `TARGET_HOST`/`TARGET_PORT`。
- 相对 URL 必须给 `env_id` 和 `request_config_mode`，按 `project_id + env_id + app + config_mode` 解析（详见[《用例调试与执行结果面板》](./08-debug-execution.md)）。

## 6. `request_config_name` 只是展示快照

| 字段 | 存哪里 | 什么时候写入 | 能否用来定位配置 |
| --- | --- | --- | --- |
| `config_name` | 环境配置表 | 配置维护人填写；同一逻辑组改名时组内同步 | 只用于管理端展示分组，引擎不按名称查配置 |
| `request_config_mode` | 步骤表、明细表 | 步骤保存存逻辑标识；明细存本次快照实际解析到的 `config_mode` | 是逻辑定位键之一，但还要配 `env_id` 才能定位到某环境具体一行 |
| `request_config_name` | **只在明细表/明细 schema**（步骤表无此列） | 执行时写入本次快照的 `config_name` | **不能**，仅供报告详情页「配置名称」人工阅读 |

- 报告详情「环境名称」同理取自明细 `request_env_name`。绝对 URL 未用快照时该值为空，页面回退显示 `-`。
- 改配置名不会回刷历史报告。也不要往步骤 JSON 塞 `request_config_name` 切环境：步骤表无此列，schema 的 `extra="ignore"` 会直接忽略未声明字段。
- 明细查看位置见[《测试报告与执行明细》](./09-test-report.md)。

## 7. 修改环境配置后何时生效

| 变更操作 | 下次执行的影响 | 原因与边界 |
| --- | --- | --- |
| 原地改某环境配置的 IP、端口、账号、密码、库名 | **立即生效**，不用重存步骤 | 步骤只存 `config_mode`，每次执行开头重新查库建快照，不跨执行缓存地址 |
| 原地改 `config_name` 名称 | `config_mode` 不变，引用不失效；下次明细显示新名字 | 同组名称同步只改名称不动标识；与其他逻辑组重名时报 `配置名称[...]已存在，请更换名称后重试` |
| 新增某环境的同名配置行 | 自动复用同一 `config_mode`；此前报「该环境未配置」的引用下次可命中 | 同名忽略大小写归入同组，快照按新 `(env_bind_id, config_mode)` 命中新行 |
| 删除某环境下被引用的单行（组内其他环境仍有启用行） | 引用该 `env_id` 的执行下次报「执行配置缺失……不存在」 | 删除保护只看同应用同节点下逻辑组是否还有存活实例；快照不跨环境借主机 |
| 删除整个逻辑组的全部启用实例 | 若仍被步骤或压测接口引用，会被引用保护拦截 | 报错形如「删除环境配置失败, 该配置被N个步骤引用（同应用同节点下至少需保留一个启用实例）」；DB/Redis 还兼容旧名称匹配引用 |
| 在编辑器改了「配置名称」下拉但没保存步骤 | 「运行」仍按库内旧步骤跑；「调试」传当前编辑树执行 | 运行模式后端重读库内步骤；但无论哪种模式，`steps_execute_config` 都用本次弹窗确认生成的映射 |
| 已经在执行中的单用例 | **本次剩余步骤不受影响** | 快照在用例开始时一次性建好，执行中途改库不会刷新当前快照 |

任务保存的 `cases_execute_config.steps_execute_config` 里也存了当时的 `env_id`。改步骤上的 `request_config_mode` 不会自动更新任务映射，需重开弹窗确认并保存任务。

## 8. `cache_key` 只落库，不读 Redis

排查「改了数据源或配置但结果没变」时，不要去 Redis 找键：

- **环境配置表没有 `cache_key` 字段**：只有 `config_mode`、`config_code`、`config_name` 等列。预加载每次都直接查 MySQL，也不读写 Redis 配置缓存。
- **数据源的 `cache_key`（`max_length=128`）只是落库标识**：格式固定 `dataset_{case_id}_{step_code}`，只在创建时生成，更新数据源时排除该字段不更新。
- **执行读数据集直接查 MySQL**：按 `case_id + step_code + dataset_name` 和 `state__not=1` 查出 `dataset` 列，返回对应场景对象，全程不调 Redis。

执行结果没变时按顺序排查：

1. 数据集名称是否选对。
2. 是否用「运行」执行了未保存的旧步骤。
3. 步骤 `step_code` 是否在保存树后被重建（数据源按 `(case_id, step_code)` 关联）。
4. 是否处于引用公共脚本链（该链会屏蔽数据源加载）。

## 9. 常见误区与排查表

| 现象或报错 | 原因定位 | 处理方法 |
| --- | --- | --- |
| 报 `参数[request_config_mode]不能为空，请重新选择配置`，但步骤选了配置 | `steps_execute_config` 缺该步骤键或键名规则不对；引擎不读步骤表兜底 | 打开「脚本执行配置」弹窗确认一次，让前端生成正确映射 |
| 报 `执行配置缺失: 配置[...] 在环境[...]的[APP]节点下不存在` | 该 `env_id` 下没有此 `config_mode` 的配置行，或配置/绑定已软删（`state=1`），或节点类型不符 | 给该环境创建同名配置，或在弹窗改选已配置的环境 |
| 报 `在[APP]节点下配置不完整(缺少主机地址)` | 配置行存在但 `config_host` 为空 | 补全该环境配置的主机地址 |
| 单环境选了 SIT，部分行提示「该环境未配置」或「环境未选择」 | 单环境按**环境名称字符串相等**换算其他应用/节点的绑定；目标侧没有同名 SIT 绑定或缺配置 | 核对目标环境绑定名称是否与全局环境完全一致，或改多环境逐行选 |
| 绝对 URL 没走环境配置主机，也不读系统代理 | 绝对 URL 不拼 `config_host`；引擎 HTTP 客户端固定 `trust_env=False` | 需随环境切主机就改用相对 URL，或修改步骤绝对 URL |
| 改了密码仍连旧密码 | 当前用例已在执行中，用的是启动时快照；或 `env_id` 指向了另一环境的同名配置 | 重新发起一次执行，并核对映射里的 `env_id` |
| 报告里的「配置名称」与现在配置页不一致 | 明细 `request_config_name` 是历史名字快照 | 历史名称按快照理解；当前名称到环境管理查看 |
| 往步骤 JSON 加 `request_config_name` 想切环境无效 | 步骤表无此列，schema `extra="ignore"` 忽略多余字段 | 步骤存 `request_config_mode`，切环境改 `steps_execute_config.env_id` |
| 清理 Redis 的 `dataset_*` 键想重置数据源，结果照旧 | 数据源 `cache_key` 不参与执行查询 | 在 DataSource 面板修改或解绑数据源，不要操作 Redis |
