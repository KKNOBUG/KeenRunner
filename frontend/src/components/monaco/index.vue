<template>
  <div className="monaco-editor" ref="monacoEditorRef"></div>
</template>
<script setup name="monacoEditor">
/**
 * 通用 Monaco 编辑器封装
 *
 * 能力概览：
 * - 支持 v-model:value 双向绑定、props.options 透传 Monaco 配置
 * - 可选 Diff 双栏对比（isDiff + oldString）
 * - SQL：表字段智能补全、右键执行
 * - JSON：光标处 JsonPath 计算、右键复制路径
 * - 暴露 getValue / setValue / insertAtCursor 等供业务页插入代码片段
 */
import * as monaco from 'monaco-editor'
import editorWorker from '~/node_modules/monaco-editor/esm/vs/editor/editor.worker?worker';
import jsonWorker from '~/node_modules/monaco-editor/esm/vs/language/json/json.worker?worker';
import cssWorker from '~/node_modules/monaco-editor/esm/vs/language/css/css.worker?worker';
import htmlWorker from '~/node_modules/monaco-editor/esm/vs/language/html/html.worker?worker';
import tsWorker from '~/node_modules/monaco-editor/esm/vs/language/typescript/ts.worker?worker';

import {computed, onMounted, onUnmounted, reactive, ref, toRaw, watch} from 'vue'
import {useAppStore} from '@/store'
import SQLSnippets from "./core/sql.js"
import {getJsonPath} from '@/utils/common/jsonPath'
import commonFunction from "@/utils/common/commonFunction";
import {formatXmlPayload} from '@/utils/xmlPayload'

/** 应用是否处于深色模式（取全局偏好状态，深浅色切换时所有编辑器一起跟随） */
const appStore = useAppStore()
const isDark = computed(() => appStore.isDark)
/** Monaco 主题跟随应用深/浅色模式：深色→vs-dark，浅色→vs（Monaco 主题全局唯一，全部编辑器统一跟随避免互相覆盖） */
const resolvedTheme = computed(() => (isDark.value ? 'vs-dark' : 'vs'))

/**
 * Monaco Web Worker 环境配置（须在 create 编辑器之前设置）
 * 按语言类型加载对应 worker，避免主线程解析大文件时卡顿
 */
self.MonacoEnvironment = {
  getWorker(_, label) {
    if (label === 'json') {
      return new jsonWorker()
    }
    if (label === 'css' || label === 'scss' || label === 'less') {
      return new cssWorker()
    }
    if (label === 'html' || label === 'handlebars' || label === 'razor' || label === 'xml') {
      return new htmlWorker()
    }
    if (label === 'typescript' || label === 'javascript') {
      return new tsWorker()
    }
    return new editorWorker()
  }
}

/** 仅注册一次，避免重复 provider */
let xmlFormattingProvidersRegistered = false
const ensureXmlFormattingProviders = () => {
  if (xmlFormattingProvidersRegistered) return
  xmlFormattingProvidersRegistered = true
  monaco.languages.registerDocumentFormattingEditProvider('xml', {
    provideDocumentFormattingEdits(model) {
      const text = model.getValue()
      const pretty = formatXmlPayload(text)
      if (pretty == null || pretty === text) return []
      return [{ range: model.getFullModelRange(), text: pretty }]
    },
  })
  monaco.languages.registerDocumentRangeFormattingEditProvider('xml', {
    provideDocumentRangeFormattingEdits(model) {
      const text = model.getValue()
      const pretty = formatXmlPayload(text)
      if (pretty == null || pretty === text) return []
      return [{ range: model.getFullModelRange(), text: pretty }]
    },
  })
}

