---
title: XPath 解析
category: toolbox
order: 9
summary: 基于浏览器原生 XPath 1.0 引擎本地解析 XML，说明节点类型、路径定位、命名空间规则及 SVG/PNG 导出。
updatedAt: "2026-12-31"
keywords: [XPath解析, XPath 1.0, XML解析, DOMParser, 谓词, 轴, 命名空间, 语法图导出]
entryPath: /toolbox/xpathTester
relatedFiles:
  - frontend/src/views/toolbox/xpathTester/index.vue
  - frontend/src/views/toolbox/xpathTester/xpathData.js
  - frontend/src/views/toolbox/xpathTester/xpathEvaluator.js
  - frontend/src/views/toolbox/xpathTester/xpathParser.js
  - frontend/src/views/toolbox/xpathTester/xpathDiagram.js
  - frontend/src/composables/useXPathTester.js
---

## 1. 快速上手

拿到一段 XML（比如接口返回的 XML 报文或 SOAP 消息），想按标签层级、属性值或文本内容把目标节点挑出来，或者数一下某类标签有多少个，就用 XPath解析。它支持返回元素、属性、纯文本，也支持直接计算 `count(//book)` 这类数字、字符串和布尔结果；底部还能画一张路径步骤流程图。

最顺手的查法：先用 `//标签名` 找到目标元素，在结果卡片的路径列看清它在 XML 里的准确位置，再逐步补上谓词条件（写在方括号 `[...]` 里的筛选条件）或用 `/text()` 取纯文字。

本页**纯前端本地运行**，XML 不会发往服务器，也不是 XPath 2.0／3.1。
- `DOMParser` 解析、`document.evaluate` 按 **XPath 1.0** 求值、`XMLSerializer` 拼文本。
- 与 Regex解析、JSONPath解析不同：120ms 防抖后**直接在主线程同步执行**，无 Web Worker，也无 1 秒超时强杀。
- 超大 XML 配多层交叉递归查询（如多层 `descendant` 互相遍历）可能让页面短暂停顿。

入口：左侧菜单「便捷工具 → XPath 解析」，或访问路由 `/toolbox/xpathTester`。

## 2. 初始数据、界面与结果格式

![XPath解析页面实景](./images/xpath-tester-page.png)

首次打开页面会自动执行一次查询，方便你直接对照：

- **默认 XML**：根元素是 `<store xmlns:media="urn:example:media">`（声明了前缀 `media`），下面有 4 本 `<book>`：
  1. category `reference`、price `8.95`、标题 Sayings of the Century；
  2. category `fiction`、price `12.99`、标题 Sword of Honour；
  3. category `fiction`、price `8.99`、标题 Moby Dick，带 `isbn` 和 `<media:cover>moby-dick.jpg</media:cover>`；
  4. category `fiction`、price `22.99`、标题 The Lord of the Rings，带 `isbn`；
  另有 `<bicycle color="red">`（price 19.95）和一条注释 `<!-- 示例注释 -->`。
- **默认表达式**：`//book[@category='fiction' and price < 10]/title`（含义：任意位置 category 为 fiction 且价格小于 10 的书，取其 `title` 子标签）。
- **默认结果**：右上角摘要「找到 1 项结果」，唯一卡片路径 `/store/book[3]/title[1]`，类别标签「元素」，内容 `<title>Moby Dick</title>`（4 本书里只有第 3 本同时满足 fiction 且价格低于 10）。

「XML 内容」与「匹配详情」并排（≤991px 宽度改单列），下方依次是「表达式」「语法图」卡片和全屏弹窗。

### 2.1 XML 内容与表达式输入

- **XML 输入框**：高 320px（窄屏 ≤666px 为 260px），等宽字体、自动换行，占位「在此输入一个完整 XML 文档……」。**没有语法着色、行号、原文高亮命中位置或内置格式化按钮**。要先美化或压缩 XML，可先用 [《数据处理》](./03-text-analysis.md) 的「XML 格式化」再粘回来。
- **合法与非法 XML**：允许 XML 声明 `<?xml ...?>`、注释、处理指令和 CDATA 段；不允许标签不闭合、属性值不加引号、标签交叉嵌套、多个根元素，或文本里出现未转义的裸 `&`（要写成 `&amp;`，尖括号写成 `&lt;`／`&gt;`）。
- **右上角摘要状态**：防抖等待中显示「正在解析…」；有 XML 错误、超长或表达式错误显示「解析未完成」；XML 或表达式任一为空显示「待输入」；正常完成显示「找到 N 项结果」（标量结果固定为 1）。
- **表达式输入框**：单行输入，错误在 120ms 防抖后的查询阶段判定。
  - 前缀文字固定为 `XPath`，占位 `如：//book[@category='fiction' and price < 10]/title`。
  - 错误警告框标题固定为「表达式无效」，显示在输入框下方。
  - 刚敲完字符可能先看到语法图变化，约 120ms 后错误提示才同步出现或消失。
