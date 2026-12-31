# 使用手册目录组织与维护规范

本目录存放 KeenRunner「使用手册」的全部正文与配图。**一章一个 `.md` 文件**，页面通过 Vite `import.meta.glob` 自动收录，新增章节无需修改任何注册表或路由文件。

## 1. 目录结构（按前端菜单层级组织）

```text
frontend/src/views/userManual/
  index.vue                       # 手册页面壳（三栏布局、搜索、目录、路由交互）
  manual/                         # 手册内容与引擎目录
    README.md                     # 本说明（维护规范，不会作为章节被收录）
    categories.js                 # 分类 key ↔ 中文菜单名与展示顺序（唯一需要手工维护顺序的地方）
    markdownEngine.js             # frontmatter 解析 + markdown-it 渲染/目录/纯文本同源生成
    01-quick-start/               # 分类目录：NN-英文小写短横线
      01-platform-overview.md     # 章节文件：NN-英文小写短横线.md（文件名去 .md 即 slug，须全局唯一）
      images/                     # 该分类下所有章节共用的截图目录
        workbench-overview.png
    02-system/
      01-user-management.md
      images/
        user-list.png
    ...
```

- 分类目录名只用 ASCII：两位序号 + 小写字母/数字/连字符，例如 `05-autotest`。
- 分类下的 `.md` 文件名同理：`01-overview.md`、`03-file-transfer.md`。`README.md` 不会被收录。
- 截图统一放在对应分类目录下的 `images/` 子目录，命名用英文小写短横线（建议带功能与视图含义，如 `file-transfer-upload.png`），禁止中文文件名与外链图片。

## 2. 分类（`categories.js`）

分类 `label` 与左侧前端菜单名称保持一致，例如「系统管理」「API 自动化」「便捷工具」。分类 `key` 与 frontmatter 的 `category` 对应。`category` 和分类顺序只改 `categories.js` 一处；**往已有分类新增一章不需要碰 `categories.js`**。

## 3. 每章 frontmatter 模板

每个 `.md` 文件必须以如下 frontmatter 开头：

```markdown
---
title: 文件传输步骤
category: autotest
order: 6
summary: 配置 SFTP 本地上传、主机下载与中转步骤，说明认证方式、路径与暂存边界。
version: v1.0.0+
updatedAt: "2026-12-31"
keywords: [SFTP, 文件上传, 文件下载, 中转, 密钥]
entryPath: /autotest/steps
relatedFiles:
  - frontend/src/views/api_automation/steps/index.vue
  - backend/applications/autotest/services/autotest_step_engine.py
---

## 1. 功能入口与用途

正文从这里开始（不要写 `# 一级标题`，页面顶部已显示文档标题）。
```

字段说明：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 是 | 左侧目录、面包屑、上一篇/下一篇显示的章节名 |
| `category` | 是 | `categories.js` 中登记的分类 `key` |
| `order` | 是 | 正整数，**同一分类内不可重复**；上一篇/下一篇按「分类顺序 → order」全局排序 |
| `summary` | 是 | 正文顶部摘要横幅内容，写清本章解决什么问题 |
| `version` | 否 | 适用版本标签，如 `"v1.0.0+"`；不填则不显示 |
| `updatedAt` | 是 | 建议加引号的 `"YYYY-MM-DD"`，防止 YAML 解析成日期对象歧义 |
| `keywords` | 否 | 搜索补充关键词数组（模块缩写、英文术语等） |
| `entryPath` | 否 | 对应功能的站内路由路径（以单个 `/` 开头），页面据此提供「打开功能页面」按钮 |
| `relatedFiles` | 否 | 关联的前后端源码仓库相对路径；完整性检查会校验这些路径真实存在，`--impact` 可按改动文件反查手册章节 |

## 4. 正文写作红线

1. **只写代码里真实存在的行为**：按钮名称、校验长度/类型、默认值、枚举值、权限键、异常提示、边界约束必须对照前后端源码核实后写；未实现或占位菜单必须如实写「当前为占位入口 / 未开放」，不得把规划当功能。
2. 不写内部敏感信息（真实密码、密钥、内网生产 IP、真实用户数据）；示例统一用脱敏演示值。
3. 跨章引用使用**相对 `.md` 路径**，不要手写死 URL（这样 IDE 可 Cmd+Click 跳转、重命名文件可自动改引用）：
   - 同分类：`详见 [变量提取](./04-extract-assert.md)`
   - 跨分类：`详见 [环境配置](../03-program/02-environment.md)`
   - 指定小标题：在 `.md` 后加 `#小标题锚点`，锚点须与目标章 `##`/`###` 生成的目录 id 一致（完整性检查会逐一核对，拼错直接报错）。
4. 插图写在本地 `images/` 下，使用相对路径，可用一行说明作为 alt：
   `![文件传输上传配置面板](./images/file-transfer-upload.png)`
   页面渲染时自动支持点击新标签查看原图。禁止使用 `https://...` 外部图片地址。

### 正文排版与话术规范（避免阅读障碍）

1. **不写文字墙**：普通段落控制在 3～4 行（约 100 字内）；单个列表项只讲一件事（建议 30～70 字），不要把多层括号、分号和报错长串塞进一句。需要补充说明时拆成短子列表或下一段。
2. **版式有节奏地交替**：简短场景导语（这个功能解决什么问题、什么前提）→ `1. 2. 3.` 操作步骤 → 清爽参数/对比表（单元格放短句，长规则移到表后）→ 带输入与预期结果说明的示例代码块 → 少量提示块。
3. **克制使用引用块**：`> **提示**` / `> **注意**` 每篇控制在 2～3 个以内，只放最容易踩坑造成数据错误、账号锁定或跑不通的硬边界；普通提醒直接写在正文短句里。
4. **说人话、去套话**：用自然易懂的同事教学口吻写（中文全角标点），不用「按代码实际」「经代码核实」「从源码看」等元话语，不在标题后加「（按代码实际）」后缀；同一个坑不反复提醒三四次。
5. **示例要能用**：示例写清「场景目标 → 配置/输入 → 预期结果」，JSON 代码块必须能被 `json.loads` 解析（不在 JSON 内写注释，说明写在代码块外）。

## 5. 提交前检查命令

在 `frontend/` 目录下执行（Node 21 需带 `--experimental-default-type=module` 以直接复用 ESM 引擎源码）：

```bash
# 1. 完整性检查：frontmatter、分类与排序、跨章死链与锚点、缺图/空图/外链图、relatedFiles 存活、正文无一级标题
node --experimental-default-type=module scripts/check-manual.mjs

# 2. 按本次 git 改动文件反查相关手册章节（只提醒，不阻断）
node --experimental-default-type=module scripts/check-manual.mjs --impact

# 也可显式指定改动文件列表
node --experimental-default-type=module scripts/check-manual.mjs --impact --impact-files "backend/a.py,frontend/b.vue"
```

## 6. 新增 / 调整一章的操作步骤

1. 在对应分类目录新建 `NN-xxx.md` 并填写 frontmatter（同分类 `order` 不要与已有文件冲突）。
2. 如需配图，放入同分类 `images/` 并用相对路径引用。
3. 写完先跑上面的「完整性检查」，再运行 `pnpm build`。
4. 若新建了全新的前端一级菜单并希望手册单独成组，先在 `categories.js` 增加一行分类映射，再建对应分类目录。