let iniFoldingProviderRegistered = false
const ensureIniFoldingProvider = () => {
  if (iniFoldingProviderRegistered) return
  iniFoldingProviderRegistered = true
  monaco.languages.registerFoldingRangeProvider('ini', {
    provideFoldingRanges(model) {
      const ranges = []
      let sectionStart = null
      for (let line = 1; line <= model.getLineCount(); line += 1) {
        if (/^\s*\[.*\]\s*$/.test(model.getLineContent(line).trim())) {
          if (sectionStart !== null && line - 1 > sectionStart) {
            ranges.push({ start: sectionStart, end: line - 1 })
          }
          sectionStart = line
        }
      }
      if (sectionStart !== null && model.getLineCount() > sectionStart) {
        ranges.push({ start: sectionStart, end: model.getLineCount() })
      }
      return ranges
    },
  })
}

const props = defineProps({
  /** @deprecated 与 value 二选一；当前实现以 value + update:value 为主 */
  modelValue: {
    type: String,
    default: '',
  },
  /** 编辑器绑定文本，变更时通过 update:value 回传父组件 */
  value: {
    type: String,
    default: '',
  },
  /** true 时使用 DiffEditor 左右对比，否则为单编辑器 */
  isDiff: {
    type: Boolean,
    default: false,
  },
  /** 是否只读（也可在 options.readOnly 中设置） */
  readOnly: {
    type: Boolean,
    default: false,
  },
  /** Diff 模式左侧原文（original） */
  oldString: {
    type: String,
    default: '',
  },
  /** Diff 模式右侧文案预留；当前 Diff 实现主要使用 value / oldString */
  newString: {
    type: String,
    default: '',
  },
  // 语言
  lang: {
    type: String,
    default: 'python',
  },
  /** Diff 左侧原始文本语言，缺省与当前编辑区一致 */
  originalLang: {
    type: String,
    default: '',
  },
  // 主题
  theme: {
    type: String,
    // vs：浅色默认主题（适合白天使用）
    // vs-dark：深色主题（VS Code 默认深色，推荐）
    // hc-black：高对比度黑色主题（适配视觉障碍用户）
    default: 'vs-dark',
  },
  //lineNumbers
  options: {
    type: Object,
    default: () => {
      return {}
    }
  },
  /** SQL 右键「执行」时调用的回调 */
  executeHandle: {
    type: Function,
  },
  /** 数据库列表（历史字段，补全主要使用 dbs） */
  dbList: {
    type: Array,
    default: () => []
  },
  /** SQL 补全：表别名列表或返回表别名的函数 */
  onInputTableAlia: {
    type: [Array, Function],
    default: () => []
  },
  /** SQL 补全：可选字段名列表 */
  onInputField: {
    type: Array,
    default: () => []
  },
  /** SQL 补全：库表结构 schema，变更时触发 watch 刷新 SQLSnippets */
  dbs: {
    type: Array,
    default: () => []
  }
})

/** 光标移动时向父组件上报偏移（JSON 场景） */
const emit = defineEmits(["on-cursor-change", "update:value"])

/** 普通模式下的 Monaco 编辑器实例；Diff 模式下为 DiffEditor 实例 */
const editor = ref(null)
/** 挂载 Monaco 的 DOM 容器 */
const monacoEditorRef = ref()
/** Diff 模式：左侧「原始」文本 Model */
const originalEditor = ref(null)
/** Diff 模式：右侧「修改后」文本 Model */
const modifiedEditor = ref(null)

/**
 * 组件内部运行时状态（非 props，随编辑生命周期变化）
 */
