---
title: 文件传输步骤（SFTP）
category: autotest
order: 5
summary: 说明 SFTP 上传、下载与中转操作，FILE 环境配置与密钥认证、暂存生命周期、路径安全和产物下载。
updatedAt: "2026-12-31"
keywords: [文件传输, SFTP, 本地文件上传, 主机文件下载, 主机文件中转, ED25519公钥, authorized_keys, 文件暂存, FILE环境配置]
entryPath: /autotest/steps
relatedFiles:
  - frontend/src/views/api_automation/file_transfer_controller/index.vue
  - backend/applications/autotest/services/autotest_file_transfer_service.py
  - backend/applications/autotest/services/autotest_step_engine.py
  - backend/applications/autotest/views/autotest_step_view.py
  - frontend/src/views/program/environment/EnvConfigModal.vue
  - frontend/src/components/autotest/ReportDetailDrawer.vue
---

## 1. 功能入口、用途与限制速览

文件传输步骤通过 SFTP 连接 Linux 主机，支持本地文件上传、主机文件下载，以及把平台本地产物再传到远端。

步骤中文枚举值是 `文件传输`，前端本地 `type` 是 `file_transfer`。

先把下面几条硬边界记住，能避开大部分踩坑：

- **连接信息不写在步骤里**：步骤只引用所属应用下的 FILE 类型环境配置（`request_config_mode`），执行时再绑定具体环境的 `env_id`。
- **同一步只连一台主机**：所有操作复用同一个 FILE 配置的一条 SSH/SFTP 会话。跨机搬运须先下载到平台、下一步再上传。
- **单文件上限 20 MiB**：即 `20 * 1024 * 1024 = 20,971,520` 字节，报错文案里写 `20M`。
- **选完文件立刻暂存**：浏览器选完文件就传到平台磁盘，步骤只存相对路径。文件被清理、容器重建或多实例磁盘不共享时，复跑会报找不到。
- **远端同名直接覆盖**：不弹确认、不自动改名、不生成备份；目标父目录不存在时会自动逐级创建。
- **结构和类型限制**：不能挂子步骤，公共接口不能放文件传输步骤；公共族禁止挂数据源，文件传输面板本身也没有数据源区。

## 2. 前置准备：FILE 环境配置

### 2.1 在哪里建、字段怎么填

进入「程序管理 → 环境」（见[《环境管理》](../03-program/02-environment-management.md)），在目标应用的环境绑定下新增配置类型为 `file`（界面显示「文件」）的配置。

| 界面标签 | 后端字段 | 校验与默认值 | 执行要求 |
|---|---|---|---|
| 配置名称 | `config_name` | 必填，最长 128 字符 | 步骤面板选中后得到逻辑标识 `request_config_mode`（即 `config_mode`） |
| 服务器地址 | `config_host` | 创建 schema 必填字符串，最长 128；填纯主机名或 IP，不要写 `sftp://` 前缀 | 必填；为空报 `文件传输环境配置未维护服务器主机地址` |
| 服务器端口 | `config_port` | 前端表单必填，最长 8 字符；后端可空字段 | 必须是十进制数字且 `1 <= port <= 65535`；后端拿到空字符串/`None` 时默认回落 `"22"`，非法报 `文件传输环境配置端口无效: <值>` |
| 服务器账号 | `config_username` | 前端无红星，最长 128 字符 | **执行强制非空**，为空报 `文件传输环境配置未维护服务器用户名` |
| 服务器密码 | `config_password` | 密码框明文输入最长 64 字符，RSA 加密后以密文落库；免密时禁用并清空 | 非免密且有密文时解密使用；UTF-8 明文还需 ≤245 字节（RSA-2048 PKCS1 v1.5 上限），密文无效报 `文件传输环境配置密码密文无效，请重新维护密码` |
| 是否免密 | `is_no_password` | 下拉显示 `免密`（选项值 `yes`）/ `非免密`（`no`），前端映射成布尔 `true`/`false`；**新建 FILE 配置默认免密 `true`** | 决定走公钥还是密码认证，见第 3 节 |

创建 schema 对 FILE 只强制 `config_host`（DB 才强制账号密码）；执行时却会额外查 `config_username` 和端口。建议把地址、端口（通常 `22`）、账号一次填齐。

密码编辑还有两个细节：

- 选「免密」保存时，前端提交的 `config_password` 为空串；若选「非免密」却留空且原本也没有密文，运行时会因 `not password_cipher` 落到密钥认证分支。
- 编辑已有配置时，密码框显示掩码或不改动会直接透传原密文，不需要重输；复制密文原样透传也能正常解密使用。

### 2.2 步骤里怎么引用

