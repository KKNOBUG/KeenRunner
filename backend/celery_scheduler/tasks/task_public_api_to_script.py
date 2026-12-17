# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : task_public_api_to_script.py
@DateTime: 2026/9/16
"""
from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

from tortoise.transactions import in_transaction

from backend.applications.autotest.dependencies import AutoTestServices, get_autotest_api_services
from backend.applications.autotest.schemas.autotest_case_schema import AutoTestCaseUpdate
from backend.applications.autotest.schemas.autotest_step_schema import (
    AutoTestStepTreeUpdateItem,
    AutoTestStepTreeUpdateList,
)
from backend.applications.autotest.services.autotest_tool_service import AutoTestToolService
from backend.celery_scheduler.celery_worker import celery
from backend.common import AsyncEventLoopContextIOPool
from backend.configure import LOGGER
from backend.enums import (
    AutoTestCaseType,
    AutoTestScriptGenerateMode,
    AutoTestSessionTransfer,
    AutoTestStepType
)
from backend.services import DataScope
from backend.services.ctx import CTX_USERNAME

# 时间戳候选名撞名重试次数
NAME_TIMESTAMP_RETRY_TIMES: int = 3
# 名称追加时间戳后缀的预留长度
NAME_TIMESTAMP_SUFFIX_LENGTH: int = 21
CASE_COPY_HEADER_KEYS: tuple = ("case_desc", "session_variables", "case_steps")
# 公共接口生成脚本模式：COPY=复制公共接口、QUOTE=引用公共接口
GENERATE_MODE_COPY: str = AutoTestScriptGenerateMode.COPY.value
GENERATE_MODE_QUOTE: str = AutoTestScriptGenerateMode.QUOTE.value


def _assign_step_nos(steps: List[AutoTestStepTreeUpdateItem], counter: int) -> int:
    """
    按前序遍历为步骤树并补全step_no序号。

    :param steps: 当前层级的步骤树列表
    :param counter: 起始编号
    :return: 分配后的下一个可用编号
    """
    for step in steps:
        step.step_no = counter
        counter += 1
        if step.step_type == AutoTestStepType.IF and step.branch_items:
            branch_children: List[AutoTestStepTreeUpdateItem] = []
            for branch in step.branch_items:
                if branch.branch_children:
                    branch_children.extend(branch.branch_children)
            counter = _assign_step_nos(branch_children, counter)
        if step.children:
            counter = _assign_step_nos(step.children, counter)
    return counter


def _recursive_update_case_id(steps: List[AutoTestStepTreeUpdateItem], case_id: int) -> None:
    """
    递归将步骤树各节点case_id回填为新脚本用例ID(含条件分支子步骤)。

    :param steps: 根级步骤树列表
    :param case_id: 新脚本用例主键
    :return: None
    """
    for step in steps:
        step.case_id = case_id
        if step.children:
            _recursive_update_case_id(step.children, case_id)
        if step.branch_items:
            for branch in step.branch_items:
                if branch.branch_children:
                    _recursive_update_case_id(branch.branch_children, case_id)


async def _resolve_script_name(services: AutoTestServices, case_project: int, case_name: str, case_type: str) -> str:
    """
    解析生成脚本名称：脚本名称=接口名称；同应用下已有同精确类型同名记录(含软删)时按「{接口名称}-{时间戳}」命名。

    :param services: 自动化测试CRUD服务聚合
    :param case_project: 脚本所属应用ID
    :param case_name: 公共接口名称
    :param case_type: 目标脚本类型(用户脚本/公共脚本)
    :return: 生成脚本名称
    """
    ct_val = getattr(case_type, "value", case_type)
    exists = await services.case_curd.model.filter(
        case_project=case_project,
        case_type=ct_val,
        case_name=case_name
    ).exists()
    if not exists:
        return case_name
    # 截断基础名称为时间戳后缀预留长度，防止拼接后超长触发数据库截断异常（255 为 case_name 列长度上限）
    base_name = case_name[: 255 - NAME_TIMESTAMP_SUFFIX_LENGTH]
    candidate = base_name
    for _ in range(NAME_TIMESTAMP_RETRY_TIMES):
        candidate = f"{base_name}-{datetime.now().strftime('%Y%m%d%H%M%S%f')}"
        exists_candidate = await services.case_curd.model.filter(
            case_project=case_project,
            case_name=candidate
        ).exists()
        if not exists_candidate:
            break
    return candidate


async def _generate_single_script(
        services: AutoTestServices,
        *,
        case_id: int,
        case_name: str,
        new_case_name: str,
        case_project: int,
        case_desc: str,
        case_type: str,
        case_attr: str,
        case_tags: Optional[List[int]],
) -> Dict[str, Any]:
    """
    生成“复制公共接口”脚本：新建空白用户脚本后仅插入 1 个请求步骤，等价于编辑器新建用例后点击“复制公共接口”。

    :param services: 自动化测试CRUD服务聚合
    :param case_id: 公共接口用例主键
    :param case_name: 公共接口用例名称
    :param new_case_name: 生成脚本名称
    :param case_project: 脚本所属应用ID
    :param case_type: 脚本类型(用户脚本/公共脚本)
    :param case_attr: 用例属性(正案例/反案例)
    :param case_tags: 脚本所属标签
    :return: {"case_id", "case_name", "new_case_id", "new_case_name"}生成结果
    :raises NotFoundException: 源接口或步骤树查询失败
    :raises ValueError: 步骤树为空/结构校验失败/新用例ID未返回
    :raises Exception: 落库校验或存储失败(事务回滚)
    """
    copy_data = await services.step_curd.get_copy_tree(case_id=case_id)
    steps_data = copy_data.get("steps") or []
    if not steps_data:
        raise ValueError("用例无步骤，无法生成脚本")

    # 表头覆盖：身份字段置空走新增，弹窗配置覆盖类型/属性/标签/应用，其余沿用白名单
    source_case_block: Dict[str, Any] = dict(copy_data.get("case") or {})
    new_case_block: Dict[str, Any] = {key: source_case_block.get(key) for key in CASE_COPY_HEADER_KEYS}
    new_case_block.update({
        "case_id": None,
        "case_code": None,
        "case_name": new_case_name,
        "case_desc": case_desc,
        "case_type": case_type,
        "case_attr": case_attr,
        "case_tags": case_tags,
        "case_project": case_project,
    })
    tree_in = AutoTestStepTreeUpdateList(
        case=AutoTestCaseUpdate.model_validate(new_case_block),
        steps=[AutoTestStepTreeUpdateItem.model_validate(step) for step in steps_data],
    )
    is_valid, error_msg = AutoTestToolService.validate_step_tree_structure(tree_in.steps)
    if not is_valid:
        raise ValueError(f"步骤树结构校验失败: {error_msg}")

    _assign_step_nos(tree_in.steps, 1)
    async with in_transaction():
        case_result = await services.case_curd.batch_update_or_create_cases(
            cases_data=[tree_in.case],
            scope=DataScope.system()
        )
        new_case_id: Optional[int] = (case_result.get("success_detail") or [{}])[0].get("case_id")
        if not new_case_id:
            raise ValueError("脚本用例落库失败, 未获取到新用例ID")
        _recursive_update_case_id(tree_in.steps, new_case_id)
        await services.step_curd.batch_update_or_create_steps(tree_in.steps)
    LOGGER.info(
        f"【Celery-Worker】公共接口转脚本成功: "
        f"case_id={case_id}, case_name={case_name}, "
        f"new_case_id={new_case_id}, new_case_name={new_case_name}"
    )
    return {
        "case_id": case_id,
        "case_name": case_name,
        "new_case_id": new_case_id,
        "new_case_name": new_case_name,
        "generate_mode": "copy"
    }


async def _generate_quote_script(
        services: AutoTestServices,
        *,
        case_id: int,
        case_name: str,
        new_case_name: str,
        case_project: int,
        case_desc: str,
        case_type: str,
        case_attr: str,
        case_tags: Optional[List[int]],
) -> Dict[str, Any]:
    """
    生成"引用公共接口"脚本：新建空白用户脚本后仅插入 1 个引用步骤，等价于编辑器新建用例后点击“引用公共接口”。

    :param services: 自动化测试CRUD服务聚合
    :param case_id: 公共接口用例主键
    :param case_name: 公共接口用例名称
    :param new_case_name: 生成脚本名称
    :param case_project: 脚本所属应用ID
    :param case_type: 脚本类型(仅用户脚本)
    :param case_attr: 用例属性(正案例/反案例)
    :param case_tags: 脚本所属标签
    :return: {"case_id", "case_name", "new_case_id", "new_case_name"}生成结果
    :raises ValueError: 脚本类型非用户脚本/新用例ID未返回
    :raises Exception: 落库校验或存储失败(事务回滚)
    """
    if case_type != AutoTestCaseType.PRIVATE_SCRIPT.value:
        raise ValueError("引用模式仅允许生成用户脚本")

    new_case_payload: Dict[str, Any] = {
        "case_id": None,
        "case_code": None,
        "case_name": new_case_name,
        "case_desc": case_desc,
        "case_type": case_type,
        "case_attr": case_attr,
        "case_tags": case_tags,
        "case_project": case_project,
        "session_transfer": AutoTestSessionTransfer.DISABLE.value,
        "case_steps": 1,
    }
    new_case_in = AutoTestCaseUpdate.model_validate(new_case_payload)
    async with in_transaction():
        case_result = await services.case_curd.batch_update_or_create_cases(
            cases_data=[new_case_in],
            scope=DataScope.system()
        )
        new_case_id: Optional[int] = (case_result.get("success_detail") or [{}])[0].get("case_id")
        if not new_case_id:
            raise ValueError("脚本用例落库失败, 未获取到新用例ID")
        quote_step = AutoTestStepTreeUpdateItem(
            step_no=1,
            step_name=case_name,
            step_desc="",
            step_type=AutoTestStepType.QUOTE_PUBLIC_API,
            case_id=new_case_id,
            quote_case_id=case_id,
            step_is_skipped=False,
        )
        await services.step_curd.batch_update_or_create_steps([quote_step])
    LOGGER.info(
        f"【Celery-Worker】公共接口引用生成脚本成功: "
        f"case_id={case_id}, case_name={case_name}, "
        f"new_case_id={new_case_id}, new_case_name={new_case_name}"
    )
    return {
        "case_id": case_id,
        "case_name": case_name,
        "new_case_id": new_case_id,
        "new_case_name": new_case_name,
        "generate_mode": "quote"
    }


async def _generate_case_scripts_impl(
        case_ids: List[int],
        case_project: int,
        case_type: str,
        case_attr: str,
        case_tags: Optional[List[int]],
        created_user: Optional[str],
        generate_mode: str = GENERATE_MODE_COPY,
) -> Dict[str, Any]:
    """
    公共接口转脚本异步实现：逐接口复制或引用生成为仅含当前接口的独立脚本用例。

    :param case_ids: 公共接口用例主键列表
    :param case_project: 脚本所属应用ID
    :param case_type: 脚本类型(用户脚本/公共脚本)
    :param case_attr: 用例属性(正案例/反案例)
    :param case_tags: 脚本所属标签(用户脚本必选)
    :param created_user: 提交用户账号
    :param generate_mode: 生成模式(copy=复制接口步骤/quote=引用公共接口)
    :return: 批次字段total_cases/success_cases/failed_cases/success_rate(%)及生成明细
    """
    if generate_mode not in (GENERATE_MODE_COPY, GENERATE_MODE_QUOTE):
        raise ValueError(f"不支持的生成模式: {generate_mode}")
    is_quote_mode: bool = generate_mode == GENERATE_MODE_QUOTE
    # 引用模式仅允许用户脚本：公共脚本/公共接口不允许引用其他脚本
    if is_quote_mode and case_type != AutoTestCaseType.PRIVATE_SCRIPT.value:
        raise ValueError("引用模式仅允许生成用户脚本")
    if created_user:
        CTX_USERNAME.set(str(created_user).strip())
    services = await get_autotest_api_services()

    created_cases: List[Dict[str, Any]] = []
    failed_details: List[Dict[str, Any]] = []
    unique_ids = list(dict.fromkeys(case_ids or []))
    for case_id in unique_ids:
        case_name = str(case_id)
        try:
            case_instance = await services.case_curd.get_by_id(case_id=case_id, state__not=1)
            if not case_instance:
                failed_details.append({"case_id": case_id, "case_name": case_name, "reason": "用例不存在"})
                continue
            case_name = case_instance.case_name or case_name
            if case_instance.case_type != AutoTestCaseType.PUBLIC_API:
                failed_details.append({"case_id": case_id, "case_name": case_name, "reason": "非公共接口用例"})
                continue
            new_case_name = await _resolve_script_name(
                services=services,
                case_project=case_project,
                case_name=case_name,
                case_type=case_type
            )
            if is_quote_mode:
                created = await _generate_quote_script(
                    services=services,
                    case_id=case_id,
                    case_name=case_name,
                    new_case_name=new_case_name,
                    case_project=case_project,
                    case_desc=case_instance.case_desc,
                    case_type=case_type,
                    case_attr=case_attr,
                    case_tags=case_tags,
                )
            else:
                created = await _generate_single_script(
                    services=services,
                    case_id=case_id,
                    case_name=case_name,
                    new_case_name=new_case_name,
                    case_project=case_project,
                    case_desc=case_instance.case_desc,
                    case_type=case_type,
                    case_attr=case_attr,
                    case_tags=case_tags,
                )
            created_cases.append(created)
        except Exception as e:
            # 单接口失败仅记录明细并继续，保证其余接口正常生成(部分成功语义)
            failed_details.append({"case_id": case_id, "case_name": case_name, "reason": str(e)})
            LOGGER.error(f"【Celery-Worker】公共接口转脚本失败: case_id={case_id}, 错误类型={type(e).__name__}, 错误描述={e}")

    total_cases = len(unique_ids)
    success_cases = len(created_cases)
    return {
        "total_cases": total_cases,
        "success_cases": success_cases,
        "failed_cases": total_cases - success_cases,
        "success_rate": round(success_cases / total_cases * 100, 2) if total_cases else 0.0,
        "created_cases": created_cases,
        "failed_details": failed_details,
    }


@celery.task(name="backend.celery_scheduler.tasks.task_public_api_to_script.generate_case_scripts_task")
def generate_case_scripts_task(
        case_ids: List[int],
        case_project: int,
        case_type: str,
        case_attr: str,
        case_tags: Optional[List[int]] = None,
        created_user: Optional[str] = None,
        report_type: Optional[str] = None,
        generate_mode: str = GENERATE_MODE_COPY,
) -> Dict[str, Any]:
    """
    Celery同步入口，后台将勾选的公共接口逐个复制或引用生成为独立脚本用例。

    :param case_ids: 公共接口用例主键列表
    :param case_project: 脚本所属应用ID
    :param case_type: 脚本类型(用户脚本/公共脚本)
    :param case_attr: 用例属性(正案例/反案例)
    :param case_tags: 脚本所属标签(用户脚本必选)
    :param created_user: 提交用户账号
    :param report_type: 报告类型快照(供Worker写执行记录；任务体本身不消费)
    :param generate_mode: 生成模式(copy=复制接口步骤/quote=引用公共接口)
    :return: 生成结果字典(落入task_summary)
    :raises Exception: 任务级失败时向上抛出，供Celery on_failure处理
    """
    try:
        LOGGER.info(
            f"【Celery-Worker】开始公共接口转脚本任务: 数量={len(case_ids or [])}, "
            f"case_project={case_project}, case_type={case_type}, case_attr={case_attr}, "
            f"generate_mode={generate_mode}, created_user={created_user}, report_type={report_type}"
        )
        result = AsyncEventLoopContextIOPool.run_in_pool(
            _generate_case_scripts_impl(
                case_ids=case_ids or [],
                case_project=case_project,
                case_type=case_type,
                case_attr=case_attr,
                case_tags=case_tags,
                created_user=created_user,
                generate_mode=generate_mode,
            )
        )
        LOGGER.info(
            f"【Celery-Worker】公共接口转脚本任务完成: total_cases={result.get('total_cases')}, "
            f"success_cases={result.get('success_cases')}, failed_cases={result.get('failed_cases')}"
        )
        return result
    except Exception as e:
        LOGGER.error(f"【Celery-Worker】公共接口转脚本任务失败: 数量={len(case_ids or [])}, 错误类型={type(e).__name__}, 错误描述={e}")
        raise