const state = reactive({
  /** SQL 智能提示实例；lang=sql 时由 SQLSnippets 提供表/字段补全，其它语言为 null */
  sqlSnippets: null,
  /**
   * 编辑器当前内容的快照，用于与 props.value 比对
   * 避免父组件回写时触发 watch → setValue → 再次 emit 的循环
   */
  contentBackup: null,
  /**
   * 是否正在通过 setValue / watch 程序化写入内容
   * 为 true 时 onDidChangeModelContent 不向父组件 emit，防止脏循环
   */
  isSettingContent: false,
  /**
   * 光标所在位置的 JsonPath 字符串（仅 lang=json 时由 getJsonPath 计算）
   * 供右键「复制 JsonPath」使用
   */
  jsonPath: null,
  /**
   * 传给 monaco.editor.create / createDiffEditor 的默认配置
   * 初始化时与 props.options 合并，运行时可通过 setOptions 再覆盖
   */
  options: {
    /** 编辑器初始文本，与 props.value 同步 */
    value: props.value,
    /** 配色主题：vs / vs-dark / hc-black */
    theme: props.theme,
    /** 是否开启自动索引（历史配置项，具体行为依赖 Monaco 版本） */
    autoIndex: true,
    /** 语法高亮与补全所用的语言 id，与 props.lang 一致 */
    language: props.lang,
    /** Tab 键触发补全 */
    tabCompletion: 'on',
    /** 光标移动时平滑动画 */
    cursorSmoothCaretAnimation: true,
    /** 粘贴时自动格式化 */
    formatOnPaste: true,
    /**
     * 滚轮缩放：触底时把滚轮事件交给外层页面，避免编辑器吃掉滚动
     * 返回 false 表示禁用 Monaco 默认 Ctrl+滚轮缩放
     */
    mouseWheelZoom: function (e) {
      const editor = e.target;
      const isAtBottom = editor.getScrollTop() >= editor.getScrollHeight() - editor.getLayoutInfo().height;
      if (isAtBottom) {
        e.browserEvent.stopPropagation();
      }
      return false;
    },
    /** 是否显示代码折叠控件 */
    folding: true,
    /** 输入时自动补全括号 */
    autoClosingBrackets: 'always',
    /** 覆盖输入时自动补全括号 */
    autoClosingOvertype: 'always',
    /** 输入时自动补全引号 */
    autoClosingQuotes: 'always',
    /** 容器尺寸变化时自动 layout（适配 flex / 抽屉等动态布局） */
    automaticLayout: 'always',
  }
})

/**
 * 创建或重建 Monaco 编辑器
 * - 注册语言与补全（SQL 走 SQLSnippets）
 * - 根据 isDiff 创建单编辑器或 Diff 双栏
 * - 绑定内容变更、自定义右键菜单与光标事件
 */
const completionDisposables = []

const disposeEditor = () => {
  while (completionDisposables.length) {
    completionDisposables.pop()?.dispose?.()
  }
  const diffOriginalModel = toRaw(originalEditor.value)?.getModel?.()
  const diffModifiedModel = toRaw(modifiedEditor.value)?.getModel?.()
  toRaw(editor.value)?.dispose()
  toRaw(originalEditor.value)?.dispose()
  toRaw(modifiedEditor.value)?.dispose()
  for (const model of [diffOriginalModel, diffModifiedModel]) {
    if (model && !model.isDisposed()) model.dispose()
  }
  editor.value = null
  originalEditor.value = null
  modifiedEditor.value = null
}