- **结果在哪报错**：XML 格式错误、`DOCTYPE` 拦截、XML 超长等显示在右侧「匹配详情」标题为「无法完成解析」的黄色警告框里；**表达式本身的错误只显示在「表达式」卡片下方的「表达式无效」框**，此时右侧列表回到空态「匹配结果将显示在此处」。

### 2.2 匹配结果卡片的格式与路径

结果最多展示前 50 张卡片（总命中超过 50 时右上角显示「前 50 条，还有 N 条」），区域高 320px 内部滚动（窄屏最大高 400px）。卡片头部是蓝色 `结果 N` 标签加一个类别标签，随后是路径和内容：

| 返回内容 | 类别标签 | 路径列显示 | 内容块格式与示例 |
| --- | --- | --- | --- |
| 数值计算，如 `count(//book)` | 数字 | 固定 `表达式结果` | `String(value)`，如 `4` |
| 字符串计算，如 `string(...)` | 字符串 | 固定 `表达式结果` | JSON 双引号包裹，如 `"Sword of Honour"` |
| 布尔计算，如 `boolean(...)` | 布尔值 | 固定 `表达式结果` | 小写 `true` 或 `false` |
| 元素节点（nodeType 1） | 元素 | `/store/book[3]/title[1]` | 完整 XML 标签串（含子标签和属性），**不是纯文字** |
| 属性节点（nodeType 2） | 属性 | `/store/book[1]/@category` | `名称="值"`（值加 JSON 双引号），如 `category="fiction"` |
| 文本节点（nodeType 3） | 文本 | `/store/book[2]/title[1]/text()[1]` | 原始纯文本，**不加引号、不带标签**，保留原有空白换行 |
| CDATA 节点（nodeType 4） | CDATA | 形如 `.../text()[1]` | 原始内容文本，不带外层 CDATA 标记 |
| 注释、处理指令、文档节点 | 注释 / 处理指令 / 文档 | 分别形如 `.../comment()[N]`、`.../processing-instruction()[N]`、`/` | 注释取内部纯文本，处理指令和文档输出序列化标记串 |

**结果卡片没有一键复制按钮**，复制结果文字请直接用鼠标在内容块里选中复制（底部「复制 SVG」复制的是图形代码）。

路径是怎么编出来的（回查时很有用）：

- 路径写法：根元素写 `/<标签名>`，非根子元素写 `/<节点名>[位置]`。
  - 根元素如 `/store`，**根元素后面不带 `[1]`**。
  - 位置按父节点下**命名空间 URI 和本地标签名都相同**的兄弟元素计数（从 1 开始）；节点名保留原始前缀（如 `media:cover`）。
  - `<store>` 下第 1 个 `<bicycle>` 路径是 `/store/bicycle[1]`，即便它前面有 4 个 `<book>`。
- 属性在所属元素路径后加 `/@属性名`；文本与 CDATA 混排时一起数 `text()[序号]`；注释、处理指令分别按同类兄弟计数。
- 非报错且无命中时的空态：计算中显示「正在计算匹配结果…」；命中 0 个时优先显示默认命名空间提示（见第 5 节），没有提示则显示「无匹配」；其余情况（含表达式错误、输入为空）显示「匹配结果将显示在此处」。

## 3. XPath 1.0 语法速查与边界

### 3.1 支持的核心语法

查询由浏览器原生 XPath 1.0 引擎求值，求值时的上下文节点是整份文档（`document`），所以相对路径也从文档根开始解析：

