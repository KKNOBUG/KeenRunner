import { validateAssertList, validateExtractList } from '@/utils/autotestExtractAssert'
import { validateXmlPayload } from '@/utils/xmlPayload'

const STEP_NAME_UNIQUE_TYPES = new Set([
    'http',
    'tcp',
    'quote_public_api',
    'quote_public_script',
    'database',
    'redis',
])

const hasEmptyKeyInList = (list) => {
    if (!Array.isArray(list)) return false
    return list.some((item) => item != null && String(item.key ?? '').trim() === '' && String(item.value ?? '').trim() !== '')
}

const normalizeOperatesList = (ops) => {
    if (ops == null) return []
    if (Array.isArray(ops)) return ops
    if (typeof ops === 'object') {
        const keys = Object.keys(ops).map((k) => parseInt(k, 10)).filter((n) => !isNaN(n)).sort((a, b) => a - b)
        return keys.map((k) => ops[k])
    }
    return []
}

const resolveStepListField = (config, original, key) => {
    if (config[key] !== undefined) {
        return Array.isArray(config[key]) ? config[key] : []
    }
    return Array.isArray(original[key]) ? original[key] : []
}

export const getFixedBranchStepDisplayName = (step) => {
    if (!step?.type) return null
    if (step.type === 'if') {
        // 条件分支步骤名称固定，不随 IF/ELIF/ELSE 组合变化
        return '条件分支'
    }
    if (step.type === 'loop') {
        const mode = (step.config && step.config.loop_mode) || '次数循环'
        if (mode === '次数循环') return '循环结构(次数循环)'
        if (mode === '列表循环') return '循环结构(列表循环)'
        if (mode === '字典循环') return '循环结构(字典循环)'
        if (mode === '条件循环') return '循环结构(条件循环)'
        return '循环结构'
    }
    return null
}

const getStepNameAsWillPersist = (step) => {
    const original = step.original || {}
    const config = step.config || {}
    const fixed = getFixedBranchStepDisplayName(step)
    if (fixed) return String(fixed).trim()

    if (step.type === 'user_variables') {
        const v = config.step_name !== undefined ? config.step_name : (original.step_name || '')
        return String(v ?? '').trim()
    }
    if (step.type === 'quote_public_script' || step.type === 'quote_public_api') {
        const v = config.step_name !== undefined ? config.step_name : (original.step_name || step.name || (step.type === 'quote_public_api' ? '引用公共接口' : '引用公共脚本'))
        return String(v ?? '').trim()
    }
    if (step.type === 'database') {
        const v = config.step_name !== undefined ? config.step_name : (original.step_name || step.name || '')
        return String(v ?? '').trim()
    }
    if (step.type === 'redis') {
        const v = config.step_name !== undefined ? config.step_name : (original.step_name || step.name || '')
        return String(v ?? '').trim()
    }

    return String(step.name || original.step_name || '').trim()
}

const isStepNameExplicitlyEmptyInEditor = (step) => {
    const config = step.config || {}
    if (!Object.prototype.hasOwnProperty.call(config, 'step_name')) return false
    return String(config.step_name ?? '').trim() === ''
}