const initEditor = () => {
  let options = {...state.options, ...props.options, value: props.value}
  // 主题统一跟随应用深/浅色模式（覆盖外部传入的 theme，保证全部编辑器主题一致）
  options.theme = resolvedTheme.value
  state.contentBackup = props.value
  if (props.lang === 'xml') {
    ensureXmlFormattingProviders()
  }
  if (props.lang === 'ini') {
    ensureIniFoldingProvider()
  }
  state.sqlSnippets = new SQLSnippets(
      monaco,
      props.onInputField,
      props.onInputTableAlia,
      props.dbs
  )

  if (!monaco.languages.getLanguages().some((l) => l.id === props.lang)) {
    monaco.languages.register({id: props.lang})
  }
  completionDisposables.push(monaco.languages.registerCompletionItemProvider(
      props.lang,
      {
        async provideCompletionItems(model, position) {
          let suggestions = []
          switch (props.lang) {
            case "sql":
              return await state.sqlSnippets.provideCompletionItems(model, position)
            default:
              // language = pythonLanguage
              // language.keywords.forEach((item) => {
              //   suggestions.push({
              //     label: item,
              //     kind: monaco.languages.CompletionItemKind.Keyword,
              //     insertText: item
              //   });
              // })
              return {
                // suggestions: cloneDeep(vCompletion),//自定义代码补全
                suggestions: suggestions
              }
          }

        },
        triggerCharacters: ['.'],
      }
  ))
  if (props.isDiff) {
    editor.value = monaco.editor.createDiffEditor(monacoEditorRef.value, options)
    originalEditor.value = monaco.editor.createModel(props.oldString, props.originalLang || props.lang)
    modifiedEditor.value = monaco.editor.createModel(props.value, props.lang)
    toRaw(editor.value).setModel({
      original: toRaw(originalEditor.value),
      modified: toRaw(modifiedEditor.value)
    })
    const modifiedEditorInstance = toRaw(editor.value).getModifiedEditor()
    registerCustomEvent(modifiedEditorInstance)
    registerCustomEvent(toRaw(editor.value).getOriginalEditor())
    modifiedEditorInstance.updateOptions({readOnly: props.readOnly})
    toRaw(editor.value).getOriginalEditor().updateOptions({readOnly: true})
    modifiedEditorInstance.onDidChangeModelContent(() => {
      if (state.isSettingContent) return
      const content = modifiedEditorInstance.getValue()
      state.contentBackup = content
      emit("update:value", content)
    })
  } else {
    if (props.readOnly) {
      options.readOnly = true
    }
    editor.value = monaco.editor.create(monacoEditorRef.value, options)
    const editorInstance = toRaw(editor.value)
    registerCustomEvent(editorInstance)
    editorInstance.onDidChangeModelContent(() => {
      if (state.isSettingContent) return
      const content = editorInstance.getValue()
      state.contentBackup = content
      emit("update:value", content)
    })
  }
}

const getActiveEditor = () => {
  if (!editor.value) return null
  return props.isDiff ? toRaw(editor.value).getModifiedEditor() : toRaw(editor.value)
}

/** 读取当前编辑区全文，Diff 模式读取右侧修改区 */
const getValue = () => {
  return getActiveEditor()?.getValue() || ''
}

/** 用新字符串替换当前编辑区全部内容并保留编辑撤销栈 */
const setValue = (val) => {
  const activeEditor = getActiveEditor()
  if (!activeEditor) return
  const isReadOnly = activeEditor.getRawOptions().readOnly
  if (isReadOnly) {
    activeEditor.setValue(val)
  } else {
    const model = activeEditor.getModel()
    const undoStack = model.undoStack
    activeEditor.executeEdits("replaceText", [{
      range: model.getFullModelRange(),
      text: val,
      forceMoveMarkers: true
    }])
    model.undoStack = undoStack
  }
  setLineColor()
}

/** 返回当前选区内的文本；无选区时可能为空字符串 */
const getSelectionValue = () => {
  const activeEditor = getActiveEditor()
  if (!activeEditor) return ''
  return activeEditor.getModel().getValueInRange(activeEditor.getSelection())
}

/** 以纯文本替换当前选区，不解析编辑器代码片段占位符 */
const replaceSelection = (text) => {
  const activeEditor = getActiveEditor()
  if (!activeEditor || activeEditor.getRawOptions().readOnly) return
  activeEditor.executeEdits('replaceSelection', [{
    range: activeEditor.getSelection(),
    text,
    forceMoveMarkers: true,
  }])
  activeEditor.focus()
}

/** 在光标处插入文本（有选区则替换选区） */
const insertAtCursor = (text) => {
  if (!text || !editor.value || props.isDiff) return
  const activeEditor = getActiveEditor()
  const selection = activeEditor.getSelection()
  activeEditor.executeEdits('insertSnippet', [{
    range: selection,
    text,
    forceMoveMarkers: true,
  }])
  activeEditor.focus()
  const content = activeEditor.getValue()
  state.contentBackup = content
  emit('update:value', content)
}