| 类别 | 常用写法 | 含义与小例子 | 边界说明 |
| --- | --- | --- | --- |
| 路径分隔与上下文 | `/`、`//`、`.`、`..` | `/` 直接子级，`//` 任意深度后代，`.` 当前上下文节点，`..` 父节点。如 `/store/book` 找 store 下的 book，`//book` 找全文任意位置的 book | 本页传入的上下文就是文档根节点，写 `store/book`（无前导 `/`）等价于从文档根直接子级找 `store` |
| 节点测试 | `book`、`media:cover`、`*`、`text()`、`node()`、`comment()` | 按标签名或类型选节点；`*` 匹配任意元素标签名 | 不带前缀的标签名只匹配**没有命名空间**的元素且区分大小写（详见第 5 节）；支持 `前缀:*` 写法时由浏览器原生决定 |
| 属性 | `@category`、`@*` | 选中属性节点或属性集合 | 属性轴缩写是 `@` |
| 谓词与位置（1 基） | `[1]`、`[last()]`、`[position() < 3]`、`[category='fiction'][1]` | 方括号条件叫谓词：既用来按条件筛，也用来按位置取 | **位置从 1 开始**，`[0]` 恒为空；位置按当前轴方向数：正向轴从前往后数，逆向轴（如 `parent`、`preceding-sibling`）从离当前节点最近的一端往远处数 |
| 轴（Axes，节点方向关系） | 13 个标准 XPath 1.0 轴 | 常用：`child`（子，默认省略）、`parent`（父）、`ancestor`（祖先）、`descendant`（后代）、`following-sibling`（后面的兄弟）、`preceding-sibling`（前面的兄弟）、`self`（自己，缩写 `.`）、`attribute`（属性，缩写 `@`） | `namespace` 轴能否返回节点取决于浏览器实现；查带命名空间的节点更推荐 `local-name()` 或 `namespace-uri()` |
| 逻辑与算术运算 | `and`、`or`、`not(...)`、`=`、`!=`、`<`、`<=`、`>`、`>=`、`+` `-` `*`、`div`、`mod` | 谓词内可组合多个条件，如 `[@category='fiction' and price < 20]` | **节点集合比较是「存在任一满足即真」**：如 `price < 10` 只要有一个子 `price` 小于 10 即成立；`!=` 也是「存在一个不相等」而非「全部不相等」 |
| 集合并集 | 竖线并集（如 `//a \| //b`） | 合并多个节点集合 | 自动去重并按文档顺序返回；表内 `\|` 代表输入时敲普通竖线即可 |
| 常用函数 | `last()`、`position()`、`count()`、`local-name()`、`namespace-uri()`、`name()`、`string()`、`concat()`、`starts-with()`、`contains()`、`substring-before()`、`substring-after()`、`substring()`、`string-length()`、`normalize-space()`、`translate()`、`boolean()`、`not()`、`true()`、`false()`、`number()`、`sum()`、`floor()`、`ceiling()`、`round()` 等 | 字符串处理、位置计算、类型转换都可直接在顶层或谓词里用 | `id()` 依赖文档 ID 声明支持；`string(节点集合)` **只取集合里第一个节点**的字符串值，不会把多个节点文字拼起来；`substring()` 起始位置同样从 1 开始 |

### 3.2 不支持的 XPath 2.0+ 与非标写法

下面这些写法求值时会抛异常，统一在「表达式无效」框显示「表达式无效，请检查 XPath 1.0 语法、函数参数与命名空间前缀」（`$变量` 和 `DOCTYPE` 例外，走第 4 节的专门预检提示）：

- **XPath 2.0 函数**：以下函数在当前 XPath 1.0 引擎中不支持。
  - `matches()`：XPath 1.0 没有内置正则函数，子串判断用 `contains()`、`starts-with()`。
  - 正则去[Regex解析](./07-regex-tester.md)；也不支持 `replace()`、`lower-case()`。
  - 同样不支持 `upper-case()`、`ends-with()`、`string-join()`、`tokenize()`。
- **流程与序列语法**：`if (...) then ... else ...`、`for $x in ... return ...`、序列逗号写法 `('a','b')`、交集 `intersect`／差集 `except`、数组或元组字面量。
- **外部加载**：XSLT 的跨文档加载函数 `document()` 在浏览器 `document.evaluate` 中不可用；外部 `xmlns` URI 也只是字符串标识，页面不会联网去拉取对应的 XSD 文件。

> **注意**：下标从 1 开始，集合不等判断遵循「存在即真」。
>
> - XPath 下标从 **1** 开始，写 `[0]` 不报错但永远查不到；`string(节点集合)` 只拿第一个节点值。
> - 节点集合不等判断注意「存在即真」：`//book[price != 10]` 只要有一个子 `price` 不等于 10 就保留。
> - 若你想表达「所有 price 都不等于 10」，应写 `//book[not(price = 10)]`。

