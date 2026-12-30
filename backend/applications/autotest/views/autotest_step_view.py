# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_step_view.py
@DateTime: 2025/4/28
"""
import asyncio
import os
import traceback
import uuid
from datetime import datetime
from typing import List, Dict, Any, Optional, Set
from urllib.parse import quote

from fastapi import APIRouter, Body, Query, UploadFile, File
from starlette.responses import StreamingResponse
from tortoise.expressions import Q
from tortoise.transactions import in_transaction

from backend.applications.autotest.dependencies import AutoTestServices, DependAutoTestServices
from backend.applications.autotest.models.autotest_case_model import AutoTestCaseModel
from backend.applications.autotest.schemas.autotest_case_schema import AutoTestCaseUpdate
from backend.applications.autotest.schemas.autotest_step_schema import (
    AutoTestStepCreate,
    AutoTestStepUpdate,
    AutoTestStepSelect,
    AutoTestBatchExecuteCases,
    AutoTestStepTreeUpdateItem,
    AutoTestStepTreeUpdateList,
    AutoTestHttpDebugRequest,
    AutoTestTcpDebugRequest,
    AutoTestStepTreeExecute,
    AutoTestPythonCodeDebugRequest,
    AutoTestRedisDebugRequest,
    AutoTestStepTreeSplice,
    StepVariablesBase,
    StepsExecuteConfigBase,
    step_variables_list_from_storage,
)
from backend.applications.autotest.services.autotest_data_source_service import DataSourceService
from backend.applications.autotest.services.autotest_file_transfer_service import AutoTestFileTransferService
from backend.applications.autotest.services.autotest_scope_guard import (
    CASE_TAG,
    assert_parent_readable,
)
from backend.applications.autotest.services.autotest_step_debug_service import StepDebugService, StepDebugException
from backend.applications.autotest.services.autotest_step_engine import AutoTestStepExecutionEngine
from backend.applications.autotest.services.autotest_tool_service import AutoTestToolService
from backend.configure import LOGGER
from backend.core.exceptions import (
    NotFoundException,
    ParameterException,
    TypeRejectException,
    DataBaseStorageException,
    DataAlreadyExistsException,
    NoPermissionException,
)
from backend.core.responses import (
    SuccessResponse,
    FailureResponse,
    ParameterResponse,
    NotFoundResponse,
    DataBaseStorageResponse,
    DataAlreadyExistsResponse,
    BadReqResponse,
    ForbiddenResponse,
)
from backend.enums import AutoTestReportType, AutoTestStepType, PUBLIC_CASE_TYPES
from backend.services import DataScope, DependTagScope
from backend.services.file_transfer import FileTransfer

autotest_step = APIRouter()


@autotest_step.post("/create", summary="新增步骤", description="新增步骤信息")
async def create_step(
        step_in: AutoTestStepCreate = Body(..., description="步骤信息"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    新增步骤。

    :param step_in: 步骤入参
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        instance = await services.step_curd.create_step(step_in, scope=scope)
        data = await instance.to_dict(
            exclude_fields={
                "state",
                "created_user", "updated_user",
                "created_time", "updated_time",
                "reserve_1", "reserve_2", "reserve_3"
            },
            replace_fields={"id": "step_id"}
        )
        return SuccessResponse(message="新增成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except DataAlreadyExistsException as e:
        return DataAlreadyExistsResponse(message=str(e.message))
    except DataBaseStorageException as e:
        return DataBaseStorageResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception as e:
        LOGGER.error(f"新增步骤失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"新增失败，异常描述: {e}")


@autotest_step.delete("/delete", summary="删除步骤", description="根据id或code删除步骤信息")
async def delete_step(
        step_id: Optional[int] = Query(None, description="步骤ID"),
        step_code: Optional[str] = Query(None, description="步骤标识代码"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    根据id或code删除步骤。

    :param step_id: 步骤主键ID
    :param step_code: 步骤业务标识
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        instance = await services.step_curd.delete_step(scope=scope, step_id=step_id, step_code=step_code)
        data = await instance.to_dict(
            exclude_fields={
                "state",
                "created_user", "updated_user",
                "created_time", "updated_time",
                "reserve_1", "reserve_2", "reserve_3"
            },
            replace_fields={"id": "step_id"}
        )
        return SuccessResponse(message="删除成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except DataAlreadyExistsException as e:
        return DataAlreadyExistsResponse(message=str(e.message))
    except DataBaseStorageException as e:
        return DataBaseStorageResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception as e:
        LOGGER.error(f"根据id或code删除步骤信息失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"删除失败，异常描述: {str(e)}")


@autotest_step.post("/update", summary="更新步骤", description="根据id或code更新步骤信息")
async def update_step(
        step_in: AutoTestStepUpdate = Body(..., description="步骤信息"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    根据id或code更新步骤。

    :param step_in: 步骤入参
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        instance = await services.step_curd.update_step(step_in, scope=scope)
        data = await instance.to_dict(
            exclude_fields={
                "state",
                "created_user", "updated_user",
                "created_time", "updated_time",
                "reserve_1", "reserve_2", "reserve_3"
            },
            replace_fields={"id": "step_id"}
        )
        return SuccessResponse(message="更新成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except DataAlreadyExistsException as e:
        return DataAlreadyExistsResponse(message=str(e.message))
    except DataBaseStorageException as e:
        return DataBaseStorageResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception as e:
        LOGGER.error(f"根据id或code更新步骤信息失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"更新失败，异常描述: {e}")


@autotest_step.get("/get", summary="查询步骤", description="根据id或code查询步骤信息")
async def get_step(
        step_id: Optional[int] = Query(None, description="步骤ID"),
        step_code: Optional[str] = Query(None, description="步骤标识代码"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    根据id或code查询步骤。

    :param step_id: 步骤主键ID
    :param step_code: 步骤业务标识
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        if step_id:
            instance = await services.step_curd.get_by_id(step_id=step_id, on_error=True, state__not=1)
        else:
            instance = await services.step_curd.get_by_code(step_code=step_code, on_error=True, state__not=1)
        case_instance = await services.case_curd.get_by_id(case_id=instance.case_id, on_error=True, state__not=1)
        # 公共脚本/公共接口对所有用户可见；步骤权限跟随所属用例（父资源族）
        await assert_parent_readable(scope, CASE_TAG, case_instance, "用例")
        data = await instance.to_dict(
            exclude_fields={
                "state",
                "created_user", "updated_user",
                "created_time", "updated_time",
                "reserve_1", "reserve_2", "reserve_3"
            },
            replace_fields={"id": "step_id"}
        )
        return SuccessResponse(message="查询成功", data=data, total=1)
    except NoPermissionException:  # 读范围校验失败需向上抛出，交由全局处理器返回403
        raise
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception as e:
        LOGGER.error(f"根据id或code查询步骤信息失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"查询失败，异常描述: {str(e)}")


@autotest_step.post("/search", summary="查询步骤列表", description="根据条件分页查询步骤列表信息(Body)")
async def search_steps(
        step_in: AutoTestStepSelect = Body(..., description="查询条件"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    根据条件查询步骤。

    :param step_in: 步骤入参
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        q = Q()
        if step_in.step_id:
            q &= Q(id=step_in.step_id)
        if step_in.step_no:
            q &= Q(step_no=step_in.step_no)
        if step_in.step_name:
            q &= Q(step_name=step_in.step_name)
        if step_in.step_type:
            q &= Q(step_type=step_in.step_type.value)
        if step_in.case_id:
            q &= Q(case_id=step_in.case_id)
        if step_in.parent_step_id is not None:
            if step_in.parent_step_id == 0:
                q &= Q(parent_step_id__isnull=True)
            else:
                q &= Q(parent_step_id=step_in.parent_step_id)
        if step_in.quote_case_id:
            q &= Q(quote_case_id=step_in.quote_case_id)
        q &= Q(state=step_in.state)
        owner_q = (await scope.for_tag(CASE_TAG)).read_q("owner_user")
        if owner_q is not None:
            # 公共脚本/公共接口对所有用户可见，不随数据范围收窄
            visible_case_ids = await services.case_curd.model.filter(
                owner_q | Q(case_type__in=PUBLIC_CASE_TYPES)
            ).values_list("id", flat=True)
            q &= Q(case_id__in=list(visible_case_ids) or [-1])
        total, instances = await services.step_curd.select_steps(
            search=q,
            page=step_in.page,
            page_size=step_in.page_size,
            order=step_in.order
        )
        data = [
            await obj.to_dict(
                exclude_fields={
                    "state",
                    "created_user", "updated_user",
                    "created_time", "updated_time",
                    "reserve_1", "reserve_2", "reserve_3"
                },
                replace_fields={"id": "step_id"}
            ) for obj in instances
        ]
        return SuccessResponse(message="查询成功", data=data, total=total)
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception as e:
        LOGGER.error(f"根据条件分页查询步骤列表信息失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"查询失败，异常描述: {str(e)}")


@autotest_step.get("/tree", summary="查询步骤树结构", description="根据用例id或code查询步骤树结构")
async def get_step_tree(
        case_id: Optional[int] = Query(None, description="用例ID"),
        case_code: Optional[str] = Query(None, description="用例标识代码"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    根据id或code查询步骤树。

    :param case_id: 用例主键ID
    :param case_code: 用例业务标识
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        load = await services.step_curd.get_case_tree(case_id=case_id, case_code=case_code, scope=scope)
        if load.root_steps:
            data = [s.model_dump(mode="json") for s in load.root_steps]
        elif load.case_only_when_no_steps is not None:
            data = [{"case": load.case_only_when_no_steps.model_dump(mode="json")}]
        else:
            data = []
        total = load.step_counter.total_steps
        return SuccessResponse(message="查询成功", data=data, total=total)
    except NoPermissionException:  # 读范围校验失败需向上抛出，交由全局处理器返回403
        raise
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception as e:
        LOGGER.error(f"根据用例id或code查询步骤树结构失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"查询失败，异常描述: {str(e)}")


@autotest_step.get("/copy_tree", summary="查询步骤树结构(副本)", description="根据用例id或code查询步骤树结构(返回未保存的副本)")
async def copy_step_tree(
        case_id: Optional[int] = Query(None, description="用例ID"),
        case_code: Optional[str] = Query(None, description="用例标识代码"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    复制用例步骤树：返回未保存的副本。

    :param case_id: 用例主键ID
    :param case_code: 用例业务标识
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        if not case_id and not case_code:
            return BadReqResponse(message="参数[case_id, case_code]不允许为空")
        copy_data = await services.step_curd.get_copy_tree(case_id=case_id, case_code=case_code, scope=scope)
        return SuccessResponse(message="复制成功", data=copy_data)
    except NoPermissionException:  # 读范围校验失败需向上抛出，交由全局处理器返回403
        raise
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception as e:
        LOGGER.error(f"根据用例id或code查询步骤树结构(返回未保存的副本)失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"复制失败，异常描述: {str(e)}")


@autotest_step.post("/batch_copy_tree", summary="批量查询步骤树结构(副本)", description="根据用例id或code列表批量查询步骤树结构(返回未保存的副本)")
async def batch_copy_step_tree(
        copy_in: AutoTestStepTreeSplice = Body(..., description="批量复制查询条件"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    批量复制多用例步骤树：按入参顺序返回未保存的副本列表。

    :param copy_in: 批量复制入参(case_ids与case_codes二选一)
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应，data为[{case, steps}]列表，total为用例数
    """
    try:
        data = await services.step_curd.get_cases_copy_tree(
            case_ids=copy_in.case_ids,
            case_codes=copy_in.case_codes,
            scope=scope,
        )
        return SuccessResponse(message="复制成功", data=data, total=len(data))
    except NoPermissionException:  # 读范围校验失败需向上抛出，交由全局处理器返回403
        raise
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception as e:
        LOGGER.error(f"根据用例id或code列表批量查询步骤树结构副本失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"复制失败，异常描述: {str(e)}")


@autotest_step.post("/build_splice_tree", summary="查询拼接步骤树结构", description="根据用例id或code列表批量查询并拼接步骤树结构")
async def splice_step_tree(
        splice_in: AutoTestStepTreeSplice = Body(..., description="拼接查询条件"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    批量查询多用例步骤树并拼接为一个列表。

    :param splice_in: 拼接查询入参(case_ids与case_codes二选一)
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    # data.details: 所有用例拼接后的步骤节点, 结构与/tree接口data一致;
    # data.groups: case_id到details中对应步骤索引的映射
    try:
        if not splice_in.case_ids and not splice_in.case_codes:
            return BadReqResponse(message="参数[case_ids, case_codes]不允许同时为空")
        data, total = await services.step_curd.get_cases_splice_tree(
            case_ids=splice_in.case_ids,
            case_codes=splice_in.case_codes,
            scope=scope,
        )
        return SuccessResponse(message="查询成功", data=data, total=total)
    except NoPermissionException:  # 读范围校验失败需向上抛出，交由全局处理器返回403
        raise
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception as e:
        LOGGER.error(f"根据用例id或code列表查询拼接步骤树结构失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"查询失败，异常描述: {str(e)}")


@autotest_step.post("/build_batch_tree", summary="批量查询步骤树结构", description="根据用例id或code列表批量查询步骤树结构(每个用例独立返回)")
async def batch_step_tree(
        batch_in: AutoTestStepTreeSplice = Body(..., description="批量查询条件"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    批量查询多用例步骤树：按入参顺序返回每个用例独立的步骤树列表。

    :param batch_in: 批量查询入参(case_ids与case_codes二选一)
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应，data为[[...], [...]]，每个内层与/tree接口data同构，total为步骤总数
    """
    # data 为按入参顺序排列的各用例步骤树列表，每个内层结构与 GET /tree 的 data 完全一致；
    # 与 build_splice_tree 的区别：不拍平为 details、不建 indexes 下标映射，消费方按外层顺序直接取用
    try:
        if not batch_in.case_ids and not batch_in.case_codes:
            return BadReqResponse(message="参数[case_ids, case_codes]不允许同时为空")
        data, total = await services.step_curd.get_cases_tree(
            case_ids=batch_in.case_ids,
            case_codes=batch_in.case_codes,
            scope=scope,
        )
        return SuccessResponse(message="查询成功", data=data, total=total)
    except NoPermissionException:  # 读范围校验失败需向上抛出，交由全局处理器返回403
        raise
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception as e:
        LOGGER.error(f"根据用例id或code列表批量查询步骤树结构失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"查询失败，异常描述: {str(e)}")


@autotest_step.post("/update_or_create_tree", summary="更新步骤树结构", description="更新或创建用例级步骤树结构")
async def batch_update_steps_tree(
        tree_in: AutoTestStepTreeUpdateList = Body(..., description="步骤树数据(包含case和steps)"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    更新用例级步骤树。

    :param tree_in: 步骤树入参
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        # 获取用例信息和步骤数据
        case_data: AutoTestCaseUpdate = tree_in.case
        steps_data: List[AutoTestStepTreeUpdateItem] = tree_in.steps

        # 1. 校验步骤树结构合法性；详情同时回传 data，便于前端直接提示具体节点
        is_valid, error_msg = AutoTestToolService.validate_step_tree_structure(steps_data)
        if not is_valid:
            error_message: str = f"步骤树结构校验失败: {error_msg}"
            LOGGER.error(error_message)
            return BadReqResponse(message=error_message, data=error_msg)

        # 1.5 校验数据源场景列名一致性（HTTP/TCP步骤 + 引用公共接口壳上挂载的数据源；含树上尚未带回 data_source_id、但库中已落库的数据源）
        def _walk_data_source_steps(steps: List[AutoTestStepTreeUpdateItem]) -> List[AutoTestStepTreeUpdateItem]:
            """收集步骤树中全部可挂载数据源的步骤, 覆盖HTTP/TCP/引用壳, 含children与条件分支子步骤；壳不依赖载荷回传data_source_id。"""
            collected: List[AutoTestStepTreeUpdateItem] = []
            for s in steps or []:
                if s.step_type in DataSourceService.CLEAR_META_STEP_TYPES:
                    collected.append(s)
                if s.children:
                    collected.extend(_walk_data_source_steps(s.children))
                for branch in s.branch_items or []:
                    if branch.branch_children:
                        collected.extend(_walk_data_source_steps(branch.branch_children))
            return collected

        ds_steps = _walk_data_source_steps(steps_data)
        if ds_steps:
            ds_ids = list({s.data_source_id for s in ds_steps if s.data_source_id})
            step_codes = {s.step_code for s in ds_steps if (s.step_code or "").strip()}
            case_id = getattr(case_data, "case_id", None)
            ds_records = []
            if case_id:
                # 仅校验「本用例」已落库的数据源；新建用例(无case_id)时步骤上若仍携带源用例
                # data_source_id，不得拿外键去比对源库场景列（整用例复制/未落库副本常见）。
                case_ds = await services.data_source_curd.model.filter(
                    case_id=case_id, state__not=1
                ).all()
                ds_records = [
                    ds for ds in case_ds
                    if (ds.id in ds_ids) or ((ds.step_code or "") in step_codes)
                ]

            baseline_names: Optional[List[str]] = None
            baseline_step_label: Optional[str] = None
            step_label_by_code = {
                s.step_code: (s.step_name or s.step_code or f"步骤ID:{s.step_id}")
                for s in ds_steps if s.step_code
            }
            step_label_by_ds_id = {
                s.data_source_id: (s.step_name or s.step_code or f"步骤ID:{s.step_id}")
                for s in ds_steps if s.data_source_id
            }
            for ds in ds_records:
                current_names = DataSourceService.data_source_scene_names(ds)
                if current_names is None:
                    continue
                step_label = (
                        step_label_by_code.get(ds.step_code)
                        or step_label_by_ds_id.get(ds.id)
                        or f"步骤ID:{ds.step_id}"
                )
                # 同一数据源内场景列名称重复：先拒绝，再做跨步骤一致性比对
                duplicate_names = DataSourceService.data_source_duplicate_scene_names(ds)
                if duplicate_names:
                    error_detail = (
                        f"步骤[{step_label}]的数据源场景名称重复: {duplicate_names}"
                    )
                    LOGGER.error(error_detail)
                    return BadReqResponse(message="同一步骤绑定的数据源，场景名称不允许重复", data=error_detail)
                if baseline_names is None:
                    baseline_names = current_names
                    baseline_step_label = step_label
                elif current_names != baseline_names:
                    error_detail = (
                        f"步骤[{step_label}]与步骤[{baseline_step_label}]的数据源场景名称不一致: "
                        f"前者: {current_names}, 后者: {baseline_names}"
                    )
                    LOGGER.error(error_detail)
                    return BadReqResponse(message="数据源场景名称不一致，请先统一各步骤数据源的场景名称", data=error_detail)

        # 用例与步骤共用树结构入口：用例落库按用例资源族校验写范围，避免借步骤标签绕过父用例边界
        case_scope: DataScope = await scope.for_tag(CASE_TAG)
        try:
            # 2. 使用事务执行批量更新/新增
            async with in_transaction():
                # 2.1 处理用例信息
                cases_data: List[AutoTestCaseUpdate] = [case_data]
                if cases_data:
                    case_result: Dict[str, Any] = await services.case_curd.batch_update_or_create_cases(cases_data, scope=case_scope)
                    created_case_count: int = case_result['created_count']
                    updated_case_count: int = case_result['updated_count']
                    success_case_detail: List[Dict[str, Any]] = case_result['success_detail']
                    LOGGER.info(
                        f"用例处理完成："
                        f"新增用例: {created_case_count}个, "
                        f"更新用例: {updated_case_count}个, "
                        f"成功明细: {success_case_detail}"
                    )

                    # 获取处理成功的用例ID，用于关联步骤
                    if success_case_detail and len(success_case_detail) > 0:
                        successful_case: Dict[str, Any] = success_case_detail[0]
                        successful_case_id: Optional[int] = successful_case.get("case_id")
                        if successful_case_id:
                            # 递归更新步骤数据中的case_id
                            def recursive_update_case_id(
                                    steps: List[AutoTestStepTreeUpdateItem], relevant_case_id: int
                            ) -> None:
                                """
                                递归将步骤树中各节点的case_id更新为目标用例ID。

                                :param steps: 步骤列表
                                :param relevant_case_id: 目标用例ID
                                """
                                for step in steps:
                                    step.case_id = relevant_case_id
                                    if step.children:
                                        recursive_update_case_id(step.children, relevant_case_id)
                                    if step.branch_items:
                                        for branch in step.branch_items:
                                            if branch.branch_children:
                                                recursive_update_case_id(branch.branch_children, relevant_case_id)

                            recursive_update_case_id(steps_data, successful_case_id)
                # 2.2 先删除本次提交已淘汰的步骤，再新增/更新：
                #     淘汰步骤若留到新增之后再删，其旧 step_no 会与"删一个+加一个"后前序重排到同号的新步骤
                #     在新增守卫处瞬时冲突（误判"同一用例下步骤序号重复"）。保留集按 step_code/step_id 从整树
                #     递归收集，口径与 IF 分支子步骤"先删后建"一致；全程同一事务，任一步失败整体回滚。
                deleted_step_count: int = 0
                target_case_id: Optional[int] = (
                                                    success_case_detail[0].get("case_id") if success_case_detail else None
                                                ) or getattr(case_data, "case_id", None)
                if target_case_id:
                    retained_codes: Set[str] = set()
                    retained_ids: Set[int] = set()

                    def collect_retained_identities(steps: List[AutoTestStepTreeUpdateItem]) -> None:
                        """递归收集整树中仍保留步骤的 step_code/step_id, 含children与条件分支子步骤。"""
                        for s in steps or []:
                            if s.step_code:
                                retained_codes.add(s.step_code)
                            if s.step_id:
                                retained_ids.add(s.step_id)
                            if s.children:
                                collect_retained_identities(s.children)
                            for branch in s.branch_items or []:
                                if branch.branch_children:
                                    collect_retained_identities(branch.branch_children)

                    collect_retained_identities(steps_data)
                    stale_query = services.step_curd.model.filter(case_id=target_case_id)
                    if retained_codes:
                        stale_query = stale_query.exclude(step_code__in=retained_codes)
                    if retained_ids:
                        stale_query = stale_query.exclude(id__in=retained_ids)
                    stale_step_codes: List[str] = [
                        code for code in await stale_query.values_list("step_code", flat=True) if code
                    ]
                    if stale_step_codes:
                        deleted_step_count = len(stale_step_codes)
                        LOGGER.warning(
                            f"删除淘汰步骤(先删后建): 用例(case_id={target_case_id})下 "
                            f"step_code__in={stale_step_codes} 已被硬删除"
                        )
                        await services.step_curd.model.filter(
                            case_id=target_case_id, step_code__in=stale_step_codes
                        ).delete()
                        # 同步硬删除被淘汰步骤关联的数据源
                        await services.data_source_curd.delete_step_data_sources(case_id=int(target_case_id), step_code_list=stale_step_codes)

                # 2.3 批量更新/新增步骤信息（递归处理）
                step_result: Dict[str, Any] = await services.step_curd.batch_update_or_create_steps(steps_data)
                created_step_count: int = step_result['created_count']
                updated_step_count: int = step_result['updated_count']
                success_step_detail: List[Dict[str, Any]] = step_result['success_detail']
                # 终态校验：整树写完后确认 step_no 全局唯一。重排/中间插入时的瞬时同号已在写入期放行，
                # 此处对最终落库状态一次性拦截真实重复，重复即抛 DataAlreadyExistsException 触发事务回滚。
                if target_case_id:
                    await services.step_curd.assert_step_no_unique(case_id=int(target_case_id))
                LOGGER.info(
                    f"步骤处理完成："
                    f"新增步骤: {created_step_count}个, "
                    f"更新步骤: {updated_step_count}个, "
                    f"删除步骤: {deleted_step_count}个, "
                    f"成功明细: {success_step_detail}"
                )
                # 6. 构建返回结果
                return SuccessResponse(message="更新用例及步骤树成功", data={"cases": case_result, "steps": step_result})
        except (TypeRejectException, NotFoundException, ParameterException, DataBaseStorageException, DataAlreadyExistsException):
            # 业务异常交由外层统一映射为对应 Response，此处仅触发事务回滚
            raise
        except Exception as e:
            # 事务会自动回滚
            LOGGER.error(
                f"发生未知错误，事务已回滚, "
                f"错误类型: {type(e).__name__}, "
                f"异常描述: {e}, \n"
                f"错误回溯: {traceback.format_exc()}"
            )
            raise
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except TypeRejectException as e:
        return ParameterResponse(message=str(e.message))
    except DataAlreadyExistsException as e:
        return DataAlreadyExistsResponse(message=str(e.message))
    except DataBaseStorageException as e:
        return DataBaseStorageResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception as e:
        LOGGER.error(f"更新或创建用例级步骤树结构失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"更新用例及步骤树失败，异常描述: {e}")


@autotest_step.post("/validate_tree", summary="查询步骤树结构校验结果", description="校验步骤树结构JSON合法性")
async def validate_step_tree(
        steps_in: List[AutoTestStepTreeUpdateItem] = Body(..., description="待校验的步骤树根步骤列表"),
        deep_validate: bool = Query(True, description="是否做深度校验(执行器字段+变量引用链)"),
):
    """
    校验步骤树JSON合法性。

    :param steps_in: 步骤树入参
    :param deep_validate: 是否深度校验
    :return: 统一HTTP响应
    """
    try:
        # 第2层：树结构校验
        is_valid_structure, structure_error = AutoTestToolService.validate_step_tree_structure(steps_in)

        field_errors: List[Dict[str, Any]] = []
        variable_errors: List[Dict[str, Any]] = []
        if deep_validate:
            # 第3层：执行器字段校验
            field_errors = AutoTestToolService.validate_executor_fields(steps_in)
            # 第4层：变量引用链校验
            variable_errors = AutoTestToolService.validate_variable_flow(steps_in)

        is_valid: bool = is_valid_structure and not field_errors and not variable_errors

        total_steps: int = 0
        step_types: List[str] = []
        walk: List[AutoTestStepTreeUpdateItem] = list(steps_in)
        while walk:
            node = walk.pop()
            total_steps += 1
            step_types.append(str(node.step_type) if node.step_type else "N/A")
            if node.children:
                walk.extend(node.children)
            if node.quote_steps:
                walk.extend(node.quote_steps)

        has_container: bool = any(
            str(s.step_type) in (str(AutoTestStepType.LOOP), str(AutoTestStepType.IF))
            for s in steps_in
        )

        result_data: Dict[str, Any] = {
            "is_valid": is_valid,
            "structure_errors": structure_error if not is_valid_structure else None,
            "field_errors": field_errors,
            "variable_errors": variable_errors,
            "summary": {
                "total_steps": total_steps,
                "step_types": step_types,
                "has_container": has_container,
            },
        }
        message: str = "步骤树校验通过" if is_valid else "步骤树校验未通过"
        return SuccessResponse(message=message, data=result_data)
    except Exception as e:
        LOGGER.error(f"校验步骤树异常，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"校验步骤树异常，异常描述: {e}")


@autotest_step.post("/http_debugging", summary="调试HTTP请求", description="调试HTTP请求步骤")
async def debug_http_request(
        debug_in: AutoTestHttpDebugRequest = Body(..., description="HTTP请求步骤数据"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    HTTP请求调试。

    :param debug_in: 步骤调试入参
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        data = await StepDebugService.debug_http(debug_in, services, scope)
        return SuccessResponse(message="HTTP请求调试完成", data=data)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException as e:
        return ForbiddenResponse(message=str(e.message))
    except StepDebugException as e:
        return FailureResponse(message=e.message, data=e.data)
    except Exception as e:
        LOGGER.error(f"HTTP请求调试失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"HTTP请求调试失败，异常描述: {e}")


@autotest_step.post("/tcp_debugging", summary="调试TCP请求", description="调试TCP请求步骤")
async def debug_tcp_request(
        debug_in: AutoTestTcpDebugRequest = Body(..., description="TCP请求步骤数据"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    TCP请求调试。

    :param debug_in: 步骤调试入参
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        data = await StepDebugService.debug_tcp(debug_in, services, scope)
        notice = data.pop("notice", None)
        return SuccessResponse(message=notice or "TCP请求调试完成", data=data)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException as e:
        return ForbiddenResponse(message=str(e.message))
    except StepDebugException as e:
        return FailureResponse(message=e.message, data=e.data)
    except Exception as e:
        LOGGER.error(f"TCP请求调试失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法调试TCP请求，请稍后重试")


@autotest_step.post("/python_code_debugging", summary="调试Python代码", description="调试Python代码步骤")
async def debug_python_code(
        debug_in: AutoTestPythonCodeDebugRequest = Body(..., description="Python代码步骤数据"),
):
    """
    Python代码调试。

    :param debug_in: 步骤调试入参
    :return: 统一HTTP响应
    """
    try:
        data = await StepDebugService.debug_python(debug_in)
        return SuccessResponse(message="Python代码调试成功", data=data, total=1)
    except StepDebugException as e:
        return FailureResponse(message=e.message, data=e.data)
    except Exception as e:
        response_data = {
            "异常描述": f"【Python代码调试】异常, {e}",
            "错误类型": f"{type(e).__name__}",
            "错误时间": f"{datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
            "错误回溯": f"{traceback.format_exc()}",
        }
        LOGGER.error(f"【Python代码调试】异常: {e}\n{traceback.format_exc()}")
        return FailureResponse(message="Python代码调试异常", data=response_data)


@autotest_step.post("/redis_debugging", summary="调试Redis请求", description="调试Redis请求步骤")
async def debug_redis_request(
        debug_in: AutoTestRedisDebugRequest = Body(..., description="Redis请求步骤数据"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    Redis请求调试。

    :param debug_in: 步骤调试入参
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        data = await StepDebugService.debug_redis(debug_in, services, scope)
        return SuccessResponse(message="Redis请求调试完成", data=data)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException as e:
        return ForbiddenResponse(message=str(e.message))
    except StepDebugException as e:
        return FailureResponse(message=e.message, data=e.data)
    except Exception as e:
        LOGGER.error(f"Redis请求调试失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"Redis请求调试失败，异常描述: {e}")


@autotest_step.post("/execute_or_debugging", summary="执行或调试步骤树", description="执行或调试步骤树结构")
async def execute_step_tree(
        exec_in: AutoTestStepTreeExecute = Body(..., description="步骤树数据"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    执行或调试步骤树。无steps为运行模式，有steps为调试模式。

    :param exec_in: 业务入参
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        case_id: int = exec_in.case_id
        steps: Optional[List[AutoTestStepTreeUpdateItem]] = exec_in.steps
        initial_variables: Optional[List[StepVariablesBase]] = exec_in.initial_variables
        steps_execute_config: Optional[Dict[str, StepsExecuteConfigBase]] = exec_in.steps_execute_config
        selected_dataset_names: Optional[List[str]] = exec_in.selected_dataset_names

        # 无 steps → 运行模式；有 steps → 调试模式
        is_run_mode = case_id is not None and (steps is None or len(steps) == 0)
        is_debug_mode = case_id is not None and steps is not None and len(steps) > 0
        if not is_run_mode and not is_debug_mode:
            return BadReqResponse(
                message="必须提供case_id参数，运行模式不传递steps，调试模式需要传递steps"
            )

        # 执行/调试都会写报告与明细并回写用例状态：先按标签可见范围校验用例归属
        case_instance: AutoTestCaseModel = await services.case_curd.get_by_id(
            case_id=case_id,
            on_error=True,
            state__not=1
        )
        # 执行/调试都会写报告与明细并回写用例状态：先按用例资源族校验归属
        await assert_parent_readable(scope, CASE_TAG, case_instance, "用例")

        def serialize_result(r: Any) -> Dict[str, Any]:
            """递归序列化步骤执行结果, 含children明细。"""
            return {
                "case_id": r.case_id,
                "step_id": r.step_id,
                "step_no": r.step_no,
                "step_code": r.step_code,
                "step_name": r.step_name,
                "step_type": r.step_type.value if r.step_type else None,
                "success": r.success,
                "message": r.message,
                "error": r.error,
                "elapsed": r.elapsed,
                "extract_variables": r.extract_variables,
                "assert_validators": r.assert_validators,
                "response": r.response,
                "children": [serialize_result(c) for c in r.children],
            }

        # ========== 运行模式（本项目：同步执行已保存步骤树）==========
        if is_run_mode:
            try:
                if not selected_dataset_names:
                    # 无数据源执行仅产生单条报告, 不打批次标识
                    result_data: Dict[str, Any] = await services.step_curd.execute_single_case(
                        case_id=case_id,
                        steps_execute_config=steps_execute_config,
                        initial_variables=initial_variables,
                        report_type=AutoTestReportType.ASYNC_EXEC,
                        preloaded_case=case_instance,
                    )
                    # 单次执行无"下一条数据源"，剔除变量池保持响应结构不变
                    result_data.pop("session_variables", None)
                    total_steps: int = int(result_data.get("total_steps") or 0)
                    success_steps: int = int(result_data.get("success_steps") or 0)
                    failed_steps: int = int(result_data.get("failed_steps") or 0)
                    passed_ratio: float = float(result_data.get("passed_ratio") or 0.0)
                    return SuccessResponse(
                        message=(
                            f"执行完成, 共{total_steps}步骤, 成功{success_steps}步, "
                            f"失败{failed_steps}步, 步骤通过率: {passed_ratio}%"
                        ),
                        data=result_data,
                        total=1,
                    )

                # 参数化驱动：下发Celery，由Worker事件循环池执行协程
                from backend.celery_scheduler.tasks.task_execute_assign_case import execute_step_tree_task
                from backend.services import get_current_username

                # 单数据源执行仅产生单条报告, 不打批次标识；多数据源执行则产生多条报告, 需要打批次标识
                batch_code: Optional[str] = (
                    f"{int(datetime.now().timestamp())}-{uuid.uuid4().hex.upper()}"
                    if len(selected_dataset_names) > 1
                    else None
                )
                initial_variables_payload: List[Dict[str, Any]] = [
                    item.model_dump() if isinstance(item, StepVariablesBase) else dict(item)
                    for item in (initial_variables or [])
                ]
                steps_execute_config_payload: Optional[Dict[str, Any]] = None
                if steps_execute_config:
                    steps_execute_config_payload = {
                        str(step_id): cfg.model_dump() if isinstance(cfg, StepsExecuteConfigBase) else dict(cfg)
                        for step_id, cfg in steps_execute_config.items()
                    }
                apply_async_result = execute_step_tree_task.apply_async(
                    kwargs={
                        "case_id": case_id,
                        "initial_variables": initial_variables_payload,
                        "report_type": AutoTestReportType.ASYNC_EXEC.value,
                        "batch_code": batch_code,
                        "selected_dataset_names": selected_dataset_names,
                        "steps_execute_config": steps_execute_config_payload,
                        "created_user": get_current_username(),
                    },
                )
                LOGGER.info(
                    f"参数化执行任务已下发Celery: case_id={case_id}, batch_code={batch_code}, "
                    f"celery_task_id={apply_async_result.task_id}, "
                    f"dataset_count={len(selected_dataset_names)}"
                )
                return SuccessResponse(
                    message="执行任务已提交后台执行，请稍后在执行历史中查看结果",
                    data={
                        "parameterized": True,
                        "async": True,
                        "celery_task_id": apply_async_result.task_id,
                        "batch_code": batch_code,
                        "case_id": case_id,
                        "dataset_count": len(selected_dataset_names),
                        "selected_dataset_names": selected_dataset_names,
                    },
                    total=1,
                )
            except NotFoundException as e:
                return NotFoundResponse(message=str(e.message))
            except ParameterException as e:
                return BadReqResponse(message=str(e.message))
            except NoPermissionException:  # 读范围校验失败需向上抛出，交由全局处理器返回403
                raise
            except DataBaseStorageException as e:
                return DataBaseStorageResponse(message=str(e.message))
            except Exception as e:
                error_message: str = (
                    f"执行步骤过程中发生异常，事务已回滚: "
                    f"用例ID: {case_id}, "
                    f"错误类型: {type(e).__name__}, "
                    f"异常描述: {e}"
                )
                LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
                return FailureResponse(message=f"执行步骤过程中发生异常，事务已回滚: {str(e)}")

        # ========== 调试模式 ==========
        case_info: Optional[Dict[str, Any]] = None
        if steps and getattr(steps[0], "case", None) and isinstance(steps[0].case, dict):
            first_step: Dict[str, Any] = steps[0].case
            case_info = {
                "case_id": first_step.get("case_id"),
                "case_code": first_step.get("case_code"),
                "case_name": first_step.get("case_name"),
            }
        if not case_info:
            case_info = {
                "case_id": case_id,
                "case_code": case_instance.case_code,
                "case_name": case_instance.case_name,
            }

        collected_session_variables: List[StepVariablesBase] = AutoTestToolService.collect_session_variables(steps)
        merged_map: Dict[str, StepVariablesBase] = {}
        # 用例级初始变量池为基底，与运行模式 execute_single_case 口径一致(后写覆盖先写)；
        # 缺这段则调试模式下 case.session_variables 不并入，步骤占位符引用不到而无法替换
        for var in step_variables_list_from_storage(case_instance.session_variables):
            if var.key:
                merged_map[var.key] = var
        for var in collected_session_variables:
            if var.key:
                merged_map[var.key] = var
        for var in (initial_variables or []):
            if var.key:
                merged_map[var.key] = var
        merged_variables: List[StepVariablesBase] = list(merged_map.values())
        all_root_steps: List[AutoTestStepTreeUpdateItem] = [step for step in steps if step.parent_step_id is None]
        if not all_root_steps:
            return BadReqResponse(message="没有可执行的根步骤")

        if selected_dataset_names:
            if len(selected_dataset_names) != 1:
                return BadReqResponse(message="调试模式下, 参数[selected_dataset_names]仅可传递一个数据场景")
            debug_dataset_name: str = selected_dataset_names[0]
        else:
            debug_dataset_name: Optional[str] = None

        # 调试执行仅产生单条报告, 不打批次标识
        engine = AutoTestStepExecutionEngine(save_report=True)
        results, logs, report_code, statistics, session_variables, defer_create_report, pending_create_details = await engine.execute_case(
            case=case_info,
            steps=all_root_steps,
            report_type=AutoTestReportType.DEBUG_EXEC,
            steps_execute_config=steps_execute_config,
            initial_variables=merged_variables,
            dataset_name=debug_dataset_name,
        )
        async with in_transaction():
            report_instance = await services.report_curd.create_report(report_in=defer_create_report)
            await services.detail_curd.create_details(details_in=list(pending_create_details or []))
            case_state: bool = statistics.get("failed_steps", 0) == 0
            case_last_time: str = defer_create_report.case_ed_time
            await services.case_curd.update_case(
                AutoTestCaseUpdate(
                    case_id=case_id,
                    case_state=case_state,
                    case_last_time=case_last_time,
                ),
                scope=DataScope.system(),
            )

        final_m: Dict[str, StepVariablesBase] = {}
        for it in merged_variables:
            if it.key:
                final_m[it.key] = it
        for it in (session_variables or []):
            if isinstance(it, StepVariablesBase) and it.key:
                final_m[it.key] = it
        final_session_variables = [v.model_dump(mode="json") for v in final_m.values()]
        total_steps: int = statistics.get("total_steps", 0)
        success_steps: int = statistics.get("success_steps", 0)
        failed_steps: int = statistics.get("failed_steps", 0)
        passed_ratio: float = statistics.get("passed_ratio", 0.0)
        result_data = {
            "total_steps": total_steps,
            "failed_steps": failed_steps,
            "passed_ratio": passed_ratio,
            "success_steps": success_steps,
            "success": failed_steps == 0,
            "results": [serialize_result(r) for r in results],
            "logs": {str(k): v for k, v in logs.items()},
            "session_variables": final_session_variables,
            "saved_to_database": True,
            "batch_code": None,
            "report_code": report_code or getattr(report_instance, "report_code", None),
        }
        return SuccessResponse(
            message=(
                f"调试完成, 共{total_steps}步骤, 成功{success_steps}步, "
                f"失败{failed_steps}步, 成功率: {passed_ratio}%"
            ),
            data=result_data,
            total=1,
        )
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException:  # 读范围校验失败需向上抛出，交由全局处理器返回403
        raise
    except DataBaseStorageException as e:
        return DataBaseStorageResponse(message=str(e.message))
    except Exception as e:
        LOGGER.error(f"执行或调试步骤树失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"执行或调试步骤树失败，异常描述: {e}")


@autotest_step.post("/batch_execute", summary="执行批量用例", description="批量异步执行用例")
async def batch_execute_cases(
        batch_in: AutoTestBatchExecuteCases = Body(..., description="批量执行请求参数"),
        services: AutoTestServices = DependAutoTestServices,
        scope: DataScope = DependTagScope,
):
    """
    批量执行用例。

    :param batch_in: 业务入参
    :param services: 自动化测试CRUD依赖聚合
    :param scope: 数据权限上下文
    :return: 统一HTTP响应
    """
    try:
        case_ids = batch_in.case_ids
        # 一次性载入全部用例校验归属，避免循环内查库；用例归属按用例资源族收敛
        case_instances = await AutoTestCaseModel.filter(id__in=case_ids, state__not=1)
        case_scope: DataScope = await scope.for_tag(CASE_TAG)
        await case_scope.load_owners([case.owner_user for case in case_instances])
        for case_instance in case_instances:
            if case_instance.case_type in PUBLIC_CASE_TYPES or case_scope.can_read(case_instance.owner_user):
                continue
            error_message: str = (
                f"用例[{case_instance.case_name}]所属人[{case_instance.owner_user}]不在当前用户可见范围"
            )
            LOGGER.error(error_message)
            raise NoPermissionException(message=error_message)

        initial_variables = batch_in.initial_variables or []
        if batch_in.env_id:
            LOGGER.warning(
                f"批量执行入参[env_id={batch_in.env_id}]暂未接入执行引擎, "
                f"请通过步骤执行配置steps_execute_config指定环境"
            )

        exec_result = await services.step_curd.batch_execute_cases(
            case_ids=case_ids,
            initial_variables=initial_variables,
            report_type=AutoTestReportType.ASYNC_EXEC,
        )
        LOGGER.info(f"批量执行用例任务挂载成功, case_ids={case_ids}")
        return SuccessResponse(message="任务挂载成功, 请稍候至报告中心查看结果", data=exec_result)
    except NoPermissionException:  # 读范围校验失败需向上抛出，交由全局处理器返回403
        raise
    except Exception as e:
        LOGGER.error(f"批量执行用例失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message=f"批量执行失败，异常描述: {e}")


@autotest_step.get("/file_transfer/public_key", summary="获取文件传输免密公钥", description="查询文件传输步骤使用的SFTP免密登录公钥")
async def get_file_transfer_public_key():
    try:
        public_key = await asyncio.to_thread(AutoTestFileTransferService.ensure_ssh_key_pair)
        return SuccessResponse(message="查询成功", data={"public_key": public_key})
    except Exception:
        LOGGER.error(f"获取文件传输免密公钥失败\n{traceback.format_exc()}")
        return FailureResponse(message="获取文件传输免密公钥失败，请稍后重试")


@autotest_step.post("/file_transfer/upload", summary="批量暂存文件传输文件", description="上传本地文件到服务端暂存目录，任一失败整批回滚")
async def upload_file_transfer_files(files: List[UploadFile] = File(..., description="文件对象列表")):
    try:
        data = await AutoTestFileTransferService.save_upload_files(files)
        return SuccessResponse(message="上传成功", data=data)
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception:
        LOGGER.error(f"暂存文件传输文件失败\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法上传文件，请稍后重试")


@autotest_step.get("/file_transfer/download", summary="下载文件传输产物", description="下载文件传输步骤在服务端暂存或从SFTP主机下载的文件产物")
async def download_file_transfer_artifact(
        file_path: str = Query(..., description="文件传输产物相对路径"),
        filename: Optional[str] = Query(None, description="下载文件名"),
):
    try:
        path = AutoTestFileTransferService.resolve_artifact_file(file_path, must_exist=True)
        name = os.path.basename((filename or "").replace("\\", "/")) or os.path.basename(path)
        quoted_name: str = quote(name)
        return StreamingResponse(
            content=FileTransfer.iter_download_file_chunks(download_file=path),
            media_type="application/octet-stream",
            headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quoted_name}"},
        )
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception:
        LOGGER.error(f"下载文件传输产物失败, file_path={file_path}\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法下载文件，请稍后重试")