const validateDatabaseSteps = (stepList) => {
    for (const step of stepList) {
        if (step.type === 'database') {
            const config = step.config || {}
            const original = step.original || {}
            const rawOps = config.database_operates ?? original.database_operates
            const stepName = step.name || original.step_name || '未命名步骤'

            if (rawOps != null && typeof rawOps !== 'object') {
                return { valid: false, message: `步骤：${stepName}，请求配置格式无效，请重新打开用例编辑或删除后添加` }
            }

            const list = normalizeOperatesList(rawOps)
            if (!list.length) {
                return { valid: false, message: `步骤：${stepName}：请至少添加一条数据库操作` }
            }

            for (let i = 0; i < list.length; i++) {
                const o = list[i] || {}
                const idxLabel = `第${i + 1}条`
                const pid = o.project_id
                const hasApp =
                    String(o.project_name ?? '').trim() !== ''
                    || (pid != null && pid !== '' && String(pid).trim() !== '')
                if (!hasApp) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请选择所属应用` }
                }
                if (!String(o.config_mode ?? '').trim()) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请选择配置名称` }
                }
                // 库名由 config_mode 引用的环境配置实时解析；config_id 仅展示引用，不做校验
                if (!String(o.expr ?? '').trim()) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请填写SQL语句` }
                }
                if (!String(o.variable_name ?? '').trim()) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请填写存储变量` }
                }
                const opDisplayName = String(o.name ?? '').trim()
                if (!opDisplayName) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请填写操作名称` }
                }
            }

            const nameSet = new Set()
            for (let j = 0; j < list.length; j++) {
                const nm = String((list[j] || {}).name ?? '').trim()
                if (nameSet.has(nm)) {
                    return { valid: false, message: `步骤：${stepName}，操作名称不允许重复，请修改后再保存或调试` }
                }
                nameSet.add(nm)
            }
        }
        if (step.children && step.children.length > 0) {
            const child = validateDatabaseSteps(step.children)
            if (!child.valid) return child
        }
    }
    return { valid: true }
}

const validateRedisSteps = (stepList) => {
    for (const step of stepList) {
        if (step.type === 'redis') {
            const config = step.config || {}
            const original = step.original || {}
            const rawOps = config.redis_operates ?? original.redis_operates
            const stepName = step.name || original.step_name || '未命名步骤'

            if (rawOps != null && typeof rawOps !== 'object') {
                return { valid: false, message: `步骤：${stepName}，请求配置格式无效，请重新打开用例编辑或删除后添加` }
            }

            const list = normalizeOperatesList(rawOps)
            if (!list.length) {
                return { valid: false, message: `步骤：${stepName}：请至少添加一条Redis操作` }
            }

            for (let i = 0; i < list.length; i++) {
                const o = list[i] || {}
                const idxLabel = `第${i + 1}条`
                const pid = o.project_id
                const hasApp =
                    String(o.project_name ?? '').trim() !== ''
                    || (pid != null && pid !== '' && String(pid).trim() !== '')
                if (!hasApp) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请选择所属应用` }
                }
                if (!String(o.config_mode ?? '').trim()) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请选择配置名称` }
                }
                if (!String(o.database_name ?? '').trim()) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请填写库编号` }
                }
                if (!String(o.expr ?? '').trim()) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请填写Redis命令` }
                }
                if (!String(o.variable_name ?? '').trim()) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请填写存储变量` }
                }
                const opDisplayName = String(o.name ?? '').trim()
                if (!opDisplayName) {
                    return { valid: false, message: `步骤：${stepName}，${idxLabel}请求配置未完成：请填写操作名称` }
                }
            }

            const nameSet = new Set()
            for (let j = 0; j < list.length; j++) {
                const nm = String((list[j] || {}).name ?? '').trim()
                if (nameSet.has(nm)) {
                    return { valid: false, message: `步骤：${stepName}，操作名称不允许重复，请修改后再保存或调试` }
                }
                nameSet.add(nm)
            }
        }
        if (step.children && step.children.length > 0) {
            const child = validateRedisSteps(step.children)
            if (!child.valid) return child
        }
    }
    return { valid: true }
}

const validateHttpTcpStepsRequired = (stepList) => {
    const walk = (list) => {
        if (!Array.isArray(list)) return { valid: true }
        for (const step of list) {
            const stepLabel = step.name || step.original?.step_name || '未命名步骤'
            const config = step.config || {}
            const original = step.original || {}

            if (step.type === 'http') {
                const projectId = config.request_project_id ?? original.request_project_id ?? null
                const emptyProject = projectId === null || projectId === undefined || projectId === ''

                let cfgMode = ''
                if (config.request_config_mode !== undefined) {
                    cfgMode = config.request_config_mode == null ? '' : String(config.request_config_mode).trim()
                } else {
                    cfgMode = String(original.request_config_mode ?? '').trim()
                }

                const url = String(config.url ?? original.request_url ?? '').trim()

                if (emptyProject) {
                    return { valid: false, message: `步骤：${stepLabel}，请选择所属应用后再保存` }
                }
                if (!cfgMode) {
                    return { valid: false, message: `步骤：${stepLabel}，请选择配置名称后再保存` }
                }
                if (!url) {
                    return { valid: false, message: `步骤：${stepLabel}，请填写请求地址后再保存` }
                }
            }

            if (step.type === 'tcp') {
                const projectId = config.request_project_id ?? original.request_project_id ?? null
                const emptyProject = projectId === null || projectId === undefined || projectId === ''

                let cfgMode = ''
                if (config.request_config_mode !== undefined) {
                    cfgMode = config.request_config_mode == null ? '' : String(config.request_config_mode).trim()
                } else {
                    cfgMode = String(original.request_config_mode ?? '').trim()
                }

                if (emptyProject) {
                    return { valid: false, message: `步骤：${stepLabel}，请选择所属应用后再保存` }
                }
                if (!cfgMode) {
                    return { valid: false, message: `步骤：${stepLabel}，请选择配置名称后再保存` }
                }
            }

            if (step.children && step.children.length > 0) {
                const child = walk(step.children)
                if (!child.valid) return child
            }
        }
        return { valid: true }
    }
    return walk(stepList)
}

