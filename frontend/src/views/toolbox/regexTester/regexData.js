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
    description: '常见邮箱片段，不校验连续点、域名标签等完整规则',
  },
  {
    name: 'URL',
    pattern: 'https?:\\/\\/[\\w\\-]+(\\.[\\w\\-]+)+[\\w\\-.,@?^=%&:/~+#]*',
    sample: 'https://www.google.com',
    description: '匹配带点分隔主机名的 HTTP/HTTPS URL 片段，不覆盖所有合法 URL',
  },
  {
    name: 'IPv4 地址',
    pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b',
    sample: '127.0.0.1',
    description: '匹配 0～255 的四段 IPv4 片段，允许 01 这类前导零',
  },
  {
    name: '手机号码（中国）',
    pattern: '1[3-9]\\d{9}',
    sample: '18800008888',
    description: '匹配 11 位中国手机号片段，不限制更细号段，可能命中更长数字的一部分',
  },
  {
    name: '日期（YYYY-MM-DD）',
    pattern: '\\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\\d|3[01])',
    sample: '2026-12-27',
    description: '仅校验年月日数字范围，不校验月份天数、闰年等实际日期',
  },
  {
    name: 'HTML 标签',
    pattern: '<[a-zA-Z][a-zA-Z0-9]*(?:\\s[^>]*)?\\/?>',
    sample: '<section class="content">',
    description: '匹配简单开始或自闭合标签，不匹配闭合标签，也不解析 HTML',
  },
  {
    name: '十六进制颜色值',
    pattern: '#(?:[0-9a-fA-F]{3}){1,2}',
    sample: '#F4511E',
    description: '匹配 #RGB 或 #RRGGBB 片段，不包含 4 位或 8 位透明度形式',
  },
  {
    name: '中国身份证号码',
    pattern: '[1-9]\\d{5}(?:19|20)\\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\\d|3[01])\\d{3}[\\dXx]',
    sample: '11010519491231002X',
    description: '匹配 18 位身份证号码格式，不校验实际日期、行政区划与校验码',
  },
  {
    name: '中文字符',
    pattern: '[\\u4e00-\\u9fff]',
    sample: '正则解析',
    description: '匹配 U+4E00～U+9FFF 的常见 CJK 汉字，不覆盖全部中文字符',
  },
  {
    name: '邮政编码（中国）',
    pattern: '[1-9]\\d{5}',
    sample: '518000',
    description: '匹配首位非零的六位数邮编片段，不校验地区有效性',
  },
  {
    name: '时间（HH:mm:ss）',
    pattern: '(?:[01]\\d|2[0-3])(?::[0-5]\\d){2}',
    sample: '23:59:59',
    description: '匹配 00:00:00～23:59:59 的时间片段',
  },
  {
    name: '整数',
    pattern: '(-?(?:0|[1-9]\\d*))',
    sample: '-42',
    description: '匹配带可选负号、无多余前导零的整数片段，默认不是整串校验',
  },
  {
    name: '小数',
    pattern: '-?(?:0|[1-9]\\d*)\\.\\d+',
    sample: '-3.1415',
    description: '匹配带可选负号的小数片段，不支持 .5、1. 或科学计数法',
  },
  {
    name: '语义化版本号',
    pattern: 'v?(?:0|[1-9]\\d*)\\.(?:0|[1-9]\\d*)\\.(?:0|[1-9]\\d*)',
    sample: 'v1.4.0',
    description: '匹配可选 v 前缀的三段核心版本号，不覆盖预发布和构建元数据',
  },
  {
    name: 'UUID',
    pattern: '[0-9a-fA-F]{8}(?:-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}',
    sample: '550e8400-e29b-41d4-a716-446655440000',
    description: '匹配 8-4-4-4-12 的 UUID 结构，不校验版本和变体',
  },
  {
    name: 'Git 提交哈希',
    pattern: '\\b[0-9a-fA-F]{7,40}\\b',
    sample: 'abdc4233',
    description: '匹配 7～40 位十六进制 SHA-1 提交哈希，不支持 64 位 SHA-256',
  },
]
