/**
 * 步骤树：后端数据 ↔ 前端树节点（执行配置弹窗、用例编辑页共用）
 */

/** 步骤类型是否允许挂子节点 */
const stepDefinitions = {
  user_variables: { allowChildren: false },
  if: { allowChildren: true },
  wait: { allowChildren: false },
  loop: { allowChildren: true },
  tcp: { allowChildren: false },
  http: { allowChildren: false },
  code: { allowChildren: false },
  database: { allowChildren: false },
  redis: { allowChildren: false },
  file_transfer: { allowChildren: false },
  quote_public_script: { allowChildren: false },
  quote_public_api: { allowChildren: false },
  assert: { allowChildren: false },
  extract: { allowChildren: false },
}

let localStepSeed = 0
/**
 * 本地临时步骤 id。
 *
 * 不能再生成 `step-${数字}`：后端步骤也会映射成 `step-${step_id}`，页面里新增第一个步骤
 * 恰好得到 step-1000 时，会与既有步骤同键，选中后 findStep 命中的是另一个节点
 * （表现为点引用步骤却显示用户变量/其他步骤的编辑页）。
 */
export function genLocalStepId() {
  localStepSeed += 1
  return `local-step-${Date.now().toString(36)}-${localStepSeed}`
}

/** 后端 step_type 枚举文案 → 前端本地 type */
export const backendTypeToLocal = (step_type) => {
  switch (step_type) {
    case '用户变量':
      return 'user_variables'
    case 'TCP请求':
      return 'tcp'
    case 'HTTP请求':
      return 'http'
    case '代码请求(Python)':
      return 'code'
    case '条件分支':
      return 'if'
    case '等待控制':
      return 'wait'
    case '循环结构':
      return 'loop'
    case '引用公共脚本':
      return 'quote_public_script'
    case '引用公共接口':
      return 'quote_public_api'
    case '数据库请求':
      return 'database'
    case 'Redis请求':
      return 'redis'
    case '文件传输':
      return 'file_transfer'
    case '断言':
      return 'assert'
    case '提取':
      return 'extract'
    default:
      return 'code'
  }
}

/**
 * 归一化请求体：后端 request_body 既可能是对象，也可能是 JSON 字符串（TEXT 列存储），
 * 统一转换为对象，兼容两种形态，提高健壮性。
 */
const normalizeRequestBody = (value) => {
  if (value == null) return {}
  if (typeof value === 'object') return value
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (!trimmed) return {}
    try {
      const parsed = JSON.parse(trimmed)
      return parsed && typeof parsed === 'object' ? parsed : {}
    } catch {
      return {}
    }
  }
  return {}
}

/** 前序遍历步骤树 */
export function forEachStep(list, fn) {
  if (!list || !Array.isArray(list)) return
  for (const step of list) {
    fn(step)
    if (step.children?.length) forEachStep(step.children, fn)
  }
}

/** 引用类步骤判断：引用公共脚本 / 引用公共接口 */
export const isQuoteStepType = (type) => type === 'quote_public_script' || type === 'quote_public_api'