/** 获取当前文档 Model（可访问 undoStack、offset 等底层 API） */
const getModel = () => {
  return getActiveEditor()?.getModel()
}

/** 使用 Monaco 原生格式化器处理当前编辑区 */
const formatDocument = async () => {
  const action = getActiveEditor()?.getAction('editor.action.formatDocument')
  if (!action) return false
  await action.run()
  return true
}

/** 折叠所有可折叠代码块 */
const foldAll = () => {
  getActiveEditor()?.getAction('editor.foldAll')?.run()
}

/** 展开所有已折叠代码块 */
const unfoldAll = () => {
  getActiveEditor()?.getAction('editor.unfoldAll')?.run()
}

/**
 * 为指定编辑器实例注册业务侧扩展能力
 * - JSON：右键复制 JsonPath、光标移动时计算 jsonPath / 上报 offset
 * - SQL：右键「执行」回调 props.executeHandle
 * - 通用：滚轮触底/触顶时事件冒泡给外层滚动容器
 */
const registerCustomEvent = (editor) => {
  if (props.lang === 'json') {
    editor.addAction({
      id: 'json-path', // action unique id
      label: '复制 JsonPath', // action 在右键时展示的名称
      precondition: null,
      keybindingContext: "editorLangId == 'json'",
      contextMenuGroupId: 'navigation',// 右键展示位置
      // keybindings: [
      //   monaco.KeyMod.chord(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyJ)
      // ],
      run: copyToClipboard
    })
  }

  if (props.lang === 'sql') {
    editor.addAction({
      id: 'executeSql', // action unique id
      label: '执行', // action 在右键时展示的名称
      precondition: null,
      keybindingContext: "editorLangId == 'sql'",
      contextMenuGroupId: 'navigation',// 右键展示位置
      run: () => {
        if (props.executeHandle) props.executeHandle()
      }
    })

  }

  editor.onDidChangeCursorPosition((event) => {
    if (!props.isDiff) {
      let value = getValue()
      let offSet = toRaw(getModel()).getOffsetAt(event.position)
      let language = props.lang;

      if (props.value !== value && language === 'json') {
        emit('on-cursor-change', {offSet: offSet})
      }
      if (language === 'json' && offSet !== 0) {
        state.jsonPath = getJsonPath(value, offSet)
        // emit('on-jsonpath-change', {jsonPath: state.jsonPath})
      }
    }
  })

  editor.onMouseWheel((e) => {
    const scrollTop = editor.getScrollTop();
    const scrollHeight = editor.getScrollHeight();
    const clientHeight = editor.getLayoutInfo().height;
    // 获取鼠标滚轮事件信息
    const deltaY = e.deltaY; // 获取滚轮的垂直滚动方向
    if ((deltaY > 0 && scrollTop + clientHeight >= scrollHeight) || (deltaY < 0 && scrollTop === 0)) {
      // 如果触底或触顶，则执行外部容器的滚动事件
      // 可以模拟滚动或者执行其他滚动事件相关的操作
      // 阻止编辑器默认的滚轮事件，以防止冲突
      e.stopPropagation();
      // e.preventDefault()

    }
  });


}

/** JSON 右键菜单：将 state.jsonPath 复制到剪贴板 */
const copyToClipboard = () => {
  if (state.jsonPath) {
    commonFunction().copyText(state.jsonPath, `复制成功 🎉  ${state.jsonPath}`)
  } else {
    $message.warning("没有可复制的路径...");
  }
}

/**
 * 为首行/次行添加高亮装饰（橙色背景）
 * 用于 setValue 后视觉标记变更区域，具体范围目前写死为 1～2 行
 */