文件传输面板顶部先填三个核心字段（步骤名称默认「文件传输」，表单 rules 必填；文件传输属于允许同名的豁免类型，多个文件传输步骤都叫「文件传输」也可通过名称检查；步骤描述可选）：

1. **所属应用**（`request_project_id`，必填）：切换应用会清空配置名，再按 `env_type: 'file'` 拉该应用的 FILE 列表。
2. **配置名称**（`request_config_mode`，必填）：显示 `config_name`，存 `config_mode`；已失效的原值会标红提示重选。
3. **后端核对**：保存时检查该 `request_config_mode` 属于此应用且节点类型是 `file`；运行时配置快照 `config_type` 也须为 `file`。

配置引用的优先级和通用规则见[《环境配置引用（config_mode）》](./07-env-config-reference.md)。

## 3. 认证方式与密钥全流程

### 3.1 密码与免密（公钥）怎么判定

代码判断走密钥还是密码的规则很简单：**`is_no_password` 为真，或者没配置密码密文，就走密钥**。只有「关闭免密且已有密码密文」才走密码。

| 认证分支 | 触发条件 | 连接参数与行为 |
|---|---|---|
| 密码认证 | `use_key = False`，即 `is_no_password=False` 且 `config_password` 非空 | 用平台传输 RSA 私钥解密出明文密码，传 `password`，并固定 `preferred_auth=['password']` |
| 公钥认证 | `use_key = True`，即免密开启或密码密文为空 | 先确保平台 ED25519 密钥对已生成，传 `client_keys=[私钥路径]`，并固定 `preferred_auth=['publickey']` |

密码分支限定只用 `password`，避免客户端先试默认私钥或 ssh-agent，连续失败触发远端 `MaxAuthTries` 锁号。密码失败不会自动改用密钥兜底。

两种方式的公共连接参数为：`host`、`port`、`username` 和固定建连超时 `connect_timeout = 15.0` 秒。

**主机指纹（`known_hosts`）规则**：

- 平台固定检查 `backend/output/ssh/known_hosts`（由 `OUTPUT_SSH_DIR` 拼出）。
- 文件**存在**：强制校验目标主机指纹。指纹未录入或已变更导致握手失败时，报 `SFTP连接协商失败，请联系管理员检查目标服务器SSH配置`。
- 文件**不存在**：传 `known_hosts=None`，不校验远端指纹。内网首次联调常处在这个状态；生产环境若需防中间人攻击，应由管理员把可信主机指纹写入该文件。

### 3.2 平台密钥对生成与并发安全

密钥对是**整个平台后端环境共用的一对** ED25519 密钥，不是每个用户或每台目标机单独生成一套：

- **目录**：`backend/output/ssh/`，权限每次检查都会校正为 `0700`。
- **私钥**：文件 `ED25519_PRIVATE_KEY`，OpenSSH ED25519 格式、无口令、权限 `0600`；已存在绝不覆盖，始终由既有私钥导出公钥。
- **并发安全**：先写临时文件再原子硬链接占位。并发首次生成只有一个进程成功，其余回读已存在的私钥，不会读到半截文件；临时文件最后清理。
- **公钥文件**：`ED25519_PUBLIC_KEY`，内容为单行 OpenSSH 公钥加换行，通过临时文件写入后原子替换正式文件。

### 3.3 「复制公钥」与部署到 `authorized_keys`

面板右上角有文字按钮「复制公钥」，悬浮提示为 `将公钥加入目标服务器 ~/.ssh/authorized_keys 后，可在文件环境配置开启免密登录`。使用流程如下：

1. 第一次点击时，前端调 `GET /autotest/step/file_transfer/public_key`，后端在线程池里确保密钥对存在并返回 `public_key`。
2. 前端缓存这串公钥（面板内再次点击不重复请求），复制到剪贴板并提示 `公钥已复制`。
3. **平台不会自动推送公钥到目标机**。需管理员登录目标服务器，以 `config_username` 对应账号把公钥追加到 `~/.ssh/authorized_keys`。

假设目标家目录就是该账号默认家目录，可在目标服务器上执行下面这段命令（把示例占位公钥整行换成刚复制的真实公钥）：

```bash
# 在目标服务器上、以目标登录账号身份执行
mkdir -p ~/.ssh
chmod 700 ~/.ssh
cat >> ~/.ssh/authorized_keys <<'EOF'
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIExampleOnlyReplaceWithRealCopiedKey keeprunner-demo
EOF
chmod 600 ~/.ssh/authorized_keys
```

这段命令只负责给目标账号追加一行公钥并收紧权限。执行后检查以下几点：

