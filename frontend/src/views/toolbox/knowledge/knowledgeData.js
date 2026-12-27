// 静态参考资料；源站存在旧版示例，现代 MIME 类型由项目补充，使用前请结合最新标准或本机帮助核对。
export const KNOWLEDGE_DATA = {
  "regex": [
    { "group": "字符类", "pattern": ".", "description": "除换行符外的任意字符", "common": true },
    { "group": "字符类", "pattern": "\\d", "description": "数字 [0-9]", "common": true },
    { "group": "字符类", "pattern": "\\D", "description": "非数字", "common": true },
    { "group": "字符类", "pattern": "\\w", "description": "单词字符 [A-Za-z0-9_]", "common": true },
    { "group": "字符类", "pattern": "\\W", "description": "非单词字符", "common": true },
    { "group": "字符类", "pattern": "\\s", "description": "空白字符", "common": true },
    { "group": "字符类", "pattern": "\\S", "description": "非空白字符", "common": true },
    { "group": "字符类", "pattern": "[abc]", "description": "集合中的任意字符", "common": true },
    { "group": "字符类", "pattern": "[^abc]", "description": "不在集合中的任意字符", "common": true },
    { "group": "字符类", "pattern": "[a-z]", "description": "字符范围", "common": true },
    { "group": "量词", "pattern": "*", "description": "0 次或多次", "common": true },
    { "group": "量词", "pattern": "+", "description": "1 次或多次", "common": true },
    { "group": "量词", "pattern": "?", "description": "0 次或 1 次（可选）", "common": true },
    { "group": "量词", "pattern": "{n}", "description": "恰好 n 次", "common": true },
    { "group": "量词", "pattern": "{n,}", "description": "n 次或更多", "common": true },
    { "group": "量词", "pattern": "{n,m}", "description": "n 到 m 次", "common": true },
    { "group": "量词", "pattern": "*?", "description": "惰性（非贪婪）修饰符", "common": true },
    { "group": "锚点", "pattern": "^", "description": "字符串/行的开头", "common": true },
    { "group": "锚点", "pattern": "$", "description": "字符串/行的结尾", "common": true },
    { "group": "锚点", "pattern": "\\b", "description": "单词边界", "common": true },
    { "group": "锚点", "pattern": "\\B", "description": "非单词边界", "common": true },
    { "group": "分组与环视", "pattern": "(abc)", "description": "捕获组", "common": true },
    { "group": "分组与环视", "pattern": "(?:abc)", "description": "非捕获组", "common": true },
    { "group": "分组与环视", "pattern": "(?<name>abc)", "description": "命名捕获组", "common": true },
    { "group": "分组与环视", "pattern": "(?=abc)", "description": "正向前瞻", "common": true },
    { "group": "分组与环视", "pattern": "(?!abc)", "description": "负向前瞻", "common": true },
    { "group": "分组与环视", "pattern": "(?<=abc)", "description": "正向后顾", "common": true },
    { "group": "分组与环视", "pattern": "(?<!abc)", "description": "负向后顾", "common": true },
    { "group": "分组与环视", "pattern": "a|b", "description": "或（分支选择）", "common": true },
    { "group": "分组与环视", "pattern": "\\1", "description": "反向引用第 1 组", "common": true }
  ],
  "user_agent": [
    {
      "group": "PC端User-Agent",
      "name": "IE 9.0",
      "value": "Mozilla/5.0 (compatible; MSIE 9.0; Windows NT 6.1; Trident/5.0;"
    },
    {
      "group": "PC端User-Agent",
      "name": "IE 8.0",
      "value": "Mozilla/4.0 (compatible; MSIE 8.0; Windows NT 6.0; Trident/4.0)"
    },
    {
      "group": "PC端User-Agent",
      "name": "IE 7.0",
      "value": "Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 6.0)"
    },
    {
      "group": "PC端User-Agent",
      "name": "IE 6.0",
      "value": "Mozilla/4.0 (compatible; MSIE 6.0; Windows NT 5.1)"
    },
    {
      "group": "PC端User-Agent",
      "name": "Firefox 4.0.1–MAC",
      "value": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.6; rv,2.0.1) Gecko/20100101 Firefox/4.0.1",
      "common": true
    },
    {
      "group": "PC端User-Agent",
      "name": "Firefox 4.0.1–Windows",
      "value": "Mozilla/5.0 (Windows NT 6.1; rv,2.0.1) Gecko/20100101 Firefox/4.0.1",
      "common": true
    },
    {
      "group": "PC端User-Agent",
      "name": "Opera 11.11–MAC",
      "value": "Opera/9.80 (Macintosh; Intel Mac OS X 10.6.8; U; en) Presto/2.8.131 Version/11.11"
    },
    {
      "group": "PC端User-Agent",
      "name": "Opera 11.11–Windows",
      "value": "Opera/9.80 (Windows NT 6.1; U; en) Presto/2.8.131 Version/11.11"
    },
    {
      "group": "PC端User-Agent",
      "name": "Chrome 17.0–MAC",
      "value": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_7_0) AppleWebKit/535.11 (KHTML, like Gecko) Chrome/17.0.963.56 Safari/535.11",
      "common": true
    },
    {
      "group": "PC端User-Agent",
      "name": "safari 5.1–MAC",
      "value": "Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; en-us) AppleWebKit/534.50 (KHTML, like Gecko) Version/5.1 Safari/534.50",
      "common": true
    },
    {
      "group": "PC端User-Agent",
      "name": "safari 5.1–Windows",
      "value": "Mozilla/5.0 (Windows; U; Windows NT 6.1; en-us) AppleWebKit/534.50 (KHTML, like Gecko) Version/5.1 Safari/534.50",
      "common": true
    },
    {
      "group": "PC端User-Agent",
      "name": "傲游（Maxthon）",
      "value": "Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 5.1; Maxthon 2.0)"
    },
    {
      "group": "PC端User-Agent",
      "name": "腾讯TT",
      "value": "Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 5.1; TencentTraveler 4.0)"
    },
    {
      "group": "PC端User-Agent",
      "name": "世界之窗（The World）2.x",
      "value": "Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 5.1)"
    },
    {
      "group": "PC端User-Agent",
      "name": "世界之窗（The World）3.x",
      "value": "Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 5.1; The World)"
    },
    {
      "group": "PC端User-Agent",
      "name": "搜狗浏览器1.x",
      "value": "Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 5.1; Trident/4.0; SE 2.X MetaSr 1.0; SE 2.X MetaSr 1.0; .NET CLR 2.0.50727; SE 2.X MetaSr 1.0)"
    },
    {
      "group": "PC端User-Agent",
      "name": "360浏览器",
      "value": "Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 5.1; 360SE)"
    },
    {
      "group": "PC端User-Agent",
      "name": "Avant",
      "value": "Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 5.1; Avant Browser)"
    },
    {
      "group": "PC端User-Agent",
      "name": "Green Browser",
      "value": "Mozilla/4.0 (compatible; MSIE 7.0; Windows NT 5.1)"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "safari iOS 4.33–iPhone",
      "value": "Mozilla/5.0 (iPhone; U; CPU iPhone OS 4_3_3 like Mac OS X; en-us) AppleWebKit/533.17.9 (KHTML, like Gecko) Version/5.0.2 Mobile/8J2 Safari/6533.18.5",
      "common": true
    },
    {
      "group": "移动设备端User-Agent",
      "name": "safari iOS 4.33–iPod Touch",
      "value": "Mozilla/5.0 (iPod; U; CPU iPhone OS 4_3_3 like Mac OS X; en-us) AppleWebKit/533.17.9 (KHTML, like Gecko) Version/5.0.2 Mobile/8J2 Safari/6533.18.5",
      "common": true
    },
    {
      "group": "移动设备端User-Agent",
      "name": "safari iOS 4.33–iPad",
      "value": "Mozilla/5.0 (iPad; U; CPU OS 4_3_3 like Mac OS X; en-us) AppleWebKit/533.17.9 (KHTML, like Gecko) Version/5.0.2 Mobile/8J2 Safari/6533.18.5",
      "common": true
    },
    {
      "group": "移动设备端User-Agent",
      "name": "Android N1",
      "value": "Mozilla/5.0 (Linux; U; Android 2.3.7; en-us; Nexus One Build/FRF91) AppleWebKit/533.1 (KHTML, like Gecko) Version/4.0 Mobile Safari/533.1"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "Android QQ浏览器For android",
      "value": "MQQBrowser/26 Mozilla/5.0 (Linux; U; Android 2.3.7; zh-cn; MB200 Build/GRJ22; CyanogenMod-7) AppleWebKit/533.1 (KHTML, like Gecko) Version/4.0 Mobile Safari/533.1"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "Android Opera Mobile",
      "value": "Opera/9.80 (Android 2.3.4; Linux; Opera Mobi/build-1107180945; U; en-GB) Presto/2.8.149 Version/11.10"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "Android Pad Moto Xoom",
      "value": "Mozilla/5.0 (Linux; U; Android 3.0; en-us; Xoom Build/HRI39) AppleWebKit/534.13 (KHTML, like Gecko) Version/4.0 Safari/534.13"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "BlackBerry",
      "value": "Mozilla/5.0 (BlackBerry; U; BlackBerry 9800; en) AppleWebKit/534.1+ (KHTML, like Gecko) Version/6.0.0.337 Mobile Safari/534.1+"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "WebOS HP Touchpad",
      "value": "Mozilla/5.0 (hp-tablet; Linux; hpwOS/3.0.0; U; en-US) AppleWebKit/534.6 (KHTML, like Gecko) wOSBrowser/233.70 Safari/534.6 TouchPad/1.0"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "Nokia N97",
      "value": "Mozilla/5.0 (SymbianOS/9.4; Series60/5.0 NokiaN97-1/20.0.019; Profile/MIDP-2.1 Configuration/CLDC-1.1) AppleWebKit/525 (KHTML, like Gecko) BrowserNG/7.1.18124"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "Windows Phone Mango",
      "value": "Mozilla/5.0 (compatible; MSIE 9.0; Windows Phone OS 7.5; Trident/5.0; IEMobile/9.0; HTC; Titan)"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "UC无",
      "value": "UCWEB7.0.2.37/28/999"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "UC标准",
      "value": "NOKIA5700/ UCWEB7.0.2.37/28/999"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "UCOpenwave",
      "value": "Openwave/ UCWEB7.0.2.37/28/999"
    },
    {
      "group": "移动设备端User-Agent",
      "name": "UC Opera",
      "value": "Mozilla/4.0 (compatible; MSIE 6.0; ) Opera/UCWEB7.0.2.37/28/999"
    }
  ],
  "content_type": [
    {
      "extension": ".json",
      "mime_type": "application/json",
      "common": true
    },
    {
      "extension": ".map",
      "mime_type": "application/json"
    },
    {
      "extension": ".mjs",
      "mime_type": "text/javascript",
      "common": true
    },
    {
      "extension": ".webp",
      "mime_type": "image/webp",
      "common": true
    },
    {
      "extension": ".avif",
      "mime_type": "image/avif"
    },
    {
      "extension": ".woff",
      "mime_type": "font/woff",
      "common": true
    },
    {
      "extension": ".woff2",
      "mime_type": "font/woff2",
      "common": true
    },
    {
      "extension": ".wasm",
      "mime_type": "application/wasm"
    },
    {
      "extension": ".yaml",
      "mime_type": "application/yaml",
      "common": true
    },
    {
      "extension": ".yml",
      "mime_type": "application/yaml",
      "common": true
    },
    {
      "extension": ".webmanifest",
      "mime_type": "application/manifest+json"
    },
    {
      "extension": ".*（二进制流，不知道下载文件类型）",
      "mime_type": "application/octet-stream",
      "common": true
    },
    {
      "extension": ".tif",
      "mime_type": "image/tiff"
    },
    {
      "extension": ".001",
      "mime_type": "application/x-001"
    },
    {
      "extension": ".301",
      "mime_type": "application/x-301"
    },
    {
      "extension": ".323",
      "mime_type": "text/h323"
    },
    {
      "extension": ".906",
      "mime_type": "application/x-906"
    },
    {
      "extension": ".907",
      "mime_type": "drawing/907"
    },
    {
      "extension": ".a11",
      "mime_type": "application/x-a11"
    },
    {
      "extension": ".acp",
      "mime_type": "audio/x-mei-aac"
    },
    {
      "extension": ".ai",
      "mime_type": "application/postscript"
    },
    {
      "extension": ".aif",
      "mime_type": "audio/aiff"
    },
    {
      "extension": ".aifc",
      "mime_type": "audio/aiff"
    },
    {
      "extension": ".aiff",
      "mime_type": "audio/aiff"
    },
    {
      "extension": ".anv",
      "mime_type": "application/x-anv"
    },
    {
      "extension": ".asa",
      "mime_type": "text/asa"
    },
    {
      "extension": ".asf",
      "mime_type": "video/x-ms-asf"
    },
    {
      "extension": ".asp",
      "mime_type": "text/asp"
    },
    {
      "extension": ".asx",
      "mime_type": "video/x-ms-asf"
    },
    {
      "extension": ".au",
      "mime_type": "audio/basic"
    },
    {
      "extension": ".avi",
      "mime_type": "video/avi"
    },
    {
      "extension": ".awf",
      "mime_type": "application/vnd.adobe.workflow"
    },
    {
      "extension": ".biz",
      "mime_type": "text/xml"
    },
    {
      "extension": ".bmp",
      "mime_type": "application/x-bmp"
    },
    {
      "extension": ".bot",
      "mime_type": "application/x-bot"
    },
    {
      "extension": ".c4t",
      "mime_type": "application/x-c4t"
    },
    {
      "extension": ".c90",
      "mime_type": "application/x-c90"
    },
    {
      "extension": ".cal",
      "mime_type": "application/x-cals"
    },
    {
      "extension": ".cat",
      "mime_type": "application/vnd.ms-pki.seccat"
    },
    {
      "extension": ".cdf",
      "mime_type": "application/x-netcdf"
    },
    {
      "extension": ".cdr",
      "mime_type": "application/x-cdr"
    },
    {
      "extension": ".cel",
      "mime_type": "application/x-cel"
    },
    {
      "extension": ".cer",
      "mime_type": "application/x-x509-ca-cert"
    },
    {
      "extension": ".cg4",
      "mime_type": "application/x-g4"
    },
    {
      "extension": ".cgm",
      "mime_type": "application/x-cgm"
    },
    {
      "extension": ".cit",
      "mime_type": "application/x-cit"
    },
    {
      "extension": ".class",
      "mime_type": "java/*"
    },
    {
      "extension": ".cml",
      "mime_type": "text/xml"
    },
    {
      "extension": ".cmp",
      "mime_type": "application/x-cmp"
    },
    {
      "extension": ".cmx",
      "mime_type": "application/x-cmx"
    },
    {
      "extension": ".cot",
      "mime_type": "application/x-cot"
    },
    {
      "extension": ".crl",
      "mime_type": "application/pkix-crl"
    },
    {
      "extension": ".crt",
      "mime_type": "application/x-x509-ca-cert"
    },
    {
      "extension": ".csi",
      "mime_type": "application/x-csi"
    },
    {
      "extension": ".css",
      "mime_type": "text/css",
      "common": true
    },
    {
      "extension": ".cut",
      "mime_type": "application/x-cut"
    },
    {
      "extension": ".dbf",
      "mime_type": "application/x-dbf"
    },
    {
      "extension": ".dbm",
      "mime_type": "application/x-dbm"
    },
    {
      "extension": ".dbx",
      "mime_type": "application/x-dbx"
    },
    {
      "extension": ".dcd",
      "mime_type": "text/xml"
    },
    {
      "extension": ".dcx",
      "mime_type": "application/x-dcx"
    },
    {
      "extension": ".der",
      "mime_type": "application/x-x509-ca-cert"
    },
    {
      "extension": ".dgn",
      "mime_type": "application/x-dgn"
    },
    {
      "extension": ".dib",
      "mime_type": "application/x-dib"
    },
    {
      "extension": ".dll",
      "mime_type": "application/x-msdownload"
    },
    {
      "extension": ".doc",
      "mime_type": "application/msword"
    },
    {
      "extension": ".dot",
      "mime_type": "application/msword"
    },
    {
      "extension": ".drw",
      "mime_type": "application/x-drw"
    },
    {
      "extension": ".dtd",
      "mime_type": "text/xml"
    },
    {
      "extension": ".dwf",
      "mime_type": "Model/vnd.dwf"
    },
    {
      "extension": ".dwf",
      "mime_type": "application/x-dwf"
    },
    {
      "extension": ".dwg",
      "mime_type": "application/x-dwg"
    },
    {
      "extension": ".dxb",
      "mime_type": "application/x-dxb"
    },
    {
      "extension": ".dxf",
      "mime_type": "application/x-dxf"
    },
    {
      "extension": ".edn",
      "mime_type": "application/vnd.adobe.edn"
    },
    {
      "extension": ".emf",
      "mime_type": "application/x-emf"
    },
    {
      "extension": ".eml",
      "mime_type": "message/rfc822"
    },
    {
      "extension": ".ent",
      "mime_type": "text/xml"
    },
    {
      "extension": ".epi",
      "mime_type": "application/x-epi"
    },
    {
      "extension": ".eps",
      "mime_type": "application/x-ps"
    },
    {
      "extension": ".eps",
      "mime_type": "application/postscript"
    },
    {
      "extension": ".etd",
      "mime_type": "application/x-ebx"
    },
    {
      "extension": ".exe",
      "mime_type": "application/x-msdownload"
    },
    {
      "extension": ".fax",
      "mime_type": "image/fax"
    },
    {
      "extension": ".fdf",
      "mime_type": "application/vnd.fdf"
    },
    {
      "extension": ".fif",
      "mime_type": "application/fractals"
    },
    {
      "extension": ".fo",
      "mime_type": "text/xml"
    },
    {
      "extension": ".frm",
      "mime_type": "application/x-frm"
    },
    {
      "extension": ".g4",
      "mime_type": "application/x-g4"
    },
    {
      "extension": ".gbr",
      "mime_type": "application/x-gbr"
    },
    {
      "extension": ".",
      "mime_type": "application/x-"
    },
    {
      "extension": ".gif",
      "mime_type": "image/gif",
      "common": true
    },
    {
      "extension": ".gl2",
      "mime_type": "application/x-gl2"
    },
    {
      "extension": ".gp4",
      "mime_type": "application/x-gp4"
    },
    {
      "extension": ".hgl",
      "mime_type": "application/x-hgl"
    },
    {
      "extension": ".hmr",
      "mime_type": "application/x-hmr"
    },
    {
      "extension": ".hpg",
      "mime_type": "application/x-hpgl"
    },
    {
      "extension": ".hpl",
      "mime_type": "application/x-hpl"
    },
    {
      "extension": ".hqx",
      "mime_type": "application/mac-binhex40"
    },
    {
      "extension": ".hrf",
      "mime_type": "application/x-hrf"
    },
    {
      "extension": ".hta",
      "mime_type": "application/hta"
    },
    {
      "extension": ".htc",
      "mime_type": "text/x-component"
    },
    {
      "extension": ".htm",
      "mime_type": "text/html",
      "common": true
    },
    {
      "extension": ".html",
      "mime_type": "text/html",
      "common": true
    },
    {
      "extension": ".htt",
      "mime_type": "text/webviewhtml"
    },
    {
      "extension": ".htx",
      "mime_type": "text/html"
    },
    {
      "extension": ".icb",
      "mime_type": "application/x-icb"
    },
    {
      "extension": ".ico",
      "mime_type": "image/x-icon"
    },
    {
      "extension": ".ico",
      "mime_type": "application/x-ico"
    },
    {
      "extension": ".iff",
      "mime_type": "application/x-iff"
    },
    {
      "extension": ".ig4",
      "mime_type": "application/x-g4"
    },
    {
      "extension": ".igs",
      "mime_type": "application/x-igs"
    },
    {
      "extension": ".iii",
      "mime_type": "application/x-iphone"
    },
    {
      "extension": ".img",
      "mime_type": "application/x-img"
    },
    {
      "extension": ".ins",
      "mime_type": "application/x-internet-signup"
    },
    {
      "extension": ".isp",
      "mime_type": "application/x-internet-signup"
    },
    {
      "extension": ".IVF",
      "mime_type": "video/x-ivf"
    },
    {
      "extension": ".java",
      "mime_type": "java/*"
    },
    {
      "extension": ".jfif",
      "mime_type": "image/jpeg"
    },
    {
      "extension": ".jpe",
      "mime_type": "image/jpeg"
    },
    {
      "extension": ".jpe",
      "mime_type": "application/x-jpe"
    },
    {
      "extension": ".jpeg",
      "mime_type": "image/jpeg",
      "common": true
    },
    {
      "extension": ".jpg",
      "mime_type": "image/jpeg",
      "common": true
    },
    {
      "extension": ".jpg",
      "mime_type": "application/x-jpg",
      "common": true
    },
    {
      "extension": ".js",
      "mime_type": "text/javascript",
      "common": true
    },
    {
      "extension": ".jsp",
      "mime_type": "text/html"
    },
    {
      "extension": ".la1",
      "mime_type": "audio/x-liquid-file"
    },
    {
      "extension": ".lar",
      "mime_type": "application/x-laplayer-reg"
    },
    {
      "extension": ".latex",
      "mime_type": "application/x-latex"
    },
    {
      "extension": ".lavs",
      "mime_type": "audio/x-liquid-secure"
    },
    {
      "extension": ".lbm",
      "mime_type": "application/x-lbm"
    },
    {
      "extension": ".lmsff",
      "mime_type": "audio/x-la-lms"
    },
    {
      "extension": ".ls",
      "mime_type": "application/x-javascript"
    },
    {
      "extension": ".ltr",
      "mime_type": "application/x-ltr"
    },
    {
      "extension": ".m1v",
      "mime_type": "video/x-mpeg"
    },
    {
      "extension": ".m2v",
      "mime_type": "video/x-mpeg"
    },
    {
      "extension": ".m3u",
      "mime_type": "audio/mpegurl"
    },
    {
      "extension": ".m4e",
      "mime_type": "video/mpeg4"
    },
    {
      "extension": ".mac",
      "mime_type": "application/x-mac"
    },
    {
      "extension": ".man",
      "mime_type": "application/x-troff-man"
    },
    {
      "extension": ".math",
      "mime_type": "text/xml"
    },
    {
      "extension": ".mdb",
      "mime_type": "application/msaccess"
    },
    {
      "extension": ".mdb",
      "mime_type": "application/x-mdb"
    },
    {
      "extension": ".mfp",
      "mime_type": "application/x-shockwave-flash"
    },
    {
      "extension": ".mht",
      "mime_type": "message/rfc822"
    },
    {
      "extension": ".mhtml",
      "mime_type": "message/rfc822"
    },
    {
      "extension": ".mi",
      "mime_type": "application/x-mi"
    },
    {
      "extension": ".mid",
      "mime_type": "audio/mid"
    },
    {
      "extension": ".midi",
      "mime_type": "audio/mid"
    },
    {
      "extension": ".mil",
      "mime_type": "application/x-mil"
    },
    {
      "extension": ".mml",
      "mime_type": "text/xml"
    },
    {
      "extension": ".mnd",
      "mime_type": "audio/x-musicnet-download"
    },
    {
      "extension": ".mns",
      "mime_type": "audio/x-musicnet-stream"
    },
    {
      "extension": ".mocha",
      "mime_type": "application/x-javascript"
    },
    {
      "extension": ".movie",
      "mime_type": "video/x-sgi-movie"
    },
    {
      "extension": ".mp1",
      "mime_type": "audio/mp1"
    },
    {
      "extension": ".mp2",
      "mime_type": "audio/mp2"
    },
    {
      "extension": ".mp2v",
      "mime_type": "video/mpeg"
    },
    {
      "extension": ".mp3",
      "mime_type": "audio/mp3",
      "common": true
    },
    {
      "extension": ".mp4",
      "mime_type": "video/mpeg4",
      "common": true
    },
    {
      "extension": ".mpa",
      "mime_type": "video/x-mpg"
    },
    {
      "extension": ".mpd",
      "mime_type": "application/vnd.ms-project"
    },
    {
      "extension": ".mpe",
      "mime_type": "video/x-mpeg"
    },
    {
      "extension": ".mpeg",
      "mime_type": "video/mpg"
    },
    {
      "extension": ".mpg",
      "mime_type": "video/mpg"
    },
    {
      "extension": ".mpga",
      "mime_type": "audio/rn-mpeg"
    },
    {
      "extension": ".mpp",
      "mime_type": "application/vnd.ms-project"
    },
    {
      "extension": ".mps",
      "mime_type": "video/x-mpeg"
    },
    {
      "extension": ".mpt",
      "mime_type": "application/vnd.ms-project"
    },
    {
      "extension": ".mpv",
      "mime_type": "video/mpg"
    },
    {
      "extension": ".mpv2",
      "mime_type": "video/mpeg"
    },
    {
      "extension": ".mpw",
      "mime_type": "application/vnd.ms-project"
    },
    {
      "extension": ".mpx",
      "mime_type": "application/vnd.ms-project"
    },
    {
      "extension": ".mtx",
      "mime_type": "text/xml"
    },
    {
      "extension": ".mxp",
      "mime_type": "application/x-mmxp"
    },
    {
      "extension": ".net",
      "mime_type": "image/pnetvue"
    },
    {
      "extension": ".nrf",
      "mime_type": "application/x-nrf"
    },
    {
      "extension": ".nws",
      "mime_type": "message/rfc822"
    },
    {
      "extension": ".odc",
      "mime_type": "text/x-ms-odc"
    },
    {
      "extension": ".out",
      "mime_type": "application/x-out"
    },
    {
      "extension": ".p10",
      "mime_type": "application/pkcs10"
    },
    {
      "extension": ".p12",
      "mime_type": "application/x-pkcs12"
    },
    {
      "extension": ".p7b",
      "mime_type": "application/x-pkcs7-certificates"
    },
    {
      "extension": ".p7c",
      "mime_type": "application/pkcs7-mime"
    },
    {
      "extension": ".p7m",
      "mime_type": "application/pkcs7-mime"
    },
    {
      "extension": ".p7r",
      "mime_type": "application/x-pkcs7-certreqresp"
    },
    {
      "extension": ".p7s",
      "mime_type": "application/pkcs7-signature"
    },
    {
      "extension": ".pc5",
      "mime_type": "application/x-pc5"
    },
    {
      "extension": ".pci",
      "mime_type": "application/x-pci"
    },
    {
      "extension": ".pcl",
      "mime_type": "application/x-pcl"
    },
    {
      "extension": ".pcx",
      "mime_type": "application/x-pcx"
    },
    {
      "extension": ".pdf",
      "mime_type": "application/pdf",
      "common": true
    },
    {
      "extension": ".pdf",
      "mime_type": "application/pdf",
      "common": true
    },
    {
      "extension": ".pdx",
      "mime_type": "application/vnd.adobe.pdx"
    },
    {
      "extension": ".pfx",
      "mime_type": "application/x-pkcs12"
    },
    {
      "extension": ".pgl",
      "mime_type": "application/x-pgl"
    },
    {
      "extension": ".pic",
      "mime_type": "application/x-pic"
    },
    {
      "extension": ".pko",
      "mime_type": "application/vnd.ms-pki.pko"
    },
    {
      "extension": ".pl",
      "mime_type": "application/x-perl"
    },
    {
      "extension": ".plg",
      "mime_type": "text/html"
    },
    {
      "extension": ".pls",
      "mime_type": "audio/scpls"
    },
    {
      "extension": ".plt",
      "mime_type": "application/x-plt"
    },
    {
      "extension": ".png",
      "mime_type": "image/png",
      "common": true
    },
    {
      "extension": ".png",
      "mime_type": "application/x-png",
      "common": true
    },
    {
      "extension": ".pot",
      "mime_type": "application/vnd.ms-powerpoint"
    },
    {
      "extension": ".ppa",
      "mime_type": "application/vnd.ms-powerpoint"
    },
    {
      "extension": ".ppm",
      "mime_type": "application/x-ppm"
    },
    {
      "extension": ".pps",
      "mime_type": "application/vnd.ms-powerpoint"
    },
    {
      "extension": ".ppt",
      "mime_type": "application/vnd.ms-powerpoint"
    },
    {
      "extension": ".ppt",
      "mime_type": "application/x-ppt"
    },
    {
      "extension": ".pr",
      "mime_type": "application/x-pr"
    },
    {
      "extension": ".prf",
      "mime_type": "application/pics-rules"
    },
    {
      "extension": ".prn",
      "mime_type": "application/x-prn"
    },
    {
      "extension": ".prt",
      "mime_type": "application/x-prt"
    },
    {
      "extension": ".ps",
      "mime_type": "application/x-ps"
    },
    {
      "extension": ".ps",
      "mime_type": "application/postscript"
    },
    {
      "extension": ".ptn",
      "mime_type": "application/x-ptn"
    },
    {
      "extension": ".pwz",
      "mime_type": "application/vnd.ms-powerpoint"
    },
    {
      "extension": ".r3t",
      "mime_type": "text/vnd.rn-realtext3d"
    },
    {
      "extension": ".ra",
      "mime_type": "audio/vnd.rn-realaudio"
    },
    {
      "extension": ".ram",
      "mime_type": "audio/x-pn-realaudio"
    },
    {
      "extension": ".ras",
      "mime_type": "application/x-ras"
    },
    {
      "extension": ".rat",
      "mime_type": "application/rat-file"
    },
    {
      "extension": ".rdf",
      "mime_type": "text/xml"
    },
    {
      "extension": ".rec",
      "mime_type": "application/vnd.rn-recording"
    },
    {
      "extension": ".red",
      "mime_type": "application/x-red"
    },
    {
      "extension": ".rgb",
      "mime_type": "application/x-rgb"
    },
    {
      "extension": ".rjs",
      "mime_type": "application/vnd.rn-realsystem-rjs"
    },
    {
      "extension": ".rjt",
      "mime_type": "application/vnd.rn-realsystem-rjt"
    },
    {
      "extension": ".rlc",
      "mime_type": "application/x-rlc"
    },
    {
      "extension": ".rle",
      "mime_type": "application/x-rle"
    },
    {
      "extension": ".rm",
      "mime_type": "application/vnd.rn-realmedia"
    },
    {
      "extension": ".rmf",
      "mime_type": "application/vnd.adobe.rmf"
    },
    {
      "extension": ".rmi",
      "mime_type": "audio/mid"
    },
    {
      "extension": ".rmj",
      "mime_type": "application/vnd.rn-realsystem-rmj"
    },
    {
      "extension": ".rmm",
      "mime_type": "audio/x-pn-realaudio"
    },
    {
      "extension": ".rmp",
      "mime_type": "application/vnd.rn-rn_music_package"
    },
    {
      "extension": ".rms",
      "mime_type": "application/vnd.rn-realmedia-secure"
    },
    {
      "extension": ".rmvb",
      "mime_type": "application/vnd.rn-realmedia-vbr"
    },
    {
      "extension": ".rmx",
      "mime_type": "application/vnd.rn-realsystem-rmx"
    },
    {
      "extension": ".rnx",
      "mime_type": "application/vnd.rn-realplayer"
    },
    {
      "extension": ".rp",
      "mime_type": "image/vnd.rn-realpix"
    },
    {
      "extension": ".rpm",
      "mime_type": "audio/x-pn-realaudio-plugin"
    },
    {
      "extension": ".rsml",
      "mime_type": "application/vnd.rn-rsml"
    },
    {
      "extension": ".rt",
      "mime_type": "text/vnd.rn-realtext"
    },
    {
      "extension": ".rtf",
      "mime_type": "application/msword"
    },
    {
      "extension": ".rtf",
      "mime_type": "application/x-rtf"
    },
    {
      "extension": ".rv",
      "mime_type": "video/vnd.rn-realvideo"
    },
    {
      "extension": ".sam",
      "mime_type": "application/x-sam"
    },
    {
      "extension": ".sat",
      "mime_type": "application/x-sat"
    },
    {
      "extension": ".sdp",
      "mime_type": "application/sdp"
    },
    {
      "extension": ".sdw",
      "mime_type": "application/x-sdw"
    },
    {
      "extension": ".sit",
      "mime_type": "application/x-stuffit"
    },
    {
      "extension": ".slb",
      "mime_type": "application/x-slb"
    },
    {
      "extension": ".sld",
      "mime_type": "application/x-sld"
    },
    {
      "extension": ".slk",
      "mime_type": "drawing/x-slk"
    },
    {
      "extension": ".smi",
      "mime_type": "application/smil"
    },
    {
      "extension": ".smil",
      "mime_type": "application/smil"
    },
    {
      "extension": ".smk",
      "mime_type": "application/x-smk"
    },
    {
      "extension": ".snd",
      "mime_type": "audio/basic"
    },
    {
      "extension": ".sol",
      "mime_type": "text/plain"
    },
    {
      "extension": ".sor",
      "mime_type": "text/plain"
    },
    {
      "extension": ".spc",
      "mime_type": "application/x-pkcs7-certificates"
    },
    {
      "extension": ".spl",
      "mime_type": "application/futuresplash"
    },
    {
      "extension": ".spp",
      "mime_type": "text/xml"
    },
    {
      "extension": ".ssm",
      "mime_type": "application/streamingmedia"
    },
    {
      "extension": ".sst",
      "mime_type": "application/vnd.ms-pki.certstore"
    },
    {
      "extension": ".stl",
      "mime_type": "application/vnd.ms-pki.stl"
    },
    {
      "extension": ".stm",
      "mime_type": "text/html"
    },
    {
      "extension": ".sty",
      "mime_type": "application/x-sty"
    },
    {
      "extension": ".svg",
      "mime_type": "text/xml",
      "common": true
    },
    {
      "extension": ".swf",
      "mime_type": "application/x-shockwave-flash"
    },
    {
      "extension": ".tdf",
      "mime_type": "application/x-tdf"
    },
    {
      "extension": ".tg4",
      "mime_type": "application/x-tg4"
    },
    {
      "extension": ".tga",
      "mime_type": "application/x-tga"
    },
    {
      "extension": ".tif",
      "mime_type": "image/tiff"
    },
    {
      "extension": ".tif",
      "mime_type": "application/x-tif"
    },
    {
      "extension": ".tiff",
      "mime_type": "image/tiff"
    },
    {
      "extension": ".tld",
      "mime_type": "text/xml"
    },
    {
      "extension": ".top",
      "mime_type": "drawing/x-top"
    },
    {
      "extension": ".torrent",
      "mime_type": "application/x-bittorrent"
    },
    {
      "extension": ".tsd",
      "mime_type": "text/xml"
    },
    {
      "extension": ".txt",
      "mime_type": "text/plain",
      "common": true
    },
    {
      "extension": ".uin",
      "mime_type": "application/x-icq"
    },
    {
      "extension": ".uls",
      "mime_type": "text/iuls"
    },
    {
      "extension": ".vcf",
      "mime_type": "text/x-vcard"
    },
    {
      "extension": ".vda",
      "mime_type": "application/x-vda"
    },
    {
      "extension": ".vdx",
      "mime_type": "application/vnd.visio"
    },
    {
      "extension": ".vml",
      "mime_type": "text/xml"
    },
    {
      "extension": ".vpg",
      "mime_type": "application/x-vpeg005"
    },
    {
      "extension": ".vsd",
      "mime_type": "application/vnd.visio"
    },
    {
      "extension": ".vsd",
      "mime_type": "application/x-vsd"
    },
    {
      "extension": ".vss",
      "mime_type": "application/vnd.visio"
    },
    {
      "extension": ".vst",
      "mime_type": "application/vnd.visio"
    },
    {
      "extension": ".vst",
      "mime_type": "application/x-vst"
    },
    {
      "extension": ".vsw",
      "mime_type": "application/vnd.visio"
    },
    {
      "extension": ".vsx",
      "mime_type": "application/vnd.visio"
    },
    {
      "extension": ".vtx",
      "mime_type": "application/vnd.visio"
    },
    {
      "extension": ".vxml",
      "mime_type": "text/xml"
    },
    {
      "extension": ".wav",
      "mime_type": "audio/wav"
    },
    {
      "extension": ".wax",
      "mime_type": "audio/x-ms-wax"
    },
    {
      "extension": ".wb1",
      "mime_type": "application/x-wb1"
    },
    {
      "extension": ".wb2",
      "mime_type": "application/x-wb2"
    },
    {
      "extension": ".wb3",
      "mime_type": "application/x-wb3"
    },
    {
      "extension": ".wbmp",
      "mime_type": "image/vnd.wap.wbmp"
    },
    {
      "extension": ".wiz",
      "mime_type": "application/msword"
    },
    {
      "extension": ".wk3",
      "mime_type": "application/x-wk3"
    },
    {
      "extension": ".wk4",
      "mime_type": "application/x-wk4"
    },
    {
      "extension": ".wkq",
      "mime_type": "application/x-wkq"
    },
    {
      "extension": ".wks",
      "mime_type": "application/x-wks"
    },
    {
      "extension": ".wm",
      "mime_type": "video/x-ms-wm"
    },
    {
      "extension": ".wma",
      "mime_type": "audio/x-ms-wma"
    },
    {
      "extension": ".wmd",
      "mime_type": "application/x-ms-wmd"
    },
    {
      "extension": ".wmf",
      "mime_type": "application/x-wmf"
    },
    {
      "extension": ".wml",
      "mime_type": "text/vnd.wap.wml"
    },
    {
      "extension": ".wmv",
      "mime_type": "video/x-ms-wmv"
    },
    {
      "extension": ".wmx",
      "mime_type": "video/x-ms-wmx"
    },
    {
      "extension": ".wmz",
      "mime_type": "application/x-ms-wmz"
    },
    {
      "extension": ".wp6",
      "mime_type": "application/x-wp6"
    },
    {
      "extension": ".wpd",
      "mime_type": "application/x-wpd"
    },
    {
      "extension": ".wpg",
      "mime_type": "application/x-wpg"
    },
    {
      "extension": ".wpl",
      "mime_type": "application/vnd.ms-wpl"
    },
    {
      "extension": ".wq1",
      "mime_type": "application/x-wq1"
    },
    {
      "extension": ".wr1",
      "mime_type": "application/x-wr1"
    },
    {
      "extension": ".wri",
      "mime_type": "application/x-wri"
    },
    {
      "extension": ".wrk",
      "mime_type": "application/x-wrk"
    },
    {
      "extension": ".ws",
      "mime_type": "application/x-ws"
    },
    {
      "extension": ".ws2",
      "mime_type": "application/x-ws"
    },
    {
      "extension": ".wsc",
      "mime_type": "text/scriptlet"
    },
    {
      "extension": ".wsdl",
      "mime_type": "text/xml"
    },
    {
      "extension": ".wvx",
      "mime_type": "video/x-ms-wvx"
    },
    {
      "extension": ".xdp",
      "mime_type": "application/vnd.adobe.xdp"
    },
    {
      "extension": ".xdr",
      "mime_type": "text/xml"
    },
    {
      "extension": ".xfd",
      "mime_type": "application/vnd.adobe.xfd"
    },
    {
      "extension": ".xfdf",
      "mime_type": "application/vnd.adobe.xfdf"
    },
    {
      "extension": ".xhtml",
      "mime_type": "text/html"
    },
    {
      "extension": ".xls",
      "mime_type": "application/vnd.ms-excel"
    },
    {
      "extension": ".xls",
      "mime_type": "application/x-xls"
    },
    {
      "extension": ".xlw",
      "mime_type": "application/x-xlw"
    },
    {
      "extension": ".xml",
      "mime_type": "text/xml",
      "common": true
    },
    {
      "extension": ".xpl",
      "mime_type": "audio/scpls"
    },
    {
      "extension": ".xq",
      "mime_type": "text/xml"
    },
    {
      "extension": ".xql",
      "mime_type": "text/xml"
    },
    {
      "extension": ".xquery",
      "mime_type": "text/xml"
    },
    {
      "extension": ".xsd",
      "mime_type": "text/xml"
    },
    {
      "extension": ".xsl",
      "mime_type": "text/xml"
    },
    {
      "extension": ".xslt",
      "mime_type": "text/xml"
    },
    {
      "extension": ".xwd",
      "mime_type": "application/x-xwd"
    },
    {
      "extension": ".x_b",
      "mime_type": "application/x-x_b"
    },
    {
      "extension": ".sis",
      "mime_type": "application/vnd.symbian.install"
    },
    {
      "extension": ".sisx",
      "mime_type": "application/vnd.symbian.install"
    },
    {
      "extension": ".x_t",
      "mime_type": "application/x-x_t"
    },
    {
      "extension": ".ipa",
      "mime_type": "application/vnd.iphone"
    },
    {
      "extension": ".apk",
      "mime_type": "application/vnd.android.package-archive"
    },
    {
      "extension": ".xap",
      "mime_type": "application/x-silverlight-app"
    }
  ],
  "request_method": [
    {
      "method": "GET",
      "description": "请求指定的页面信息，并返回实体主体。",
      "common": true
    },
    {
      "method": "HEAD",
      "description": "类似于get请求，只不过返回的响应中没有具体的内容，用于获取报头",
      "common": true
    },
    {
      "method": "POST",
      "description": "向指定资源提交数据进行处理请求（例如提交表单或者上传文件）。数据被包含在请求体中。POST请求可能会导致新的资源的建立和/或已有资源的修改。",
      "common": true
    },
    {
      "method": "PUT",
      "description": "从客户端向服务器传送的数据取代指定的文档的内容。",
      "common": true
    },
    {
      "method": "DELETE",
      "description": "请求服务器删除指定的页面。",
      "common": true
    },
    {
      "method": "CONNECT",
      "description": "HTTP/1.1协议中预留给能够将连接改为管道方式的代理服务器。"
    },
    {
      "method": "OPTIONS",
      "description": "允许客户端查看服务器的性能。",
      "common": true
    },
    {
      "method": "TRACE",
      "description": "回显服务器收到的请求，主要用于测试或诊断。"
    },
    {
      "method": "PATCH",
      "description": "实体中包含一个表，表中说明与该URI所表示的原内容的区别。",
      "common": true
    },
    {
      "method": "MOVE",
      "description": "请求服务器将指定的页面移至另一个网络地址。"
    },
    {
      "method": "COPY",
      "description": "请求服务器将指定的页面拷贝至另一个网络地址。"
    },
    {
      "method": "LINK",
      "description": "请求服务器建立链接关系。"
    },
    {
      "method": "UNLINK",
      "description": "断开链接关系。"
    },
    {
      "method": "WRAPPED",
      "description": "允许客户端发送经过封装的请求。"
    },
    {
      "method": "Extension-method",
      "description": "在不改动协议的前提下，可增加另外的方法。"
    }
  ],
  "http_header": [
    {
      "direction": "请求头",
      "header": "Accept",
      "description": "指定客户端能够接收的内容类型",
      "example": "Accept: text/plain, text/html",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Accept-Charset",
      "description": "浏览器可以接受的字符编码集。",
      "example": "Accept-Charset: iso-8859-5"
    },
    {
      "direction": "请求头",
      "header": "Accept-Encoding",
      "description": "指定浏览器可以支持的web服务器返回内容压缩编码类型。",
      "example": "Accept-Encoding: compress, gzip",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Accept-Language",
      "description": "浏览器可接受的语言",
      "example": "Accept-Language: en,zh",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Accept-Ranges",
      "description": "可以请求网页实体的一个或者多个子范围字段",
      "example": "Accept-Ranges: bytes"
    },
    {
      "direction": "请求头",
      "header": "Authorization",
      "description": "HTTP授权的授权证书",
      "example": "Authorization: 授权证书",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Cache-Control",
      "description": "指定请求和响应遵循的缓存机制",
      "example": "Cache-Control: no-cache",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Connection",
      "description": "表示是否需要持久连接。（HTTP 1.1默认进行持久连接）",
      "example": "Connection: close",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Cookie",
      "description": "HTTP请求发送时，会把保存在该请求域名下的所有cookie值一起发送给web服务器。",
      "example": "Cookie: $Version=1; Skin=new;",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Content-Length",
      "description": "请求的内容长度",
      "example": "Content-Length: 348",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Content-Type",
      "description": "请求的与实体对应的MIME信息",
      "example": "Content-Type: application/x-www-form-urlencoded",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Date",
      "description": "请求发送的日期和时间",
      "example": "Date: Tue, 15 Nov 2010 08:12:31 GMT",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Expect",
      "description": "请求的特定的服务器行为",
      "example": "Expect: 100-continue"
    },
    {
      "direction": "请求头",
      "header": "From",
      "description": "发出请求的用户的Email",
      "example": "From: user@jsons.cn"
    },
    {
      "direction": "请求头",
      "header": "Host",
      "description": "指定请求的服务器的域名和端口号",
      "example": "Host: www.jsons.cn",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "If-Match",
      "description": "只有请求内容与实体相匹配才有效",
      "example": "If-Match: “特定值”"
    },
    {
      "direction": "请求头",
      "header": "If-Modified-Since",
      "description": "如果请求的部分在指定时间之后被修改则请求成功，未被修改则返回304代码",
      "example": "If-Modified-Since: Sat, 29 Oct 2010 19:43:31 GMT"
    },
    {
      "direction": "请求头",
      "header": "If-None-Match",
      "description": "如果内容未改变返回304代码，参数为服务器先前发送的Etag，与服务器回应的Etag比较判断是否改变",
      "example": "If-None-Match: “特定值”"
    },
    {
      "direction": "请求头",
      "header": "If-Range",
      "description": "如果实体未改变，服务器发送客户端丢失的部分，否则发送整个实体。参数也为Etag",
      "example": "If-Range: “特定值”"
    },
    {
      "direction": "请求头",
      "header": "If-Unmodified-Since",
      "description": "只在实体在指定时间之后未被修改才请求成功",
      "example": "If-Unmodified-Since: Sat, 29 Oct 2010 19:43:31 GMT"
    },
    {
      "direction": "请求头",
      "header": "Max-Forwards",
      "description": "限制信息通过代理和网关传送的时间",
      "example": "Max-Forwards: 10"
    },
    {
      "direction": "请求头",
      "header": "Pragma",
      "description": "用来包含实现特定的指令",
      "example": "Pragma: no-cache"
    },
    {
      "direction": "请求头",
      "header": "Proxy-Authorization",
      "description": "连接到代理的授权证书",
      "example": "Proxy-Authorization: 链接到代理的授权证书"
    },
    {
      "direction": "请求头",
      "header": "Range",
      "description": "只请求实体的一部分，指定范围",
      "example": "Range: bytes=500-999"
    },
    {
      "direction": "请求头",
      "header": "Referer",
      "description": "先前网页的地址，当前请求网页紧随其后,即来路",
      "example": "Referer: http://www.jsons.cn",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "TE",
      "description": "客户端愿意接受的传输编码，并通知服务器接受接受尾加头信息",
      "example": "TE: trailers,deflate;q=0.5"
    },
    {
      "direction": "请求头",
      "header": "Upgrade",
      "description": "向服务器指定某种传输协议以便服务器进行转换（如果支持）",
      "example": "Upgrade: HTTP/2.0, SHTTP/1.3, IRC/6.9, RTA/x11"
    },
    {
      "direction": "请求头",
      "header": "User-Agent",
      "description": "User-Agent的内容包含发出请求的用户信息",
      "example": "User-Agent: Mozilla/5.0 (Linux; X11)",
      "common": true
    },
    {
      "direction": "请求头",
      "header": "Via",
      "description": "通知中间网关或代理服务器地址，通信协议",
      "example": "Via: 1.0 fred, 1.1 nowhere.com (Apache/1.1)"
    },
    {
      "direction": "请求头",
      "header": "Warning",
      "description": "关于消息实体的警告信息",
      "example": "Warn: 199 Miscellaneous warning"
    },
    {
      "direction": "响应头",
      "header": "Accept-Ranges",
      "description": "表明服务器是否支持指定范围请求及哪种类型的分段请求",
      "example": "Accept-Ranges: bytes"
    },
    {
      "direction": "响应头",
      "header": "Age",
      "description": "从原始服务器到代理缓存形成的估算时间（以秒计，非负）",
      "example": "Age: 12"
    },
    {
      "direction": "响应头",
      "header": "Allow",
      "description": "对某网络资源的有效的请求行为，不允许则返回405",
      "example": "Allow: GET, HEAD"
    },
    {
      "direction": "响应头",
      "header": "Cache-Control",
      "description": "告诉所有的缓存机制是否可以缓存及哪种类型",
      "example": "Cache-Control: no-cache",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "Content-Encoding",
      "description": "web服务器支持的返回内容压缩编码类型。",
      "example": "Content-Encoding: gzip"
    },
    {
      "direction": "响应头",
      "header": "Content-Language",
      "description": "响应体的语言",
      "example": "Content-Language: en,zh"
    },
    {
      "direction": "响应头",
      "header": "Content-Length",
      "description": "响应体的长度",
      "example": "Content-Length: 348",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "Content-Location",
      "description": "请求资源可替代的备用的另一地址",
      "example": "Content-Location: /index.htm"
    },
    {
      "direction": "响应头",
      "header": "Content-MD5",
      "description": "返回资源的MD5校验值",
      "example": "Content-MD5: MD5校验值"
    },
    {
      "direction": "响应头",
      "header": "Content-Range",
      "description": "在整个返回体中本部分的字节位置",
      "example": "Content-Range: bytes 21010-47021/47022"
    },
    {
      "direction": "响应头",
      "header": "Content-Type",
      "description": "返回内容的MIME类型",
      "example": "Content-Type: text/html; charset=utf-8",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "Date",
      "description": "原始服务器消息发出的时间",
      "example": "Date: Tue, 15 Nov 2010 08:12:31 GMT",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "ETag",
      "description": "请求变量的实体标签的当前值",
      "example": "ETag: “请求变量实体标签当前值”",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "Expires",
      "description": "响应过期的日期和时间",
      "example": "Expires: Thu, 01 Dec 2010 16:00:00 GMT",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "Last-Modified",
      "description": "请求资源的最后修改时间",
      "example": "Last-Modified: Tue, 15 Nov 2010 12:45:26 GMT",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "Location",
      "description": "用来重定向接收方到非请求URL的位置来完成请求或标识新的资源",
      "example": "Location: http://www.jsons.cn",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "Pragma",
      "description": "包括实现特定的指令，它可应用到响应链上的任何接收方",
      "example": "Pragma: no-cache"
    },
    {
      "direction": "响应头",
      "header": "Proxy-Authenticate",
      "description": "它指出认证方案和可应用到代理的该URL上的参数",
      "example": "Proxy-Authenticate: Basic"
    },
    {
      "direction": "响应头",
      "header": "refresh",
      "description": "应用于重定向或一个新的资源被创造，在5秒之后重定向（由网景提出，被大部分浏览器支持）",
      "example": "Refresh: 5; url= http://www.jsons.cn"
    },
    {
      "direction": "响应头",
      "header": "Retry-After",
      "description": "如果实体暂时不可取，通知客户端在指定时间之后再次尝试",
      "example": "Retry-After: 120"
    },
    {
      "direction": "响应头",
      "header": "Server",
      "description": "web服务器软件名称",
      "example": "Server: Apache/1.3.27 (Unix) (Red-Hat/Linux)",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "Set-Cookie",
      "description": "设置Http Cookie",
      "example": "Set-Cookie: UserID=JohnDoe; Max-Age=3600; Version=1",
      "common": true
    },
    {
      "direction": "响应头",
      "header": "Trailer",
      "description": "指出头域在分块传输编码的尾部存在",
      "example": "Trailer: Max-Forwards"
    },
    {
      "direction": "响应头",
      "header": "Transfer-Encoding",
      "description": "文件传输编码",
      "example": "Transfer-Encoding:chunked"
    },
    {
      "direction": "响应头",
      "header": "Vary",
      "description": "告诉下游代理是使用缓存响应还是从原始服务器请求",
      "example": "Vary: *"
    },
    {
      "direction": "响应头",
      "header": "Via",
      "description": "告知代理客户端响应是通过哪里发送的",
      "example": "Via: 1.0 fred, 1.1 nowhere.com (Apache/1.1)"
    },
    {
      "direction": "响应头",
      "header": "Warning",
      "description": "警告实体可能存在的问题",
      "example": "Warning: 199 Miscellaneous warning"
    },
    {
      "direction": "响应头",
      "header": "WWW-Authenticate",
      "description": "表明客户端请求实体应该使用的授权方案",
      "example": "WWW-Authenticate: Basic"
    }
  ],
  "http_status": [
    {
      "code": "100",
      "description": "客户端应当继续发送请求。这个临时响应是用来通知客户端它的部分请求已经被服务器接收，且仍未被拒绝。客户端应当继续发送请求的剩余部分，或者如果请求已经完成，忽略这个响应。服务器必须在请求完成后向客户端发送一个最终响应。"
    },
    {
      "code": "101",
      "description": "服务器已经理解了客户端的请求，并将通过Upgrade消息头通知客户端采用不同的协议来完成这个请求。在发送完这个响应最后的空行后，服务器将会切换到在Upgrade消息头中定义的那些协议。只有在切换新的协议更有好处的时候才应该采取类似措施。例如，切换到新的HTTP版本比旧版本更有优势，或者切换到一个实时且同步的协议以传送利用此类特性的资源。"
    },
    {
      "code": "102",
      "description": "由WebDAV（RFC 2518）扩展的状态码，代表处理将被继续执行。"
    },
    {
      "code": "200",
      "description": "请求已成功，请求所希望的响应头或数据体将随此响应返回。",
      "common": true
    },
    {
      "code": "201",
      "description": "请求已经被实现，而且有一个新的资源已经依据请求的需要而建立，且其URI已经随Location头信息返回。假如需要的资源无法及时建立的话，应当返回'202 Accepted'。",
      "common": true
    },
    {
      "code": "202",
      "description": "服务器已接受请求，但尚未处理。正如它可能被拒绝一样，最终该请求可能会也可能不会被执行。在异步操作的场合下，没有比发送这个状态码更方便的做法了。返回202状态码的响应的目的是允许服务器接受其他过程的请求（例如某个每天只执行一次的基于批处理的操作），而不必让客户端一直保持与服务器的连接直到批处理操作全部完成。在接受请求处理并返回202状态码的响应应当在返回的实体中包含一些指示处理当前状态的信息，以及指向处理状态监视器或状态预测的指针，以便用户能够估计操作是否已经完成。"
    },
    {
      "code": "203",
      "description": "服务器已成功处理了请求，但返回的实体头部元信息不是在原始服务器上有效的确定集合，而是来自本地或者第三方的拷贝。当前的信息可能是原始版本的子集或者超集。例如，包含资源的元数据可能导致原始服务器知道元信息的超级。使用此状态码不是必须的，而且只有在响应不使用此状态码便会返回200 OK的情况下才是合适的。"
    },
    {
      "code": "204",
      "description": "服务器成功处理了请求，但不需要返回任何实体内容，并且希望返回更新了的元信息。响应可能通过实体头部的形式，返回新的或更新后的元信息。如果存在这些头部信息，则应当与所请求的变量相呼应。如果客户端是浏览器的话，那么用户浏览器应保留发送了该请求的页面，而不产生任何文档视图上的变化，即使按照规范新的或更新后的元信息应当被应用到用户浏览器活动视图中的文档。由于204响应被禁止包含任何消息体，因此它始终以消息头后的第一个空行结尾。",
      "common": true
    },
    {
      "code": "205",
      "description": "服务器成功处理了请求，且没有返回任何内容。但是与204响应不同，返回此状态码的响应要求请求者重置文档视图。该响应主要是被用于接受用户输入后，立即重置表单，以便用户能够轻松地开始另一次输入。与204响应一样，该响应也被禁止包含任何消息体，且以消息头后的第一个空行结束。"
    },
    {
      "code": "206",
      "description": "服务器已经成功处理了部分GET请求。类似于FlashGet或者迅雷这类的HTTP下载工具都是使用此类响应实现断点续传或者将一个大文档分解为多个下载段同时下载。该请求必须包含Range头信息来指示客户端希望得到的内容范围，并且可能包含If-Range来作为请求条件。响应必须包含如下的头部域：Content-Range用以指示本次响应中返回的内容的范围；如果是Content-Type为multipart/byteranges的多段下载，则每一multipart段中都应包含Content-Range域用以指示本段的内容范围。假如响应中包含Content-Length，那么它的数值必须匹配它返回的内容范围的真实字节数。Date ETag和/或Content-Location，假如同样的请求本应该返回200响应。Expires,Cache-Control，和/或Vary，假如其值可能与之前相同变量的其他响应对应的值不同的话。假如本响应请求使用了If-Range强缓存验证，那么本次响应不应该包含其他实体头；假如本响应的请求使用了If-Range弱缓存验证，那么本次响应禁止包含其他实体头；这避免了缓存的实体内容和更新了的实体头信息之间的不一致。否则，本响应就应当包含所有本应该返回200响应中应当返回的所有实体头部域。假如ETag或Last-Modified头部不能精确匹配的话，则客户端缓存应禁止将206响应返回的内容与之前任何缓存过的内容组合在一起。任何不支持Range以及Content-Range头的缓存都禁止缓存206响应返回的内容。"
    },
    {
      "code": "207",
      "description": "由WebDAV(RFC 2518)扩展的状态码，代表之后的消息体将是一个XML消息，并且可能依照之前子请求数量的不同，包含一系列独立的响应代码。"
    },
    {
      "code": "300",
      "description": "被请求的资源有一系列可供选择的回馈信息，每个都有自己特定的地址和浏览器驱动的商议信息。用户或浏览器能够自行选择一个首选的地址进行重定向。除非这是一个HEAD请求，否则该响应应当包括一个资源特性及地址的列表的实体，以便用户或浏览器从中选择最合适的重定向地址。这个实体的格式由Content-Type定义的格式所决定。浏览器可能根据响应的格式以及浏览器自身能力，自动作出最合适的选择。当然，RFC 2616规范并没有规定这样的自动选择该如何进行。如果服务器本身已经有了首选的回馈选择，那么在Location中应当指明这个回馈的URI；浏览器可能会将这个Location值作为自动重定向的地址。此外，除非额外指定，否则这个响应也是可缓存的。"
    },
    {
      "code": "301",
      "description": "被请求的资源已永久移动到新位置，并且将来任何对此资源的引用都应该使用本响应返回的若干个URI之一。如果可能，拥有链接编辑功能的客户端应当自动把请求的地址修改为从服务器反馈回来的地址。除非额外指定，否则这个响应也是可缓存的。新的永久性的URI应当在响应的Location域中返回。除非这是一个HEAD请求，否则响应的实体中应当包含指向新的URI的超链接及简短说明。如果这不是一个GET或者HEAD请求，因此浏览器禁止自动进行重定向，除非得到用户的确认，因为请求的条件可能因此发生变化。注意：对于某些使用HTTP/1.0协议的浏览器，当它们发送的POST请求得到了一个301响应的话，接下来的重定向请求将会变成GET方式。",
      "common": true
    },
    {
      "code": "302",
      "description": "请求的资源现在临时从不同的URI响应请求。由于这样的重定向是临时的，客户端应当继续向原有地址发送以后的请求。只有在Cache-Control或Expires中进行了指定的情况下，这个响应才是可缓存的。新的临时性的URI应当在响应的Location域中返回。除非这是一个HEAD请求，否则响应的实体中应当包含指向新的URI的超链接及简短说明。如果这不是一个GET或者HEAD请求，那么浏览器禁止自动进行重定向，除非得到用户的确认，因为请求的条件可能因此发生变化。注意：虽然RFC 1945和RFC 2068规范不允许客户端在重定向时改变请求的方法，但是很多现存的浏览器将302响应视作为303响应，并且使用GET方式访问在Location中规定的URI，而无视原先请求的方法。状态码303和307被添加了进来，用以明确服务器期待客户端进行何种反应。",
      "common": true
    },
    {
      "code": "303",
      "description": "对应当前请求的响应可以在另一个URI上被找到，而且客户端应当采用GET的方式访问那个资源。这个方法的存在主要是为了允许由脚本激活的POST请求输出重定向到一个新的资源。这个新的URI不是原始资源的替代引用。同时，303响应禁止被缓存。当然，第二个请求（重定向）可能被缓存。新的URI应当在响应的Location域中返回。除非这是一个HEAD请求，否则响应的实体中应当包含指向新的URI的超链接及简短说明。注意：许多HTTP/1.1版以前的浏览器不能正确理解303状态。如果需要考虑与这些浏览器之间的互动，302状态码应该可以胜任，因为大多数的浏览器处理302响应时的方式恰恰就是上述规范要求客户端处理303响应时应当做的。"
    },
    {
      "code": "304",
      "description": "如果客户端发送了一个带条件的GET请求且该请求已被允许，而文档的内容（自上次访问以来或者根据请求的条件）并没有改变，则服务器应当返回这个状态码。304响应禁止包含消息体，因此始终以消息头后的第一个空行结尾。该响应必须包含以下的头信息：Date，除非这个服务器没有时钟。假如没有时钟的服务器也遵守这些规则，那么代理服务器以及客户端可以自行将Date字段添加到接收到的响应头中去（正如RFC 2068中规定的一样），缓存机制将会正常工作。ETag和/或Content-Location，假如同样的请求本应返回200响应。Expires,Cache-Control，和/或Vary，假如其值可能与之前相同变量的其他响应对应的值不同的话。假如本响应请求使用了强缓存验证，那么本次响应不应该包含其他实体头；否则（例如，某个带条件的GET请求使用了弱缓存验证），本次响应禁止包含其他实体头；这避免了缓存了的实体内容和更新了的实体头信息之间的不一致。假如某个304响应指明了当前某个实体没有缓存，那么缓存系统必须忽视这个响应，并且重复发送不包含限制条件的请求。假如接收到一个要求更新某个缓存条目的304响应，那么缓存系统必须更新整个条目以反映所有在响应中被更新的字段的值。",
      "common": true
    },
    {
      "code": "305",
      "description": "被请求的资源必须通过指定的代理才能被访问。Location域中将给出指定的代理所在的URI信息，接收者需要重复发送一个单独的请求，通过这个代理才能访问相应资源。只有原始服务器才能建立305响应。注意：RFC 2068中没有明确305响应是为了重定向一个单独的请求，而且只能被原始服务器建立。忽视这些限制可能导致严重的安全后果。"
    },
    {
      "code": "306",
      "description": "在最新版的规范中，306状态码已经不再被使用。"
    },
    {
      "code": "307",
      "description": "请求的资源现在临时从不同的URI响应请求。由于这样的重定向是临时的，客户端应当继续向原有地址发送以后的请求。只有在Cache-Control或Expires中进行了指定的情况下，这个响应才是可缓存的。新的临时性的URI应当在响应的Location域中返回。除非这是一个HEAD请求，否则响应的实体中应当包含指向新的URI的超链接及简短说明。因为部分浏览器不能识别307响应，因此需要添加上述必要信息以便用户能够理解并向新的URI发出访问请求。如果这不是一个GET或者HEAD请求，那么浏览器禁止自动进行重定向，除非得到用户的确认，因为请求的条件可能因此发生变化。"
    },
    {
      "code": "400",
      "description": "1、语义有误，当前请求无法被服务器理解。除非进行修改，否则客户端不应该重复提交这个请求。2、请求参数有误。",
      "common": true
    },
    {
      "code": "401",
      "description": "当前请求需要用户验证。该响应必须包含一个适用于被请求资源的WWW-Authenticate信息头用以询问用户信息。客户端可以重复提交一个包含恰当的Authorization头信息的请求。如果当前请求已经包含了Authorization证书，那么401响应代表着服务器验证已经拒绝了那些证书。如果401响应包含了与前一个响应相同的身份验证询问，且浏览器已经至少尝试了一次验证，那么浏览器应当向用户展示响应中包含的实体信息，因为这个实体信息中可能包含了相关诊断信息。参见RFC 2617。",
      "common": true
    },
    {
      "code": "402",
      "description": "该状态码是为了将来可能的需求而预留的。"
    },
    {
      "code": "403",
      "description": "服务器已经理解请求，但是拒绝执行它。与401响应不同的是，身份验证并不能提供任何帮助，而且这个请求也不应该被重复提交。如果这不是一个HEAD请求，而且服务器希望能够讲清楚为何请求不能被执行，那么就应该在实体内描述拒绝的原因。当然服务器也可以返回一个404响应，假如它不希望让客户端获得任何信息。",
      "common": true
    },
    {
      "code": "404",
      "description": "请求失败，请求所希望得到的资源未被在服务器上发现。没有信息能够告诉用户这个状况到底是暂时的还是永久的。假如服务器知道情况的话，应当使用410状态码来告知旧资源因为某些内部的配置机制问题，已经永久的不可用，而且没有任何可以跳转的地址。404这个状态码被广泛应用于当服务器不想揭示到底为何请求被拒绝或者没有其他适合的响应可用的情况下。",
      "common": true
    },
    {
      "code": "405",
      "description": "请求行中指定的请求方法不能被用于请求相应的资源。该响应必须返回一个Allow头信息用以表示出当前资源能够接受的请求方法的列表。鉴于PUT，DELETE方法会对服务器上的资源进行写操作，因而绝大部分的网页服务器都不支持或者在默认配置下不允许上述请求方法，对于此类请求均会返回405错误。",
      "common": true
    },
    {
      "code": "406",
      "description": "请求的资源的内容特性无法满足请求头中的条件，因而无法生成响应实体。除非这是一个HEAD请求，否则该响应就应当返回一个包含可以让用户或者浏览器从中选择最合适的实体特性以及地址列表的实体。实体的格式由Content-Type头中定义的媒体类型决定。浏览器可以根据格式及自身能力自行作出最佳选择。但是，规范中并没有定义任何作出此类自动选择的标准。"
    },
    {
      "code": "407",
      "description": "与401响应类似，只不过客户端必须在代理服务器上进行身份验证。代理服务器必须返回一个Proxy-Authenticate用以进行身份询问。客户端可以返回一个Proxy-Authorization信息头用以验证。参见RFC 2617。"
    },
    {
      "code": "408",
      "description": "请求超时。客户端没有在服务器预备等待的时间内完成一个请求的发送。客户端可以随时再次提交这一请求而无需进行任何更改。"
    },
    {
      "code": "409",
      "description": "由于和被请求的资源的当前状态之间存在冲突，请求无法完成。这个代码只允许用在这样的情况下才能被使用：用户被认为能够解决冲突，并且会重新提交新的请求。该响应应当包含足够的信息以便用户发现冲突的源头。冲突通常发生于对PUT请求的处理中。例如，在采用版本检查的环境下，某次PUT提交的对特定资源的修改请求所附带的版本信息与之前的某个（第三方）请求向冲突，那么此时服务器就应该返回一个409错误，告知用户请求无法完成。此时，响应实体中很可能会包含两个冲突版本之间的差异比较，以便用户重新提交归并以后的新版本。",
      "common": true
    },
    {
      "code": "410",
      "description": "被请求的资源在服务器上已经不再可用，而且没有任何已知的转发地址。这样的状况应当被认为是永久性的。如果可能，拥有链接编辑功能的客户端应当在获得用户许可后删除所有指向这个地址的引用。如果服务器不知道或者无法确定这个状况是否是永久的，那么就应该使用404状态码。除非额外说明，否则这个响应是可缓存的。410响应的目的主要是帮助网站管理员维护网站，通知用户该资源已经不再可用，并且服务器拥有者希望所有指向这个资源的远端连接也被删除。这类事件在限时、增值服务中很普遍。同样，410响应也被用于通知客户端在当前服务器站点上，原本属于某个个人的资源已经不再可用。当然，是否需要把所有永久不可用的资源标记为'410 Gone'，以及是否需要保持此标记多长时间，完全取决于服务器拥有者。"
    },
    {
      "code": "411",
      "description": "服务器拒绝在没有定义Content-Length头的情况下接受请求。在添加了表明请求消息体长度的有效Content-Length头之后，客户端可以再次提交该请求。"
    },
    {
      "code": "412",
      "description": "服务器在验证在请求的头字段中给出先决条件时，没能满足其中的一个或多个。这个状态码允许客户端在获取资源时在请求的元信息（请求头字段数据）中设置先决条件，以此避免该请求方法被应用到其希望的内容以外的资源上。"
    },
    {
      "code": "413",
      "description": "服务器拒绝处理当前请求，因为该请求提交的实体数据大小超过了服务器愿意或者能够处理的范围。此种情况下，服务器可以关闭连接以免客户端继续发送此请求。如果这个状况是临时的，服务器应当返回一个Retry-After的响应头，以告知客户端可以在多少时间以后重新尝试。"
    },
    {
      "code": "414",
      "description": "请求的URI长度超过了服务器能够解释的长度，因此服务器拒绝对该请求提供服务。这比较少见，通常的情况包括：本应使用POST方法的表单提交变成了GET方法，导致查询字符串（Query String）过长。重定向URI“黑洞”，例如每次重定向把旧的URI作为新的URI的一部分，导致在若干次重定向后URI超长。客户端正在尝试利用某些服务器中存在的安全漏洞攻击服务器。这类服务器使用固定长度的缓冲读取或操作请求的URI，当GET后的参数超过某个数值后，可能会产生缓冲区溢出，导致任意代码被执行[1]。没有此类漏洞的服务器，应当返回414状态码。"
    },
    {
      "code": "415",
      "description": "对于当前请求的方法和所请求的资源，请求中提交的实体并不是服务器中所支持的格式，因此请求被拒绝。"
    },
    {
      "code": "416",
      "description": "如果请求中包含了Range请求头，并且Range中指定的任何数据范围都与当前资源的可用范围不重合，同时请求中又没有定义If-Range请求头，那么服务器就应当返回416状态码。假如Range使用的是字节范围，那么这种情况就是指请求指定的所有数据范围的首字节位置都超过了当前资源的长度。服务器也应当在返回416状态码的同时，包含一个Content-Range实体头，用以指明当前资源的长度。这个响应也被禁止使用multipart/byteranges作为其Content-Type。"
    },
    {
      "code": "417",
      "description": "在请求头Expect中指定的预期内容无法被服务器满足，或者这个服务器是一个代理服务器，它有明显的证据证明在当前路由的下一个节点上，Expect的内容无法被满足。"
    },
    {
      "code": "421",
      "description": "从当前客户端所在的IP地址到服务器的连接数超过了服务器许可的最大范围。通常，这里的IP地址指的是从服务器上看到的客户端地址（比如用户的网关或者代理服务器地址）。在这种情况下，连接数的计算可能涉及到不止一个终端用户。"
    },
    {
      "code": "422",
      "description": "从当前客户端所在的IP地址到服务器的连接数超过了服务器许可的最大范围。通常，这里的IP地址指的是从服务器上看到的客户端地址（比如用户的网关或者代理服务器地址）。在这种情况下，连接数的计算可能涉及到不止一个终端用户。"
    },
    {
      "code": "422",
      "description": "请求格式正确，但是由于含有语义错误，无法响应。（RFC 4918 WebDAV）423 Locked当前资源被锁定。（RFC 4918 WebDAV）"
    },
    {
      "code": "424",
      "description": "由于之前的某个请求发生的错误，导致当前请求失败，例如PROPPATCH。（RFC 4918 WebDAV）"
    },
    {
      "code": "425",
      "description": "在WebDav Advanced Collections草案中定义，但是未出现在《WebDAV顺序集协议》（RFC 3658）中。"
    },
    {
      "code": "426",
      "description": "客户端应当切换到TLS/1.0。（RFC 2817）"
    },
    {
      "code": "449",
      "description": "由微软扩展，代表请求应当在执行完适当的操作后进行重试。"
    },
    {
      "code": "500",
      "description": "服务器遇到了一个未曾预料的状况，导致了它无法完成对请求的处理。一般来说，这个问题都会在服务器的程序码出错时出现。",
      "common": true
    },
    {
      "code": "501",
      "description": "服务器不支持当前请求所需要的某个功能。当服务器无法识别请求的方法，并且无法支持其对任何资源的请求。"
    },
    {
      "code": "502",
      "description": "作为网关或者代理工作的服务器尝试执行请求时，从上游服务器接收到无效的响应。",
      "common": true
    },
    {
      "code": "503",
      "description": "由于临时的服务器维护或者过载，服务器当前无法处理请求。这个状况是临时的，并且将在一段时间以后恢复。如果能够预计延迟时间，那么响应中可以包含一个Retry-After头用以标明这个延迟时间。如果没有给出这个Retry-After信息，那么客户端应当以处理500响应的方式处理它。注意：503状态码的存在并不意味着服务器在过载的时候必须使用它。某些服务器只不过是希望拒绝客户端的连接。",
      "common": true
    },
    {
      "code": "504",
      "description": "作为网关或者代理工作的服务器尝试执行请求时，未能及时从上游服务器（URI标识出的服务器，例如HTTP、FTP、LDAP）或者辅助服务器（例如DNS）收到响应。注意：某些代理服务器在DNS查询超时时会返回400或者500错误",
      "common": true
    },
    {
      "code": "505",
      "description": "服务器不支持，或者拒绝支持在请求中使用的HTTP版本。这暗示着服务器不能或不愿使用与客户端相同的版本。响应中应当包含一个描述了为何版本不被支持以及服务器支持哪些协议的实体。"
    },
    {
      "code": "506",
      "description": "由《透明内容协商协议》（RFC 2295）扩展，代表服务器存在内部配置错误：被请求的协商变元资源被配置为在透明内容协商中使用自己，因此在一个协商处理中不是一个合适的重点。"
    },
    {
      "code": "507",
      "description": "服务器无法存储完成请求所必须的内容。这个状况被认为是临时的。WebDAV(RFC 4918)"
    },
    {
      "code": "509",
      "description": "服务器达到带宽限制。这不是一个官方的状态码，但是仍被广泛使用。"
    },
    {
      "code": "510",
      "description": "获取资源所需要的策略并没有没满足。（RFC 2774）"
    }
  ],
  "ascii": [
    {
      "decimal": 0,
      "hex": "0x00",
      "octal": "0o000",
      "char": "NUL"
    },
    {
      "decimal": 1,
      "hex": "0x01",
      "octal": "0o001",
      "char": "SOH"
    },
    {
      "decimal": 2,
      "hex": "0x02",
      "octal": "0o002",
      "char": "STX"
    },
    {
      "decimal": 3,
      "hex": "0x03",
      "octal": "0o003",
      "char": "ETX"
    },
    {
      "decimal": 4,
      "hex": "0x04",
      "octal": "0o004",
      "char": "EOT"
    },
    {
      "decimal": 5,
      "hex": "0x05",
      "octal": "0o005",
      "char": "ENQ"
    },
    {
      "decimal": 6,
      "hex": "0x06",
      "octal": "0o006",
      "char": "ACK"
    },
    {
      "decimal": 7,
      "hex": "0x07",
      "octal": "0o007",
      "char": "BEL"
    },
    {
      "decimal": 8,
      "hex": "0x08",
      "octal": "0o010",
      "char": "BS"
    },
    {
      "decimal": 9,
      "hex": "0x09",
      "octal": "0o011",
      "char": "HT",
      "common": true
    },
    {
      "decimal": 10,
      "hex": "0x0A",
      "octal": "0o012",
      "char": "LF",
      "common": true
    },
    {
      "decimal": 11,
      "hex": "0x0B",
      "octal": "0o013",
      "char": "VT"
    },
    {
      "decimal": 12,
      "hex": "0x0C",
      "octal": "0o014",
      "char": "FF"
    },
    {
      "decimal": 13,
      "hex": "0x0D",
      "octal": "0o015",
      "char": "CR",
      "common": true
    },
    {
      "decimal": 14,
      "hex": "0x0E",
      "octal": "0o016",
      "char": "SO"
    },
    {
      "decimal": 15,
      "hex": "0x0F",
      "octal": "0o017",
      "char": "SI"
    },
    {
      "decimal": 16,
      "hex": "0x10",
      "octal": "0o020",
      "char": "DLE"
    },
    {
      "decimal": 17,
      "hex": "0x11",
      "octal": "0o021",
      "char": "DC1"
    },
    {
      "decimal": 18,
      "hex": "0x12",
      "octal": "0o022",
      "char": "DC2"
    },
    {
      "decimal": 19,
      "hex": "0x13",
      "octal": "0o023",
      "char": "DC3"
    },
    {
      "decimal": 20,
      "hex": "0x14",
      "octal": "0o024",
      "char": "DC4"
    },
    {
      "decimal": 21,
      "hex": "0x15",
      "octal": "0o025",
      "char": "NAK"
    },
    {
      "decimal": 22,
      "hex": "0x16",
      "octal": "0o026",
      "char": "SYN"
    },
    {
      "decimal": 23,
      "hex": "0x17",
      "octal": "0o027",
      "char": "ETB"
    },
    {
      "decimal": 24,
      "hex": "0x18",
      "octal": "0o030",
      "char": "CAN"
    },
    {
      "decimal": 25,
      "hex": "0x19",
      "octal": "0o031",
      "char": "EM"
    },
    {
      "decimal": 26,
      "hex": "0x1A",
      "octal": "0o032",
      "char": "SUB"
    },
    {
      "decimal": 27,
      "hex": "0x1B",
      "octal": "0o033",
      "char": "ESC"
    },
    {
      "decimal": 28,
      "hex": "0x1C",
      "octal": "0o034",
      "char": "FS"
    },
    {
      "decimal": 29,
      "hex": "0x1D",
      "octal": "0o035",
      "char": "GS"
    },
    {
      "decimal": 30,
      "hex": "0x1E",
      "octal": "0o036",
      "char": "RS"
    },
    {
      "decimal": 31,
      "hex": "0x1F",
      "octal": "0o037",
      "char": "US"
    },
    {
      "decimal": 32,
      "hex": "0x20",
      "octal": "0o040",
      "char": "(space)",
      "common": true
    },
    {
      "decimal": 33,
      "hex": "0x21",
      "octal": "0o041",
      "char": "!"
    },
    {
      "decimal": 34,
      "hex": "0x22",
      "octal": "0o042",
      "char": "\""
    },
    {
      "decimal": 35,
      "hex": "0x23",
      "octal": "0o043",
      "char": "#"
    },
    {
      "decimal": 36,
      "hex": "0x24",
      "octal": "0o044",
      "char": "$"
    },
    {
      "decimal": 37,
      "hex": "0x25",
      "octal": "0o045",
      "char": "%"
    },
    {
      "decimal": 38,
      "hex": "0x26",
      "octal": "0o046",
      "char": "&"
    },
    {
      "decimal": 39,
      "hex": "0x27",
      "octal": "0o047",
      "char": "'"
    },
    {
      "decimal": 40,
      "hex": "0x28",
      "octal": "0o050",
      "char": "("
    },
    {
      "decimal": 41,
      "hex": "0x29",
      "octal": "0o051",
      "char": ")"
    },
    {
      "decimal": 42,
      "hex": "0x2A",
      "octal": "0o052",
      "char": "*"
    },
    {
      "decimal": 43,
      "hex": "0x2B",
      "octal": "0o053",
      "char": "+"
    },
    {
      "decimal": 44,
      "hex": "0x2C",
      "octal": "0o054",
      "char": ","
    },
    {
      "decimal": 45,
      "hex": "0x2D",
      "octal": "0o055",
      "char": "-"
    },
    {
      "decimal": 46,
      "hex": "0x2E",
      "octal": "0o056",
      "char": "."
    },
    {
      "decimal": 47,
      "hex": "0x2F",
      "octal": "0o057",
      "char": "/"
    },
    {
      "decimal": 48,
      "hex": "0x30",
      "octal": "0o060",
      "char": "0",
      "common": true
    },
    {
      "decimal": 49,
      "hex": "0x31",
      "octal": "0o061",
      "char": "1"
    },
    {
      "decimal": 50,
      "hex": "0x32",
      "octal": "0o062",
      "char": "2"
    },
    {
      "decimal": 51,
      "hex": "0x33",
      "octal": "0o063",
      "char": "3"
    },
    {
      "decimal": 52,
      "hex": "0x34",
      "octal": "0o064",
      "char": "4"
    },
    {
      "decimal": 53,
      "hex": "0x35",
      "octal": "0o065",
      "char": "5"
    },
    {
      "decimal": 54,
      "hex": "0x36",
      "octal": "0o066",
      "char": "6"
    },
    {
      "decimal": 55,
      "hex": "0x37",
      "octal": "0o067",
      "char": "7"
    },
    {
      "decimal": 56,
      "hex": "0x38",
      "octal": "0o070",
      "char": "8"
    },
    {
      "decimal": 57,
      "hex": "0x39",
      "octal": "0o071",
      "char": "9",
      "common": true
    },
    {
      "decimal": 58,
      "hex": "0x3A",
      "octal": "0o072",
      "char": ":"
    },
    {
      "decimal": 59,
      "hex": "0x3B",
      "octal": "0o073",
      "char": ";"
    },
    {
      "decimal": 60,
      "hex": "0x3C",
      "octal": "0o074",
      "char": "<"
    },
    {
      "decimal": 61,
      "hex": "0x3D",
      "octal": "0o075",
      "char": "="
    },
    {
      "decimal": 62,
      "hex": "0x3E",
      "octal": "0o076",
      "char": ">"
    },
    {
      "decimal": 63,
      "hex": "0x3F",
      "octal": "0o077",
      "char": "?"
    },
    {
      "decimal": 64,
      "hex": "0x40",
      "octal": "0o100",
      "char": "@"
    },
    {
      "decimal": 65,
      "hex": "0x41",
      "octal": "0o101",
      "char": "A",
      "common": true
    },
    {
      "decimal": 66,
      "hex": "0x42",
      "octal": "0o102",
      "char": "B"
    },
    {
      "decimal": 67,
      "hex": "0x43",
      "octal": "0o103",
      "char": "C"
    },
    {
      "decimal": 68,
      "hex": "0x44",
      "octal": "0o104",
      "char": "D"
    },
    {
      "decimal": 69,
      "hex": "0x45",
      "octal": "0o105",
      "char": "E"
    },
    {
      "decimal": 70,
      "hex": "0x46",
      "octal": "0o106",
      "char": "F"
    },
    {
      "decimal": 71,
      "hex": "0x47",
      "octal": "0o107",
      "char": "G"
    },
    {
      "decimal": 72,
      "hex": "0x48",
      "octal": "0o110",
      "char": "H"
    },
    {
      "decimal": 73,
      "hex": "0x49",
      "octal": "0o111",
      "char": "I"
    },
    {
      "decimal": 74,
      "hex": "0x4A",
      "octal": "0o112",
      "char": "J"
    },
    {
      "decimal": 75,
      "hex": "0x4B",
      "octal": "0o113",
      "char": "K"
    },
    {
      "decimal": 76,
      "hex": "0x4C",
      "octal": "0o114",
      "char": "L"
    },
    {
      "decimal": 77,
      "hex": "0x4D",
      "octal": "0o115",
      "char": "M"
    },
    {
      "decimal": 78,
      "hex": "0x4E",
      "octal": "0o116",
      "char": "N"
    },
    {
      "decimal": 79,
      "hex": "0x4F",
      "octal": "0o117",
      "char": "O"
    },
    {
      "decimal": 80,
      "hex": "0x50",
      "octal": "0o120",
      "char": "P"
    },
    {
      "decimal": 81,
      "hex": "0x51",
      "octal": "0o121",
      "char": "Q"
    },
    {
      "decimal": 82,
      "hex": "0x52",
      "octal": "0o122",
      "char": "R"
    },
    {
      "decimal": 83,
      "hex": "0x53",
      "octal": "0o123",
      "char": "S"
    },
    {
      "decimal": 84,
      "hex": "0x54",
      "octal": "0o124",
      "char": "T"
    },
    {
      "decimal": 85,
      "hex": "0x55",
      "octal": "0o125",
      "char": "U"
    },
    {
      "decimal": 86,
      "hex": "0x56",
      "octal": "0o126",
      "char": "V"
    },
    {
      "decimal": 87,
      "hex": "0x57",
      "octal": "0o127",
      "char": "W"
    },
    {
      "decimal": 88,
      "hex": "0x58",
      "octal": "0o130",
      "char": "X"
    },
    {
      "decimal": 89,
      "hex": "0x59",
      "octal": "0o131",
      "char": "Y"
    },
    {
      "decimal": 90,
      "hex": "0x5A",
      "octal": "0o132",
      "char": "Z",
      "common": true
    },
    {
      "decimal": 91,
      "hex": "0x5B",
      "octal": "0o133",
      "char": "["
    },
    {
      "decimal": 92,
      "hex": "0x5C",
      "octal": "0o134",
      "char": "\\"
    },
    {
      "decimal": 93,
      "hex": "0x5D",
      "octal": "0o135",
      "char": "]"
    },
    {
      "decimal": 94,
      "hex": "0x5E",
      "octal": "0o136",
      "char": "^"
    },
    {
      "decimal": 95,
      "hex": "0x5F",
      "octal": "0o137",
      "char": "_"
    },
    {
      "decimal": 96,
      "hex": "0x60",
      "octal": "0o140",
      "char": "`"
    },
    {
      "decimal": 97,
      "hex": "0x61",
      "octal": "0o141",
      "char": "a",
      "common": true
    },
    {
      "decimal": 98,
      "hex": "0x62",
      "octal": "0o142",
      "char": "b"
    },
    {
      "decimal": 99,
      "hex": "0x63",
      "octal": "0o143",
      "char": "c"
    },
    {
      "decimal": 100,
      "hex": "0x64",
      "octal": "0o144",
      "char": "d"
    },
    {
      "decimal": 101,
      "hex": "0x65",
      "octal": "0o145",
      "char": "e"
    },
    {
      "decimal": 102,
      "hex": "0x66",
      "octal": "0o146",
      "char": "f"
    },
    {
      "decimal": 103,
      "hex": "0x67",
      "octal": "0o147",
      "char": "g"
    },
    {
      "decimal": 104,
      "hex": "0x68",
      "octal": "0o150",
      "char": "h"
    },
    {
      "decimal": 105,
      "hex": "0x69",
      "octal": "0o151",
      "char": "i"
    },
    {
      "decimal": 106,
      "hex": "0x6A",
      "octal": "0o152",
      "char": "j"
    },
    {
      "decimal": 107,
      "hex": "0x6B",
      "octal": "0o153",
      "char": "k"
    },
    {
      "decimal": 108,
      "hex": "0x6C",
      "octal": "0o154",
      "char": "l"
    },
    {
      "decimal": 109,
      "hex": "0x6D",
      "octal": "0o155",
      "char": "m"
    },
    {
      "decimal": 110,
      "hex": "0x6E",
      "octal": "0o156",
      "char": "n"
    },
    {
      "decimal": 111,
      "hex": "0x6F",
      "octal": "0o157",
      "char": "o"
    },
    {
      "decimal": 112,
      "hex": "0x70",
      "octal": "0o160",
      "char": "p"
    },
    {
      "decimal": 113,
      "hex": "0x71",
      "octal": "0o161",
      "char": "q"
    },
    {
      "decimal": 114,
      "hex": "0x72",
      "octal": "0o162",
      "char": "r"
    },
    {
      "decimal": 115,
      "hex": "0x73",
      "octal": "0o163",
      "char": "s"
    },
    {
      "decimal": 116,
      "hex": "0x74",
      "octal": "0o164",
      "char": "t"
    },
    {
      "decimal": 117,
      "hex": "0x75",
      "octal": "0o165",
      "char": "u"
    },
    {
      "decimal": 118,
      "hex": "0x76",
      "octal": "0o166",
      "char": "v"
    },
    {
      "decimal": 119,
      "hex": "0x77",
      "octal": "0o167",
      "char": "w"
    },
    {
      "decimal": 120,
      "hex": "0x78",
      "octal": "0o170",
      "char": "x"
    },
    {
      "decimal": 121,
      "hex": "0x79",
      "octal": "0o171",
      "char": "y"
    },
    {
      "decimal": 122,
      "hex": "0x7A",
      "octal": "0o172",
      "char": "z",
      "common": true
    },
    {
      "decimal": 123,
      "hex": "0x7B",
      "octal": "0o173",
      "char": "{"
    },
    {
      "decimal": 124,
      "hex": "0x7C",
      "octal": "0o174",
      "char": "|"
    },
    {
      "decimal": 125,
      "hex": "0x7D",
      "octal": "0o175",
      "char": "}"
    },
    {
      "decimal": 126,
      "hex": "0x7E",
      "octal": "0o176",
      "char": "~"
    },
    {
      "decimal": 127,
      "hex": "0x7F",
      "octal": "0o177",
      "char": "DEL"
    }
  ],
  "html_escape": [
    {
      "char": "\"",
      "entity": "&quot;",
      "decimal": "&#34;",
      "common": true
    },
    {
      "char": "&",
      "entity": "&amp;",
      "decimal": "&#38;",
      "common": true
    },
    {
      "char": "<",
      "entity": "&lt;",
      "decimal": "&#60;",
      "common": true
    },
    {
      "char": "à",
      "entity": "&agrave;",
      "decimal": "&#224;"
    },
    {
      "char": ">",
      "entity": "&gt;",
      "decimal": "&#62;",
      "common": true
    },
    {
      "char": "不断开空格",
      "entity": "&nbsp;",
      "decimal": "&#160;"
    },
    {
      "char": "?",
      "entity": "&iexcl;",
      "decimal": "&#161;"
    },
    {
      "char": "Á",
      "entity": "&Aacute;",
      "decimal": "&#193;"
    },
    {
      "char": "á",
      "entity": "&aacute;",
      "decimal": "&#225;"
    },
    {
      "char": "â",
      "entity": "&acirc;",
      "decimal": "&#226"
    },
    {
      "char": "￠",
      "entity": "&cent;",
      "decimal": "&#162;"
    },
    {
      "char": "Â",
      "entity": "&circ;",
      "decimal": "&#194;"
    },
    {
      "char": "￡",
      "entity": "&pound;",
      "decimal": "&#163;"
    },
    {
      "char": "Ã",
      "entity": "&Atilde;",
      "decimal": "&#195;"
    },
    {
      "char": "ã",
      "entity": "&atilde;",
      "decimal": "&#227;"
    },
    {
      "char": "ä",
      "entity": "&auml;",
      "decimal": "&#228;"
    },
    {
      "char": "¤",
      "entity": "&curren;",
      "decimal": "&#164;"
    },
    {
      "char": "Ä",
      "entity": "&Auml",
      "decimal": "&#196;"
    },
    {
      "char": "￥",
      "entity": "&yen;",
      "decimal": "&#165;"
    },
    {
      "char": "Å",
      "entity": "&ring;",
      "decimal": "&#197;"
    },
    {
      "char": "å",
      "entity": "&aring;",
      "decimal": "&#229;"
    },
    {
      "char": "æ",
      "entity": "&aelig;",
      "decimal": "&#230;"
    },
    {
      "char": "|",
      "entity": "&brvbar;",
      "decimal": "&#166;"
    },
    {
      "char": "Æ",
      "entity": "&AElig;",
      "decimal": "&#198;"
    },
    {
      "char": "§",
      "entity": "&sect;",
      "decimal": "&#167;"
    },
    {
      "char": "Ç",
      "entity": "&Ccedil;",
      "decimal": "&#199;"
    },
    {
      "char": "ç",
      "entity": "&ccedil;",
      "decimal": "&#231;"
    },
    {
      "char": "è",
      "entity": "&egrave;",
      "decimal": "&#232;"
    },
    {
      "char": "¨",
      "entity": "&uml;",
      "decimal": "&#168;"
    },
    {
      "char": "È",
      "entity": "&Egrave;",
      "decimal": "&#200;"
    },
    {
      "char": "©",
      "entity": "&copy;",
      "decimal": "&#169;",
      "common": true
    },
    {
      "char": "É",
      "entity": "&Eacute;",
      "decimal": "&#201;"
    },
    {
      "char": "é",
      "entity": "&eacute;",
      "decimal": "&#233;"
    },
    {
      "char": "ê",
      "entity": "&ecirc;",
      "decimal": "&#234;"
    },
    {
      "char": "a",
      "entity": "&ordf;",
      "decimal": "&#170;"
    },
    {
      "char": "Ê",
      "entity": "&Ecirc;",
      "decimal": "&#202;"
    },
    {
      "char": "?",
      "entity": "&laquo;",
      "decimal": "&#171;"
    },
    {
      "char": "Ë",
      "entity": "&Euml;",
      "decimal": "&#203;"
    },
    {
      "char": "ë",
      "entity": "&euml;",
      "decimal": "&#235;"
    },
    {
      "char": "ì",
      "entity": "&igrave;",
      "decimal": "&#236;"
    },
    {
      "char": "?",
      "entity": "&not;",
      "decimal": "&#172;"
    },
    {
      "char": "Ì",
      "entity": "&Igrave;",
      "decimal": "&#204;"
    },
    {
      "char": "/x7f",
      "entity": "&shy;",
      "decimal": "&#173;"
    },
    {
      "char": "Í",
      "entity": "&Iacute;",
      "decimal": "&#205;"
    },
    {
      "char": "í",
      "entity": "&iacute;",
      "decimal": "&#237;"
    },
    {
      "char": "î",
      "entity": "&icirc;",
      "decimal": "&#238;"
    },
    {
      "char": "®",
      "entity": "&reg;",
      "decimal": "&#174;",
      "common": true
    },
    {
      "char": "Î",
      "entity": "&Icirc;",
      "decimal": "&#206;"
    },
    {
      "char": "ˉ",
      "entity": "&macr;",
      "decimal": "&#175;"
    },
    {
      "char": "Ï",
      "entity": "&Iuml;",
      "decimal": "&#207;"
    },
    {
      "char": "ï",
      "entity": "&iuml;",
      "decimal": "&#239;"
    },
    {
      "char": "ð",
      "entity": "&ieth;",
      "decimal": "&#240;"
    },
    {
      "char": "°",
      "entity": "&deg;",
      "decimal": "&#176;"
    },
    {
      "char": "Ð",
      "entity": "&ETH;",
      "decimal": "&#208;"
    },
    {
      "char": "±",
      "entity": "&plusmn;",
      "decimal": "&#177;"
    },
    {
      "char": "Ñ",
      "entity": "&Ntilde;",
      "decimal": "&#209;"
    },
    {
      "char": "ñ",
      "entity": "&ntilde;",
      "decimal": "&#241;"
    },
    {
      "char": "ò",
      "entity": "&ograve;",
      "decimal": "&#242;"
    },
    {
      "char": "2",
      "entity": "&sup2;",
      "decimal": "&#178;"
    },
    {
      "char": "Ò",
      "entity": "&Ograve;",
      "decimal": "&#210;"
    },
    {
      "char": "3",
      "entity": "&sup3;",
      "decimal": "&#179;"
    },
    {
      "char": "Ó",
      "entity": "&Oacute;",
      "decimal": "&#211;"
    },
    {
      "char": "ó",
      "entity": "&oacute;",
      "decimal": "&#243;"
    },
    {
      "char": "ô",
      "entity": "&ocirc;",
      "decimal": "&#244;"
    },
    {
      "char": "′",
      "entity": "&acute;",
      "decimal": "&#180;"
    },
    {
      "char": "Ô",
      "entity": "&Ocirc;",
      "decimal": "&#212;"
    },
    {
      "char": "μ",
      "entity": "&micro;",
      "decimal": "&#181;"
    },
    {
      "char": "Õ",
      "entity": "&Otilde;",
      "decimal": "&#213;"
    },
    {
      "char": "õ",
      "entity": "&otilde;",
      "decimal": "&#245;"
    },
    {
      "char": "ö",
      "entity": "&ouml;",
      "decimal": "&#246;"
    },
    {
      "char": "?",
      "entity": "&para;",
      "decimal": "&#182;"
    },
    {
      "char": "Ö",
      "entity": "&Ouml;",
      "decimal": "&#214;"
    },
    {
      "char": "·",
      "entity": "&middot;",
      "decimal": "&#183;"
    },
    {
      "char": "&times;",
      "entity": "&times;",
      "decimal": "&#215;"
    },
    {
      "char": "÷",
      "entity": "&divide;",
      "decimal": "&#247;",
      "common": true
    },
    {
      "char": "ø",
      "entity": "&oslash;",
      "decimal": "&#248;"
    },
    {
      "char": "?",
      "entity": "&cedil;",
      "decimal": "&#184;"
    },
    {
      "char": "Ø",
      "entity": "&Oslash;",
      "decimal": "&#216;"
    },
    {
      "char": "1",
      "entity": "&sup1;",
      "decimal": "&#185;"
    },
    {
      "char": "Ù",
      "entity": "&Ugrave;",
      "decimal": "&#217;"
    },
    {
      "char": "ù",
      "entity": "&ugrave;",
      "decimal": "&#249;"
    },
    {
      "char": "ú",
      "entity": "&uacute;",
      "decimal": "&#250;"
    },
    {
      "char": "o",
      "entity": "&ordm;",
      "decimal": "&#186;"
    },
    {
      "char": "Ú",
      "entity": "&Uacute;",
      "decimal": "&#218;"
    },
    {
      "char": "?",
      "entity": "&raquo;",
      "decimal": "&#187;"
    },
    {
      "char": "Û",
      "entity": "&Ucirc;",
      "decimal": "&#219;"
    },
    {
      "char": "û",
      "entity": "&ucirc;",
      "decimal": "&#251;"
    },
    {
      "char": "ü",
      "entity": "&uuml;",
      "decimal": "&#252;"
    },
    {
      "char": "?",
      "entity": "&frac14;",
      "decimal": "&#188;"
    },
    {
      "char": "Ü",
      "entity": "&Uuml;",
      "decimal": "&#220;"
    },
    {
      "char": "?",
      "entity": "&frac12;",
      "decimal": "&#189;"
    },
    {
      "char": "Ý",
      "entity": "&Yacute;",
      "decimal": "&#221;"
    },
    {
      "char": "?",
      "entity": "&frac34;",
      "decimal": "&#190;"
    },
    {
      "char": "Þ",
      "entity": "&THORN;",
      "decimal": "&#222;"
    },
    {
      "char": "þ",
      "entity": "&thorn;",
      "decimal": "&#254;"
    },
    {
      "char": "ý",
      "entity": "&yacute;",
      "decimal": "&#253;"
    },
    {
      "char": "?",
      "entity": "&iquest;",
      "decimal": "&#191;"
    },
    {
      "char": "ß",
      "entity": "&szlig;",
      "decimal": "&#223;"
    },
    {
      "char": "À",
      "entity": "&Agrave;",
      "decimal": "&#192;"
    },
    {
      "char": "ÿ",
      "entity": "&yuml;",
      "decimal": "&#255;"
    },
    {
      "char": "Α",
      "entity": "&Alpha;",
      "decimal": "&#913;"
    },
    {
      "char": "Β",
      "entity": "&Beta;",
      "decimal": "&#914;"
    },
    {
      "char": "Γ",
      "entity": "&Gamma;",
      "decimal": "&#915;"
    },
    {
      "char": "Δ",
      "entity": "&Delta;",
      "decimal": "&#916;"
    },
    {
      "char": "Ε",
      "entity": "&Epsilon;",
      "decimal": "&#917;"
    },
    {
      "char": "Ζ",
      "entity": "&Zeta;",
      "decimal": "&#918;"
    },
    {
      "char": "Η",
      "entity": "&Eta;",
      "decimal": "&#919;"
    },
    {
      "char": "Θ",
      "entity": "&Theta;",
      "decimal": "&#920;"
    },
    {
      "char": "Ι",
      "entity": "&Iota;",
      "decimal": "&#921;"
    },
    {
      "char": "Κ",
      "entity": "&Kappa;",
      "decimal": "&#922;"
    },
    {
      "char": "Λ",
      "entity": "&Lambda;",
      "decimal": "&#923;"
    },
    {
      "char": "Μ",
      "entity": "&Mu;",
      "decimal": "&#924;"
    },
    {
      "char": "Ν",
      "entity": "&Nu;",
      "decimal": "&#925;"
    },
    {
      "char": "Ξ",
      "entity": "&Xi;",
      "decimal": "&#926;"
    },
    {
      "char": "Ο",
      "entity": "&Omicron;",
      "decimal": "&#927;"
    },
    {
      "char": "Π",
      "entity": "&Pi;",
      "decimal": "&#928;"
    },
    {
      "char": "Ρ",
      "entity": "&Rho;",
      "decimal": "&#929;"
    },
    {
      "char": "Σ",
      "entity": "&Sigma;",
      "decimal": "&#931;"
    },
    {
      "char": "Τ",
      "entity": "&Tau;",
      "decimal": "&#932;"
    },
    {
      "char": "Υ",
      "entity": "&Upsilon;",
      "decimal": "&#933;"
    },
    {
      "char": "Φ",
      "entity": "&Phi;",
      "decimal": "&#934;"
    },
    {
      "char": "Χ",
      "entity": "&Chi;",
      "decimal": "&#935;"
    },
    {
      "char": "Ψ",
      "entity": "&Psi;",
      "decimal": "&#936;"
    },
    {
      "char": "Ω",
      "entity": "&Omega;",
      "decimal": "&#937;"
    },
    {
      "char": "α",
      "entity": "&alpha;",
      "decimal": "&#945;"
    },
    {
      "char": "β",
      "entity": "&beta;",
      "decimal": "&#946;"
    },
    {
      "char": "γ",
      "entity": "&gamma;",
      "decimal": "&#947;"
    },
    {
      "char": "δ",
      "entity": "&delta;",
      "decimal": "&#948;"
    },
    {
      "char": "ε",
      "entity": "&epsilon;",
      "decimal": "&#949;"
    },
    {
      "char": "ζ",
      "entity": "&zeta;",
      "decimal": "&#950;"
    },
    {
      "char": "η",
      "entity": "&eta;",
      "decimal": "&#951;"
    },
    {
      "char": "θ",
      "entity": "&theta;",
      "decimal": "&#952;"
    },
    {
      "char": "ι",
      "entity": "&iota;",
      "decimal": "&#953;"
    },
    {
      "char": "κ",
      "entity": "&kappa;",
      "decimal": "&#954;"
    },
    {
      "char": "λ",
      "entity": "&lambda;",
      "decimal": "&#955;"
    },
    {
      "char": "μ",
      "entity": "&mu;",
      "decimal": "&#956;"
    },
    {
      "char": "ν",
      "entity": "&nu;",
      "decimal": "&#957;"
    },
    {
      "char": "ξ",
      "entity": "&xi;",
      "decimal": "&#958;"
    },
    {
      "char": "ο",
      "entity": "&omicron;",
      "decimal": "&#959;"
    },
    {
      "char": "π",
      "entity": "&pi;",
      "decimal": "&#960;"
    },
    {
      "char": "ρ",
      "entity": "&rho;",
      "decimal": "&#961;"
    },
    {
      "char": "ς",
      "entity": "&sigmaf;",
      "decimal": "&#962;"
    },
    {
      "char": "σ",
      "entity": "&sigma;",
      "decimal": "&#963;"
    },
    {
      "char": "τ",
      "entity": "&tau;",
      "decimal": "&#964;"
    },
    {
      "char": "υ",
      "entity": "&upsilon;",
      "decimal": "&#965;"
    },
    {
      "char": "φ",
      "entity": "&phi;",
      "decimal": "&#966;"
    },
    {
      "char": "χ",
      "entity": "&chi;",
      "decimal": "&#967;"
    },
    {
      "char": "ψ",
      "entity": "&psi;",
      "decimal": "&#968;"
    },
    {
      "char": "ω",
      "entity": "&omega;",
      "decimal": "&#969;"
    },
    {
      "char": "ϑ",
      "entity": "&thetasym;",
      "decimal": "&#977;"
    },
    {
      "char": "ϒ",
      "entity": "&upsih;",
      "decimal": "&#978;"
    },
    {
      "char": "ϖ",
      "entity": "&piv;",
      "decimal": "&#982;"
    },
    {
      "char": "•",
      "entity": "&bull;",
      "decimal": "&#8226;"
    },
    {
      "char": "…",
      "entity": "&hellip;",
      "decimal": "&#8230;"
    },
    {
      "char": "′",
      "entity": "&prime;",
      "decimal": "&#8242;"
    },
    {
      "char": "″",
      "entity": "&Prime;",
      "decimal": "&#8243;"
    },
    {
      "char": "‾",
      "entity": "&oline;",
      "decimal": "&#8254;"
    },
    {
      "char": "⁄",
      "entity": "&frasl;",
      "decimal": "&#8260;"
    },
    {
      "char": "℘",
      "entity": "&weierp;",
      "decimal": "&#8472;"
    },
    {
      "char": "ℑ",
      "entity": "&image;",
      "decimal": "&#8465;"
    },
    {
      "char": "ℜ",
      "entity": "&real;",
      "decimal": "&#8476;"
    },
    {
      "char": "™",
      "entity": "&trade;",
      "decimal": "&#8482;",
      "common": true
    },
    {
      "char": "ℵ",
      "entity": "&alefsym;",
      "decimal": "&#8501;"
    },
    {
      "char": "←",
      "entity": "&larr;",
      "decimal": "&#8592;"
    },
    {
      "char": "↑",
      "entity": "&uarr;",
      "decimal": "&#8593;"
    },
    {
      "char": "→",
      "entity": "&rarr;",
      "decimal": "&#8594;"
    },
    {
      "char": "↓",
      "entity": "&darr;",
      "decimal": "&#8595;"
    },
    {
      "char": "↔",
      "entity": "&harr;",
      "decimal": "&#8596;"
    },
    {
      "char": "↵",
      "entity": "&crarr;",
      "decimal": "&#8629;"
    },
    {
      "char": "⇐",
      "entity": "&lArr;",
      "decimal": "&#8656;"
    },
    {
      "char": "⇑",
      "entity": "&uArr;",
      "decimal": "&#8657;"
    },
    {
      "char": "⇒",
      "entity": "&rArr;",
      "decimal": "&#8658;"
    },
    {
      "char": "⇓",
      "entity": "&dArr;",
      "decimal": "&#8659;"
    },
    {
      "char": "⇔",
      "entity": "&hArr;",
      "decimal": "&#8660;"
    },
    {
      "char": "∀",
      "entity": "&forall;",
      "decimal": "&#8704;"
    },
    {
      "char": "∂",
      "entity": "&part;",
      "decimal": "&#8706;"
    },
    {
      "char": "∃",
      "entity": "&exist;",
      "decimal": "&#8707;"
    },
    {
      "char": "∅",
      "entity": "&empty;",
      "decimal": "&#8709;"
    },
    {
      "char": "∇",
      "entity": "&nabla;",
      "decimal": "&#8711;"
    },
    {
      "char": "∈",
      "entity": "&isin;",
      "decimal": "&#8712;"
    },
    {
      "char": "∉",
      "entity": "&notin;",
      "decimal": "&#8713;"
    },
    {
      "char": "∋",
      "entity": "&ni;",
      "decimal": "&#8715;"
    },
    {
      "char": "∏",
      "entity": "&prod;",
      "decimal": "&#8719;"
    },
    {
      "char": "∑",
      "entity": "&sum;",
      "decimal": "&#8722;"
    },
    {
      "char": "−",
      "entity": "&minus;",
      "decimal": "&#8722;"
    },
    {
      "char": "∗",
      "entity": "&lowast;",
      "decimal": "&#8727;"
    },
    {
      "char": "√",
      "entity": "&radic;",
      "decimal": "&#8730;"
    },
    {
      "char": "∝",
      "entity": "&prop;",
      "decimal": "&#8733;"
    },
    {
      "char": "∞",
      "entity": "&infin;",
      "decimal": "&#8734;"
    },
    {
      "char": "∠",
      "entity": "&ang;",
      "decimal": "&#8736;"
    },
    {
      "char": "∧",
      "entity": "&and;",
      "decimal": "&#8869;"
    },
    {
      "char": "∨",
      "entity": "&or;",
      "decimal": "&#8870;"
    },
    {
      "char": "∩",
      "entity": "&cap;",
      "decimal": "&#8745;"
    },
    {
      "char": "∪",
      "entity": "&cup;",
      "decimal": "&#8746;"
    },
    {
      "char": "∫",
      "entity": "&int;",
      "decimal": "&#8747;"
    },
    {
      "char": "∴",
      "entity": "&there4;",
      "decimal": "&#8756;"
    },
    {
      "char": "∼",
      "entity": "&sim;",
      "decimal": "&#8764;"
    },
    {
      "char": "≅",
      "entity": "&cong;",
      "decimal": "&#8773;"
    },
    {
      "char": "≈",
      "entity": "&asymp;",
      "decimal": "&#8773;"
    },
    {
      "char": "≠",
      "entity": "&ne;",
      "decimal": "&#8800;"
    },
    {
      "char": "≡",
      "entity": "&equiv;",
      "decimal": "&#8801;"
    },
    {
      "char": "≤",
      "entity": "&le;",
      "decimal": "&#8804;"
    },
    {
      "char": "≥",
      "entity": "&ge;",
      "decimal": "&#8805;"
    },
    {
      "char": "⊂",
      "entity": "&sub;",
      "decimal": "&#8834;"
    },
    {
      "char": "⊃",
      "entity": "&sup;",
      "decimal": "&#8835;"
    },
    {
      "char": "⊄",
      "entity": "&nsub;",
      "decimal": "&#8836;"
    },
    {
      "char": "⊆",
      "entity": "&sube;",
      "decimal": "&#8838;"
    },
    {
      "char": "⊇",
      "entity": "&supe;",
      "decimal": "&#8839;"
    },
    {
      "char": "⊕",
      "entity": "&oplus;",
      "decimal": "&#8853;"
    },
    {
      "char": "⊗",
      "entity": "&otimes;",
      "decimal": "&#8855;"
    },
    {
      "char": "⊥",
      "entity": "&perp;",
      "decimal": "&#8869;"
    },
    {
      "char": "⋅",
      "entity": "&sdot;",
      "decimal": "&#8901;"
    },
    {
      "char": "⌈",
      "entity": "&lceil;",
      "decimal": "&#8968;"
    },
    {
      "char": "⌉",
      "entity": "&rceil;",
      "decimal": "&#8969;"
    },
    {
      "char": "⌊",
      "entity": "&lfloor;",
      "decimal": "&#8970;"
    },
    {
      "char": "⌋",
      "entity": "&rfloor;",
      "decimal": "&#8971;"
    },
    {
      "char": "◊",
      "entity": "&loz;",
      "decimal": "&#9674;"
    },
    {
      "char": "♠",
      "entity": "&spades;",
      "decimal": "&#9824;"
    },
    {
      "char": "♣",
      "entity": "&clubs;",
      "decimal": "&#9827;"
    },
    {
      "char": "♥",
      "entity": "&hearts;",
      "decimal": "&#9829;"
    },
    {
      "char": "♦",
      "entity": "&diams;",
      "decimal": "&#9830;"
    },
    {
      "char": "¡",
      "entity": "&iexcl;",
      "decimal": "&#161;"
    },
    {
      "char": "¢",
      "entity": "&cent;",
      "decimal": "&#162;"
    },
    {
      "char": "£",
      "entity": "&pound;",
      "decimal": "&#163;",
      "common": true
    },
    {
      "char": "¤",
      "entity": "&curren;",
      "decimal": "&#164;"
    },
    {
      "char": "¥",
      "entity": "&yen;",
      "decimal": "&#165;",
      "common": true
    },
    {
      "char": "¦",
      "entity": "&brvbar;",
      "decimal": "&#166;"
    },
    {
      "char": "§",
      "entity": "&sect;",
      "decimal": "&#167;"
    },
    {
      "char": "¨",
      "entity": "&uml;",
      "decimal": "&#168;"
    },
    {
      "char": "©",
      "entity": "&copy;",
      "decimal": "&#169;",
      "common": true
    },
    {
      "char": "ª",
      "entity": "&ordf;",
      "decimal": "&#170;"
    },
    {
      "char": "«",
      "entity": "&laquo;",
      "decimal": "&#171;"
    },
    {
      "char": "¬",
      "entity": "&not;",
      "decimal": "&#172;"
    },
    {
      "char": "­",
      "entity": "&shy;",
      "decimal": "&#173;"
    },
    {
      "char": "®",
      "entity": "&reg;",
      "decimal": "&#174;",
      "common": true
    },
    {
      "char": "¯",
      "entity": "&macr;",
      "decimal": "&#175;"
    },
    {
      "char": "°",
      "entity": "&deg;",
      "decimal": "d&#176;"
    },
    {
      "char": "±",
      "entity": "&plusmn;",
      "decimal": "&#177;"
    },
    {
      "char": "²",
      "entity": "&sup2;",
      "decimal": "&#178;"
    },
    {
      "char": "³",
      "entity": "&sup3;",
      "decimal": "&#179;"
    },
    {
      "char": "´",
      "entity": "&acute;",
      "decimal": "&#180;"
    },
    {
      "char": "µ",
      "entity": "&micro;",
      "decimal": "&#181;"
    }
  ],
  "ports": [
    {
      "group": "常用端口",
      "port": "1",
      "name": "tcpmux",
      "description": "TCP端口服务多路复用"
    },
    {
      "group": "常用端口",
      "port": "5",
      "name": "rje",
      "description": "远程作业入口"
    },
    {
      "group": "常用端口",
      "port": "7",
      "name": "echo",
      "description": "Echo服务"
    },
    {
      "group": "常用端口",
      "port": "9",
      "name": "discard",
      "description": "用于连接测试的空服务"
    },
    {
      "group": "常用端口",
      "port": "11",
      "name": "systat",
      "description": "用于列举连接了的端口的系统状态"
    },
    {
      "group": "常用端口",
      "port": "13",
      "name": "daytime",
      "description": "给请求主机发送日期和时间"
    },
    {
      "group": "常用端口",
      "port": "17",
      "name": "qotd",
      "description": "给连接了的主机发送每日格言"
    },
    {
      "group": "常用端口",
      "port": "18",
      "name": "msp",
      "description": "消息发送协议"
    },
    {
      "group": "常用端口",
      "port": "19",
      "name": "chargen",
      "description": "字符生成服务；发送无止境的字符流"
    },
    {
      "group": "常用端口",
      "port": "20",
      "name": "ftp-data",
      "description": "FTP数据端口",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "21",
      "name": "ftp",
      "description": "文件传输协议（FTP）端口；有时被文件服务协议（FSP）使用",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "22",
      "name": "ssh",
      "description": "安全Shell（SSH）服务",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "23",
      "name": "telnet",
      "description": "Telnet服务",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "25",
      "name": "smtp",
      "description": "简单邮件传输协议（SMTP）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "37",
      "name": "time",
      "description": "时间协议"
    },
    {
      "group": "常用端口",
      "port": "39",
      "name": "rlp",
      "description": "资源定位协议"
    },
    {
      "group": "常用端口",
      "port": "42",
      "name": "nameserver",
      "description": "互联网名称服务"
    },
    {
      "group": "常用端口",
      "port": "43",
      "name": "nicname",
      "description": "WHOIS目录服务"
    },
    {
      "group": "常用端口",
      "port": "49",
      "name": "tacacs",
      "description": "用于基于TCP/IP验证和访问的终端访问控制器访问控制系统"
    },
    {
      "group": "常用端口",
      "port": "50",
      "name": "re-mail-ck",
      "description": "远程邮件检查协议"
    },
    {
      "group": "常用端口",
      "port": "53",
      "name": "domain",
      "description": "域名服务（如BIND）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "63",
      "name": "whois++",
      "description": "WHOIS++，被扩展了的WHOIS服务"
    },
    {
      "group": "常用端口",
      "port": "67",
      "name": "bootps",
      "description": "引导协议（BOOTP）服务；还被动态主机配置协议（DHCP）服务使用"
    },
    {
      "group": "常用端口",
      "port": "68",
      "name": "bootpc",
      "description": "Bootstrap（BOOTP）客户；还被动态主机配置协议（DHCP）客户使用"
    },
    {
      "group": "常用端口",
      "port": "69",
      "name": "tftp",
      "description": "小文件传输协议（TFTP）"
    },
    {
      "group": "常用端口",
      "port": "70",
      "name": "gopher",
      "description": "Gopher互联网文档搜寻和检索"
    },
    {
      "group": "常用端口",
      "port": "71",
      "name": "netrjs-1",
      "description": "远程作业服务"
    },
    {
      "group": "常用端口",
      "port": "72",
      "name": "netrjs-2",
      "description": "远程作业服务"
    },
    {
      "group": "常用端口",
      "port": "73",
      "name": "netrjs-3",
      "description": "远程作业服务"
    },
    {
      "group": "常用端口",
      "port": "73",
      "name": "netrjs-4",
      "description": "远程作业服务"
    },
    {
      "group": "常用端口",
      "port": "79",
      "name": "finger",
      "description": "用于用户联系信息的Finger服务"
    },
    {
      "group": "常用端口",
      "port": "80",
      "name": "http",
      "description": "用于万维网（WWW）服务的超文本传输协议（HTTP）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "88",
      "name": "kerberos",
      "description": "Kerberos网络验证系统"
    },
    {
      "group": "常用端口",
      "port": "95",
      "name": "supdup",
      "description": "Telnet协议扩展"
    },
    {
      "group": "常用端口",
      "port": "101",
      "name": "hostname",
      "description": "SRI-NIC机器上的主机名服务"
    },
    {
      "group": "常用端口",
      "port": "102",
      "name": "iso-tsap",
      "description": "ISO开发环境（ISODE）网络应用"
    },
    {
      "group": "常用端口",
      "port": "105",
      "name": "csnet-ns",
      "description": "邮箱名称服务器；也被CSO名称服务器使用"
    },
    {
      "group": "常用端口",
      "port": "107",
      "name": "rtelnet",
      "description": "远程Telnet"
    },
    {
      "group": "常用端口",
      "port": "109",
      "name": "pop2",
      "description": "邮局协议版本2"
    },
    {
      "group": "常用端口",
      "port": "110",
      "name": "pop3",
      "description": "邮局协议版本3",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "111",
      "name": "sunrpc",
      "description": "用于远程命令执行的远程过程调用（RPC）协议，被网络文件系统（NFS）使用"
    },
    {
      "group": "常用端口",
      "port": "113",
      "name": "auth",
      "description": "验证和身份识别协议"
    },
    {
      "group": "常用端口",
      "port": "115",
      "name": "sftp",
      "description": "安全文件传输协议（SFTP）服务"
    },
    {
      "group": "常用端口",
      "port": "117",
      "name": "uucp-path",
      "description": "Unix到Unix复制协议（UUCP）路径服务"
    },
    {
      "group": "常用端口",
      "port": "119",
      "name": "nntp",
      "description": "用于USENET讨论系统的网络新闻传输协议（NNTP）"
    },
    {
      "group": "常用端口",
      "port": "123",
      "name": "ntp",
      "description": "网络时间协议（NTP）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "137",
      "name": "netbios-ns",
      "description": "在红帽企业Linux中被Samba使用的NETBIOS名称服务"
    },
    {
      "group": "常用端口",
      "port": "138",
      "name": "netbios-dgm",
      "description": "在红帽企业Linux中被Samba使用的NETBIOS数据报服务"
    },
    {
      "group": "常用端口",
      "port": "139",
      "name": "netbios-ssn",
      "description": "在红帽企业Linux中被Samba使用的NET BIOS会话服务"
    },
    {
      "group": "常用端口",
      "port": "143",
      "name": "imap",
      "description": "互联网消息存取协议（IMAP）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "161",
      "name": "snmp",
      "description": "简单网络管理协议（SNMP）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "162",
      "name": "snmptrap",
      "description": "SNMP的陷阱"
    },
    {
      "group": "常用端口",
      "port": "163",
      "name": "cmip-man",
      "description": "通用管理信息协议（CMIP）"
    },
    {
      "group": "常用端口",
      "port": "164",
      "name": "cmip-agent",
      "description": "通用管理信息协议（CMIP）"
    },
    {
      "group": "常用端口",
      "port": "174",
      "name": "mailq",
      "description": "MAILQ"
    },
    {
      "group": "常用端口",
      "port": "177",
      "name": "xdmcp",
      "description": "X显示管理器控制协议"
    },
    {
      "group": "常用端口",
      "port": "178",
      "name": "nextstep",
      "description": "NeXTStep窗口服务器"
    },
    {
      "group": "常用端口",
      "port": "179",
      "name": "bgp",
      "description": "边界网络协议"
    },
    {
      "group": "常用端口",
      "port": "191",
      "name": "prospero",
      "description": "Cliffod Neuman的Prospero服务"
    },
    {
      "group": "常用端口",
      "port": "194",
      "name": "irc",
      "description": "互联网中继聊天（IRC）"
    },
    {
      "group": "常用端口",
      "port": "199",
      "name": "smux",
      "description": "SNMP UNIX多路复用"
    },
    {
      "group": "常用端口",
      "port": "201",
      "name": "at-rtmp",
      "description": "AppleTalk选路"
    },
    {
      "group": "常用端口",
      "port": "202",
      "name": "at-nbp",
      "description": "AppleTalk名称绑定"
    },
    {
      "group": "常用端口",
      "port": "204",
      "name": "at-echo",
      "description": "AppleTalk echo服务"
    },
    {
      "group": "常用端口",
      "port": "206",
      "name": "at-zis",
      "description": "AppleTalk区块信息"
    },
    {
      "group": "常用端口",
      "port": "209",
      "name": "qmtp",
      "description": "快速邮件传输协议（QMTP）"
    },
    {
      "group": "常用端口",
      "port": "210",
      "name": "z39.50",
      "description": "NISO Z39.50数据库"
    },
    {
      "group": "常用端口",
      "port": "213",
      "name": "ipx",
      "description": "互联网络分组交换协议（IPX），被Novell Netware环境常用的数据报协议"
    },
    {
      "group": "常用端口",
      "port": "220",
      "name": "imap3",
      "description": "互联网消息存取协议版本3"
    },
    {
      "group": "常用端口",
      "port": "245",
      "name": "link",
      "description": "LINK"
    },
    {
      "group": "常用端口",
      "port": "347",
      "name": "fatserv",
      "description": "Fatmen服务器"
    },
    {
      "group": "常用端口",
      "port": "363",
      "name": "rsvp_tunnel",
      "description": "RSVP隧道"
    },
    {
      "group": "常用端口",
      "port": "369",
      "name": "rpc2portmap",
      "description": "Coda文件系统端口映射器"
    },
    {
      "group": "常用端口",
      "port": "370",
      "name": "codaauth2",
      "description": "Coda文件系统验证服务"
    },
    {
      "group": "常用端口",
      "port": "372",
      "name": "ulistproc",
      "description": "UNIX Listserv"
    },
    {
      "group": "常用端口",
      "port": "389",
      "name": "ldap",
      "description": "轻型目录存取协议（LDAP）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "427",
      "name": "svrloc",
      "description": "服务位置协议（SLP）"
    },
    {
      "group": "常用端口",
      "port": "434",
      "name": "mobileip-agent",
      "description": "可移互联网协议（IP）代理"
    },
    {
      "group": "常用端口",
      "port": "435",
      "name": "mobilip-mn",
      "description": "可移互联网协议（IP）管理器"
    },
    {
      "group": "常用端口",
      "port": "443",
      "name": "https",
      "description": "安全超文本传输协议（HTTP）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "444",
      "name": "snpp",
      "description": "小型网络分页协议"
    },
    {
      "group": "常用端口",
      "port": "445",
      "name": "microsoft-ds",
      "description": "通过TCP/IP的服务器消息块（SMB）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "464",
      "name": "kpasswd",
      "description": "Kerberos口令和钥匙改换服务"
    },
    {
      "group": "常用端口",
      "port": "468",
      "name": "photuris",
      "description": "Photuris会话钥匙管理协议"
    },
    {
      "group": "常用端口",
      "port": "487",
      "name": "saft",
      "description": "简单不对称文件传输（SAFT）协议"
    },
    {
      "group": "常用端口",
      "port": "488",
      "name": "gss-http",
      "description": "用于HTTP的通用安全服务（GSS）"
    },
    {
      "group": "常用端口",
      "port": "496",
      "name": "pim-rp-disc",
      "description": "用于协议独立的多址传播（PIM）服务的会合点发现（RP-DISC）"
    },
    {
      "group": "常用端口",
      "port": "500",
      "name": "isakmp",
      "description": "互联网安全关联和钥匙管理协议（ISAKMP）"
    },
    {
      "group": "常用端口",
      "port": "535",
      "name": "iiop",
      "description": "互联网内部对象请求代理协议（IIOP）"
    },
    {
      "group": "常用端口",
      "port": "538",
      "name": "gdomap",
      "description": "GNUstep分布式对象映射器（GDOMAP）"
    },
    {
      "group": "常用端口",
      "port": "546",
      "name": "dhcpv6-client",
      "description": "动态主机配置协议（DHCP）版本6客户"
    },
    {
      "group": "常用端口",
      "port": "547",
      "name": "dhcpv6-server",
      "description": "动态主机配置协议（DHCP）版本6服务"
    },
    {
      "group": "常用端口",
      "port": "554",
      "name": "rtsp",
      "description": "实时流播协议（RTSP）"
    },
    {
      "group": "常用端口",
      "port": "563",
      "name": "nntps",
      "description": "通过安全套接字层的网络新闻传输协议（NNTPS）"
    },
    {
      "group": "常用端口",
      "port": "565",
      "name": "whoami",
      "description": "whoami"
    },
    {
      "group": "常用端口",
      "port": "587",
      "name": "submission",
      "description": "邮件消息提交代理（MSA）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "610",
      "name": "npmp-local",
      "description": "网络外设管理协议（NPMP）本地/分布式排队系统（DQS）"
    },
    {
      "group": "常用端口",
      "port": "611",
      "name": "npmp-gui",
      "description": "网络外设管理协议（NPMP）GUI/分布式排队系统（DQS）"
    },
    {
      "group": "常用端口",
      "port": "612",
      "name": "hmmp-ind",
      "description": "HMMP指示/DQS"
    },
    {
      "group": "常用端口",
      "port": "631",
      "name": "ipp",
      "description": "互联网打印协议（IPP）"
    },
    {
      "group": "常用端口",
      "port": "636",
      "name": "ldaps",
      "description": "通过安全套接字层的轻型目录访问协议（LDAPS）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "674",
      "name": "acap",
      "description": "应用程序配置存取协议（ACAP）"
    },
    {
      "group": "常用端口",
      "port": "694",
      "name": "ha-cluster",
      "description": "用于带有高可用性的群集的心跳服务"
    },
    {
      "group": "常用端口",
      "port": "749",
      "name": "kerberos-adm",
      "description": "Kerberos版本5（v5）的“kadmin”数据库管理"
    },
    {
      "group": "常用端口",
      "port": "750",
      "name": "kerberos-iv",
      "description": "Kerberos版本4（v4）服务"
    },
    {
      "group": "常用端口",
      "port": "765",
      "name": "webster",
      "description": "网络词典"
    },
    {
      "group": "常用端口",
      "port": "767",
      "name": "phonebook",
      "description": "网络电话簿"
    },
    {
      "group": "常用端口",
      "port": "873",
      "name": "rsync",
      "description": "rsync文件传输服务"
    },
    {
      "group": "常用端口",
      "port": "992",
      "name": "telnets",
      "description": "通过安全套接字层的Telnet（TelnetS）"
    },
    {
      "group": "常用端口",
      "port": "993",
      "name": "imaps",
      "description": "通过安全套接字层的互联网消息存取协议（IMAPS）",
      "common": true
    },
    {
      "group": "常用端口",
      "port": "994",
      "name": "ircs",
      "description": "通过安全套接字层的互联网中继聊天（IRCS）"
    },
    {
      "group": "常用端口",
      "port": "995",
      "name": "pop3s",
      "description": "通过安全套接字层的邮局协议版本3（POPS3）",
      "common": true
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "512/tcp",
      "name": "exec",
      "description": "用于对远程执行的进程进行验证"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "512/udp",
      "name": "biff[comsat]",
      "description": "异步邮件客户（biff）和服务（comsat）"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "513/tcp",
      "name": "login",
      "description": "远程登录（rlogin）"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "513/udp",
      "name": "who[whod]",
      "description": "登录的用户列表"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "514/tcp",
      "name": "shell[cmd]",
      "description": "不必登录的远程shell（rshell）和远程复制（rcp）"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "514/udp",
      "name": "syslog",
      "description": "UNIX系统日志服务"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "515",
      "name": "printer[spooler]",
      "description": "打印机（lpr）假脱机"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "517/udp",
      "name": "talk",
      "description": "远程对话服务和客户"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "518/udp",
      "name": "ntalk",
      "description": "网络交谈（ntalk），远程对话服务和客户"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "519",
      "name": "utime[unixtime]",
      "description": "UNIX时间协议（utime）"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "520/tcp",
      "name": "efs",
      "description": "扩展文件名服务器（EFS）"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "520/udp",
      "name": "router[route,routed]",
      "description": "选路信息协议（RIP）"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "521",
      "name": "ripng",
      "description": "用于互联网协议版本6（IPv6）的选路信息协议"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "525",
      "name": "timed[timeserver]",
      "description": "时间守护进程（timed）"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "526/tcp",
      "name": "tempo[newdate]",
      "description": "Tempo"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "530/tcp",
      "name": "courier[rpc]",
      "description": "Courier远程过程调用（RPC）协议"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "531/tcp",
      "name": "conference[chat]",
      "description": "互联网中继聊天"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "532",
      "name": "netnews",
      "description": "Netnews"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "533/udp",
      "name": "netwall",
      "description": "用于紧急广播的Netwall"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "540/tcp",
      "name": "uucp[uucpd]",
      "description": "Unix到Unix复制服务"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "543/tcp",
      "name": "klogin",
      "description": "Kerberos版本5（v5）远程登录"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "544/tcp",
      "name": "kshell",
      "description": "Kerberos版本5（v5）远程shell"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "548",
      "name": "afpovertcp",
      "description": "通过传输控制协议（TCP）的Appletalk文件编制协议（AFP）"
    },
    {
      "group": "UNIX特有的端口（以下端口是UNIX特有的，涉及了从电子邮件到验证不等的服务。在方括号内的名称（如[service]）是服务的守护进程名称或它的常用别名）",
      "port": "556",
      "name": "remotefs[rfs_server,rfs]",
      "description": "Brunhoff的远程文件系统（RFS）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1080",
      "name": "socks",
      "description": "SOCKS网络应用程序代理服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1236",
      "name": "bvcontrol[rmtcfg]",
      "description": "Garcilis Packeten远程配置服务器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1300",
      "name": "h323hostcallsc",
      "description": "H.323电话会议主机电话安全"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1433",
      "name": "ms-sql-s",
      "description": "Microsoft SQL服务器",
      "common": true
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1434",
      "name": "ms-sql-m",
      "description": "Microsoft SQL监视器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1494",
      "name": "ica",
      "description": "Citrix ICA客户"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1512",
      "name": "wins",
      "description": "Microsoft Windows互联网名称服务器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1524",
      "name": "ingreslock",
      "description": "Ingres数据库管理系统（DBMS）锁定服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1525",
      "name": "prospero-np",
      "description": "无特权的Prospero"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1645",
      "name": "datametrics[old-radius]",
      "description": "Datametrics/从前的radius项目"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1646",
      "name": "sa-msg-port[oldradacct]",
      "description": "sa-msg-port/从前的radacct项目"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1649",
      "name": "kermit",
      "description": "Kermit文件传输和管理服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1701",
      "name": "l2tp[l2f]",
      "description": "第2层隧道服务（LT2P）/第2层转发（L2F）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1718",
      "name": "h323gatedisc",
      "description": "H.323电讯守门装置发现机制"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1719",
      "name": "h323gatestat",
      "description": "H.323电讯守门装置状态"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1720",
      "name": "h323hostcall",
      "description": "H.323电讯主持电话设置"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1758",
      "name": "tftp-mcast",
      "description": "小文件FTP组播"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1759",
      "name": "mtftp",
      "description": "组播小文件FTP（MTFTP）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1789",
      "name": "hello",
      "description": "Hello路由器通信端口"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1812",
      "name": "radius",
      "description": "Radius拨号验证和记帐服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1813",
      "name": "radius-acct",
      "description": "Radius记帐"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1911",
      "name": "mtp",
      "description": "Starlight网络多媒体传输协议（MTP）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1985",
      "name": "hsrp",
      "description": "Cisco热备用路由器协议"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1986",
      "name": "licensedaemon",
      "description": "Cisco许可管理守护进程"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "1997",
      "name": "gdp-port",
      "description": "Cisco网关发现协议（GDP）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2049",
      "name": "nfs[nfsd]",
      "description": "网络文件系统（NFS）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2102",
      "name": "zephyr-srv",
      "description": "Zephyr通知传输和发送服务器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2103",
      "name": "zephyr-clt",
      "description": "Zephyr serv-hm连接"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2104",
      "name": "zephyr-hm",
      "description": "Zephyr主机管理器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2401",
      "name": "cvspserver",
      "description": "并行版本系统（CVS）客户/服务器操作"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2430/tcp",
      "name": "venus",
      "description": "用于Coda文件系统（codacon端口）的Venus缓存管理器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2430/udp",
      "name": "venus",
      "description": "用于Coda文件系统（callback/wbc interface界面）的Venus缓存管理器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2431/tcp",
      "name": "venus-se",
      "description": "Venus传输控制协议（TCP）的副作用"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2431/udp",
      "name": "venus-se",
      "description": "Venus用户数据报协议（UDP）的副作用"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2432/udp",
      "name": "codasrv",
      "description": "Coda文件系统服务器端口"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2433/tcp",
      "name": "codasrv-se",
      "description": "Coda文件系统TCP副作用"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2433/udp",
      "name": "codasrv-se",
      "description": "Coda文件系统UDP SFTP副作用"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2600",
      "name": "hpstgmgr[zebrasrv]",
      "description": "HPSTGMGR；Zebra选路"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2601",
      "name": "discp-client[zebra]",
      "description": "discp客户；Zebra集成的shell"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2602",
      "name": "discp-server[ripd]",
      "description": "discp服务器；选路信息协议守护进程（ripd）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2603",
      "name": "servicemeter[ripngd]",
      "description": "服务计量；用于IPv6的RIP守护进程"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2604",
      "name": "nsc-ccs[ospfd]",
      "description": "NSC CCS；开放式短路径优先守护进程（ospfd）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2605",
      "name": "nsc-posa",
      "description": "NSC POSA；边界网络协议守护进程（bgpd）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2606",
      "name": "netmon[ospf6d]",
      "description": "Dell Netmon；用于IPv6的OSPF守护进程（ospf6d）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "2809",
      "name": "corbaloc",
      "description": "公共对象请求代理体系（CORBA）命名服务定位器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "3130",
      "name": "icpv2",
      "description": "互联网缓存协议版本2（v2）；被Squid代理缓存服务器使用"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "3306",
      "name": "mysql",
      "description": "MySQL数据库服务",
      "common": true
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "3346",
      "name": "trnsprntproxy",
      "description": "Trnsprnt代理"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "4011",
      "name": "pxe",
      "description": "执行前环境（PXE）服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "4321",
      "name": "rwhois",
      "description": "远程Whois（rwhois）服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "4444",
      "name": "krb524",
      "description": "Kerberos版本5（v5）到版本4（v4）门票转换器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "5002",
      "name": "rfe",
      "description": "无射频以太网（RFE）音频广播系统"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "5308",
      "name": "cfengine",
      "description": "配置引擎（Cfengine）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "5999",
      "name": "cvsup[CVSup]",
      "description": "CVSup文件传输和更新工具"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "6000",
      "name": "x11[X]",
      "description": "X窗口系统服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7000",
      "name": "afs3-fileserver",
      "description": "Andrew文件系统（AFS）文件服务器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7001",
      "name": "afs3-callback",
      "description": "用于给缓存管理器回电的AFS端口"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7002",
      "name": "afs3-prserver",
      "description": "AFS用户和组群数据库"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7003",
      "name": "afs3-vlserver",
      "description": "AFS文件卷位置数据库"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7004",
      "name": "afs3-kaserver",
      "description": "AFS Kerberos验证服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7005",
      "name": "afs3-volser",
      "description": "AFS文件卷管理服务器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7006",
      "name": "afs3-errors",
      "description": "AFS错误解释服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7007",
      "name": "afs3-bos",
      "description": "AFS基本监查进程"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7008",
      "name": "afs3-update",
      "description": "AFS服务器到服务器更新器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "7009",
      "name": "afs3-rmtsys",
      "description": "AFS远程缓存管理器服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "9876",
      "name": "sd",
      "description": "会话指引器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "10080",
      "name": "amanda",
      "description": "高级Maryland自动网络磁盘归档器（Amanda）备份服务"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "11371",
      "name": "pgpkeyserver",
      "description": "良好隐私（PGP）/GNU隐私卫士（GPG）公钥服务器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "11720",
      "name": "h323callsigalt",
      "description": "H.323调用信号交替"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "13720",
      "name": "bprd",
      "description": "Veritas NetBackup请求守护进程（bprd）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "13721",
      "name": "bpdbm",
      "description": "Veritas NetBackup数据库管理器（bpdbm）"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "13722",
      "name": "bpjava-msvc",
      "description": "Veritas NetBackup Java/Microsoft Visual C++(MSVC)协议"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "13724",
      "name": "vnetd",
      "description": "Veritas网络工具"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "13782",
      "name": "bpcd",
      "description": "Vertias NetBackup"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "13783",
      "name": "vopied",
      "description": "Veritas VOPIED协议"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "22273",
      "name": "wnn6[wnn4]",
      "description": "假名/汉字转换系统"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "26000",
      "name": "quake",
      "description": "Quake（以及相关的）多人游戏服务器"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "26208",
      "name": "wnn6-ds",
      "description": "源站未提供说明"
    },
    {
      "group": "注册的端口（列举了由网络和软件社区向IANA提交的要在端口号码列表中正式注册的端口）",
      "port": "33434",
      "name": "traceroute",
      "description": "Traceroute网络跟踪工具"
    },
    {
      "group": "数据报传递协议端口（显示了一个和数据报传递协议（DDP）有关的端口列表。DDP在AppleTalk网络上被使用）",
      "port": "1/ddp",
      "name": "rtmp",
      "description": "路由表管理协议"
    },
    {
      "group": "数据报传递协议端口（显示了一个和数据报传递协议（DDP）有关的端口列表。DDP在AppleTalk网络上被使用）",
      "port": "2/ddp",
      "name": "nbp",
      "description": "名称绑定协议"
    },
    {
      "group": "数据报传递协议端口（显示了一个和数据报传递协议（DDP）有关的端口列表。DDP在AppleTalk网络上被使用）",
      "port": "4/ddp",
      "name": "echo",
      "description": "AppleTalk Echo协议"
    },
    {
      "group": "数据报传递协议端口（显示了一个和数据报传递协议（DDP）有关的端口列表。DDP在AppleTalk网络上被使用）",
      "port": "6/ddp",
      "name": "zip",
      "description": "区块信息协议"
    },
    {
      "group": "Kerberos（工程Athena/MIT）端口（和Kerberos网络验证协议相关的端口列表在标记的地方,v5代表Kerberos版本5协议,这些端口没有在IANA注册）",
      "port": "751",
      "name": "kerberos_master",
      "description": "Kerberos验证"
    },
    {
      "group": "Kerberos（工程Athena/MIT）端口（和Kerberos网络验证协议相关的端口列表在标记的地方,v5代表Kerberos版本5协议,这些端口没有在IANA注册）",
      "port": "752",
      "name": "passwd_server",
      "description": "Kerberos口令（kpasswd）服务器"
    },
    {
      "group": "Kerberos（工程Athena/MIT）端口（和Kerberos网络验证协议相关的端口列表在标记的地方,v5代表Kerberos版本5协议,这些端口没有在IANA注册）",
      "port": "754",
      "name": "krb5_prop",
      "description": "Kerberos v5从属传播"
    },
    {
      "group": "Kerberos（工程Athena/MIT）端口（和Kerberos网络验证协议相关的端口列表在标记的地方,v5代表Kerberos版本5协议,这些端口没有在IANA注册）",
      "port": "760",
      "name": "krbupdate[kreg]",
      "description": "Kerberos注册"
    },
    {
      "group": "Kerberos（工程Athena/MIT）端口（和Kerberos网络验证协议相关的端口列表在标记的地方,v5代表Kerberos版本5协议,这些端口没有在IANA注册）",
      "port": "1109",
      "name": "kpop",
      "description": "Kerberos邮局协议（KPOP）"
    },
    {
      "group": "Kerberos（工程Athena/MIT）端口（和Kerberos网络验证协议相关的端口列表在标记的地方,v5代表Kerberos版本5协议,这些端口没有在IANA注册）",
      "port": "2053",
      "name": "knetd",
      "description": "Kerberos多路分用器"
    },
    {
      "group": "Kerberos（工程Athena/MIT）端口（和Kerberos网络验证协议相关的端口列表在标记的地方,v5代表Kerberos版本5协议,这些端口没有在IANA注册）",
      "port": "2105",
      "name": "eklogin",
      "description": "Kerberos v5加密的远程登录（rlogin）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "15/tcp",
      "name": "netstat",
      "description": "网络状态（netstat）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "98/tcp",
      "name": "linuxconf",
      "description": "Linuxconf Linux管理工具"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "106",
      "name": "poppassd",
      "description": "邮局协议口令改变守护进程（POPPASSD）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "465/tcp",
      "name": "smtps",
      "description": "通过安全套接字层的简单邮件传输协议（SMTPS）",
      "common": true
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "616/tcp",
      "name": "gii",
      "description": "使用网关的（选路守护进程）互动界面"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "808",
      "name": "omirr[omirrd]",
      "description": "联机镜像（Omirr）文件镜像服务"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "871/tcp",
      "name": "supfileserv",
      "description": "软件升级协议（SUP）服务器"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "901/tcp",
      "name": "swat",
      "description": "Samba万维网管理工具（SWAT）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "953",
      "name": "rndc",
      "description": "Berkeley互联网名称域版本9（BIND 9）远程名称守护进程配置工具"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "1127",
      "name": "sufiledbg",
      "description": "软件升级协议（SUP）调试"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "1178/tcp",
      "name": "skkserv",
      "description": "简单假名到汉字（SKK）日文输入服务器"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "1313/tcp",
      "name": "xtel",
      "description": "法国Minitel文本信息系统"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "1529/tcp",
      "name": "support[prmsd,gnatsd]",
      "description": "GNATS错误跟踪系统"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "2003/tcp",
      "name": "cfinger",
      "description": "GNU Finger服务"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "2150",
      "name": "ninstall",
      "description": "网络安装服务"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "2988",
      "name": "afbackup",
      "description": "afbackup客户-服务器备份系统"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "3128/tcp",
      "name": "squid",
      "description": "Squid万维网代理缓存"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "3455",
      "name": "prsvp",
      "description": "RSVP端口"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "5432",
      "name": "postgres",
      "description": "PostgreSQL数据库",
      "common": true
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "4557/tcp",
      "name": "fax",
      "description": "FAX传输服务（旧服务）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "4559/tcp",
      "name": "hylafax",
      "description": "HylaFAX客户-服务器协议（新服务）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "5232",
      "name": "sgi-dgl",
      "description": "SGI分布式图形库"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "5354",
      "name": "noclog",
      "description": "NOCOL网络操作中心记录守护进程（noclogd）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "5355",
      "name": "hostmon",
      "description": "NOCOL网络操作中心主机监视"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "5680/tcp",
      "name": "canna",
      "description": "Canna日文字符输入界面"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "6010/tcp",
      "name": "x11-ssh-offset",
      "description": "安全Shell（SSH）X11转发偏移"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "6667",
      "name": "ircd",
      "description": "互联网中继聊天守护进程（ircd）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "7100/tcp",
      "name": "xfs",
      "description": "X字体服务器（XFS）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "7666/tcp",
      "name": "tircproxy",
      "description": "Tircproxy IRC代理服务"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "8008",
      "name": "http-alt",
      "description": "超文本传输协议（HTTP）的另一选择"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "8080",
      "name": "webcache",
      "description": "万维网（WWW）缓存服务",
      "common": true
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "8081",
      "name": "tproxy",
      "description": "透明代理"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "9100/tcp",
      "name": "jetdirect[laserjet,hplj]",
      "description": "Hewlett-Packard(HP)JetDirect网络打印服务"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "9359",
      "name": "mandelspawn[mandelbrot]",
      "description": "用于X窗口系统的并行Mandelbrot生成程序"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "10081",
      "name": "kamanda",
      "description": "使用Kerberos的Amanda备份服务"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "10082/tcp",
      "name": "amandaidx",
      "description": "Amanda备份服务"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "10083/tcp",
      "name": "amidxtape",
      "description": "Amanda备份服务"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "20011",
      "name": "isdnlog",
      "description": "综合业务数字网（ISDN）登录系统"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "20012",
      "name": "vboxd",
      "description": "ISDN音箱守护进程（vboxd）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "22305/tcp",
      "name": "wnn4_Kr",
      "description": "kWnn韩文输入系统"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "22289/tcp",
      "name": "wnn4_Cn",
      "description": "cWnn中文输入系统"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "22321/tcp",
      "name": "wnn4_Tw",
      "description": "tWnn中文输入系统（台湾）"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "24554",
      "name": "binkp",
      "description": "Binkley TCP/IP Fidonet邮寄程序守护进程"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "27374",
      "name": "asp",
      "description": "地址搜索协议"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "60177",
      "name": "tfido",
      "description": "Ifmail FidoNet兼容邮寄服务"
    },
    {
      "group": "未注册的端口（这些端口可能被安装在你红帽企业Linux系统上的服务或协议使用,或者它们是在红帽企业Linux和运行其它操作系统的机器通信所必需的端口）",
      "port": "60179",
      "name": "fido",
      "description": "FidoNet电子邮件和新闻网络"
    }
  ],
  "linux_cmd": [
    {
      "group": "系统信息",
      "command": "arch",
      "description": "显示机器的处理器架构（1）"
    },
    {
      "group": "系统信息",
      "command": "uname -m",
      "description": "显示机器的处理器架构（2）"
    },
    {
      "group": "系统信息",
      "command": "uname -r",
      "description": "显示正在使用的内核版本"
    },
    {
      "group": "系统信息",
      "command": "dmidecode -q",
      "description": "显示硬件系统部件 - (SMBIOS / DMI)"
    },
    {
      "group": "系统信息",
      "command": "hdparm -i /dev/hda",
      "description": "罗列一个磁盘的架构特性"
    },
    {
      "group": "系统信息",
      "command": "hdparm -tT /dev/sda",
      "description": "在磁盘上执行测试性读取操作"
    },
    {
      "group": "系统信息",
      "command": "cat /proc/cpuinfo",
      "description": "显示CPU info的信息",
      "common": true
    },
    {
      "group": "系统信息",
      "command": "cat /proc/interrupts",
      "description": "显示中断",
      "common": true
    },
    {
      "group": "系统信息",
      "command": "cat /proc/meminfo",
      "description": "校验内存使用",
      "common": true
    },
    {
      "group": "系统信息",
      "command": "cat /proc/swaps",
      "description": "显示哪些swap被使用",
      "common": true
    },
    {
      "group": "系统信息",
      "command": "cat /proc/version",
      "description": "显示内核的版本",
      "common": true
    },
    {
      "group": "系统信息",
      "command": "cat /proc/net/dev",
      "description": "显示网络适配器及统计",
      "common": true
    },
    {
      "group": "系统信息",
      "command": "cat /proc/mounts",
      "description": "显示已加载的文件系统",
      "common": true
    },
    {
      "group": "系统信息",
      "command": "lspci -tv",
      "description": "罗列 PCI 设备"
    },
    {
      "group": "系统信息",
      "command": "lsusb -tv",
      "description": "显示 USB 设备"
    },
    {
      "group": "系统信息",
      "command": "date",
      "description": "显示系统日期",
      "common": true
    },
    {
      "group": "系统信息",
      "command": "cal 2007",
      "description": "显示2007年的日历表"
    },
    {
      "group": "系统信息",
      "command": "date 041217002007.00",
      "description": "设置日期和时间 - 月日时分年.秒"
    },
    {
      "group": "系统信息",
      "command": "clock -w",
      "description": "将时间修改保存到 BIOS"
    },
    {
      "group": "系统关机 (关机、重启以及登出 )",
      "command": "shutdown -h now",
      "description": "关闭系统",
      "dangerNote": "会中断当前系统或服务，共享主机上执行前需确认影响范围和维护窗口。"
    },
    {
      "group": "系统关机 (关机、重启以及登出 )",
      "command": "init 0",
      "description": "关闭系统",
      "dangerNote": "会中断当前系统或服务，共享主机上执行前需确认影响范围和维护窗口。"
    },
    {
      "group": "系统关机 (关机、重启以及登出 )",
      "command": "telinit 0",
      "description": "关闭系统"
    },
    {
      "group": "系统关机 (关机、重启以及登出 )",
      "command": "shutdown -h hours:minutes &",
      "description": "按预定时间关闭系统",
      "dangerNote": "会中断当前系统或服务，共享主机上执行前需确认影响范围和维护窗口。"
    },
    {
      "group": "系统关机 (关机、重启以及登出 )",
      "command": "shutdown -c",
      "description": "取消按预定时间关闭系统",
      "dangerNote": "会中断当前系统或服务，共享主机上执行前需确认影响范围和维护窗口。"
    },
    {
      "group": "系统关机 (关机、重启以及登出 )",
      "command": "shutdown -r now",
      "description": "重启",
      "dangerNote": "会中断当前系统或服务，共享主机上执行前需确认影响范围和维护窗口。"
    },
    {
      "group": "系统关机 (关机、重启以及登出 )",
      "command": "reboot",
      "description": "重启",
      "dangerNote": "会中断当前系统或服务，共享主机上执行前需确认影响范围和维护窗口。"
    },
    {
      "group": "系统关机 (关机、重启以及登出 )",
      "command": "logout",
      "description": "注销"
    },
    {
      "group": "文件和目录",
      "command": "cd /home",
      "description": "进入 '/ home' 目录'"
    },
    {
      "group": "文件和目录",
      "command": "cd ..",
      "description": "返回上一级目录",
      "common": true
    },
    {
      "group": "文件和目录",
      "command": "cd ../..",
      "description": "返回上两级目录"
    },
    {
      "group": "文件和目录",
      "command": "cd",
      "description": "进入个人的主目录"
    },
    {
      "group": "文件和目录",
      "command": "cd ~user1",
      "description": "进入个人的主目录"
    },
    {
      "group": "文件和目录",
      "command": "cd -",
      "description": "返回上次所在的目录"
    },
    {
      "group": "文件和目录",
      "command": "pwd",
      "description": "显示工作路径",
      "common": true
    },
    {
      "group": "文件和目录",
      "command": "ls",
      "description": "查看目录中的文件",
      "common": true
    },
    {
      "group": "文件和目录",
      "command": "ls -F",
      "description": "查看目录中的文件"
    },
    {
      "group": "文件和目录",
      "command": "ls -l",
      "description": "显示文件和目录的详细资料"
    },
    {
      "group": "文件和目录",
      "command": "ls -a",
      "description": "显示隐藏文件"
    },
    {
      "group": "文件和目录",
      "command": "ls *[0-9]*",
      "description": "显示包含数字的文件名和目录名"
    },
    {
      "group": "文件和目录",
      "command": "tree",
      "description": "显示文件和目录由根目录开始的树形结构"
    },
    {
      "group": "文件和目录",
      "command": "lstree",
      "description": "显示文件和目录由根目录开始的树形结构"
    },
    {
      "group": "文件和目录",
      "command": "mkdir dir1",
      "description": "创建一个叫做 'dir1' 的目录'"
    },
    {
      "group": "文件和目录",
      "command": "mkdir dir1 dir2",
      "description": "同时创建两个目录"
    },
    {
      "group": "文件和目录",
      "command": "mkdir -p /tmp/dir1/dir2",
      "description": "创建一个目录树"
    },
    {
      "group": "文件和目录",
      "command": "rm -f file1",
      "description": "删除一个叫做 'file1' 的文件'"
    },
    {
      "group": "文件和目录",
      "command": "rmdir dir1",
      "description": "删除一个叫做 'dir1' 的目录'"
    },
    {
      "group": "文件和目录",
      "command": "rm -rf dir1",
      "description": "删除一个叫做 'dir1' 的目录并同时删除其内容",
      "dangerNote": "递归强制删除且通常不询问，路径或通配符错误可能造成不可逆数据丢失。"
    },
    {
      "group": "文件和目录",
      "command": "rm -rf dir1 dir2",
      "description": "同时删除两个目录及它们的内容",
      "dangerNote": "递归强制删除且通常不询问，路径或通配符错误可能造成不可逆数据丢失。"
    },
    {
      "group": "文件和目录",
      "command": "mv dir1 new_dir",
      "description": "重命名/移动 一个目录"
    },
    {
      "group": "文件和目录",
      "command": "cp file1 file2",
      "description": "复制一个文件"
    },
    {
      "group": "文件和目录",
      "command": "cp dir/* .",
      "description": "复制一个目录下的所有文件到当前工作目录"
    },
    {
      "group": "文件和目录",
      "command": "cp -a /tmp/dir1 .",
      "description": "复制一个目录到当前工作目录"
    },
    {
      "group": "文件和目录",
      "command": "cp -a dir1 dir2",
      "description": "复制一个目录"
    },
    {
      "group": "文件和目录",
      "command": "ln -s file1 lnk1",
      "description": "创建一个指向文件或目录的软链接"
    },
    {
      "group": "文件和目录",
      "command": "ln file1 lnk1",
      "description": "创建一个指向文件或目录的物理链接"
    },
    {
      "group": "文件和目录",
      "command": "touch -t 0712250000 file1",
      "description": "修改一个文件或目录的时间戳 - (YYMMDDhhmm)"
    },
    {
      "group": "文件和目录",
      "command": "iconv -l",
      "description": "列出已知的编码"
    },
    {
      "group": "文件和目录",
      "command": "iconv -f fromEncoding -t toEncoding inputFile > outputFile",
      "description": "改变字符的编码"
    },
    {
      "group": "文件和目录",
      "command": "find . -maxdepth 1 -name '*.jpg' -print -exec convert",
      "description": "批量调整当前目录中的文件大小并将其发送到缩略图目录（需要从ImageMagick转换）",
      "common": true
    },
    {
      "group": "文件搜索",
      "command": "find / -name file1",
      "description": "从 '/' 开始进入根文件系统搜索文件和目录",
      "common": true
    },
    {
      "group": "文件搜索",
      "command": "find / -user user1",
      "description": "搜索属于用户 'user1' 的文件和目录",
      "common": true
    },
    {
      "group": "文件搜索",
      "command": "find /home/user1 -name \\*.bin",
      "description": "在目录 '/ home/user1' 中搜索带有'.bin' 结尾的文件",
      "common": true
    },
    {
      "group": "文件搜索",
      "command": "find /usr/bin -type f -atime +100",
      "description": "搜索在过去100天内未被使用过的执行文件",
      "common": true
    },
    {
      "group": "文件搜索",
      "command": "find /usr/bin -type f -mtime -10",
      "description": "搜索在10天内被创建或者修改过的文件",
      "common": true
    },
    {
      "group": "文件搜索",
      "command": "find / -name \\*.rpm -exec chmod 755 '{}' \\;",
      "description": "搜索以 '.rpm' 结尾的文件并定义其权限",
      "common": true
    },
    {
      "group": "文件搜索",
      "command": "find / -xdev -name \\*.rpm",
      "description": "搜索以 '.rpm' 结尾的文件，忽略光驱、捷盘等可移动设备",
      "common": true
    },
    {
      "group": "文件搜索",
      "command": "locate \\*.ps",
      "description": "寻找以 '.ps' 结尾的文件 - 先运行 'updatedb' 命令"
    },
    {
      "group": "文件搜索",
      "command": "whereis halt",
      "description": "显示一个二进制文件、源码或man的位置",
      "dangerNote": "会中断当前系统或服务，共享主机上执行前需确认影响范围和维护窗口。"
    },
    {
      "group": "文件搜索",
      "command": "which halt",
      "description": "显示一个二进制文件或可执行文件的完整路径",
      "dangerNote": "会中断当前系统或服务，共享主机上执行前需确认影响范围和维护窗口。"
    },
    {
      "group": "挂载一个文件系统",
      "command": "mount /dev/hda2 /mnt/hda2",
      "description": "挂载一个叫做hda2的盘 - 确定目录 '/ mnt/hda2' 已经存在"
    },
    {
      "group": "挂载一个文件系统",
      "command": "umount /dev/hda2",
      "description": "卸载一个叫做hda2的盘 - 先从挂载点 '/ mnt/hda2' 退出"
    },
    {
      "group": "挂载一个文件系统",
      "command": "fuser -km /mnt/hda2",
      "description": "当设备繁忙时强制卸载"
    },
    {
      "group": "挂载一个文件系统",
      "command": "umount -n /mnt/hda2",
      "description": "运行卸载操作而不写入 /etc/mtab 文件- 当文件为只读或当磁盘写满时非常有用"
    },
    {
      "group": "挂载一个文件系统",
      "command": "mount /dev/fd0 /mnt/floppy",
      "description": "挂载一个软盘"
    },
    {
      "group": "挂载一个文件系统",
      "command": "mount /dev/cdrom /mnt/cdrom",
      "description": "挂载一个cdrom或dvdrom"
    },
    {
      "group": "挂载一个文件系统",
      "command": "mount /dev/hdc /mnt/cdrecorder",
      "description": "挂载一个cdrw或dvdrom"
    },
    {
      "group": "挂载一个文件系统",
      "command": "mount /dev/hdb /mnt/cdrecorder",
      "description": "挂载一个cdrw或dvdrom"
    },
    {
      "group": "挂载一个文件系统",
      "command": "mount -o loop file.iso /mnt/cdrom",
      "description": "挂载一个文件或ISO镜像文件"
    },
    {
      "group": "挂载一个文件系统",
      "command": "mount -t vfat /dev/hda5 /mnt/hda5",
      "description": "挂载一个Windows FAT32文件系统"
    },
    {
      "group": "挂载一个文件系统",
      "command": "mount /dev/sda1 /mnt/usbdisk",
      "description": "挂载一个usb 捷盘或闪存设备"
    },
    {
      "group": "挂载一个文件系统",
      "command": "mount -t smbfs -o username=user,password=pass //WinClient/share /mnt/share",
      "description": "挂载一个windows网络共享"
    },
    {
      "group": "磁盘空间",
      "command": "df -h",
      "description": "显示已经挂载的分区列表",
      "common": true
    },
    {
      "group": "磁盘空间",
      "command": "ls -lSr |more",
      "description": "以尺寸大小排列文件和目录"
    },
    {
      "group": "磁盘空间",
      "command": "du -sh dir1",
      "description": "估算目录 'dir1' 已经使用的磁盘空间'"
    },
    {
      "group": "磁盘空间",
      "command": "du -sk * | sort -rn",
      "description": "以容量大小为依据依次显示文件和目录的大小"
    },
    {
      "group": "磁盘空间",
      "command": "rpm -q -a --qf '%10{SIZE}t%{NAME}n' | sort -k1,1n",
      "description": "以大小为依据依次显示已安装的rpm包所使用的空间 (fedora, redhat类系统)"
    },
    {
      "group": "磁盘空间",
      "command": "dpkg-query -W -f='${Installed-Size;10}\\t${Package}\\n' | sort -k1,1n",
      "description": "以大小为依据显示已安装的deb包所使用的空间 (ubuntu, debian类系统)"
    },
    {
      "group": "用户和群组",
      "command": "groupadd group_name",
      "description": "创建一个新用户组"
    },
    {
      "group": "用户和群组",
      "command": "groupdel group_name",
      "description": "删除一个用户组",
      "dangerNote": "删除账号或用户组会影响登录、权限和文件归属，需先确认关联资源。"
    },
    {
      "group": "用户和群组",
      "command": "groupmod -n new_group_name old_group_name",
      "description": "重命名一个用户组"
    },
    {
      "group": "用户和群组",
      "command": "useradd -c \"Name Surname \" -g admin -d /home/user1 -s /bin/bash user1",
      "description": "创建一个属于 \"admin\" 用户组的用户"
    },
    {
      "group": "用户和群组",
      "command": "useradd user1",
      "description": "创建一个新用户"
    },
    {
      "group": "用户和群组",
      "command": "userdel -r user1",
      "description": "删除一个用户 ( '-r' 排除主目录)",
      "dangerNote": "删除账号或用户组会影响登录、权限和文件归属，需先确认关联资源。"
    },
    {
      "group": "用户和群组",
      "command": "usermod -c \"User FTP\" -g system -d /ftp/user1 -s /bin/nologin user1",
      "description": "修改用户属性"
    },
    {
      "group": "用户和群组",
      "command": "passwd",
      "description": "修改口令"
    },
    {
      "group": "用户和群组",
      "command": "passwd user1",
      "description": "修改一个用户的口令 (只允许root执行)"
    },
    {
      "group": "用户和群组",
      "command": "chage -E 2020-12-31 user1",
      "description": "设置用户口令的失效期限"
    },
    {
      "group": "用户和群组",
      "command": "pwck",
      "description": "检查 '/etc/passwd' 的文件格式和语法修正以及存在的用户"
    },
    {
      "group": "用户和群组",
      "command": "grpck",
      "description": "检查 '/etc/passwd' 的文件格式和语法修正以及存在的群组"
    },
    {
      "group": "用户和群组",
      "command": "newgrp group_name",
      "description": "登陆进一个新的群组以改变新创建文件的预设群组"
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "ls -lh",
      "description": "显示权限",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "ls /tmp | pr -T5 -W$COLUMNS",
      "description": "将终端划分成5栏显示"
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chmod ugo+rwx directory1",
      "description": "设置目录的所有人(u)、群组(g)以及其他人(o)以读（r ）、写(w)和执行(x)的权限",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chmod go-rwx directory1",
      "description": "删除群组(g)与其他人(o)对目录的读写执行权限",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chown user1 file1",
      "description": "改变一个文件的所有人属性",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chown -R user1 directory1",
      "description": "改变一个目录的所有人属性并同时改变改目录下所有文件的属性",
      "dangerNote": "递归修改权限或属主可能使系统文件不可用，执行前需确认路径。",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chgrp group1 file1",
      "description": "改变文件的群组"
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chown user1:group1 file1",
      "description": "改变一个文件的所有人和群组属性",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "find / -perm -u+s",
      "description": "罗列一个系统中所有使用了SUID控制的文件",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chmod u+s /bin/file1",
      "description": "设置一个二进制文件的 SUID 位 - 运行该文件的用户也被赋予和所有者同样的权限",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chmod u-s /bin/file1",
      "description": "禁用一个二进制文件的 SUID位",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chmod g+s /home/public",
      "description": "设置一个目录的SGID 位 - 类似SUID ，不过这是针对目录的",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chmod g-s /home/public",
      "description": "禁用一个目录的 SGID 位",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chmod o+t /home/public",
      "description": "设置一个文件的 STIKY 位 - 只允许合法所有人删除文件",
      "common": true
    },
    {
      "group": "文件的权限 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chmod o-t /home/public",
      "description": "禁用一个目录的 STIKY 位",
      "common": true
    },
    {
      "group": "文件的特殊属性 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chattr +a file1",
      "description": "只允许以追加方式读写文件"
    },
    {
      "group": "文件的特殊属性 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chattr +c file1",
      "description": "允许这个文件能被内核自动压缩/解压"
    },
    {
      "group": "文件的特殊属性 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chattr +d file1",
      "description": "在进行文件系统备份时，dump程序将忽略这个文件"
    },
    {
      "group": "文件的特殊属性 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chattr +i file1",
      "description": "设置成不可变的文件，不能被删除、修改、重命名或者链接"
    },
    {
      "group": "文件的特殊属性 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chattr +s file1",
      "description": "允许一个文件被安全地删除"
    },
    {
      "group": "文件的特殊属性 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chattr +S file1",
      "description": "一旦应用程序对这个文件执行了写操作，使系统立刻把修改的结果写到磁盘"
    },
    {
      "group": "文件的特殊属性 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "chattr +u file1",
      "description": "若文件被删除，系统会允许你在以后恢复这个被删除的文件"
    },
    {
      "group": "文件的特殊属性 - 使用 \"+\" 设置权限，使用 \"-\" 用于取消",
      "command": "lsattr",
      "description": "显示特殊的属性"
    },
    {
      "group": "打包和压缩文件",
      "command": "bunzip2 file1.bz2",
      "description": "解压一个叫做 'file1.bz2'的文件"
    },
    {
      "group": "打包和压缩文件",
      "command": "bzip2 file1",
      "description": "压缩一个叫做 'file1' 的文件"
    },
    {
      "group": "打包和压缩文件",
      "command": "gunzip file1.gz",
      "description": "解压一个叫做 'file1.gz'的文件"
    },
    {
      "group": "打包和压缩文件",
      "command": "gzip file1",
      "description": "压缩一个叫做 'file1'的文件",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "gzip -9 file1",
      "description": "最大程度压缩",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "rar a file1.rar test_file",
      "description": "创建一个叫做 'file1.rar' 的包"
    },
    {
      "group": "打包和压缩文件",
      "command": "rar a file1.rar file1 file2 dir1",
      "description": "同时压缩 'file1', 'file2' 以及目录 'dir1'"
    },
    {
      "group": "打包和压缩文件",
      "command": "rar x file1.rar",
      "description": "解压rar包"
    },
    {
      "group": "打包和压缩文件",
      "command": "unrar x file1.rar",
      "description": "解压rar包"
    },
    {
      "group": "打包和压缩文件",
      "command": "tar -cvf archive.tar file1",
      "description": "创建一个非压缩的 tarball",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "tar -cvf archive.tar file1 file2 dir1",
      "description": "创建一个包含了 'file1', 'file2' 以及 'dir1'的档案文件",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "tar -tf archive.tar",
      "description": "显示一个包中的内容",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "tar -xvf archive.tar",
      "description": "释放一个包",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "tar -xvf archive.tar -C /tmp",
      "description": "将压缩包释放到 /tmp目录下",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "tar -cvfj archive.tar.bz2 dir1",
      "description": "创建一个bzip2格式的压缩包",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "tar -jxvf archive.tar.bz2",
      "description": "解压一个bzip2格式的压缩包",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "tar -cvfz archive.tar.gz dir1",
      "description": "创建一个gzip格式的压缩包",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "tar -zxvf archive.tar.gz",
      "description": "解压一个gzip格式的压缩包",
      "common": true
    },
    {
      "group": "打包和压缩文件",
      "command": "zip file1.zip file1",
      "description": "创建一个zip格式的压缩包"
    },
    {
      "group": "打包和压缩文件",
      "command": "zip -r file1.zip file1 file2 dir1",
      "description": "将几个文件和目录同时压缩成一个zip格式的压缩包"
    },
    {
      "group": "打包和压缩文件",
      "command": "unzip file1.zip",
      "description": "解压一个zip格式压缩包"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -ivh package.rpm",
      "description": "安装一个rpm包"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -ivh --nodeps package.rpm",
      "description": "安装一个rpm包而忽略依赖关系警告"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -U package.rpm",
      "description": "更新一个rpm包但不改变其配置文件"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -F package.rpm",
      "description": "更新一个确定已经安装的rpm包"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -e package_name.rpm",
      "description": "删除一个rpm包"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -qa",
      "description": "显示系统中所有已经安装的rpm包"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -qa | grep httpd",
      "description": "显示所有名称中包含 \"httpd\" 字样的rpm包"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -qi package_name",
      "description": "获取一个已安装包的特殊信息"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -qg \"System Environment/Daemons\"",
      "description": "显示一个组件的rpm包"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -ql package_name",
      "description": "显示一个已经安装的rpm包提供的文件列表"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -qc package_name",
      "description": "显示一个已经安装的rpm包提供的配置文件列表"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -q package_name --whatrequires",
      "description": "显示与一个rpm包存在依赖关系的列表"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -q package_name --whatprovides",
      "description": "显示一个rpm包所占的体积"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -q package_name --scripts",
      "description": "显示在安装/删除期间所执行的脚本l"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -q package_name --changelog",
      "description": "显示一个rpm包的修改历史"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -qf /etc/httpd/conf/httpd.conf",
      "description": "确认所给的文件由哪个rpm包所提供"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -qp package.rpm -l",
      "description": "显示由一个尚未安装的rpm包提供的文件列表"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm --import /media/cdrom/RPM-GPG-KEY",
      "description": "导入公钥数字证书"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm --checksig package.rpm",
      "description": "确认一个rpm包的完整性"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -qa gpg-pubkey",
      "description": "确认已安装的所有rpm包的完整性"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -V package_name",
      "description": "检查文件尺寸、 许可、类型、所有者、群组、MD5检查以及最后修改时间"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -Va",
      "description": "检查系统中所有已安装的rpm包- 小心使用"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -Vp package.rpm",
      "description": "确认一个rpm包还未安装"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm2cpio package.rpm | cpio --extract --make-directories *bin*",
      "description": "从一个rpm包运行可执行文件"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpm -ivh /usr/src/redhat/RPMS/`arch`/package.rpm",
      "description": "从一个rpm源码安装一个构建好的包"
    },
    {
      "group": "RPM 包 - （Fedora, Redhat及类似系统）",
      "command": "rpmbuild --rebuild package_name.src.rpm",
      "description": "从一个rpm源码构建一个 rpm 包"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum install package_name",
      "description": "下载并安装一个rpm包"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum localinstall package_name.rpm",
      "description": "将安装一个rpm包，使用你自己的软件仓库为你解决所有依赖关系"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum update package_name.rpm",
      "description": "更新当前系统中所有安装的rpm包"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum update package_name",
      "description": "更新一个rpm包"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum remove package_name",
      "description": "删除一个rpm包"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum list",
      "description": "列出当前系统中安装的所有包"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum search package_name",
      "description": "在rpm仓库中搜寻软件包"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum clean packages",
      "description": "清理rpm缓存删除下载的包"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum clean headers",
      "description": "删除所有头文件"
    },
    {
      "group": "YUM 软件包升级器 - （Fedora, RedHat及类似系统）",
      "command": "yum clean all",
      "description": "删除所有缓存的包和头文件"
    },
    {
      "group": "DEB 包 (Debian, Ubuntu 以及类似系统)",
      "command": "dpkg -i package.deb",
      "description": "安装/更新一个 deb 包"
    },
    {
      "group": "DEB 包 (Debian, Ubuntu 以及类似系统)",
      "command": "dpkg -r package_name",
      "description": "从系统删除一个 deb 包"
    },
    {
      "group": "DEB 包 (Debian, Ubuntu 以及类似系统)",
      "command": "dpkg -l",
      "description": "显示系统中所有已经安装的 deb 包"
    },
    {
      "group": "DEB 包 (Debian, Ubuntu 以及类似系统)",
      "command": "dpkg -l | grep httpd",
      "description": "显示所有名称中包含 \"httpd\" 字样的deb包"
    },
    {
      "group": "DEB 包 (Debian, Ubuntu 以及类似系统)",
      "command": "dpkg -s package_name",
      "description": "获得已经安装在系统中一个特殊包的信息"
    },
    {
      "group": "DEB 包 (Debian, Ubuntu 以及类似系统)",
      "command": "dpkg -L package_name",
      "description": "显示系统中已经安装的一个deb包所提供的文件列表"
    },
    {
      "group": "DEB 包 (Debian, Ubuntu 以及类似系统)",
      "command": "dpkg --contents package.deb",
      "description": "显示尚未安装的一个包所提供的文件列表"
    },
    {
      "group": "DEB 包 (Debian, Ubuntu 以及类似系统)",
      "command": "dpkg -S /bin/ping",
      "description": "确认所给的文件由哪个deb包提供"
    },
    {
      "group": "APT 软件工具 (Debian, Ubuntu 以及类似系统)",
      "command": "apt-get install package_name",
      "description": "安装/更新一个 deb 包"
    },
    {
      "group": "APT 软件工具 (Debian, Ubuntu 以及类似系统)",
      "command": "apt-cdrom install package_name",
      "description": "从光盘安装/更新一个 deb 包"
    },
    {
      "group": "APT 软件工具 (Debian, Ubuntu 以及类似系统)",
      "command": "apt-get update",
      "description": "升级列表中的软件包"
    },
    {
      "group": "APT 软件工具 (Debian, Ubuntu 以及类似系统)",
      "command": "apt-get upgrade",
      "description": "升级所有已安装的软件"
    },
    {
      "group": "APT 软件工具 (Debian, Ubuntu 以及类似系统)",
      "command": "apt-get remove package_name",
      "description": "从系统删除一个deb包"
    },
    {
      "group": "APT 软件工具 (Debian, Ubuntu 以及类似系统)",
      "command": "apt-get check",
      "description": "确认依赖的软件仓库正确"
    },
    {
      "group": "APT 软件工具 (Debian, Ubuntu 以及类似系统)",
      "command": "apt-get clean",
      "description": "从下载的软件包中清理缓存"
    },
    {
      "group": "APT 软件工具 (Debian, Ubuntu 以及类似系统)",
      "command": "apt-cache search searched-package",
      "description": "返回包含所要搜索字符串的软件包名称"
    },
    {
      "group": "查看文件内容",
      "command": "cat file1",
      "description": "从第一个字节开始正向查看文件的内容",
      "common": true
    },
    {
      "group": "查看文件内容",
      "command": "tac file1",
      "description": "从最后一行开始反向查看一个文件的内容"
    },
    {
      "group": "查看文件内容",
      "command": "more file1",
      "description": "查看一个长文件的内容"
    },
    {
      "group": "查看文件内容",
      "command": "less file1",
      "description": "类似于 'more' 命令，但是它允许在文件中和正向操作一样的反向操作"
    },
    {
      "group": "查看文件内容",
      "command": "head -2 file1",
      "description": "查看一个文件的前两行",
      "common": true
    },
    {
      "group": "查看文件内容",
      "command": "tail -2 file1",
      "description": "查看一个文件的最后两行",
      "common": true
    },
    {
      "group": "查看文件内容",
      "command": "tail -f /var/log/messages",
      "description": "实时查看被添加到一个文件中的内容",
      "common": true
    },
    {
      "group": "文本处理",
      "command": "cat file1 | command( sed, grep, awk, grep, etc...) > result.txt",
      "description": "合并一个文件的详细说明文本，并将简介写入一个新文件中",
      "common": true
    },
    {
      "group": "文本处理",
      "command": "cat file1 | command( sed, grep, awk, grep, etc...) >> result.txt",
      "description": "合并一个文件的详细说明文本，并将简介写入一个已有的文件中",
      "common": true
    },
    {
      "group": "文本处理",
      "command": "grep Aug /var/log/messages",
      "description": "在文件 '/var/log/messages'中查找关键词\"Aug\"",
      "common": true
    },
    {
      "group": "文本处理",
      "command": "grep ^Aug /var/log/messages",
      "description": "在文件 '/var/log/messages'中查找以\"Aug\"开始的词汇",
      "common": true
    },
    {
      "group": "文本处理",
      "command": "grep [0-9] /var/log/messages",
      "description": "选择 '/var/log/messages' 文件中所有包含数字的行",
      "common": true
    },
    {
      "group": "文本处理",
      "command": "grep Aug -R /var/log/*",
      "description": "在目录 '/var/log' 及随后的目录中搜索字符串\"Aug\"",
      "common": true
    },
    {
      "group": "文本处理",
      "command": "sed 's/stringa1/stringa2/g' example.txt",
      "description": "将example.txt文件中的 \"string1\" 替换成 \"string2\""
    },
    {
      "group": "文本处理",
      "command": "sed '/^$/d' example.txt",
      "description": "从example.txt文件中删除所有空白行"
    },
    {
      "group": "文本处理",
      "command": "sed '/ *#/d; /^$/d' example.txt 从example.txt",
      "description": "文件中删除所有注释和空白行"
    },
    {
      "group": "文本处理",
      "command": "echo 'esempio' | tr '[:lower:]' '[:upper:]'",
      "description": "合并上下单元格内容"
    },
    {
      "group": "文本处理",
      "command": "sed -e '1d' result.txt",
      "description": "从文件example.txt 中排除第一行"
    },
    {
      "group": "文本处理",
      "command": "sed -n '/stringa1/p'",
      "description": "查看只包含词汇 \"string1\"的行"
    },
    {
      "group": "文本处理",
      "command": "sed -e 's/ *$//' example.txt",
      "description": "删除每一行最后的空白字符"
    },
    {
      "group": "文本处理",
      "command": "sed -e 's/stringa1//g' example.txt",
      "description": "从文档中只删除词汇 \"string1\" 并保留剩余全部"
    },
    {
      "group": "文本处理",
      "command": "sed -n '1,5p;5q' example.txt",
      "description": "查看从第一行到第5行内容"
    },
    {
      "group": "文本处理",
      "command": "sed -n '5p;5q' example.txt",
      "description": "查看第5行"
    },
    {
      "group": "文本处理",
      "command": "sed -e 's/00*/0/g' example.txt",
      "description": "用单个零替换多个零"
    },
    {
      "group": "文本处理",
      "command": "cat -n file1",
      "description": "标示文件的行数",
      "common": true
    },
    {
      "group": "文本处理",
      "command": "cat example.txt | awk 'NR%2==1'",
      "description": "删除example.txt文件中的所有偶数行",
      "common": true
    },
    {
      "group": "文本处理",
      "command": "echo a b c | awk '{print $1}'",
      "description": "查看一行第一栏"
    },
    {
      "group": "文本处理",
      "command": "echo a b c | awk '{print $1,$3}'",
      "description": "查看一行的第一和第三栏"
    },
    {
      "group": "文本处理",
      "command": "paste file1 file2",
      "description": "合并两个文件或两栏的内容"
    },
    {
      "group": "文本处理",
      "command": "paste -d '+' file1 file2",
      "description": "合并两个文件或两栏的内容，中间用\"+\"区分"
    },
    {
      "group": "文本处理",
      "command": "sort file1 file2",
      "description": "排序两个文件的内容"
    },
    {
      "group": "文本处理",
      "command": "sort file1 file2 | uniq",
      "description": "取出两个文件的并集(重复的行只保留一份)"
    },
    {
      "group": "文本处理",
      "command": "sort file1 file2 | uniq -u",
      "description": "删除交集，留下其他的行"
    },
    {
      "group": "文本处理",
      "command": "sort file1 file2 | uniq -d",
      "description": "取出两个文件的交集(只留下同时存在于两个文件中的文件)"
    },
    {
      "group": "文本处理",
      "command": "comm -1 file1 file2",
      "description": "比较两个文件的内容只删除 'file1' 所包含的内容"
    },
    {
      "group": "文本处理",
      "command": "comm -2 file1 file2",
      "description": "比较两个文件的内容只删除 'file2' 所包含的内容"
    },
    {
      "group": "文本处理",
      "command": "comm -3 file1 file2",
      "description": "比较两个文件的内容只删除两个文件共有的部分"
    },
    {
      "group": "字符设置和文件格式转换",
      "command": "dos2unix filedos.txt fileunix.txt",
      "description": "将一个文本文件的格式从MSDOS转换成UNIX"
    },
    {
      "group": "字符设置和文件格式转换",
      "command": "unix2dos fileunix.txt filedos.txt",
      "description": "将一个文本文件的格式从UNIX转换成MSDOS"
    },
    {
      "group": "字符设置和文件格式转换",
      "command": "recode ..HTML < page.txt > page.html",
      "description": "将一个文本文件转换成html"
    },
    {
      "group": "字符设置和文件格式转换",
      "command": "recode -l | more",
      "description": "显示所有允许的转换格式"
    },
    {
      "group": "文件系统分析",
      "command": "badblocks -v /dev/hda1",
      "description": "检查磁盘hda1上的坏磁块"
    },
    {
      "group": "文件系统分析",
      "command": "fsck /dev/hda1",
      "description": "修复/检查hda1磁盘上linux文件系统的完整性",
      "dangerNote": "文件系统修复通常应先卸载目标分区，避免在挂载状态下扩大损坏。"
    },
    {
      "group": "文件系统分析",
      "command": "fsck.ext2 /dev/hda1",
      "description": "修复/检查hda1磁盘上ext2文件系统的完整性"
    },
    {
      "group": "文件系统分析",
      "command": "e2fsck /dev/hda1",
      "description": "修复/检查hda1磁盘上ext2文件系统的完整性",
      "dangerNote": "文件系统修复通常应先卸载目标分区，避免在挂载状态下扩大损坏。"
    },
    {
      "group": "文件系统分析",
      "command": "e2fsck -j /dev/hda1",
      "description": "修复/检查hda1磁盘上ext3文件系统的完整性",
      "dangerNote": "文件系统修复通常应先卸载目标分区，避免在挂载状态下扩大损坏。"
    },
    {
      "group": "文件系统分析",
      "command": "fsck.ext3 /dev/hda1",
      "description": "修复/检查hda1磁盘上ext3文件系统的完整性"
    },
    {
      "group": "文件系统分析",
      "command": "fsck.vfat /dev/hda1",
      "description": "修复/检查hda1磁盘上fat文件系统的完整性"
    },
    {
      "group": "文件系统分析",
      "command": "fsck.msdos /dev/hda1",
      "description": "修复/检查hda1磁盘上dos文件系统的完整性"
    },
    {
      "group": "文件系统分析",
      "command": "dosfsck /dev/hda1",
      "description": "修复/检查hda1磁盘上dos文件系统的完整性",
      "dangerNote": "文件系统修复通常应先卸载目标分区，避免在挂载状态下扩大损坏。"
    },
    {
      "group": "初始化一个文件系统",
      "command": "mkfs /dev/hda1",
      "description": "在hda1分区创建一个文件系统",
      "dangerNote": "会改写设备或分区的文件系统元数据，执行前必须核对设备名并备份。"
    },
    {
      "group": "初始化一个文件系统",
      "command": "mke2fs /dev/hda1",
      "description": "在hda1分区创建一个linux ext2的文件系统",
      "dangerNote": "会改写设备或分区的文件系统元数据，执行前必须核对设备名并备份。"
    },
    {
      "group": "初始化一个文件系统",
      "command": "mke2fs -j /dev/hda1",
      "description": "在hda1分区创建一个linux ext3(日志型)的文件系统",
      "dangerNote": "会改写设备或分区的文件系统元数据，执行前必须核对设备名并备份。"
    },
    {
      "group": "初始化一个文件系统",
      "command": "mkfs -t vfat 32 -F /dev/hda1",
      "description": "创建一个 FAT32 文件系统",
      "dangerNote": "会改写设备或分区的文件系统元数据，执行前必须核对设备名并备份。"
    },
    {
      "group": "初始化一个文件系统",
      "command": "fdformat -n /dev/fd0",
      "description": "格式化一个软盘"
    },
    {
      "group": "初始化一个文件系统",
      "command": "mkswap /dev/hda3",
      "description": "创建一个swap文件系统",
      "dangerNote": "会改写设备或分区的文件系统元数据，执行前必须核对设备名并备份。"
    },
    {
      "group": "SWAP文件系统",
      "command": "mkswap /dev/hda3",
      "description": "创建一个swap文件系统",
      "dangerNote": "会改写设备或分区的文件系统元数据，执行前必须核对设备名并备份。"
    },
    {
      "group": "SWAP文件系统",
      "command": "swapon /dev/hda3",
      "description": "启用一个新的swap文件系统"
    },
    {
      "group": "SWAP文件系统",
      "command": "swapon /dev/hda2 /dev/hdb3",
      "description": "启用两个swap分区"
    },
    {
      "group": "备份",
      "command": "dump -0aj -f /tmp/home0.bak /home",
      "description": "制作一个 '/home' 目录的完整备份"
    },
    {
      "group": "备份",
      "command": "dump -1aj -f /tmp/home0.bak /home",
      "description": "制作一个 '/home' 目录的交互式备份"
    },
    {
      "group": "备份",
      "command": "restore -if /tmp/home0.bak",
      "description": "还原一个交互式备份"
    },
    {
      "group": "备份",
      "command": "rsync -rogpav --delete /home /tmp",
      "description": "同步两边的目录"
    },
    {
      "group": "备份",
      "command": "rsync -rogpav -e ssh --delete /home ip_address:/tmp",
      "description": "通过SSH通道rsync"
    },
    {
      "group": "备份",
      "command": "rsync -az -e ssh --delete ip_addr:/home/public /home/local",
      "description": "通过ssh和压缩将一个远程目录同步到本地目录"
    },
    {
      "group": "备份",
      "command": "rsync -az -e ssh --delete /home/local ip_addr:/home/public",
      "description": "通过ssh和压缩将本地目录同步到远程目录"
    },
    {
      "group": "备份",
      "command": "dd bs=1M if=/dev/hda | gzip | ssh user@ip_addr 'dd of=hda.gz'",
      "description": "通过ssh在远程主机上执行一次备份本地磁盘的操作",
      "dangerNote": "dd 会直接写入目标文件或设备，if/of 写反可能覆盖磁盘数据。"
    },
    {
      "group": "备份",
      "command": "dd if=/dev/sda of=/tmp/file1",
      "description": "备份磁盘内容到一个文件",
      "dangerNote": "dd 会直接写入目标文件或设备，if/of 写反可能覆盖磁盘数据。"
    },
    {
      "group": "备份",
      "command": "tar -Puf backup.tar /home/user",
      "description": "执行一次对 '/home/user' 目录的交互式备份操作",
      "common": true
    },
    {
      "group": "备份",
      "command": "( cd /tmp/local/ && tar c . ) | ssh -C user@ip_addr 'cd /home/share/ && tar x -p'",
      "description": "通过ssh在远程目录中复制一个目录内容"
    },
    {
      "group": "备份",
      "command": "( tar c /home ) | ssh -C user@ip_addr 'cd /home/backup-home && tar x -p'",
      "description": "通过ssh在远程目录中复制一个本地目录"
    },
    {
      "group": "备份",
      "command": "tar cf - . | (cd /tmp/backup ; tar xf - )",
      "description": "本地将一个目录复制到另一个地方，保留原有权限及链接",
      "common": true
    },
    {
      "group": "备份",
      "command": "find /home/user1 -name '*.txt' | xargs cp -av --target-directory=/home/backup/ --parents",
      "description": "从一个目录查找并复制所有以 '.txt' 结尾的文件到另一个目录",
      "common": true
    },
    {
      "group": "备份",
      "command": "find /var/log -name '*.log' | tar cv --files-from=- | bzip2 > log.tar.bz2",
      "description": "查找所有以 '.log' 结尾的文件并做成一个bzip包",
      "common": true
    },
    {
      "group": "备份",
      "command": "dd if=/dev/hda of=/dev/fd0 bs=512 count=1",
      "description": "做一个将 MBR (Master Boot Record)内容复制到软盘的动作",
      "dangerNote": "dd 会直接写入目标文件或设备，if/of 写反可能覆盖磁盘数据。"
    },
    {
      "group": "备份",
      "command": "dd if=/dev/fd0 of=/dev/hda bs=512 count=1",
      "description": "从已经保存到软盘的备份中恢复MBR内容",
      "dangerNote": "dd 会直接写入目标文件或设备，if/of 写反可能覆盖磁盘数据。"
    },
    {
      "group": "光盘",
      "command": "cdrecord -v gracetime=2 dev=/dev/cdrom -eject blank=fast -force",
      "description": "清空一个可复写的光盘内容",
      "dangerNote": "会清空可复写光盘内容，执行前需确认光盘设备与数据。"
    },
    {
      "group": "光盘",
      "command": "mkisofs /dev/cdrom > cd.iso",
      "description": "在磁盘上创建一个光盘的iso镜像文件"
    },
    {
      "group": "光盘",
      "command": "mkisofs /dev/cdrom | gzip > cd_iso.gz",
      "description": "在磁盘上创建一个压缩了的光盘iso镜像文件"
    },
    {
      "group": "光盘",
      "command": "mkisofs -J -allow-leading-dots -R -V \"Label CD\" -iso-level 4 -o ./cd.iso data_cd",
      "description": "创建一个目录的iso镜像文件"
    },
    {
      "group": "光盘",
      "command": "cdrecord -v dev=/dev/cdrom cd.iso",
      "description": "刻录一个ISO镜像文件"
    },
    {
      "group": "光盘",
      "command": "gzip -dc cd_iso.gz | cdrecord dev=/dev/cdrom -",
      "description": "刻录一个压缩了的ISO镜像文件",
      "common": true
    },
    {
      "group": "光盘",
      "command": "mount -o loop cd.iso /mnt/iso",
      "description": "挂载一个ISO镜像文件"
    },
    {
      "group": "光盘",
      "command": "cd-paranoia -B",
      "description": "从一个CD光盘转录音轨到 wav 文件中"
    },
    {
      "group": "光盘",
      "command": "cd-paranoia -- \"-3\"",
      "description": "从一个CD光盘转录音轨到 wav 文件中（参数-3）"
    },
    {
      "group": "光盘",
      "command": "cdrecord --scanbus",
      "description": "扫描总线以识别scsi通道"
    },
    {
      "group": "光盘",
      "command": "dd if=/dev/hdc | md5sum",
      "description": "校验一个设备的md5sum编码，例如一张 CD"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "dhclient eth0",
      "description": "以dhcp模式启用‘eth0’网络设备"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "ethtool eth0",
      "description": "显示网卡‘eth0’的流量统计"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "host www.example.com",
      "description": "查找主机名以解析名称与IP地址及镜像"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "hostname",
      "description": "显示主机名"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "ifconfig eth0",
      "description": "显示一个以太网卡的配置"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "ifconfig eth0 192.168.1.1 netmask 255.255.255.0",
      "description": "控制IP地址"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "ifconfig eth0 promisc",
      "description": "设置‘eth0’成混杂模式以嗅探数据包（sniffing）"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "ifdown eth0",
      "description": "禁用一个‘eth0’网络设备"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "ifup eth0",
      "description": "启用一个‘eth0’网络设备"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "ip link show",
      "description": "显示所有网络设备的连接状态"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "iwconfig eth1",
      "description": "显示一个无线网卡的配置"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "iwlist scan",
      "description": "显示无线网络"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "mii-tool eth0",
      "description": "显示‘eth0’的连接状态"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "netstat -tup",
      "description": "显示所有启用的网络连接和他们的PID"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "netstat -tup1",
      "description": "显示系统中所有监听的网络服务和他们的PID"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "netstat -rn",
      "description": "显示路由表，类似于“route -n”命令"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "nslookup www.example.com",
      "description": "查找主机名以解析名称与IP地址及镜像"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "route -n",
      "description": "显示路由表"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "route add -net 0/0 gw IP Gateway",
      "description": "控制预设网关"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "route add -net 192.168.0.0 netmask 255.255.0.0 gw 192.168.1.1",
      "description": "控制通向网络‘192.168.0.0/16’的静态路由"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "route del 0/0 gw IP gateway",
      "description": "删除静态路由"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "echo “1”> /proc/sys/net/ipv4/ip_foward",
      "description": "激活IP转发"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "tcpdump tcp port 80",
      "description": "显示所有HTTP回环"
    },
    {
      "group": "网络 - （以太网和WIFI无线）",
      "command": "whois www.example.com",
      "description": "在Whois数据库中查找"
    },
    {
      "group": "Microsoft Windows 网络",
      "command": "mount -t smbfs -o username=user,password=pass //WinClient/share/mnt/share",
      "description": "挂载一个windows网络共享"
    },
    {
      "group": "Microsoft Windows 网络",
      "command": "nbtscan ip addr",
      "description": "netbios名解析"
    },
    {
      "group": "Microsoft Windows 网络",
      "command": "nmblookup -A ip addr",
      "description": "netbios名解析"
    },
    {
      "group": "Microsoft Windows 网络",
      "command": "smbclient -L ip addr/hostname",
      "description": "显示一台windows主机的远程共享"
    },
    {
      "group": "Microsoft Windows 网络",
      "command": "smbget -Rr smb://ip addr/share",
      "description": "像wget一样能够通过smb从一台windows主机上下载文件"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t filter -L",
      "description": "显示过滤表的所有链路"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t nat -L",
      "description": "显示nat表的所有链路"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t filter -F",
      "description": "以过滤表为依据清理所有规则",
      "dangerNote": "防火墙规则变更可能立即中断远程连接，需准备带外或回滚规则。"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t nat -F",
      "description": "以nat表为依据清理所有规则",
      "dangerNote": "防火墙规则变更可能立即中断远程连接，需准备带外或回滚规则。"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t filter -X",
      "description": "删除所有由用户创建的链路"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t filter -A INPUT -p tcp --dport telnet -j ACCEPT",
      "description": "允许telnet接入",
      "dangerNote": "防火墙规则变更可能立即中断远程连接，需准备带外或回滚规则。"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t filter -A OUTPUT -p tcp --dport telnet -j DROP",
      "description": "阻止telnet接入",
      "dangerNote": "防火墙规则变更可能立即中断远程连接，需准备带外或回滚规则。"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t filter -A FORWARD -p tcp --dport pop3 -j ACCEPT",
      "description": "允许转发链路上的POP3连接",
      "dangerNote": "防火墙规则变更可能立即中断远程连接，需准备带外或回滚规则。"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t filter -A INPUT -j LOG --log-prefix",
      "description": "记录所有链路中被查封的包",
      "dangerNote": "防火墙规则变更可能立即中断远程连接，需准备带外或回滚规则。"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE",
      "description": "设置一个PAT（端口地址转换）在eth0掩盖发出包",
      "dangerNote": "防火墙规则变更可能立即中断远程连接，需准备带外或回滚规则。"
    },
    {
      "group": "IPTABLES(firewall)",
      "command": "iptables -t nat -A POSTROUTING -d 192.168.0.1 -p tcp -m tcp --dport 22-j DNAT --to-destination 10.0.0.2:22",
      "description": "将发往一个主机地址的包转向到其他主机",
      "dangerNote": "防火墙规则变更可能立即中断远程连接，需准备带外或回滚规则。"
    },
    {
      "group": "监视和调试",
      "command": "free -m",
      "description": "以兆为单位罗列RAM状态",
      "common": true
    },
    {
      "group": "监视和调试",
      "command": "kill -9 process id",
      "description": "强行关闭进程并结束它",
      "dangerNote": "强制终止进程不会给程序清理和落盘机会，应优先尝试正常终止信号。"
    },
    {
      "group": "监视和调试",
      "command": "kill -1 process id",
      "description": "强制一个进程重载其配置"
    },
    {
      "group": "监视和调试",
      "command": "last reboot",
      "description": "显示重启历史",
      "dangerNote": "会中断当前系统或服务，共享主机上执行前需确认影响范围和维护窗口。"
    },
    {
      "group": "监视和调试",
      "command": "lsmod",
      "description": "罗列状态的内核模块"
    },
    {
      "group": "监视和调试",
      "command": "lsof -p process id",
      "description": "罗列一个由进程打开的文件列表"
    },
    {
      "group": "监视和调试",
      "command": "lsof /home/user1",
      "description": "罗列所给系统路径中的所打开的文件的列表"
    },
    {
      "group": "监视和调试",
      "command": "ps -eafw",
      "description": "罗列linux任务"
    },
    {
      "group": "监视和调试",
      "command": "ps -e -o pid,args --forest",
      "description": "以分级的方式罗列linux任务"
    },
    {
      "group": "监视和调试",
      "command": "pstress",
      "description": "以树状图显示程序"
    },
    {
      "group": "监视和调试",
      "command": "smartctl -A /dev/hda",
      "description": "通过启用SMART监控硬盘设备的可靠性"
    },
    {
      "group": "监视和调试",
      "command": "smartctl -i /dev/hda",
      "description": "检查一个硬盘设备的SMART是否启用"
    },
    {
      "group": "监视和调试",
      "command": "strace -c ls >/dev/null",
      "description": "罗列系统calls made并用一个进程接收"
    },
    {
      "group": "监视和调试",
      "command": "strace -f -e open ls >/dev/null",
      "description": "罗列库调用"
    },
    {
      "group": "监视和调试",
      "command": "tail /var/log/dmesg",
      "description": "显示内核引导过程中的内部事件",
      "common": true
    },
    {
      "group": "监视和调试",
      "command": "tail /val/log/messages",
      "description": "显示系统事件",
      "common": true
    },
    {
      "group": "监视和调试",
      "command": "top",
      "description": "罗列使用CPU资源最多的linux任务",
      "common": true
    },
    {
      "group": "监视和调试",
      "command": "watch -n1 'cat /proc/interrupts'",
      "description": "罗列实时中断"
    },
    {
      "group": "其他常用命令",
      "command": "alias hh='history'",
      "description": "为命令history（历史）设置一个别名"
    },
    {
      "group": "其他常用命令",
      "command": "apropos ...keyword",
      "description": "罗列一个包括程序关键词的命令列表，当你仅知晓程序是干什么，而又不记得命令时特别有用"
    },
    {
      "group": "其他常用命令",
      "command": "chsh",
      "description": "改变shell命令"
    },
    {
      "group": "其他常用命令",
      "command": "chsh --list-shells",
      "description": "用于了解你是否必须远程连接到别的机器的不错的命令"
    },
    {
      "group": "其他常用命令",
      "command": "gpg -c filel",
      "description": "用GNU Privacy Guard加密一个文件"
    },
    {
      "group": "其他常用命令",
      "command": "gpg filel.gpg",
      "description": "用GNU Privacy Guard解密一个文件"
    }
  ],
  "git_cmd": [
    {
      "group": "配置与初始化",
      "command": "git config --global user.name \"你的姓名\"",
      "description": "设置当前用户的提交作者名称"
    },
    {
      "group": "配置与初始化",
      "command": "git config --global user.email \"you@example.com\"",
      "description": "设置当前用户的提交作者邮箱"
    },
    {
      "group": "配置与初始化",
      "command": "git config --list --show-origin",
      "description": "查看生效配置及其来源文件"
    },
    {
      "group": "配置与初始化",
      "command": "git init",
      "description": "在当前目录初始化 Git 仓库"
    },
    {
      "group": "配置与初始化",
      "command": "git clone <仓库地址>",
      "description": "克隆远程仓库到本地"
    },
    {
      "group": "日常变更",
      "command": "git status",
      "description": "查看工作区、暂存区和分支状态",
      "common": true
    },
    {
      "group": "日常变更",
      "command": "git add <路径>",
      "description": "将指定文件或目录加入暂存区",
      "common": true
    },
    {
      "group": "日常变更",
      "command": "git add -p",
      "description": "按代码块交互选择需要暂存的修改"
    },
    {
      "group": "日常变更",
      "command": "git diff",
      "description": "查看工作区相对暂存区的修改",
      "common": true
    },
    {
      "group": "日常变更",
      "command": "git diff --staged",
      "description": "查看暂存区相对最近提交的修改",
      "common": true
    },
    {
      "group": "日常变更",
      "command": "git commit -m \"提交说明\"",
      "description": "将暂存区内容提交到本地仓库",
      "common": true
    },
    {
      "group": "日常变更",
      "command": "git commit --amend",
      "description": "修改最近一次本地提交，已推送提交慎用",
      "dangerNote": "会替换最近一次提交；若该提交已推送，后续同步可能需要改写远程历史。"
    },
    {
      "group": "分支与切换",
      "command": "git branch",
      "description": "查看本地分支",
      "common": true
    },
    {
      "group": "分支与切换",
      "command": "git branch -a",
      "description": "查看本地和远程跟踪分支"
    },
    {
      "group": "分支与切换",
      "command": "git switch <分支名>",
      "description": "切换到已有分支",
      "common": true
    },
    {
      "group": "分支与切换",
      "command": "git switch -c <分支名>",
      "description": "创建并切换到新分支",
      "common": true
    },
    {
      "group": "分支与切换",
      "command": "git merge <分支名>",
      "description": "将指定分支合并到当前分支"
    },
    {
      "group": "分支与切换",
      "command": "git rebase <目标分支>",
      "description": "将当前提交变基到目标分支，共享历史慎用",
      "dangerNote": "变基会重写提交标识，已共享或已推送的提交应先与协作者确认。"
    },
    {
      "group": "分支与切换",
      "command": "git branch -d <分支名>",
      "description": "删除已合并的本地分支"
    },
    {
      "group": "远程同步",
      "command": "git remote -v",
      "description": "查看远程仓库地址"
    },
    {
      "group": "远程同步",
      "command": "git fetch --prune",
      "description": "获取远程更新并清理失效的远程跟踪引用",
      "common": true
    },
    {
      "group": "远程同步",
      "command": "git pull --ff-only",
      "description": "仅在可快进时拉取，避免隐式产生合并提交",
      "common": true
    },
    {
      "group": "远程同步",
      "command": "git push",
      "description": "推送当前分支已设置的 upstream",
      "common": true
    },
    {
      "group": "远程同步",
      "command": "git push -u origin <分支名>",
      "description": "推送分支并建立远程跟踪关系"
    },
    {
      "group": "历史与定位",
      "command": "git log --oneline --graph --decorate -20",
      "description": "以紧凑图形查看最近 20 条提交",
      "common": true
    },
    {
      "group": "历史与定位",
      "command": "git show <提交号>",
      "description": "查看指定提交的内容和差异"
    },
    {
      "group": "历史与定位",
      "command": "git blame <文件>",
      "description": "逐行查看文件最后修改来源"
    },
    {
      "group": "历史与定位",
      "command": "git log -S\"关键词\" -- <路径>",
      "description": "搜索增删指定内容的提交"
    },
    {
      "group": "历史与定位",
      "command": "git reflog",
      "description": "查看本地引用移动记录，辅助找回提交"
    },
    {
      "group": "撤销与恢复",
      "command": "git restore <路径>",
      "description": "丢弃指定路径的工作区修改",
      "dangerNote": "会丢弃指定路径尚未提交的工作区修改，执行前先用 git diff 确认。",
      "common": true
    },
    {
      "group": "撤销与恢复",
      "command": "git restore --staged <路径>",
      "description": "将指定路径移出暂存区，保留工作区修改",
      "common": true
    },
    {
      "group": "撤销与恢复",
      "command": "git revert <提交号>",
      "description": "用新提交反向撤销指定提交"
    },
    {
      "group": "撤销与恢复",
      "command": "git reset --soft <提交号>",
      "description": "移动分支引用并保留暂存区和工作区"
    },
    {
      "group": "撤销与恢复",
      "command": "git reset --hard <提交号>",
      "description": "强制对齐提交并丢弃未提交修改",
      "dangerNote": "会丢弃工作区和暂存区未提交修改，且通常无法通过 Git 恢复。"
    },
    {
      "group": "撤销与恢复",
      "command": "git checkout -- <路径>",
      "description": "旧式写法：覆盖指定路径的工作区修改",
      "dangerNote": "会用版本库内容覆盖工作区修改，优先使用 git restore 并确认路径。"
    },
    {
      "group": "暂存与标签",
      "command": "git stash push -m \"说明\"",
      "description": "暂存已跟踪文件修改并清理工作区",
      "common": true
    },
    {
      "group": "暂存与标签",
      "command": "git stash list",
      "description": "查看暂存记录"
    },
    {
      "group": "暂存与标签",
      "command": "git stash show -p stash@{0}",
      "description": "查看指定暂存记录的差异"
    },
    {
      "group": "暂存与标签",
      "command": "git stash apply stash@{0}",
      "description": "应用暂存修改但保留记录"
    },
    {
      "group": "暂存与标签",
      "command": "git stash pop",
      "description": "应用最近暂存修改，成功后删除记录",
      "dangerNote": "发生冲突时暂存记录可能保留，解决后需核对记录再决定是否删除。",
      "common": true
    },
    {
      "group": "暂存与标签",
      "command": "git tag -a <标签名> -m \"说明\"",
      "description": "创建带说明的标签"
    },
    {
      "group": "暂存与标签",
      "command": "git push origin <标签名>",
      "description": "推送指定标签到远程"
    },
    {
      "group": "清理与维护",
      "command": "git clean -nd",
      "description": "预演清理未跟踪文件和目录，不实际删除"
    },
    {
      "group": "清理与维护",
      "command": "git clean -fd",
      "description": "强制删除未跟踪文件和目录",
      "dangerNote": "会永久删除未跟踪文件；先运行 git clean -nd 预览，并确认 -x/-X 的影响。"
    },
    {
      "group": "清理与维护",
      "command": "git gc --prune=now",
      "description": "立即整理仓库对象，日常通常无需手动执行"
    },
    {
      "group": "远程同步",
      "command": "git push --force-with-lease",
      "description": "带远程引用校验的强制推送，仍会改写远程历史",
      "dangerNote": "比 --force 多一层远程引用校验，但仍会改写历史，共享分支需先协调。"
    }
  ]
}