## 4. 长度限制与安全预检

### 4.1 触发与长度上限

- 同时监听表达式和 XML 文本，120ms 防抖后执行；任一输入为空时清空结果与提示，不做解析。由于查询在主线程同步运行，正在求值时新输入要等本次查询跑完才会被处理（页面用任务编号忽略过期写回）。
- 表达式上限 2000 字符：超长在「表达式」卡片显示「表达式无效：表达式不能超过 2000 个字符」。XML 上限 100000 字符：超长在「匹配详情」显示「无法完成解析：XML 内容不能超过 100000 个字符」。两者同时超长时，两处错误会同时出现。

### 4.2 解析前的两道本地拦截与报错文案

调用 `DOMParser`（MIME 类型 `application/xml`）之前，工具会先按顺序做两项检查：

| 检查项 | 命中规则 | 报错原文与提示位置 |
| --- | --- | --- |
| `DOCTYPE` / `ENTITY` 拦截（归 XML 侧错误） | 跳过注释、CDATA 段和处理指令后，全文只要出现大写 `<!DOCTYPE` 或 `<!ENTITY` 起始串就拒绝（注释或 CDATA 里写到这些词不会误判） | 右侧「无法完成解析」显示「不支持 DOCTYPE 或 ENTITY 声明，请移除后使用普通 XML 内容」 |
| `$` 变量引用检查（归表达式侧错误） | 跳过单、双引号字符串字面量后，发现 `$` 后紧跟英文字母或下划线（如 `$max`） | 「表达式」卡片显示「当前工具不支持 XPath 变量引用（$ 变量），请替换为字面量值」。引号里的 `$`（如 `//item[.='$100']`）不受影响 |

通过预检后才交给浏览器 `DOMParser` 和 `document.evaluate`：

- **XML 解析失败**：按浏览器原始报错特征区分规模超限与语法错误。
  - 超限特征为 `Excessive node nesting`、`Excessive depth`、`XML_PARSE_HUGE`、`huge input`。
  - 超限提示「XML 嵌套层级或文档规模超过浏览器解析限制，请减少嵌套或拆分文档」。
  - 其余语法错误提示「XML 第 X 行第 Y 列附近格式无效，请检查标签闭合、属性引号、实体转义与根元素」（只给行号时写「第 X 行附近」）。
  - 行列号来自浏览器原始报错文本，Chrome、Firefox、Safari 列号可能差 1 左右。
- **表达式求值异常**：前缀解析失败（异常码 52 或 `NamespaceError`）提示「命名空间前缀未在 XML 中声明，或前缀绑定无效」；其他异常统一提示「表达式无效，请检查 XPath 1.0 语法、函数参数与命名空间前缀」。页面不会把浏览器英文堆栈和异常类名直接甩给用户。

> **注意**：`DOCTYPE` 和自定义实体被拦截是出于安全考虑。如果你的 XML 报文自带内部 DTD 或 `<!ENTITY ...>` 声明，请先删掉声明行，把自定义实体（如 `&a;`）替换成真实文本或 `&amp;` 这类 XML 预定义实体后再粘贴进来。

## 5. 命名空间：查不到数据先看这里

「命名空间」可以理解为 XML 标签所属的那个「组织 URI」，用来防止不同来源的同名标签混淆；标签冒号前面的 `media` 就是前缀，背后对应 `xmlns:media="urn:..."` 声明的 URI。

1. **内置 `xml` 前缀**：表达式里写 `@xml:lang` 等 `xml:` 前缀时，页面自动绑定标准 URI `http://www.w3.org/XML/1998/namespace`，不要求 XML 显式声明。
2. **其他前缀的解析顺序**：先根作用域，再按文档顺序取首次声明。
   - 先看根元素内的 `xmlns:前缀`；根上没绑定时扫描全文，取子元素上**第一次声明**的 URI。
   - 好处是前缀只在深层子元素上声明也能直接查。
   - 边界：子元素把同一前缀改绑到另一个 URI 时，表达式仍统一用根上（或首次）的 URI。
   - 遇到改绑请改用 `local-name()` 和 `namespace-uri()` 组合查询。
3. **不能临时发明前缀**：前缀须真实声明过 `xmlns:该前缀`（`xml` 除外）。
   - 例如 XML 只写默认命名空间 `<catalog xmlns="urn:x">` 而没写 `xmlns:d`。
   - 写 `//d:item` 会报「命名空间前缀未在 XML 中声明，或前缀绑定无效」。
   - 不会自动把 `d` 映射到默认命名空间。