- 家目录不能被同组或其他用户随意写入，否则 sshd 可能因 `Bad ownership or modes` 拒绝公钥登录；`authorized_keys` 属主必须是该用户本人。
- 服务器若启用 SELinux，且 `.ssh` 是手工新建的，让管理员确认安全上下文正确。
- 多台目标机都要免密时，把同一条平台公钥分别部署到每台机的目标账号里。没部署全就开「免密」，会报 `SFTP认证失败，请检查用户名、密码或公钥配置是否正确`。
- 如果后端换了机器或 `backend/output/ssh/` 被清空重建，会生成一对**新密钥**。旧服务器上的旧公钥必须换成新公钥，否则免密立即失效。

三个接口都挂在受控的 `/autotest` 路由下，需登录令牌与对应 RBAC 权限：

- `/autotest/step/file_transfer/public_key`
- `/autotest/step/file_transfer/upload`
- `/autotest/step/file_transfer/download`

面板的「复制公钥」和上传按钮**没有用 `v-permission` 隐藏**：没权限时按钮可见，但请求会报权限不足。

刷新路由契约后，到[《角色管理》](../02-system/02-role-management.md)授权页给角色分配对应权限键。

## 4. 三种操作模式详解

![文件传输步骤配置面板实景（每行左侧带拖拽手柄，含多行本地上传/主机下载/主机中转与右上角复制公钥）](./images/file-transfer-panel.png)

通过「添加步骤」→「基础步骤」→「文件传输」添加。点「添加」在末尾加行、行尾「删除」删行，**至少保留 1 条**；按住每行最左侧的拖拽手柄上下拖动可调整行顺序，下拉框、路径输入框和文件按钮照常点击使用。

每行三列：操作类型、服务器路径（`remote_path`）以及文件或变量（`variable_name` / 文件按钮）。

**行顺序就是执行顺序**：拖拽结果直接决定保存后 `operations` 的列表顺序，执行时严格按该顺序串行处理上传、下载和中转。例如「先下载文件并写入变量、再由后面的中转操作读取该变量」有先后依赖，调序时不要让读取行排到写入行前面。只读态下手柄置灰不可拖；刚选好文件正在暂存上传（文件按钮处于 loading）时，所有行的拖拽会临时禁用，待暂存上传结束后恢复，避免异步回填把文件写错行。

先用一张表分清三列在三种模式下分别填什么：

| 界面操作文案 / `operation` | 第三列控件 | `remote_path` 要求 | 是否写会话变量 |
|---|---|---|---|
| 本地文件上传 / `local_upload` | 文件选择按钮，显示文件名与大小或「选择文件」 | 目标目录（以 `/` 结尾）或完整目标文件路径 | **不写变量**：前端传 `null`，后端规范化后 `variable_name` 也是 `null` |
| 主机文件下载 / `host_download` | 输入框，提示 `可选，填入变量名保存文件路径` | **必须含具体文件名**，不能以 `/` 结尾 | 可选：填裸变量名 `V`，会把下载到平台后的**本地相对路径字符串**写入 `V` |
| 主机文件中转 / `host_transfer` | 输入框，提示 `必填，来源文件路径变量名` | 目标目录（以 `/` 结尾）或完整目标文件路径 | 第三列是**来源输入**而非输出：读取变量指向的平台本地文件再上传，本身不产出新变量 |

切换某行操作类型时，前端会清空该行的 `variable_name`；切到非上传类型时还会把 `local_file` 置为 `null`，防止旧类型字段残留。

### 4.1 本地文件上传（`local_upload`）

本地上传分「暂存到平台」和「执行时传到远端」两个阶段，中间隔着步骤保存和运行。

1. **选文件即上传暂存**：点行内文件按钮，可多选。任一文件超过 20 MiB 就**整批不传**，原 `local_file` 不变，并提示：

   `文件「<文件名>」大小不能超过20M`
2. **合并请求上传**：以字段名 `files` 组成表单，调 `POST /autotest/step/file_transfer/upload`，期间按钮 loading。
3. **后端原子暂存**：
   - 目录为 `backend/output/upload/file_transfer/YYYY/MM/DD/`，文件名为 `<32位uuid>_<原名>`。
   - 按 1 MiB 分块读入，超 20 MiB 报 `文件[<文件名>]大小不能超过20M`。
   - 任一文件失败即删除本批已落盘文件并返回参数错误，最后关闭全部上传句柄。
4. **一行扩成 N 行**：接口返回文件列表（含原名、`storage_path` 和大小），后者是相对 `backend/output` 的路径。

   前端生成 N 行 `local_upload` 替换原行（按行 `_key` 定位回填，上传期间锁定该行操作类型与删除并禁止并发上传），每行继承点击时的 `remote_path`。一次多选时前端要求 `remote_path` 为以 `/` 结尾的目录路径，否则直接报错不发起暂存（避免共用完整文件路径导致远端互相覆盖）；多文件提示 `已暂存N个文件`，单文件提示 `文件暂存成功`。