const setLineColor = () => {
  getActiveEditor()?.createDecorationsCollection([
    {
      options: {
        // className: 'monaco-content-class',
        isWholeLine: true,
        backgroundColor: '#FFA500'
      },
      // 装饰位置
      range: {
        startColumn: 1,
        endColumn: 30,
        startLineNumber: 1,
        endLineNumber: 2
      }
    }
  ])
}

/**
 * 运行时合并并应用 Monaco 配置项（字体、只读、minimap 等）
 * @param {Object} options 本次要覆盖的选项，会与 props.options 一起传入 updateOptions
 */
const setOptions = (options = {}) => {
  toRaw(editor.value).updateOptions({
    ...props.options,
    ...options,
  });
}

/** 父组件 value 变化时同步到编辑器（与 contentBackup 比较，跳过由本组件触发的回写） */
watch(
    () => props.value,
    (newVal) => {
      if (state.contentBackup !== newVal) {
        try {
          state.isSettingContent = true;
          setValue(newVal)
        } finally {
          state.isSettingContent = false;
        }
        state.contentBackup = newVal;
      }

    },
    {deep: true}
)

/** 语言切换时更新 Model 的 languageId（Diff 模式暂未处理双栏） */
watch(
    () => props.lang,
    (newVal) => {
      if (newVal === 'xml') {
        ensureXmlFormattingProviders()
      }
      if (newVal === 'ini') {
        ensureIniFoldingProvider()
      }
      if (props.isDiff) {
        monaco.editor.setModelLanguage(toRaw(modifiedEditor.value), newVal)
      } else {
        monaco.editor.setModelLanguage(toRaw(editor.value).getModel(), newVal)
      }
    },
    {deep: true}
)
/** Diff 左侧语言独立更新，避免当前内容转换后污染原始快照 */
watch(
    () => props.originalLang,
    (newVal) => {
      if (props.isDiff && originalEditor.value && newVal) {
        monaco.editor.setModelLanguage(toRaw(originalEditor.value), newVal)
      }
    },
    {deep: true}
)
/** 应用深/浅色模式切换时全局切换 Monaco 主题 */
watch(
    isDark,
    () => {
      monaco.editor.setTheme(resolvedTheme.value)
    }
)
/** Diff / 普通模式切换时销毁旧实例与双栏 Model，再按最新内容初始化 */
watch(
    () => props.isDiff,
    () => {
      disposeEditor()
      initEditor()
    },
    {deep: true}
)
/** Diff 模式：左侧原始文本随 props.oldString 更新 */
watch(
    () => props.oldString,
    (newVal) => {
      if (props.isDiff && originalEditor.value) {
        toRaw(originalEditor.value).setValue(newVal)
      }
    },
    {deep: true}
)

/** 只读状态变化时同步到编辑器（单栏 / Diff 双栏） */
watch(
    () => props.readOnly,
    (readOnly) => {
      if (!editor.value) return
      if (props.isDiff) {
        toRaw(editor.value).getModifiedEditor()?.updateOptions({ readOnly })
        toRaw(editor.value).getOriginalEditor()?.updateOptions({ readOnly: true })
      } else {
        toRaw(editor.value).updateOptions({ readOnly })
      }
    }
)

/** SQL 场景：库表元数据变化时刷新补全数据源 */
watch(
    () => props.dbs,
    () => {
      state.sqlSnippets.setDbSchema(props.dbs)
    },
    {deep: true}
)

onMounted(() => {
  initEditor()
  monaco.editor.setTheme(resolvedTheme.value)
})

/** 组件卸载时释放编辑器实例与 Diff Model，避免内存泄漏 */
onUnmounted(disposeEditor)

/** 供父组件通过 ref 调用的公开 API */
defineExpose({
  getValue,
  getModel,
  setValue,
  foldAll,
  unfoldAll,
  getSelectionValue,
  replaceSelection,
  insertAtCursor,
  formatDocument,
})
</script>
<style>
.monaco-editor {
  width: 100%;
  height: 100%;
}

.monaco-content-class {
  background-color: #FFA500;
  opacity: 0.5;
}
</style>