4. **默认命名空间不套用在无前缀名称上**：这是 XPath 1.0 标准规则——`//item` 只匹配没有命名空间的 `item`，不会匹配 `<catalog xmlns="urn:x">` 下的 `<item>`。当满足「结果不是标量、命中数为 0、根元素有默认命名空间、表达式去掉引号内文字后不含冒号 `:`」时，右侧空态会直接显示专门提示：

   ```text
   文档声明了默认命名空间（<具体URI>），无前缀名称不会匹配该命名空间下的元素；可使用 local-name() 或加前缀查询
   ```

   提示里的「加前缀查询」指用文档里**已经声明过**的前缀。另外这个判断只看表达式里有没有 `:` 字符：如果你写了 `starts-with(...)` 或 `child::book`（带函数冒号或轴双冒号），即使没查命名空间，这条提示也不会出现，只显示「无匹配」。

## 6. 预设按钮与语法图导出

### 6.1 16 个预设按钮

鼠标悬停按钮可看到描述和示例说明；点击只替换表达式，不动你已输入的 XML：

| 预设按钮名称 | 预设表达式 | 默认 XML 下的结果说明 |
| --- | --- | --- |
| 直接路径 | `/store/book/title` | 四本书的 `title` 元素 |
| 任意后代 | `//author` | 全部 `author` 元素 |
| 全部子元素 | `/store/*` | 4 个 `book` 和 1 个 `bicycle`（共 5 个直接子元素） |
| 属性选择 | `//book/@category` | 4 个 `category` 属性节点 |
| 属性过滤 | `//book[@category='fiction']/title` | 三本小说的 `title` |
| 位置选择 | `/store/book[1]/title` | 第 1 本书的 `title` |
| 最后位置 | `/store/book[last()]/title` | 最后一本书的 `title`（文本 The Lord of the Rings） |
| 数值比较 | `//book[price < 10]/title` | 价格低于 10 的两本书的 `title` |
| 文本等值 | `//book[title='Moby Dick']/isbn` | Moby Dick 对应书的 `isbn` 元素 |
| 包含文本 | `//book[contains(title, 'Sword')]/title` | 标题含 Sword 的 `title` 元素（Sword of Honour） |
| 开头匹配 | `//book[starts-with(author, 'J.')]/title` | 作者以 J. 开头的书的 `title`（The Lord of the Rings） |
| 逻辑组合 | `//book[@category='fiction' and price < 20]/title` | Sword of Honour、Moby Dick 两本书的 `title` |
| 文本节点 | `//title/text()` | 四个标题的纯文本节点（不带标签和引号） |
| 节点并集 | `//book[1]/title \| //bicycle/@color` | 第 1 本书标题元素 + 自行车颜色属性（表内 `\|` 即普通竖线） |
| 数量统计 | `count(//book)` | 数字标量 `4` |
| 命名空间 | `//media:cover` | `media:cover` 元素（含文本 moby-dick.jpg） |

### 6.2 语法图怎么看

底部语法图由页面自带的轻量解析器绘制，和浏览器真实求值相互独立——**画出什么标签不完全代表执行逻辑，它只是帮你核对路径骨架**：

- **位置路径（单个分支）**：起点框为 `/ · 文档根`（以 `/` 开头）或 `上下文节点（文档根 /）`（相对路径）。后面每个路径步骤画成一个步骤框：
  - 外框标题按连接符区分：`/` 显示「直接子级 · /」（实线框），`//` 显示「后代 · //」（虚线框），相对路径首步显示「相对路径」。注意这里只看分隔符——像 `//book[3]/preceding-sibling::book[1]` 第二步虽然写了兄弟轴，外框仍标「直接子级 · /」，真实轴类型看里面第一个色块及其悬浮提示。
  - 第一个色块是节点测试与轴主体（如 `book`、`@category`、`media:cover`）：默认子元素轴用蓝色「节点测试」色调，显式轴（`@`、`parent::` 等）用绿色「轴与路径」色调，鼠标悬停可见中文轴名解释。
  - 后面的每个 `[...]` 谓词各画一个黄色色块，文字为「谓词 · [谓词原文]」。谓词内部只当文字标签展示，不会把里面的函数和比较拆成小节点。
