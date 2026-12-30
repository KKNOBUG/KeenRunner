export const DEFAULT_XPATH = "//book[@category='fiction' and price < 10]/title"

export const DEFAULT_XML_TEXT = `<?xml version="1.0" encoding="UTF-8"?>
<store xmlns:media="urn:example:media">
  <book category="reference">
    <title>Sayings of the Century</title>
    <author>Nigel Rees</author>
    <price>8.95</price>
  </book>
  <book category="fiction">
    <title>Sword of Honour</title>
    <author>Evelyn Waugh</author>
    <price>12.99</price>
  </book>
  <book category="fiction">
    <title>Moby Dick</title>
    <author>Herman Melville</author>
    <isbn>0-553-21311-3</isbn>
    <price>8.99</price>
    <media:cover>moby-dick.jpg</media:cover>
  </book>
  <book category="fiction">
    <title>The Lord of the Rings</title>
    <author>J. R. R. Tolkien</author>
    <isbn>0-395-19395-8</isbn>
    <price>22.99</price>
  </book>
  <bicycle color="red">
    <price>19.95</price>
  </bicycle>
  <!-- 示例注释 -->
</store>`

export const XPATH_TEMPLATES = [
  {
    name: '直接路径',
    path: '/store/book/title',
    sample: '四本书的 title 元素',
    description: '从文档根开始按直接子元素逐层选择，元素名区分大小写',
  },
  {
    name: '任意后代',
    path: '//author',
    sample: '全部 author 元素',
    description: '从文档中查找任意深度的 author 元素，结果按文档顺序返回',
  },
  {
    name: '全部子元素',
    path: '/store/*',
    sample: '四本书和一辆自行车',
    description: '通配符选择 store 的全部直接子元素，不包含属性与文本节点',
  },
  {
    name: '属性选择',
    path: '//book/@category',
    sample: '四个 category 属性节点',
    description: '@ 表示属性轴，属性结果显示名称、原始值与所属元素路径',
  },
  {
    name: '属性过滤',
    path: "//book[@category='fiction']/title",
    sample: '三本小说的标题',
    description: '谓词只保留具有指定 category 属性值的 book 元素',
  },
  {
    name: '位置选择',
    path: '/store/book[1]/title',
    sample: '第一本书的标题',
    description: 'XPath 位置从 1 开始；这里先选择 store 的第一个 book 子元素',
  },
  {
    name: '最后位置',
    path: '/store/book[last()]/title',
    sample: '最后一本书的 title 元素（文本 The Lord of the Rings）',
    description: 'last() 返回当前上下文节点集合的大小，用于选择最后一个 book',
  },
  {
    name: '数值比较',
    path: '//book[price < 10]/title',
    sample: '价格低于 10 的两本书',
    description: 'price 节点在数值比较中转换为数字，无法转换时比较结果为假',
  },
  {
    name: '文本等值',
    path: "//book[title='Moby Dick']/isbn",
    sample: 'Moby Dick 对应书籍的 isbn 元素',
    description: '比较元素的字符串值，再从符合条件的 book 中选择 isbn 子元素',
  },
  {
    name: '包含文本',
    path: "//book[contains(title, 'Sword')]/title",
    sample: '含 Sword 标题的 title 元素（文本 Sword of Honour）',
    description: 'contains 判断第一个参数的字符串值是否包含第二个参数',
  },
  {
    name: '开头匹配',
    path: "//book[starts-with(author, 'J.')]/title",
    sample: '作者以 J. 开头书籍的 title 元素（文本 The Lord of the Rings）',
    description: 'starts-with 判断作者字符串值是否以指定片段开头',
  },
  {
    name: '逻辑组合',
    path: "//book[@category='fiction' and price < 20]/title",
    sample: 'Sword of Honour、Moby Dick',
    description: '谓词支持 and、or、not() 与括号，并按 XPath 1.0 优先级计算',
  },
  {
    name: '文本节点',
    path: '//title/text()',
    sample: '四个标题文本节点',
    description: 'text() 选择文本节点而不是元素，结果保留原始文本内容',
  },
  {
    name: '节点并集',
    path: '//book[1]/title | //bicycle/@color',
    sample: '第一本书标题与自行车颜色',
    description: '竖线合并两个节点集合，去除重复节点并按文档顺序返回',
  },
  {
    name: '数量统计',
    path: 'count(//book)',
    sample: '数字 4',
    description: 'count 返回节点数量；函数表达式可返回数字、字符串或布尔值',
  },
  {
    name: '命名空间',
    path: '//media:cover',
    sample: 'media:cover 元素（含文本 moby-dick.jpg）',
    description: 'media 前缀从 XML 中的 xmlns:media 声明解析（优先根元素绑定）；无前缀名称不自动使用默认命名空间',
  },
]
