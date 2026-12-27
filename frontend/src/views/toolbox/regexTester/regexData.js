export const REGEX_FLAGS = [
  { key: 'g', label: '全局', description: '匹配所有出现', default: true },
  { key: 'i', label: '忽略大小写', description: '不区分大小写', default: false },
  { key: 'm', label: '多行', description: '^ 和 $ 匹配行边界', default: false },
  { key: 's', label: '点号全匹配', description: '点号也匹配换行符', default: false },
  { key: 'u', label: 'Unicode', description: '启用 Unicode 匹配', default: false },
]

export const DEFAULT_REGEX_TEST_TEXT = `KeenRunner 正则解析综合示例

电子邮箱：user@example.com
官网：https://www.google.com
IPv4：127.0.0.1
手机号码：18800008888
日期：2026-12-27
HTML：<section class="content">
主题色：#F4511E
身份证号码：11010519491231002X
中文内容：正则解析与铁路图
邮政编码：518000
时间：23:59:59
整数：-42
小数：-3.1415
语义化版本：v1.4.0
UUID：550e8400-e29b-41d4-a716-446655440000
Git 提交：abdc4233`

export const REGEX_TEMPLATES = [
  {
    name: '电子邮箱地址',
    pattern: '[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}',
    sample: 'user@example.com',
  },
  {
    name: 'URL',
    pattern: 'https?:\\/\\/[\\w\\-]+(\\.[\\w\\-]+)+[\\w\\-.,@?^=%&:/~+#]*',
    sample: 'https://www.google.com',
  },
  {
    name: 'IPv4 地址',
    pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b',
    sample: '127.0.0.1',
  },
  {
    name: '手机号码（中国）',
    pattern: '1[3-9]\\d{9}',
    sample: '18800008888',
  },
  {
    name: '日期（YYYY-MM-DD）',
    pattern: '\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])',
    sample: '2026-12-27',
  },
  {
    name: 'HTML 标签',
    pattern: '<[a-zA-Z][a-zA-Z0-9]*(?:\\s[^>]*)?\\/?>',
    sample: '<section class="content">',
  },
  {
    name: '十六进制颜色值',
    pattern: '#(?:[0-9a-fA-F]{3}){1,2}',
    sample: '#F4511E',
  },
  {
    name: '中国身份证号码',
    pattern: '[1-9]\\d{5}(?:19|20)\\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])\\d{3}[\\dXx]',
    sample: '11010519491231002X',
  },
  {
    name: '中文字符',
    pattern: '[\\u4e00-\\u9fff]',
    sample: '正则解析',
  },
  {
    name: '邮政编码（中国）',
    pattern: '[1-9]\\d{5}',
    sample: '518000',
  },
  {
    name: '时间（HH:mm:ss）',
    pattern: '(?:[01]\\d|2[0-3])(?::[0-5]\\d){2}',
    sample: '23:59:59',
  },
  {
    name: '整数',
    pattern: '(-?(?:0|[1-9]\\d*))',
    sample: '-42',
  },
  {
    name: '小数',
    pattern: '-?(?:0|[1-9]\\d*)\\.\\d+',
    sample: '-3.1415',
  },
  {
    name: '语义化版本号',
    pattern: 'v?(?:0|[1-9]\\d*)\\.(?:0|[1-9]\\d*)\\.(?:0|[1-9]\\d*)',
    sample: 'v1.4.0',
  },
  {
    name: 'UUID',
    pattern: '[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}',
    sample: '550e8400-e29b-41d4-a716-446655440000',
  },
  {
    name: 'Git 提交哈希',
    pattern: '\\b[0-9a-fA-F]{7,40}\\b',
    sample: 'abdc4233',
  },
]

export const REGEX_CHEAT_SHEET = [
  {
    category: '字符类',
    items: [
      ['.', '除换行符外的任意字符'],
      ['\\d', '数字 [0-9]'],
      ['\\D', '非数字'],
      ['\\w', '单词字符 [A-Za-z0-9_]'],
      ['\\W', '非单词字符'],
      ['\\s', '空白字符'],
      ['\\S', '非空白字符'],
      ['[abc]', '集合中的任意字符'],
      ['[^abc]', '不在集合中的任意字符'],
      ['[a-z]', '字符范围'],
    ],
  },
  {
    category: '量词',
    items: [
      ['*', '0 次或多次'],
      ['+', '1 次或多次'],
      ['?', '0 次或 1 次（可选）'],
      ['{n}', '恰好 n 次'],
      ['{n,}', 'n 次或更多'],
      ['{n,m}', 'n 到 m 次'],
      ['*?', '惰性（非贪婪）修饰符'],
    ],
  },
  {
    category: '锚点',
    items: [
      ['^', '字符串/行的开头'],
      ['$', '字符串/行的结尾'],
      ['\\b', '单词边界'],
      ['\\B', '非单词边界'],
    ],
  },
  {
    category: '分组与环视',
    items: [
      ['(abc)', '捕获组'],
      ['(?:abc)', '非捕获组'],
      ['(?<name>abc)', '命名捕获组'],
      ['(?=abc)', '正向前瞻'],
      ['(?!abc)', '负向前瞻'],
      ['(?<=abc)', '正向后顾'],
      ['(?<!abc)', '负向后顾'],
      ['a|b', '或（分支选择）'],
      ['\\1', '反向引用第 1 组'],
    ],
  },
]