5. **替换与微调**：若继承来的 `remote_path` 原本为空，保存前要把各行目标路径补齐。后续点某一行按钮可重新选择并替换，也可单独改某行的 `remote_path`。

文件名清洗规则（暂存与远端文件名都会用到）：

- 反斜杠换成 `/` 后只取 basename，去掉首尾空白，并删除 `\x00`–`\x1f` 控制字符。
- 清洗后为空、`.` 或 `..` 报 `文件名称非法，请更正后重试`。
- UTF-8 字节长度超过 **200 字节**（中文一字通常 3 字节，不是按字符数算）报 `文件名称过长，请缩短后重试`。
- 磁盘落盘名前加 32 位 UUID，所以不同时间上传同名文件在平台暂存目录不会互相覆盖。

执行到 `local_upload` 时，后端还会做这些事：

- 重新解析 `storage_path` 并确认文件位于上传暂存根目录内、真实存在，再检查大小不超过 20 MiB。
- 目标以 `/` 结尾：远端最终路径是 `remote_path + original_name`；不以 `/` 结尾：直接当完整远端文件路径，用你写的文件名。
- 自动创建远端父目录后用 `sftp.put` 上传。本地暂存文件找不到时，错误描述含下面这句：

  `【文件传输】本地暂存文件已被清理（<原名>），请重新选择并上传该文件后再执行`

#### 暂存生命周期：为什么复制用例或换天后会找不到文件

数据库 `request_body` 里只保存 `storage_path` 字符串，**实体文件只在后端本机文件系统上**。

- 复制用例会把 `local_file` 指针带到副本；复制步骤只清数据源，不清它。用例复制规则见[《测试用例与目录管理》](./01-testcase-management.md)。
- 平台没有针对这两个目录的定时 TTL 清理任务，传输完成后也不会自动删本地暂存或下载产物。磁盘空间需要运维定期巡检清理。
- 一旦实体文件丢了或不在允许目录内，数据库路径还在，就会复跑失败。

常见丢失原因：运维清理了 `backend/output`；容器临时盘随重建消失；上传在 A 实例而执行在 B 实例且本地盘未共享；`storage_path` 被改成目录外路径或软链接。

> **注意**
> 遇到 `【文件传输】本地暂存文件已被清理（...），请重新选择并上传该文件后再执行`，唯一可靠的处理是在编辑器对应行**重新点按钮选择并上传文件**，让平台生成新的 `storage_path`，然后保存用例再跑。多实例部署请给 `backend/output` 挂共享持久卷，否则重新上传后换个实例执行还可能读不到。

### 4.2 主机文件下载（`host_download`）

主机文件下载把目标机上的文件拉到平台磁盘，适合先把远端产物收回来核对，或为下一步中转做准备。

执行顺序如下：

1. 校验 `remote_path` 必须以 `/` 开头且不以 `/` 结尾，取远端 basename 按文件名规则清洗（文件名超 200 字节或含非法控制符同样会被拒）。
2. 先 `sftp.stat` 预检远端大小，超 20 MiB 报 `远端文件大小不能超过20M`；未返回大小时下载后再称重，超限同样报错。
3. 落到 `backend/output/download/file_transfer/YYYY/MM/DD/`，文件名为 `<32位uuid>_<原名>`，每次新建不覆盖旧副本。
4. 异常时先删本地半截文件再报错：
   - 远端无此文件：`远端文件不存在: <远端路径>`。
   - 其他下载异常：`远端文件下载失败: <远端路径>，请检查路径、权限或网络后重试`。

下载成功后，如果该行填了 `variable_name`（例如 `invoice_local_path`，填裸名不带 `${}`），会话变量池会得到一个字符串：

`invoice_local_path = "download/file_transfer/2026/12/31/<32位hex>_invoice.pdf"`

变量值是**平台本地相对路径**，不是远端路径或文件内容。普通步骤用 `${invoice_local_path}` 引用；中转第三列填裸名 `invoice_local_path`。

### 4.3 主机文件中转（`host_transfer`）

主机文件中转读的是**平台本地磁盘上已经存在的文件**，把它通过当前步骤的 SFTP 会话上传到目标机。它不会去源主机现拉文件。

先看变量怎么读：

- 第三列填**裸变量名**（如 `invoice_local_path`）。引擎直接按这个名字查变量，写 `${...}` 会被当成字面 key，报：

  `【文件传输】变量[${invoice_local_path}]不存在，无法执行主机文件中转`
- 变量找不到时，同样报 `【文件传输】变量[<名>]不存在，无法执行主机文件中转`。

变量值支持两种形态：