- **顶层并集（含多个顶层 `|` 分支）**：只画起点加一个标题为「并集 · |」的大框，里面按 `分支 1 · 原文`、`分支 2 · 原文` 纵向列出各分支原文，不再展开各分支内部的步骤框。
- **值表达式（如 `count(//book)`，或以 `(` 开头的 `(//item)[1]`）**：画「上下文节点」起点加一个 `值表达式 · <原文>` 色块。这只是图形分类名称——像 `(//item)[1]` 虽然归在这里，实际查询照样正常返回元素节点。

图形细节与边界：

- 色块文字超过 56 个字符时截断加 `…`，悬停色块可看完整内容。整张 SVG 宽上限 12000px、高上限 2000px、面积上限 4,000,000 平方像素，超限提示「语法图尺寸超出限制，请减少路径步骤、谓词或并集分支」。
- 4 个图例（「节点测试」「轴与路径」「谓词」「值表达式」）右侧的信息图标是**点击触发**解释，悬停图标不展开。视口最大高 420px，可横纵滚动，**没有缩放控件**。
- 三种提示状态：表达式为空时显示「输入 XPath 表达式以查看语法图」；存在表达式错误或超长时显示「请先修正上方表达式错误，修正后自动生成语法图。」并禁用全部 4 个导出按钮；查询正常但图形解析器自身报错或尺寸超限时，显示「语法图暂无法生成，匹配测试仍可使用。」并附具体原因，右侧匹配结果不受影响。

| 按钮名称 | 功能与文件名 |
| --- | --- |
| 全屏查看 | 打开标题为「语法图」的卡片弹窗（最大宽 95vw、最大高 95vh，内部滚动；点遮罩或按 Esc 关闭） |
| 下载 SVG | 按当前主题配色生成 `xpath-diagram.svg` 下载，成功提示「SVG 下载成功」 |
| 下载 PNG | 按 `viewBox` 尺寸放大 2 倍并填充当前主题背景后导出 `xpath-diagram.png`，成功提示「PNG 下载成功」；异常提示「暂时无法导出 PNG，请改用 SVG」 |
| 复制 SVG | 复制重建后的完整 SVG 源码到剪贴板，成功提示「语法图 SVG 已复制」 |

导出文件已内联当前浅色或深色主题的背景、连线和色块颜色，切换主题后再导出会跟着变。连续下载同名文件时浏览器会自动追加 `(1)` 等序号，不会互相覆盖。

## 7. 五组实用示例

### 示例 1：条件筛选与下标位置核对（默认 XML）

- 表达式：`//book[@category='fiction' and price < 10]/title`
- 预期结果：摘要「找到 1 项结果」，唯一卡片标签为「结果 1」「元素」，路径 `/store/book[3]/title[1]`，内容 `<title>Moby Dick</title>`。
- 对比改写成 `/store/book[2]/title`：命中第 2 本书而非第 1 本。
  - 命中第 2 个 `book`（Sword of Honour 12.99）。
  - 卡片路径 `/store/book[2]/title[1]`，内容 `<title>Sword of Honour</title>`。
  - 查询里的 `[2]`（第 2 个 `book`）和路径末尾的 `[1]`（该 `title` 在父节点下的同名兄弟序号）各算各的。

### 示例 2：`[1]` 紧贴谁作用谁，以及 `[0]` 反例（1 基下标重点）

把 XML 换成：

```xml
<root>
  <group><item>a</item><item>b</item></group>
  <group><item>c</item></group>
</root>
```

1. **错误直觉写法**：输入 `//item[0]`。预期：0 项、显示「无匹配」（XPath 从 1 开始数，没有第 0 个）。
2. **紧跟步骤的谓词**：输入 `//item[1]` 命中 **2 个**元素。
   - `//item[1]` 指「每个父节点下排第 1 的 `item` 子元素」，跳过每组第 2 个的 `<item>b</item>`。
   - 第 1 条路径 `/root/group[1]/item[1]`（`<item>a</item>`）。
   - 第 2 条路径 `/root/group[2]/item[1]`（`<item>c</item>`）。
3. **先汇总全集再取第 1 个**：输入 `(//item)[1]`。预期：命中 **1 个**——先取全部 `item` 的文档顺序集合再取第一个，路径 `/root/group[1]/item[1]`，内容 `<item>a</item>`。（语法图因表达式以 `(` 开头画的是「值表达式」色块，但查询结果正常。）