const validateFileTransferSteps = (stepList) => {
    const walk = (list) => {
        if (!Array.isArray(list)) return { valid: true }
        for (const step of list) {
            if (step.type === 'file_transfer') {
                const config = step.config || {}
                const original = step.original || {}
                const stepLabel = step.name || config.step_name || original.step_name || '未命名步骤'
                const projectId = config.request_project_id ?? original.request_project_id ?? null
                const emptyProject = projectId === null || projectId === undefined || projectId === ''
                const cfgMode = config.request_config_mode !== undefined
                    ? String(config.request_config_mode ?? '').trim()
                    : String(original.request_config_mode ?? '').trim()
                const operations = Array.isArray(config.operations) ? config.operations : []

                if (emptyProject) return { valid: false, message: `步骤：${stepLabel}，请选择所属应用后再保存` }
                if (!cfgMode) return { valid: false, message: `步骤：${stepLabel}，请选择配置名称后再保存` }
                if (!operations.length) return { valid: false, message: `步骤：${stepLabel}，请至少添加一条文件传输操作` }
                for (let i = 0; i < operations.length; i++) {
                    const item = operations[i] || {}
                    const idxLabel = `第${i + 1}条`
                    const operation = String(item.operation ?? '').trim()
                    const remotePath = String(item.remote_path ?? '').trim()
                    const variableName = String(item.variable_name ?? '').trim()
                    const localFile = item.local_file
                    if (!operation) return { valid: false, message: `步骤：${stepLabel}，${idxLabel}请选择操作类型后再保存` }
                    if (!['local_upload', 'host_download', 'host_transfer'].includes(operation)) {
                        return { valid: false, message: `步骤：${stepLabel}，${idxLabel}操作类型不支持，请重新选择` }
                    }
                    if (!remotePath) return { valid: false, message: `步骤：${stepLabel}，${idxLabel}请填写服务器文件路径后再保存` }
                    if (!remotePath.startsWith('/') && !remotePath.startsWith('${')) {
                        return { valid: false, message: `步骤：${stepLabel}，${idxLabel}服务器文件路径必须是Linux绝对路径` }
                    }
                    if (remotePath.includes('\\')) {
                        return { valid: false, message: `步骤：${stepLabel}，${idxLabel}服务器文件路径不能使用Windows路径` }
                    }
                    if (remotePath.split('/').includes('..')) {
                        return { valid: false, message: `步骤：${stepLabel}，${idxLabel}服务器文件路径不能包含..` }
                    }
                    if (operation === 'local_upload' && !localFile?.storage_path) {
                        return { valid: false, message: `步骤：${stepLabel}，${idxLabel}请先上传本地文件后再保存` }
                    }
                    if (operation === 'host_transfer' && !variableName) {
                        return { valid: false, message: `步骤：${stepLabel}，${idxLabel}请填写来源变量名称后再保存` }
                    }
                    if (operation === 'host_download' && remotePath.endsWith('/')) {
                        return { valid: false, message: `步骤：${stepLabel}，${idxLabel}主机文件下载路径必须包含文件名` }
                    }
                }
            }
            if (step.children && step.children.length > 0) {
                const child = walk(step.children)
                if (!child.valid) return child
            }
        }
        return { valid: true }
    }
    return walk(stepList)
}

const validateBranchAndLoopSteps = (stepList) => {
    const walk = (list) => {
        if (!Array.isArray(list)) return { valid: true }
        for (const step of list) {
            const config = step.config || {}
            const original = step.original || {}
            const stepName = step.name || config.step_name || original.step_name || '未命名步骤'

            if (step.type === 'if') {
                const branches = Array.isArray(config.branch_items) && config.branch_items.length
                    ? config.branch_items
                    : (Array.isArray(original.branch_items) ? original.branch_items : [])
                for (let i = 0; i < branches.length; i++) {
                    const b = branches[i] || {}
                    if (b.branch_type === 'else') continue
                    const label = b.branch_type === 'if' ? 'IF' : 'ELIF'
                    const expr = String(b.branch_conditions?.condition_expr ?? '').trim()
                    if (!expr) {
                        return { valid: false, message: `步骤：${stepName}，${label} 分支的条件表达式不能为空` }
                    }
                    if (expr.length > 128) {
                        return { valid: false, message: `步骤：${stepName}，${label} 分支的条件表达式长度不能超过 128 个字符` }
                    }
                }
            }

            if (step.type === 'loop') {
                const mode = config.loop_mode || original.loop_mode || '次数循环'
                if (mode === '列表循环' || mode === '字典循环') {
                    const iterable = String(config.loop_iterable ?? original.loop_iterable ?? '').trim()
                    if (!iterable) {
                        return { valid: false, message: `步骤：${stepName}，${mode}的对象来源不能为空` }
                    }
                } else if (mode === '条件循环') {
                    const expr = String(
                        config.loop_conditions?.condition_expr
                        ?? (config.condition_expr !== undefined ? config.condition_expr : original.loop_conditions?.condition_expr)
                        ?? ''
                    ).trim()
                    if (!expr) {
                        return { valid: false, message: `步骤：${stepName}，条件循环的条件表达式不能为空` }
                    }
                    if (expr.length > 128) {
                        return { valid: false, message: `步骤：${stepName}，条件循环的条件表达式长度不能超过 128 个字符` }
                    }
                }
            }

            if (step.children && step.children.length > 0) {
                const child = walk(step.children)
                if (!child.valid) return child
            }
        }
        return { valid: true }
    }
    return walk(stepList)
}