/** 将后端步骤转为前端树节点（含 original、step_is_skipped，供编辑页与执行配置共用） */
export function mapBackendStep(step) {
  if (!step || !step.step_type) return null
  const localType = backendTypeToLocal(step.step_type)
  const stepId =
      step.step_code ||
      (step.step_id != null ? `step-${step.step_id}` : step.id != null ? `step-${step.id}` : genLocalStepId())
  const base = {
    id: stepId,
    type: localType,
    name: step.step_name || step.step_type || '步骤',
    step_is_skipped: !!step.step_is_skipped,
    config: {},
    original: {
      ...step,
      id: step.step_id || step.id || null,
      step_code: step.step_code || null,
      step_is_skipped: !!step.step_is_skipped,
      children: undefined,
      quote_steps: step.quote_steps || [],
    },
  }

  if (localType === 'loop') {
    base.config = {
      loop_mode: step.loop_mode || '次数循环',
      loop_on_error: step.loop_on_error || '继续下一次循环',
      loop_maximums: step.loop_maximums != null && step.loop_maximums !== '' ? String(step.loop_maximums) : null,
      loop_interval: step.loop_interval ? Number(step.loop_interval) : 0,
      loop_iterable: step.loop_iterable || '',
      loop_timeout: step.loop_timeout ? Number(step.loop_timeout) : 0,
      loop_index: step.loop_index || 'loop_index',
      loop_key: step.loop_key || 'loop_key',
      loop_value: step.loop_value || 'loop_value',
    }
    if (step.loop_conditions && typeof step.loop_conditions === 'object' && !Array.isArray(step.loop_conditions)) {
      const condition = step.loop_conditions
      base.config.condition_expr = condition.condition_expr != null ? String(condition.condition_expr) : ''
      base.config.condition_compare = condition.condition_compare || '不为空'
      base.config.condition_value = condition.condition_value != null ? String(condition.condition_value) : ''
    } else {
      base.config.condition_expr = ''
      base.config.condition_compare = '不为空'
      base.config.condition_value = ''
    }
    base.children = []
  } else if (localType === 'code') {
    base.config = {
      step_name: step.step_name || '',
      code: step.code || '',
      assert_validators: Array.isArray(step.assert_validators) ? step.assert_validators : [],
    }
  } else if (localType === 'tcp') {
    const argsType = (step.request_args_type || '').toString().toLowerCase()
    const requestArgsType = ['xml', 'json', 'raw'].includes(argsType) ? argsType : 'xml'
    base.config = {
      step_name: step.step_name || '',
      step_desc: step.step_desc || '',
      request_project_id: step.request_project_id ?? null,
      request_config_mode: step.request_config_mode ?? null,
      data_source_id: step.data_source_id ?? null,
      data_source_name: step.data_source_name || '',
      data_source_desc: step.data_source_desc || '',
      request_args_type: requestArgsType,
      request_text: step.request_text || null,
      data: normalizeRequestBody(step.request_body),
      extract_variables: Array.isArray(step.extract_variables) ? step.extract_variables : [],
      assert_validators: Array.isArray(step.assert_validators) ? step.assert_validators : [],
      // TCP帧配置：value 与后端枚举展示值同源，缺省与后端引擎默认行为一致。
      // 位数回显已保存值；未保存(NULL)时按进制数回退：非「不使用」显示引擎生效默认8，「不使用」显示空
      tcp_radix: step.tcp_radix || '10进制',
      tcp_radix_length: step.tcp_radix_length ?? ((step.tcp_radix ?? '10进制') !== '不使用' ? 8 : null),
      tcp_datagram_length: step.tcp_datagram_length || '不包含长度位',
      // 结束符原样透传：null=未选择（请求结束符由编辑面板按默认\r\n兜底；响应结束符留空保存即落库null），
      // 禁止把null强转「无」，否则字面量「无」会被当自定义文本原样落库
      tcp_request_end_symbol: step.tcp_request_end_symbol || null,
      tcp_response_end_symbol: step.tcp_response_end_symbol || null,
      tcp_response_timeout: step.tcp_response_timeout ?? 5,
      tcp_connect_type: step.tcp_connect_type || '短连接',
      tcp_encoding: step.tcp_encoding || 'UTF-8',
      tcp_hex_string: step.tcp_hex_string ?? false,
    }
  } else if (localType === 'http') {
    base.config = {
      step_name: step.step_name || '',
      step_desc: step.step_desc || '',
      method: step.request_method || 'POST',
      url: step.request_url || '',
      request_args_type: step.request_args_type || 'none',
      request_project_id: step.request_project_id ?? null,
      request_config_mode: step.request_config_mode ?? null,
      data_source_id: step.data_source_id ?? null,
      data_source_name: step.data_source_name || '',
      data_source_desc: step.data_source_desc || '',
      params: Array.isArray(step.request_params) ? step.request_params : [],
      data: normalizeRequestBody(step.request_body),
      headers: Array.isArray(step.request_header) ? step.request_header : [],
      form_data: Array.isArray(step.request_form_data) ? step.request_form_data : [],
      form_urlencoded: Array.isArray(step.request_form_urlencoded) ? step.request_form_urlencoded : [],
      request_text: step.request_text || null,
      defined_variables: Array.isArray(step.defined_variables) ? step.defined_variables : [],
      extract_variables: Array.isArray(step.extract_variables) ? step.extract_variables : [],
      assert_validators: Array.isArray(step.assert_validators) ? step.assert_validators : [],
    }
  } else if (localType === 'if') {
    // 展示名固定为「条件分支」，忽略历史落库的 IF/ELIF/ELSE 后缀
    base.name = '条件分支'
    const rawBranches = Array.isArray(step.branch_items) ? step.branch_items : null
    if (rawBranches && rawBranches.length > 0) {
      base.config = {
        branch_items: rawBranches.map(b => ({
          _key: genLocalStepId(),
          branch_type: b.branch_type || 'if',
          branch_conditions: b.branch_conditions && typeof b.branch_conditions === 'object' ? {
            condition_expr: b.branch_conditions.condition_expr != null ? String(b.branch_conditions.condition_expr) : '',
            condition_compare: b.branch_conditions.condition_compare || '不为空',
            condition_value: b.branch_conditions.condition_value != null ? String(b.branch_conditions.condition_value) : '',
          } : null,
          branch_desc: b.branch_desc || '',
        })),
      }
      const branchChildren = []
      rawBranches.forEach((b, bi) => {
        if (Array.isArray(b.branch_children)) {
          b.branch_children.forEach(child => {
            const mapped = mapBackendStep(child)
            if (mapped) {
              mapped.branch_index = bi
              branchChildren.push(mapped)
            }
          })
        }
      })
      base.children = branchChildren
      base.original.children = branchChildren
      base.original.branch_items = step.branch_items
      return base
    }
    base.config = {
      branch_items: [{
        _key: genLocalStepId(),
        branch_type: 'if',
        branch_conditions: {
          condition_expr: '',
          condition_compare: '不为空',
          condition_value: '',
        },
        branch_desc: '',
      }],
    }
    base.children = []
  } else if (localType === 'wait') {
    base.config = { seconds: step.wait || 0 }
  } else if (localType === 'user_variables') {
    base.config = {
      step_name: step.step_name || '',
      step_desc: step.step_desc || '',
      session_variables: Array.isArray(step.session_variables) ? step.session_variables : [],
    }
  } else if (localType === 'quote_public_script' || localType === 'quote_public_api') {
    base.config = {
      quote_case_id: step.quote_case_id ?? null,
      step_name: step.step_name || (step.quote_case?.case_name || (localType === 'quote_public_api' ? '引用公共接口' : '引用公共脚本')),
    }
    // 引用公共接口：追加的三容器字段进入 config 供编辑回显（引用公共脚本保持不可追加）
    if (localType === 'quote_public_api') {
      base.config.defined_variables = Array.isArray(step.defined_variables) ? step.defined_variables : []
      base.config.extract_variables = Array.isArray(step.extract_variables) ? step.extract_variables : []
      base.config.assert_validators = Array.isArray(step.assert_validators) ? step.assert_validators : []
      // 宿主侧挂载在引用步骤上的数据源绑定（数据落 krun_autotest_data_source，键位为宿主case_id+引用步骤step_code）
      base.config.data_source_id = step.data_source_id ?? null
      base.config.data_source_name = step.data_source_name || ''
      base.config.data_source_desc = step.data_source_desc || ''
    }
  } else if (localType === 'database') {
    const ops = Array.isArray(step.database_operates) ? step.database_operates : []
    base.config = {
      step_name: step.step_name || '',
      step_desc: step.step_desc || '',
      database_searched: !!step.database_searched,
      database_operates: ops.length ? ops : [],
      extract_variables: Array.isArray(step.extract_variables) ? step.extract_variables : [],
      assert_validators: Array.isArray(step.assert_validators) ? step.assert_validators : [],
    }
  } else if (localType === 'redis') {
    const ops = Array.isArray(step.redis_operates) ? step.redis_operates : []
    base.config = {
      step_name: step.step_name || '',
      step_desc: step.step_desc || '',
      redis_searched: !!step.redis_searched,
      redis_operates: ops.length ? ops : [],
      extract_variables: Array.isArray(step.extract_variables) ? step.extract_variables : [],
      assert_validators: Array.isArray(step.assert_validators) ? step.assert_validators : [],
    }
  } else if (localType === 'file_transfer') {
    const body = normalizeRequestBody(step.request_body)
    const operations = Array.isArray(body.operations) ? body.operations : []
    base.config = {
      step_name: step.step_name || '',
      step_desc: step.step_desc || '',
      request_project_id: step.request_project_id ?? null,
      request_config_mode: step.request_config_mode ?? null,
      operations: operations.map((item) => ({
        operation: item?.operation || '',
        remote_path: item?.remote_path || '',
        variable_name: item?.variable_name || '',
        local_file: item?.local_file || null,
      })),
    }
  } else if (localType === 'assert') {
    base.config = {
      step_name: step.step_name || '',
      assert_validators: Array.isArray(step.assert_validators) ? step.assert_validators : [],
    }
  } else if (localType === 'extract') {
    base.config = {
      step_name: step.step_name || '',
      extract_variables: Array.isArray(step.extract_variables) ? step.extract_variables : [],
    }
  }

  if (step.children?.length && stepDefinitions[localType]?.allowChildren) {
    base.children = step.children.map(mapBackendStep).filter(Boolean)
    base.original.children = step.children
  }

  if (!stepDefinitions[localType]?.allowChildren) {
    delete base.children
    base.original.children = step.children || []
  } else if (!base.children) {
    base.children = []
    base.original.children = []
  }

  return base
}

/**
 * 从已映射步骤树构建引用内层映射（零请求）：遍历含 IF 分支子步骤，
 * 取各引用壳 original.quote_steps（后端树响应已内嵌）映射为前端节点。
 * @param {Array} mappedList - mapBackendStep 后的步骤树
 * @returns {Object} 键为引用壳前端 id、值为内层步骤数组的普通对象
 */
export function buildQuoteStepsMapFromSteps(mappedList) {
  const map = {}
  forEachStep(mappedList, (step) => {
    if (!isQuoteStepType(step?.type)) return
    const inner = step.original?.quote_steps
    map[step.id] = Array.isArray(inner) ? inner.map(mapBackendStep).filter(Boolean) : []
  })
  return map
}