| 变量值形态 | 路径从哪取 | 远端文件名提示 |
|---|---|---|
| 字符串 | 直接作为本地文件路径 | 无提示，用本地路径 basename 剥离存储 UUID 前缀后的名字 |
| 字典对象 | 依次取 `storage_path`、`path`、`file_path` 第一个非空值 | 依次取 `original_name`、`name`、`download_name`（会先取 basename），取不到再回退剥离 UUID 的名字 |

拿到路径后会解析真实路径：文件须**存在**，且位于上传暂存根目录或下载产物根目录内。目录外软链接和 `..` 逃逸都会被拒。报错分两类：

- 变量未定义：`【文件传输】变量[<名>]不存在，无法执行主机文件中转`（这属于查找变量阶段抛出的文案）。
- 文件没了、路径越界或指向 `/etc/passwd` 等非允许位置：`中转来源文件已不存在或已被清理（变量[<名>]），请先完成前序文件生成后再执行`。

目标文件名与覆盖规则：

- 目标以 `/` 结尾：优先用字典文件名提示，否则剥掉本地文件名前 `^[0-9a-f]{32}_` 的 UUID 前缀。下载产物中转后得到的是干净原名，不是带 UUID 的名字。
- 若 `remote_path` 不以 `/` 结尾，直接作为完整远端目标文件路径。`sftp.put` 上传前同样校验来源文件不超过 20 MiB，并对远端同名文件直接覆盖。

> **注意**
> **同一个文件传输步骤里，不能前一行刚下载出变量、下一行中转立刻用！** 下载写入变量只是往本步 `result.extract_variables` 追加一项，步骤基类要等整个步骤所有操作跑完后才把它们合并进会话池。第 2 行执行时读的是旧会话池：变量不存在会报错，碰巧有同名旧值则会用到旧文件。
> 正确跨机搬运要拆成两个文件传输步骤：步骤 A 用主机 A 的 FILE 配置做 `host_download` 并命名 `f1`；步骤 B 用主机 B 的 FILE 配置做 `host_transfer`，来源填 `f1`。步骤 A 结束后 `f1` 才进入会话池供 B 读取。

即使源和目标在同一台主机，中转也走「平台本地文件 → 上传」，不走远端重命名。同机搬目录仍需先下载再上传，且同样过不了 20 MiB 上限。

### 4.4 远端路径与占位符安全规则

保存期和执行期共用基础 Linux 路径规则，区别是配置期允许 `${` 开头或含占位符，运行期先替换变量后再严格复核：