const validateExtractAssertInSteps = (stepList) => {
    for (const step of stepList) {
        const config = step.config || {}
        const original = step.original || {}
        const stepName = step.name || config.step_name || original.step_name || '未命名步骤'
        const extractList = resolveStepListField(config, original, 'extract_variables')
        const extractResult = validateExtractList(extractList)
        if (!extractResult.valid) {
            return { valid: false, message: `步骤：${stepName}，${extractResult.message}` }
        }
        if (step.type === 'extract' && (!Array.isArray(extractList) || extractList.length === 0)) {
            return { valid: false, message: `步骤：${stepName}，提取步骤至少需要配置一条提取规则` }
        }
        const assertList = resolveStepListField(config, original, 'assert_validators')
        if (step.type === 'assert' && (!Array.isArray(assertList) || assertList.length === 0)) {
            return { valid: false, message: `步骤：${stepName}，断言步骤至少需要配置一条断言规则` }
        }
        const assertResult = validateAssertList(assertList)
        if (!assertResult.valid) {
            return { valid: false, message: `步骤：${stepName}，${assertResult.message}` }
        }
        if (step.children && step.children.length > 0) {
            const childResult = validateExtractAssertInSteps(step.children)
            if (!childResult.valid) return childResult
        }
    }
    return { valid: true }
}

const validateEmptyKeyInSteps = (stepList) => {
    for (const step of stepList) {
        const config = step.config || {}
        const original = step.original || {}
        const getList = (key) => (Array.isArray(config[key]) ? config[key] : Array.isArray(original[key]) ? original[key] : [])
        let listName = ''
        if (step.type === 'http') {
            if (hasEmptyKeyInList(getList('headers')) || hasEmptyKeyInList(getList('request_header'))) listName = '请求头'
            else if (hasEmptyKeyInList(getList('params')) || hasEmptyKeyInList(getList('request_params'))) listName = '请求体 params'
            else if (hasEmptyKeyInList(getList('form_data')) || hasEmptyKeyInList(getList('request_form_data'))) listName = '请求体 form-data'
            else if (hasEmptyKeyInList(getList('form_urlencoded')) || hasEmptyKeyInList(getList('request_form_urlencoded'))) listName = '请求体 x-www-form-urlencoded'
            else if (hasEmptyKeyInList(getList('defined_variables'))) listName = '变量'
        } else if (step.type === 'user_variables') {
            if (hasEmptyKeyInList(getList('session_variables'))) listName = '用户变量'
        }
        if (listName) {
            return { valid: false, stepName: step.name || step.original?.step_name || '未命名步骤', listName }
        }
        if (step.children && step.children.length > 0) {
            const childResult = validateEmptyKeyInSteps(step.children)
            if (!childResult.valid) return childResult
        }
    }
    return { valid: true }
}

