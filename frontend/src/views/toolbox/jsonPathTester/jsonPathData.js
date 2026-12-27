export const DEFAULT_JSON_PATH = '$..book[?@.price < 10].title'

export const DEFAULT_JSON_TEXT = `{
  "store": {
    "book": [
      {
        "category": "reference",
        "author": "Nigel Rees",
        "title": "Sayings of the Century",
        "price": 8.95
      },
      {
        "category": "fiction",
        "author": "Evelyn Waugh",
        "title": "Sword of Honour",
        "price": 12.99
      },
      {
        "category": "fiction",
        "author": "Herman Melville",
        "title": "Moby Dick",
        "isbn": "0-553-21311-3",
        "price": 8.99
      },
      {
        "category": "fiction",
        "author": "J. R. R. Tolkien",
        "title": "The Lord of the Rings",
        "isbn": "0-395-19395-8",
        "price": 22.99
      }
    ],
    "bicycle": {
      "color": "red",
      "price": 19.95
    }
  },
  "expensive": 10,
  "owner": null
}`

export const JSON_PATH_TEMPLATES = [
  {
    name: '根节点',
    path: '$',
    sample: '完整 JSON 文档',
    description: '选择整个 JSON 根节点，对象、数组和标量均可',
  },
  {
    name: '直接子级',
    path: '$.store.bicycle',
    sample: 'store 下的 bicycle 对象',
    description: '使用点号逐层访问对象成员，成员名区分大小写',
  },
  {
    name: '括号成员',
    path: "$['store']['bicycle']['color']",
    sample: 'red',
    description: '使用括号与引号访问成员，适合点号简写无法表达的特殊成员名',
  },
  {
    name: '全部子级',
    path: '$.store.book[*]',
    sample: '四本书的完整对象',
    description: '通配符选择数组的全部元素或对象的全部成员值',
  },
  {
    name: '递归字段',
    path: '$..author',
    sample: '所有 author 字段值',
    description: '从根节点及其所有后代中查找同名对象成员',
  },
  {
    name: '首项与负索引',
    path: '$.store.book[-1]',
    sample: '最后一本书',
    description: '数组索引从 0 开始，-1 表示最后一项，越界时无匹配',
  },
  {
    name: '数组切片',
    path: '$.store.book[0:4:2]',
    sample: '第 1、3 本书',
    description: '切片起点包含、终点不包含，步长为 2；负步长可反向选择',
  },
  {
    name: '多选择器',
    path: '$.store.book[0,2].title',
    sample: '第 1、3 本书的标题',
    description: '同一个括号段可组合多个选择器，结果保留选择顺序与重复项',
  },
  {
    name: '属性存在',
    path: '$.store.book[?@.isbn]',
    sample: '包含 isbn 字段的两本书',
    description: '查询单独作为条件时只判断节点是否存在，值为 null 也算存在',
  },
  {
    name: '数值比较',
    path: '$.store.book[?@.price < 10]',
    sample: '价格低于 10 的两本书',
    description: '比较不进行字符串与数字的隐式转换，缺失值不等于 null',
  },
  {
    name: '逻辑组合',
    path: "$.store.book[?@.category == 'fiction' && @.price < 20]",
    sample: '价格低于 20 的小说',
    description: '过滤器支持 &&、||、! 与括号，并按常见优先级计算',
  },
  {
    name: '长度函数',
    path: '$.store.book[?length(@.title) > 20]',
    sample: '标题超过 20 个 Unicode 字符的书',
    description: 'length 返回字符串字符数、数组元素数或对象成员数，其他类型返回不存在',
  },
  {
    name: '计数函数',
    path: '$[?count(@.book[*]) == 4]',
    sample: '根节点下包含四本书的 store 对象',
    description: 'count 统计查询得到的节点数，包括重复节点；过滤器从根节点的子级中选择 store',
  },
  {
    name: '完整匹配',
    path: "$.store.book[?match(@.category, 'fiction')]",
    sample: 'category 完整等于 fiction 的书',
    description: 'match 使用正则表达式判断整个字符串是否匹配，不是子串搜索',
  },
  {
    name: '搜索匹配',
    path: "$.store.book[?search(@.title, 'Sword|Moby')]",
    sample: '标题包含 Sword 或 Moby 的书',
    description: 'search 使用正则表达式搜索字符串中的任意匹配位置',
  },
  {
    name: '单值转换',
    path: '$.store.book[?value(@..price) == 8.95]',
    sample: '递归价格查询恰好只有一个节点且值为 8.95 的书',
    description: 'value 将恰好包含一个节点的查询转换为值，空查询或多节点查询返回不存在',
  },
]