### 示例 3：取元素、属性、纯文本和字符串结果的格式区别（默认 XML）

1. 表达式 `//book/@category`：找到 4 项「属性」卡片，路径从 `/store/book[1]/@category` 到 `/store/book[4]/@category`，第 1 张内容是 `category="reference"`（属性名后接等号和带双引号的值）。
2. 表达式 `//book[contains(title, 'Sword')]/title/text()`：找到 1 项「文本」卡片，路径 `/store/book[2]/title[1]/text()[1]`，内容是纯文本 `Sword of Honour`（无外层引号、无 `<title>` 标签）。
3. `string`、`count`、`boolean` 返回不同类型的标量卡片。
   - `string(//book[contains(title, 'Sword')]/title)` 只返回 1 张标量卡片。
   - 卡片标签为「结果 1」「字符串」，路径固定为 `表达式结果`。
   - 内容显示 `"Sword of Honour"`（带双引号）。
   - 对照 `count(//book)` 得「数字」`4`；`boolean(//book[price > 100])` 得「布尔值」`false`。

### 示例 4：逆向轴位置方向与节点并集（默认 XML）

- 逆向轴最近兄弟：`preceding-sibling` 是逆向轴，`[1]` 指紧邻的前一个兄弟。
  - 表达式 `//book[3]/preceding-sibling::book[1]/title` 指第 2 本书，而不是文档里第 1 本。
  - 预期 1 项：路径 `/store/book[2]/title[1]`，内容 `<title>Sword of Honour</title>`。
  - 若把 `[1]` 改成 `[2]`，则指往前数第 2 本（第 1 本书）。
- 节点并集：表达式结果预期按文档顺序返回 **2 项**。
  - 表达式 `//book[1]/title | //bicycle/@color`（输入时竖线前后空格可有可无）。
  - 第 1 项为「元素」`/store/book[1]/title[1]`（`<title>Sayings of the Century</title>`）。
  - 第 2 项为「属性」`/store/bicycle[1]/@color`（`color="red"`）；语法图显示含两个分支的「并集 · |」大框。

### 示例 5：命名空间的三种典型现象

1. **已声明的前缀直接可查（默认 XML）**：字符串与元素卡片对比如下。
   - `string(//media:cover)` 返回 1 个「字符串」标量卡片，路径 `表达式结果`。
   - 值为 `"moby-dick.jpg"`（`media` 前缀由根上的 `xmlns:media` 解析）。
   - 不写 `string(...)` 直接写 `//media:cover` 得「元素」卡片 `/store/book[3]/media:cover[1]`。
2. **默认命名空间导致 `//item` 空匹配**：把 XML 换成下面这段：

   ```xml
   <catalog xmlns="urn:example:catalog">
     <item id="1">默认空间甲</item>
     <item id="2">默认空间乙</item>
   </catalog>
   ```

   - 输入 `//item`：找到 **0 项**，右侧空态不是干巴巴的「无匹配」，而是直接提示「文档声明了默认命名空间（urn:example:catalog），无前缀名称不会匹配该命名空间下的元素；可使用 local-name() 或加前缀查询」。
   - 改用 `//*[local-name()='item']` 命中 **2 个**「元素」卡片。
     - `local-name()` 只比较标签本名、忽略命名空间。
     - 路径为 `/catalog/item[1]` 和 `/catalog/item[2]`（序号按相同命名空间 URI 和本地名计数）。
     - 想只拿文字可再写 `//*[local-name()='item']/text()`。
3. **未声明的前缀报错**：在上面这段 XML 下输入 `//d:item`。约 120ms 后「表达式」卡片下方出现「表达式无效」警告，正文为「命名空间前缀未在 XML 中声明，或前缀绑定无效」；右侧列表显示「匹配结果将显示在此处」，XML 摘要显示「解析未完成」，语法图导出按钮全部禁用。

> **提示**：文本提取、节点值引用与页面状态重置规则如下。
>
> - 「元素」卡片是完整 XML；加 `/text()` 得纯文本，包 `string(...)` 得带双引号的字符串标量。
> - `string(element)` 拼接所有后代文本，`text()` 只取直接文本子节点。
> - 节点值用于测试变量提取或断言的规则见[提取与断言说明](../05-autotest/06-datasource-and-extract-assert.md)。
> - 本页菜单 `keepalive` 为关闭，切走再进入会重置回默认书店 XML，复杂表达式记得先复制保存。