const validateJsonBodyInSteps = (stepList) => {
    for (const step of stepList) {
        const config = step.config || {}
        const original = step.original || {}
        const stepName = step.name || config.step_name || original.step_name || '未命名步骤'

        if (step.type === 'http') {
            const requestArgsType = config.request_args_type ?? 'none'
            if (requestArgsType === 'json') {
                const raw = config.jsonBodyText ?? (config.data != null ? JSON.stringify(config.data) : '')
                const trimmed = (raw || '').trim()
                if (trimmed !== '') {
                    try {
                        JSON.parse(trimmed)
                    } catch (e) {
                        return { valid: false, kind: 'json', message: e.message || 'JSON 格式错误', stepName }
                    }
                }
            }
            if (requestArgsType === 'xml') {
                const raw = config.request_text ?? ''
                const trimmed = (raw || '').trim()
                if (trimmed !== '') {
                    const xmlResult = validateXmlPayload(trimmed)
                    if (!xmlResult.valid) {
                        return { valid: false, kind: 'xml', message: xmlResult.message || 'XML 格式错误', stepName }
                    }
                }
            }
        }

        if (step.type === 'tcp') {
            const raw = config.jsonBodyText ?? ''
            const trimmed = (raw || '').trim()
            if (trimmed !== '') {
                try {
                    JSON.parse(trimmed)
                } catch (e) {
                    return { valid: false, kind: 'json', message: e.message || 'JSON 格式错误', stepName }
                }
            }
        }

        if (step.children && step.children.length > 0) {
            const childResult = validateJsonBodyInSteps(step.children)
            if (!childResult.valid) return childResult
        }
    }
    return { valid: true }
}

const validateXmlBodyInSteps = (stepList) => {
    for (const step of stepList) {
        if (step.type === 'tcp') {
            const config = step.config || {}
            const original = step.original || {}
            const stepName = step.name || config.step_name || original.step_name || '未命名步骤'
            const raw = config.xmlBodyText ?? ''
            const trimmed = (raw || '').trim()
            if (trimmed !== '') {
                const xmlResult = validateXmlPayload(trimmed)
                if (!xmlResult.valid) {
                    return { valid: false, message: xmlResult.message || 'XML 语法错误', stepName }
                }
            }
        }
        if (step.children && step.children.length > 0) {
            const childResult = validateXmlBodyInSteps(step.children)
            if (!childResult.valid) return childResult
        }
    }
    return { valid: true }
}

const validateStepNamesInSteps = (stepList, stepDefinitions = {}) => {
    const usedNames = new Set()
    const walk = (list) => {
        if (!Array.isArray(list)) return { valid: true }
        for (const step of list) {
            const typeLabel = stepDefinitions[step.type]?.label || (step.type || '步骤')

            if (isStepNameExplicitlyEmptyInEditor(step)) {
                return { valid: false, message: `${typeLabel}：步骤名称不能为空，请填写后再保存` }
            }

            const name = getStepNameAsWillPersist(step)
            if (!name) {
                return { valid: false, message: `${typeLabel}：步骤名称不能为空，请填写后再保存` }
            }

            // 仅受限类型自身计入共享集合；容器不豁免子步骤，也不按分支隔离，保证全用例唯一
            if (STEP_NAME_UNIQUE_TYPES.has(step.type)) {
                if (usedNames.has(name)) {
                    return { valid: false, message: `步骤名称重复：${name}，HTTP/TCP/引用公共接口/引用公共脚本/数据库/Redis步骤要求全用例内不重名（含循环、条件分支内部），请修改后再保存` }
                }
                usedNames.add(name)
            }
            if (step.children && step.children.length > 0) {
                const child = walk(step.children)
                if (!child.valid) return child
            }
        }
        return { valid: true }
    }

    return walk(stepList)
}

/**
 * 步骤树保存/调试前统一校验
 *
 * @param {object} options
 * @param {object} options.stepDefinitions - 步骤类型定义表（用于名称校验的 label）
 */
export function useStepTreeValidation({ stepDefinitions }) {

    const validateStepNames = (stepList) => validateStepNamesInSteps(stepList, stepDefinitions)

    /**
     * 按优先级顺序执行全部校验，首个失败即返回
     * @returns {{ valid: boolean, message?: string, stepName?: string, listName?: string }}
     */
    const validateAll = (stepList) => {
        const checks = [
            () => validateStepNames(stepList),
            () => validateHttpTcpStepsRequired(stepList),
            () => validateJsonBodyInSteps(stepList),
            () => validateXmlBodyInSteps(stepList),
            () => validateDatabaseSteps(stepList),
            () => validateRedisSteps(stepList),
            () => validateFileTransferSteps(stepList),
            () => validateBranchAndLoopSteps(stepList),
            () => validateEmptyKeyInSteps(stepList),
            () => validateExtractAssertInSteps(stepList),
        ]
        for (const check of checks) {
            const result = check()
            if (!result.valid) return result
        }
        return { valid: true }
    }

    return {
        validateAll,
        validateStepNames,
        validateHttpTcpStepsRequired,
        validateJsonBodyInSteps,
        validateXmlBodyInSteps,
        validateDatabaseSteps,
        validateRedisSteps,
        validateFileTransferSteps,
        validateBranchAndLoopSteps,
        validateEmptyKeyInSteps,
        validateExtractAssertInSteps,
    }
}