- 去首尾空白后非空，不能含空字符 `\x00`、反斜杠 `\`，不能匹配 Windows 盘符格式 `C:/...` 或 `C:\...`。
- 必须以 `/` 开头。仅配置期额外允许以 `${` 开头（如 `${target_dir}/a.csv` 或 `${remote_file}`），方便整个目录或完整路径由变量给出。
- 按 `/` 切分后，任何一段**完全等于 `..`** 都会拒绝；像 `a..b.csv` 这种文件名里的连续点不会被误杀。
- **运行后仍残留 `${`** 会报 `包含未解析的变量占位符`；变量替换后的完整路径也必须以 `/` 开头，否则报不是 Linux 绝对路径。
- 上传和中转允许 `remote_path` 以 `/` 结尾（表示目录）并自动创建父目录；下载不允许以 `/` 结尾，后端报 `必须指向具体文件，不能以 / 结尾`。

前端保存时也会先检查 `/` 或 `${` 开头、无反斜杠、无 `..` 分段和下载不带尾部 `/`。写变量目录时，确保前序变量值是以 `/` 开头的目录字符串（最好自带末尾 `/`，如 `/data/inbox/`）。

## 5. 保存、执行配置、并发与大小边界

### 5.1 前端与后端保存校验

前端保存按以下顺序检查文件传输步骤（报错信息都会带 `步骤：<步骤名>，` 前缀）：

1. 所属应用非空（`请选择所属应用后再保存`），`request_config_mode` 非空（`请选择配置名称后再保存`）。
2. `operations` 非空数组（`请至少添加一条文件传输操作`）。
3. 每条操作依次检查：操作类型非空且属于三种合法值；`remote_path` 非空且满足上面路径规则。
4. 按类型补查：
   - 上传必须有 `local_file.storage_path`；中转必须有 `variable_name`。
   - 下载路径不能以 `/` 结尾。

后端把 `request_body` 规范为 `{"operations": [...]}`，每项固定四键：`operation`、`remote_path`、`variable_name`、`local_file`。

- `variable_name` 去空白，最长 128 字符，空串为 `null`；超长报「变量名称长度不能超过128字符」（带第几条前缀），上传恒为 `null`。
- `local_file` 只在上传时保留 `original_name`、`storage_path`（相对输出根目录）和 `size`（非整数置 `null`）；其他类型为 `null`。
- **保存时不检查磁盘文件是否存在**（`must_exist=False`），方便旧步骤先保存再重传；只有执行时才检查文件真实存在。

### 5.2 执行配置弹窗与环境绑定

「脚本执行配置」弹窗把文件传输步骤聚到文件配置区，按「应用 + `config_mode`」合并配置行（多步骤挂在该行下）。这里要选 `file` 节点的环境绑定。

提交给后端的 `steps_execute_config` 每一项只含三个引用键，例如：

```json
{
  "config_type": "file",
  "env_id": 12,
  "config_mode": "sftp_host_a"
}
```

外层键名由后端规则决定：已落库步骤通常是 `step_id` 字符串；无 `step_id` 的调试步骤用 `@@<step_name>`。弹窗自动生成，无需手拼。由于文件传输允许同名，若多个**未落库（无 `step_id`）且同名**的文件传输步骤在一次调试中需要各自指定不同的行级环境，`@@<step_name>` 键相同会互相覆盖；先保存用例生成 `step_id` 再调试即可避免。

引擎按 `config_type: "file"` 取配置快照，找不到或类型不符会直接失败。详见[《环境配置引用（config_mode）》](./07-env-config-reference.md)。

### 5.3 并发、大小与会话复用指标

| 维度 | 实际数值与行为 |
|---|---|
| 单文件大小上限 | 20 MiB（`20,971,520` 字节）；浏览器选文件、暂存落盘、本地文件上传前、远端下载前 stat 和下载后都会检查 |
| IO 分块 | 暂存接口每次按 `1 MiB` 分块读取上传流；报告产物下载接口流式分块返回文件内容 |
| 超时 | SSH 连接超时固定 15 秒；步骤没有单独的 SFTP 响应超时字段，远端读写阶段主要受 SSH 库和网络栈控制 |
| 会话复用与顺序 | 一个文件传输步骤只开 1 个 SSH/SFTP 会话，内部 `operations` 严格按列表顺序串行执行；操作条数无代码硬上限（要求非空） |
| 单次批量上传 | 浏览器一次选 N 个文件合并成 1 个 HTTP 请求；后端在一个请求内串行落盘 N 个文件。暂存接口无批内个数硬上限，但总请求体仍可能受网关或 uvicorn 限制，大批建议分批 |
| 多步骤与并发用例 | 同一用例步骤按树顺序执行（外层任务并行不同用例除外）；并发用例各自建独立 SSH 会话。两个用例同时写同一远端文件会有后写覆盖先写的竞争 |
| 原子性边界 | 整批回滚只覆盖「浏览器到平台暂存的单次上传请求」；单文件下载失败只清理自己那个半截文件。一个步骤内多条远端操作**不做事务回滚** |

若第 1、2 条已传成功、第 3 条失败，前两步结果**不会撤销**，后面的也不再执行，整步失败。并发测试请给文件名拼 `${batch_id}` 等唯一占位符。

## 6. 执行结果与产物下载

文件传输步骤全部操作成功后，`result.response` 会写入三项内容：

- `response_body`：数组，每项含 `operation`、`file_name`、`size`（字节数）、`local_path` 和 `remote_path`。
- `response_text`：`response_body` 紧凑序列化后的 JSON 字符串；`response_elapsed`：耗时秒数，保留两位小数。

三种操作的 `file_name` 口径略有差异：

| 操作 | `file_name` 取值 | `local_path` 指向 |
|---|---|---|
| `local_upload` | `local_file.original_name`（即使远端完整路径改名了，这里仍是本地原名） | 平台上传暂存的源文件 |
| `host_download` | 远端原文件名（清洗后） | 刚下载到平台的产物文件 |
| `host_transfer` | 字典文件名提示，或本地文件名剥离 UUID 前缀后的可读名 | 作为来源上传的那个平台本地文件 |

`request` 快照含应用、环境名、`request_config_name`、`request_config_mode` 和 `request_body`；其中 `request_url` 放的是主机地址。

在报告里查看和下载产物的方法：

1. 打开「测试报告」→「详情」（见[《测试报告与执行明细》](./09-test-report.md)）。带 `local_path` 的项会显示在「文件产物」区，含名称、大小、远端路径和「下载」。
2. 三种操作的 `local_path` 都非空，所以**本地上传步骤也能在报告里把暂存副本下载回浏览器核对**，下载产物更是直接从这里取。
3. 点下载调 `GET /autotest/step/file_transfer/download`（参数 `file_path`、`filename`，前端按 Blob 接收）。返回附件流头形如：

   `Content-Disposition: attachment; filename*=UTF-8''<URL编码文件名>`
4. 下载接口也限定在两个允许目录内，拒绝目录外路径。文件已不在时返回参数错误 `文件传输本地文件不存在: <文件名>`，前端解析后提示。

如果后续要把下载结果传给普通 HTTP 文件接口或比对文件内容，注意 `variable_name` 里存的是路径字符串，不是文件字节流；文件传输链路内部请直接配合「主机文件中转」复用。

## 7. 三种完整步骤配置 JSON 示例

三段节点都可放进源数据模式的 `steps` 数组。假设应用下已有 `sftp_host_a`（源主机）和 `sftp_host_b`（目标主机）两个 FILE 逻辑配置，且在对应环境绑定下已维护。

### 7.1 本地文件上传示例

建议先在面板选文件暂存，让前端自动填好 `local_file`。若手写源 JSON，请把示例 `storage_path` 换成上传接口返回的真实路径。

```json
{
  "step_id": null,
  "step_code": null,
  "step_no": 1,
  "step_name": "上传报表到目标主机",
  "step_type": "文件传输",
  "step_desc": "把两个本地暂存报表上传到主机B的 /data/inbox 目录",
  "request_project_id": 1,
  "request_config_mode": "sftp_host_b",
  "request_body": {
    "operations": [
      {
        "operation": "local_upload",
        "remote_path": "/data/inbox/",
        "variable_name": null,
        "local_file": {
          "original_name": "report.csv",
          "storage_path": "upload/file_transfer/2026/12/31/0123456789abcdef0123456789abcdef_report.csv",
          "size": 2048
        }
      },
      {
        "operation": "local_upload",
        "remote_path": "/data/inbox/renamed_2026.csv",
        "variable_name": null,
        "local_file": {
          "original_name": "renamed_2026.csv",
          "storage_path": "upload/file_transfer/2026/12/31/1123456789abcdef0123456789abcdef_renamed_2026.csv",
          "size": 1024
        }
      }
    ]
  }
}
```

示例往 `sftp_host_b` 传两个文件：第 1 条落到 `/data/inbox/report.csv`，第 2 条落到完整指定路径 `/data/inbox/renamed_2026.csv`（同名覆盖）。

`original_name` 应对应本地暂存文件的真实原名，手写 JSON 时保持与上传接口返回值一致。

### 7.2 主机文件下载示例（跨机第一步）

下面这一步从主机 A 下载 `/export/2026/settle.zip` 到平台，并把平台本地相对路径写进会话变量 `settle_zip_local`：

```json
{
  "step_id": null,
  "step_code": null,
  "step_no": 1,
  "step_name": "从主机A下载结算包",
  "step_type": "文件传输",
  "step_desc": "下载结果存会话变量 settle_zip_local，供后续文件传输步骤中转",
  "request_project_id": 1,
  "request_config_mode": "sftp_host_a",
  "request_body": {
    "operations": [
      {
        "operation": "host_download",
        "remote_path": "/export/2026/settle.zip",
        "variable_name": "settle_zip_local",
        "local_file": null
      }
    ]
  }
}
```

执行后 `settle_zip_local` 形如 `"download/file_transfer/2026/12/31/<32位hex>_settle.zip"`（日期取当天），报告详情也会出现下载卡片。

### 7.3 主机文件中转示例（跨机第二步）

紧接上面步骤之后放本步骤，把变量 `settle_zip_local` 指向的平台本地文件上传到主机 B。再次提醒：第三列 `variable_name` 写**裸变量名**，不要加 `${}`：

```json
{
  "step_id": null,
  "step_code": null,
  "step_no": 2,
  "step_name": "把下载产物中转到主机B",
  "step_type": "文件传输",
  "step_desc": "读取变量 settle_zip_local 对应的平台本地文件并上传到主机B",
  "request_project_id": 1,
  "request_config_mode": "sftp_host_b",
  "request_body": {
    "operations": [
      {
        "operation": "host_transfer",
        "remote_path": "/data/relay/",
        "variable_name": "settle_zip_local",
        "local_file": null
      }
    ]
  }
}
```

目标以 `/` 结尾时会剥掉本地文件名的 UUID 前缀，远端得到 `/data/relay/settle.zip`。想改名就把目标写成 `/data/relay/settle_latest.zip` 完整路径。

在「脚本执行配置」里，7.2 和 7.3 的 `config_mode` 不同，会分成两行，可选不同环境绑定。

前提是所选 `env_id` 下存在同应用、对应 `config_mode` 的 FILE 配置；弹窗会自动生成正确的 `env_id + config_type + config_mode` 映射。

## 8. 常见报错与排查表

运行时业务报错会被统一包装进步骤的多行失败详情（前缀含 `【根步骤】执行失败`），下面列出的是其中的核心错误文案或前端直出提示：

| 报错文案或现象 | 原因与处理 |
|---|---|
| `文件传输至少需要配置一条操作` 或前端 `请至少添加一条文件传输操作` | `request_body.operations` 为空或未传；在面板点「添加」至少配一行 |
| `文件「xxx」大小不能超过20M`（前端选文件）或 `文件[xxx]大小不能超过20M`（后端暂存），以及 `本地文件大小不能超过20M` / `远端文件大小不能超过20M` | 单文件超过 `20 MiB`（20,971,520 字节，比 20,000,000 略大）；压缩、拆分后重传或换大文件渠道，中转同样受 20 MiB 限制 |
| `文件名称非法，请更正后重试` 或 `文件名称过长，请缩短后重试` | 清洗后文件名为空/`.`/`..`，或 UTF-8 超过 200 字节；改短文件名并去掉控制字符或路径符 |
| `必须指向具体文件，不能以 / 结尾` 或前端 `主机文件下载路径必须包含文件名` | `host_download` 的 `remote_path` 以 `/` 结尾；补上具体文件名，如 `/var/log/app/error.log` |
| `必须是Linux绝对路径`、`包含未解析的变量占位符` 或前端 `服务器文件路径不能包含..` | 路径含 `\`、盘符、整段 `..`，运行后仍残留 `${`，或解析后的值不以 `/` 开头；改用合法 Linux 绝对路径，并确认变量目录值以 `/` 开头 |
| `文件路径不在文件传输暂存或产物目录内` | 手工在 JSON 或变量里写了 `/etc/passwd`、其他目录或越界软链接；只用上传接口返回的 `storage_path` 或本步骤下载的 `local_path` |
| `【文件传输】本地暂存文件已被清理（...）` 或下载报 `文件传输本地文件不存在: ...` | 暂存/下载文件被清理、容器重建或跨实例磁盘不共享；在编辑器重新上传本地文件后保存再跑，多实例给 `backend/output` 配共享存储 |
| `变量[...]不存在，无法执行主机文件中转` | `host_transfer` 来源名写成了 `${...}`、变量名拼错，或同一步刚下载出变量马上在同一步中转；改成裸变量名，并把下载和中转拆成前后两个步骤 |
| `中转来源文件已不存在或已被清理（变量[...]）` | 变量指向的本地文件已不在磁盘上，或路径不在允许根目录内；确认来源是前序 `host_download` 或上传暂存产物且文件仍在 |
| `文件传输环境配置未维护服务器主机地址`、`未维护服务器用户名` 或 `文件传输环境配置端口无效: ...` | FILE 环境配置缺主机/账号，或端口含非数字、超出 1–65535；补全 `config_host` 和 `config_username`，端口填纯数字（留空后端虽默认 22，但前端表单要求填，建议直接写 `22`） |
| `文件传输环境配置密码密文无效，请重新维护密码` | 密文损坏或 RSA 密钥对更换后解不开旧密文；在环境配置里重新输入密码保存 |
| `SFTP认证失败，请检查用户名、密码或公钥配置是否正确` | 密码错；免密开了但公钥未加到目标账号 `authorized_keys`；服务器权限拒绝；平台重建了密钥对而服务器还是旧公钥。核对账号与免密选项，重新点「复制公钥」核对服务器上的公钥行和权限（`.ssh` 700、`authorized_keys` 600） |
| `无法连接SFTP服务器（<host>:<port>），请检查主机地址、端口或网络后重试` | 网络不可达、端口不通或 15 秒内未连上；在后端运行机器上测试 TCP 端口连通性和目标机 `sshd` 监听状态 |
| `SFTP连接协商失败，请联系管理员检查目标服务器SSH配置` | `known_hosts` 指纹不匹配或 SSH 算法协商失败；管理员核对 `backend/output/ssh/known_hosts` 中的指纹记录与后端日志 |
| `目标服务器未开启或不支持SFTP服务（<host>:<port>），请联系管理员检查后重试` | SSH 能连上，但服务端未启用 `sftp` 子系统或限制了该用户；管理员检查 `sshd_config` 的 `Subsystem sftp` 与 `ForceCommand` 配置 |
| `远端文件上传失败: <path>，请检查目录写入权限或网络后重试` 或 `远端文件下载失败: ...` | 远端目录不可写、无权限覆盖、磁盘满，或源文件不可读；用目标账号在服务器上验证目录写权限与磁盘空间（自动建目录不代表上层父目录有写权限） |
| 远端同名文件内容变了或并发执行互相覆盖 | `sftp.put` 默认覆盖且无重名保护；给 `remote_path` 拼 `${batch_id}` 等业务唯一标识隔离测试文件 |
