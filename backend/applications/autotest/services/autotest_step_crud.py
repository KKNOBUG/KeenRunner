# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_step_crud.py
@DateTime: 2025/4/28
"""
import asyncio
import datetime
import traceback
import uuid
from collections import defaultdict
from typing import Optional, List, Dict, Any, Set, Tuple

from tortoise.exceptions import IntegrityError, FieldError, OperationalError
from tortoise.expressions import Q
from tortoise.transactions import in_transaction

from backend.applications.autotest.models.autotest_case_model import AutoTestCaseModel
from backend.applications.autotest.models.autotest_data_source_model import AutoTestDataSourceModel
from backend.applications.autotest.models.autotest_env_config_model import AutoTestEnvConfigModel
from backend.applications.autotest.models.autotest_step_model import AutoTestStepModel
from backend.applications.autotest.schemas.autotest_case_schema import AutoTestCaseUpdate
from backend.applications.autotest.schemas.autotest_step_schema import (
    AutoTestStepCreate,
    AutoTestStepUpdate,
    AutoTestCaseStepTreeLoadResult,
    AutoTestStepTreeUpdateItem,
    StepTreeCounter,
    StepVariablesBase,
    StepsExecuteConfigBase,
    step_tree_item_from_storage,
    step_variables_list_from_storage,
)
from backend.applications.autotest.services.autotest_case_crud import AutoTestCaseCrud
from backend.applications.autotest.services.autotest_data_source_crud import AutoTestDataSourceCrud, make_cache_key
from backend.applications.autotest.services.autotest_detail_crud import AutoTestDetailCrud
from backend.applications.autotest.services.autotest_report_crud import AutoTestReportCrud
from backend.applications.autotest.services.autotest_scope_guard import (
    CASE_TAG,
    assert_case_writable,
    assert_parent_readable,
)
from backend.applications.autotest.services.autotest_step_engine import AutoTestStepExecutionEngine
from backend.applications.autotest.services.autotest_file_transfer_service import AutoTestFileTransferService
from backend.applications.autotest.services.autotest_tool_service import AutoTestToolService
from backend.applications.base.services.scaffold import ScaffoldCrud
from backend.configure import LOGGER
from backend.core.exceptions import (
    NotFoundException,
    ParameterException,
    DataBaseStorageException,
    DataAlreadyExistsException,
)
from backend.enums import (
    AutoTestCaseType,
    AutoTestConfigNodeType,
    AutoTestStepType,
    AutoTestReportType,
    AutoTestTaskExecuteMode,
    AutoTestSessionTransfer,
    PUBLIC_CASE_TYPES
)
from backend.services import DataScope

# 显式传 null 的 JSON 字段需回补为 None，避免更新时旧值残留
STEP_CLEARABLE_JSON_FIELDS: Tuple[str, ...] = (
    "request_header", "request_params", "request_form_data", "request_form_urlencoded", "request_form_file", "request_body",
    "session_variables", "defined_variables", "extract_variables", "assert_validators", "database_operates", "redis_operates",
    "loop_conditions", "loop_index", "loop_key", "loop_value",
    "tcp_response_end_symbol",
)

STEP_SAVE_CREATE_BATCH_SIZE = 200
STEP_SAVE_UPDATE_BATCH_SIZE = 200
STEP_CONTAINER_TYPES = frozenset({AutoTestStepType.LOOP, AutoTestStepType.IF})
ConfigRequirement = Tuple[str, Optional[int], AutoTestConfigNodeType, str]


async def _load_case_dataset_names(case_id: int) -> List[str]:
    """
    加载用例下所有数据源登记的数据场景名称，去重并保持首次出现顺序。

    :param case_id: 用例主键ID
    :return: 数据场景名称列表；无数据源时返回空列表
    """
    # 只取未软删数据源，按创建时间读取；场景名去空白、去重保序
    rows = await AutoTestDataSourceModel.filter(case_id=case_id, state__not=1).order_by("created_time").all()
    merged: List[str] = []
    seen: Set[str] = set()
    for row in rows:
        if isinstance(row.dataset_names, list):
            for name in row.dataset_names:
                name_str = str(name).strip()
                if name_str and name_str not in seen:
                    seen.add(name_str)
                    merged.append(name_str)
    return merged


async def _get_case_cached(
        case_cache: Dict[int, AutoTestCaseModel],
        case_crud: AutoTestCaseCrud,
        case_id: int,
        on_error: bool,
) -> Optional[AutoTestCaseModel]:
    """
    按 case_id 获取未软删的用例并缓存，同一保存调用内复用已查实例，减少长事务内重复查询。

    :param case_cache: 用例实例缓存（递归共享；未命中不缓存 None）
    :param case_crud: 用例CRUD实例
    :param case_id: 用例主键ID
    :param on_error: 未找到时是否抛出异常
    :return: 用例实例或None
    :raises NotFoundException: on_error=True 且用例不存在（由 AutoTestCaseCrud 抛出）
    """
    if case_id in case_cache:
        return case_cache[case_id]
    instance = await case_crud.get_by_id(case_id=case_id, on_error=on_error, state__not=1)
    if instance:
        case_cache[case_id] = instance
    return instance


def _enum_value(value: Any) -> Any:
    """取枚举成员的原始值，非枚举入参原样返回。"""
    return getattr(value, "value", value)


def _normalize_config_mode(value: Any) -> str:
    """将环境配置逻辑标识归一为去空白字符串。"""
    return str(value).strip() if value is not None else ""


def _get_operate_field(operate: Any, field: str) -> Any:
    """读取 DB/Redis 操作字段：兼容 schema 模型与已落库 dict 两种形态。"""
    if isinstance(operate, dict):
        return operate.get(field)
    return getattr(operate, field, None)


def _step_config_reference_requirements(
        *,
        step_type: Optional[AutoTestStepType],
        request_config_mode: Optional[str],
        request_project_id: Optional[int],
        request_body: Optional[Dict[str, Any]],
        database_operates: Optional[List[Any]],
        redis_operates: Optional[List[Any]],
        step_label: str,
        require_request_mode: bool = True,
) -> List[ConfigRequirement]:
    """按步骤类型收集保存期需校验的环境配置引用：标识、应用、节点类型与报错定位。"""
    requirements: List[ConfigRequirement] = []
    if require_request_mode and step_type in (AutoTestStepType.HTTP, AutoTestStepType.TCP):
        requirements.append((
            _normalize_config_mode(request_config_mode),
            request_project_id,
            AutoTestConfigNodeType.APP,
            f"步骤[{step_label}]的请求环境配置",
        ))
    if require_request_mode and step_type == AutoTestStepType.FILE_TRANSFER:
        AutoTestFileTransferService.normalize_payload(request_body)
        requirements.append((
            _normalize_config_mode(request_config_mode),
            request_project_id,
            AutoTestConfigNodeType.FILE,
            f"步骤[{step_label}]的文件传输环境配置",
        ))
    if step_type == AutoTestStepType.DATABASE:
        for operate in database_operates or []:
            operate_name: Any = _get_operate_field(operate, "name") or "未命名"
            requirements.append((
                _normalize_config_mode(_get_operate_field(operate, "config_mode")),
                None,
                AutoTestConfigNodeType.DB,
                f"步骤[{step_label}]的数据库操作[{operate_name}]环境配置",
            ))
    if step_type == AutoTestStepType.REDIS:
        for operate in redis_operates or []:
            operate_name: Any = _get_operate_field(operate, "name") or "未命名"
            requirements.append((
                _normalize_config_mode(_get_operate_field(operate, "config_mode")),
                None,
                AutoTestConfigNodeType.REDIS,
                f"步骤[{step_label}]的Redis操作[{operate_name}]环境配置",
            ))
    return requirements


async def _assert_config_mode_references(requirements: List[ConfigRequirement]) -> None:
    """保存前批量校验本次环境配置引用。"""
    if not requirements:
        return
    mode_set: List[str] = sorted({mode for mode, _, _, _ in requirements if mode})
    config_rows: List[Dict[str, Any]] = []
    if mode_set:
        config_rows = await AutoTestEnvConfigModel.filter(
            config_mode__in=mode_set, state=0
        ).values("config_mode", "config_name", "env_type", "project_id")
    configs_by_mode: Dict[str, List[Dict[str, Any]]] = {}
    for row in config_rows:
        configs_by_mode.setdefault(str(row["config_mode"]), []).append(row)

    problems: List[str] = []
    checked: Set[Tuple[str, Optional[int], AutoTestConfigNodeType]] = set()
    for mode, project_id, expected_type, label in requirements:
        if not mode:
            problems.append(f"{label}不允许为空")
            continue
        check_key: Tuple[str, Optional[int], AutoTestConfigNodeType] = (mode, project_id, expected_type)
        if check_key in checked:
            continue
        checked.add(check_key)
        configs = configs_by_mode.get(mode)
        if not configs:
            problems.append(f"{label}引用的环境配置不存在或已删除(标识={mode})")
            continue
        typed_configs = [
            row for row in configs
            if _enum_value(row["env_type"]) == expected_type.value
        ]
        if expected_type is not None and not typed_configs:
            problems.append(f"{label}引用的环境配置在[{expected_type.value.upper()}]节点下不存在(标识={mode})")
            continue
        if project_id is not None and typed_configs:
            if all(int(row["project_id"] or 0) != int(project_id) for row in typed_configs):
                problems.append(
                    f"{label}引用的环境配置[{typed_configs[0]['config_name']}]不属于应用[project_id={project_id}]"
                )
    if problems:
        error_message: str = "步骤环境配置校验失败: " + "；".join(problems[:5])
        if len(problems) > 5:
            error_message += f"；等共{len(problems)}项"
        LOGGER.error(error_message)
        raise ParameterException(message=error_message)


def _collect_tree_config_mode_requirements(steps: List[AutoTestStepTreeUpdateItem]) -> List[ConfigRequirement]:
    """
    递归收集整棵待保存步骤树的环境配置引用。

    :param steps: 当前层级的步骤节点列表
    :return: [(config_mode, request_project_id, 节点类型, 报错定位)]
    """
    requirements: List[ConfigRequirement] = []
    for step in steps or []:
        step_type: Optional[AutoTestStepType] = step.step_type
        label: str = step.step_name or step.step_code or (
            f"步骤ID:{step.step_id}" if step.step_id else "新增步骤"
        )
        request_mode_submitted: bool = "request_config_mode" in step.model_fields_set
        requirements.extend(_step_config_reference_requirements(
            step_type=step_type,
            request_config_mode=step.request_config_mode,
            request_project_id=step.request_project_id,
            request_body=step.request_body,
            database_operates=step.database_operates,
            redis_operates=step.redis_operates,
            step_label=label,
            require_request_mode=request_mode_submitted,
        ))
        if step.children:
            requirements.extend(_collect_tree_config_mode_requirements(step.children))
        for branch in step.branch_items or []:
            if branch.branch_children:
                requirements.extend(_collect_tree_config_mode_requirements(branch.branch_children))
    return requirements


def _collect_tree_retained_identities(steps: List[AutoTestStepTreeUpdateItem]) -> Tuple[Set[int], Set[str]]:
    """
    收集提交树中仍保留步骤的 step_id 与 step_code。

    :param steps: 当前层级的步骤项列表
    :return: (保留的 step_id 集合, 保留的 step_code 集合)
    """
    retained_ids: Set[int] = set()
    retained_codes: Set[str] = set()
    for step in steps or []:
        if step.step_id:
            retained_ids.add(step.step_id)
        if step.step_code:
            retained_codes.add(step.step_code)
        if step.children:
            child_ids, child_codes = _collect_tree_retained_identities(step.children)
            retained_ids.update(child_ids)
            retained_codes.update(child_codes)
        for branch in step.branch_items or []:
            if branch.branch_children:
                child_ids, child_codes = _collect_tree_retained_identities(branch.branch_children)
                retained_ids.update(child_ids)
                retained_codes.update(child_codes)
    return retained_ids, retained_codes


def _collect_step_tree_nodes(
        steps_data: List[AutoTestStepTreeUpdateItem],
        branch_index: Optional[int] = None,
) -> Tuple[List[Dict[str, Any]], Dict[int, List[Dict[str, Any]]]]:
    """按前序展开步骤树，记录每个节点的父节点、分支、同级序号和深度分组。"""
    flat_nodes: List[Dict[str, Any]] = []
    nodes_by_depth: Dict[int, List[Dict[str, Any]]] = defaultdict(list)

    def walk(
            steps: List[AutoTestStepTreeUpdateItem],
            parent_node: Optional[Dict[str, Any]],
            current_branch_index: Optional[int],
            depth: int,
    ) -> None:
        for sid, step_data in enumerate(steps or [], start=1):
            node: Dict[str, Any] = {
                "sid": sid,
                "step_data": step_data,
                "parent_node": parent_node,
                "branch_index": current_branch_index,
            }
            flat_nodes.append(node)
            nodes_by_depth[depth].append(node)
            if step_data.step_type == AutoTestStepType.IF and step_data.branch_items:
                for bi, branch in enumerate(step_data.branch_items):
                    walk(branch.branch_children or [], node, bi, depth + 1)
            else:
                walk(step_data.children or [], node, None, depth + 1)

    walk(steps_data, None, branch_index, 0)
    return flat_nodes, nodes_by_depth


class AutoTestStepCrud(ScaffoldCrud[AutoTestStepModel, AutoTestStepCreate, AutoTestStepUpdate]):
    """自动化测试步骤的读写入口：单条增删改查、整树保存、引用链展开与用例执行编排。"""

    def __init__(self):
        """
        初始化CRUD，绑定模型 AutoTestStepModel；list/create/update/soft_delete_batch 等通用能力由基类提供。
        """
        super().__init__(model=AutoTestStepModel)

    async def get_by_id(self, step_id: int, on_error: bool = False, **kwargs) -> Optional[AutoTestStepModel]:
        """
        根据主键ID查询步骤。

        :param step_id: 步骤主键ID
        :param on_error: 未找到时是否抛出异常
        :param kwargs: 额外过滤条件
        :return: 步骤实例或None
        """
        if not step_id:
            error_message: str = "查询步骤信息失败, 参数[step_id]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        instance = await self.model.filter(id=step_id, **kwargs).first()
        if not instance and on_error:
            error_message: str = f"查询步骤信息失败, 记录[id={step_id}]不存在"
            LOGGER.error(error_message)
            raise NotFoundException(message=error_message)
        return instance

    async def get_by_code(self, step_code: str, on_error: bool = False, **kwargs) -> Optional[AutoTestStepModel]:
        """
        根据步骤标识代码查询步骤。

        :param step_code: 步骤标识代码
        :param on_error: 未找到时是否抛出异常
        :param kwargs: 额外过滤条件
        :return: 步骤实例或None
        """
        if not step_code:
            error_message: str = "查询步骤信息失败, 参数[step_code]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        instance = await self.model.filter(step_code=step_code, **kwargs).first()
        if not instance and on_error:
            error_message: str = f"查询步骤信息失败, 记录[code={step_code}]不存在"
            LOGGER.error(error_message)
            raise NotFoundException(message=error_message)
        return instance

    async def get_by_unique(self, step_id: int, step_code: str, **kwargs) -> Optional[AutoTestStepModel]:
        """
        按step_id优先、否则step_code定位步骤，两者同时传入时只按step_id查。

        :param step_id: 步骤主键ID
        :param step_code: 步骤标识代码（首尾空白会被去除）
        :param kwargs: 额外过滤条件，原样透传给 get_by_id/get_by_code
        :return: 步骤实例（on_error=True 保证不会返回 None）
        :raises ParameterException: step_id 与 step_code 同时为空
        :raises NotFoundException: 指定记录不存在
        """
        if step_id:
            return await self.get_by_id(step_id=step_id, on_error=True, **kwargs)
        step_code = (step_code or "").strip()
        if step_code:
            return await self.get_by_code(step_code=step_code, on_error=True, **kwargs)
        raise ParameterException(message="查询步骤信息失败, 参数[step_id, step_code]不允许同时为空")

    async def get_case_tree(
            self,
            case_id: Optional[int] = None,
            case_code: Optional[str] = None,
            scope: Optional[DataScope] = None,
    ) -> AutoTestCaseStepTreeLoadResult:
        """
        读取单个用例的步骤树，根步骤按step_no升序，包含引用链展开与步骤统计。

        :param case_id: 用例主键ID，与case_code二选一（同时传入时以case_id为准）
        :param case_code: 用例标识代码，与case_id二选一
        :param scope: 数据权限上下文，传入时校验用例所属人的读范围（步骤权限跟随所属用例，公共用例不受限）
        :return: AutoTestCaseStepTreeLoadResult（root_steps 为 AutoTestStepTreeUpdateItem 列表）
        :raises ParameterException: case_id 与 case_code 同时为空
        :raises NotFoundException: 所属用例不存在；引用用例缺失不抛错，仅置空 quote_case/quote_steps
        """
        case_crud = AutoTestCaseCrud()
        if case_id:
            case_instance: Optional[AutoTestCaseModel] = await case_crud.get_by_id(case_id=case_id, on_error=True, state__not=1)
        else:
            case_instance: Optional[AutoTestCaseModel] = await case_crud.get_by_code(case_code=case_code, on_error=True, state__not=1)
            case_id: int = case_instance.id

        # 公共脚本/公共接口对所有用户可见，不随数据范围收窄；步骤权限跟随所属用例（父资源族）
        await assert_parent_readable(scope, CASE_TAG, case_instance, "用例")

        roots_by_case: Dict[int, List[AutoTestStepModel]] = defaultdict(list)
        children_by_parent: Dict[int, List[AutoTestStepModel]] = defaultdict(list)
        loaded_case_ids: Set[int] = set()

        async def ensure_case_steps_loaded(target_case_id: int) -> None:
            """懒加载指定用例的全部启用步骤并入内存分组；已加载的用例直接跳过，引用链递归时按需触发。"""
            if target_case_id in loaded_case_ids:
                return
            loaded_case_ids.add(target_case_id)
            case_steps: List[AutoTestStepModel] = await self.model.filter(case_id=target_case_id, state__not=1).all()
            for s in case_steps:
                if s.parent_step_id is None:
                    roots_by_case[target_case_id].append(s)
                else:
                    children_by_parent[s.parent_step_id].append(s)

        await ensure_case_steps_loaded(case_id)
        root_steps: List[AutoTestStepModel] = sorted(roots_by_case.get(case_id, []), key=lambda s: s.step_no)
        root_index = [step.step_no for step in root_steps]
        LOGGER.info(f"获取用例[case_id={case_id}]根步骤成功, 共计: {len(root_steps)}个, 根步骤序号: {root_index}")

        # 用例字典缓存：同用例下所有步骤共用同一份用例信息，避免逐步骤重复查询
        case_dict_cache: Dict[int, Dict[str, Any]] = {
            case_id: await case_instance.to_dict(
                exclude_fields={
                    "state",
                    "created_user", "updated_user",
                    "created_time", "updated_time",
                    "reserve_1", "reserve_2", "reserve_3"
                },
                replace_fields={"id": "case_id"}
            )
        }

        async def get_case_dict(target_case_id: int, on_error: bool) -> Optional[Dict[str, Any]]:
            """按case_id获取用例字典且缓存优先，未命中时查库并回填缓存；出口返回副本避免多步骤共享同一字典对象。"""
            if target_case_id in case_dict_cache:
                return dict(case_dict_cache[target_case_id])
            case: Optional[AutoTestCaseModel] = await case_crud.get_by_id(case_id=target_case_id, on_error=on_error, state__not=1)
            if not case:
                return None
            case_dict = await case.to_dict(
                exclude_fields={
                    "state",
                    "created_user", "updated_user",
                    "created_time", "updated_time",
                    "reserve_1", "reserve_2", "reserve_3"
                },
                replace_fields={"id": "case_id"}
            )
            case_dict_cache[target_case_id] = case_dict
            return dict(case_dict)

        # 步骤计数：direct=根步骤，child=当前用例子步骤，quote=引用用例步骤，total=合计；引用壳不计数
        step_counter = {
            "direct_steps": 0,
            "child_steps": 0,
            "quote_steps": 0,
            "total_steps": 0
        }

        async def build_step_tree(step: AutoTestStepModel, is_quote: bool = False) -> Dict[str, Any]:
            """递归构建单步及其子步骤、引用脚本步骤的树形字典并统计各类步骤数量。"""
            # 引用壳不计数，实际执行的是被引用用例的内部步骤
            if not step.quote_case_id:
                step_counter["total_steps"] += 1
                if is_quote:
                    step_counter["quote_steps"] += 1
                elif step.parent_step_id is None:
                    step_counter["direct_steps"] += 1
                else:
                    step_counter["child_steps"] += 1

            # 序列化步骤基本信息
            step_dict = await step.to_dict(
                exclude_fields={
                    "state",
                    "created_user", "updated_user",
                    "created_time", "updated_time",
                    "reserve_1", "reserve_2", "reserve_3"
                },
                replace_fields={"id": "step_id"}
            )
            # 挂载用例信息（缓存复用）
            if step.case_id:
                step_dict["case"] = await get_case_dict(step.case_id, on_error=True)

            # 挂载子步骤
            sibling_steps: List[AutoTestStepModel] = children_by_parent.get(step.id, [])
            if step.step_type == AutoTestStepType.IF and step.branch_items:
                children: List[AutoTestStepModel] = sorted(
                    sibling_steps,
                    key=lambda s: (s.branch_index if s.branch_index is not None else 0, s.step_no)
                )
                grouped = defaultdict(list)
                for child in children:
                    grouped[child.branch_index if child.branch_index is not None else 0].append(child)
                branches_with_children = []
                for i, branch_meta in enumerate(step.branch_items):
                    branch_dict = dict(branch_meta) if isinstance(branch_meta, dict) else branch_meta
                    branch_children = grouped.get(i, [])
                    branch_dict["branch_children"] = [await build_step_tree(c, is_quote=is_quote) for c in branch_children]
                    branches_with_children.append(branch_dict)
                step_dict["branch_items"] = branches_with_children
                step_dict["children"] = []
            else:
                children: List[AutoTestStepModel] = sorted(sibling_steps, key=lambda s: s.step_no)
                step_dict["children"] = [await build_step_tree(child, is_quote=is_quote) for child in children]

            if not step.quote_case_id:
                step_dict["quote_steps"] = []
                step_dict["quote_case"] = None
                return step_dict

            quote_case_dict = await get_case_dict(step.quote_case_id, on_error=False)
            if not quote_case_dict:
                step_dict["quote_steps"] = []
                step_dict["quote_case"] = None
                return step_dict

            # 展开被引用用例的步骤
            await ensure_case_steps_loaded(step.quote_case_id)
            quote_case_root_steps: List[AutoTestStepModel] = sorted(
                roots_by_case.get(step.quote_case_id, []), key=lambda s: s.step_no
            )
            step_dict["quote_steps"] = [await build_step_tree(quote, is_quote=True) for quote in quote_case_root_steps]
            step_dict["quote_case"] = quote_case_dict
            return step_dict

        result = []
        for root_id, root_step in enumerate(root_steps, start=1):
            result.append(await build_step_tree(root_step))

        # 无启用步骤时返回仅含 case 的单节点，供前端空树编辑
        if not result:
            result.append({
                "case": await case_instance.to_dict(
                    exclude_fields={
                        "state",
                        "created_user", "updated_user",
                        "created_time", "updated_time",
                        "reserve_1", "reserve_2", "reserve_3"
                    },
                    replace_fields={"id": "case_id"}
                )
            })
        meta = StepTreeCounter(**step_counter)
        raw_roots = result
        case_only: Optional[AutoTestCaseUpdate] = None
        # 仅含 case 键时走无步骤分支
        if len(raw_roots) == 1 and isinstance(raw_roots[0], dict) and list(raw_roots[0].keys()) == ["case"]:
            case_only = AutoTestCaseUpdate.model_validate(raw_roots[0]["case"])
            root_models: List[AutoTestStepTreeUpdateItem] = []
        else:
            root_models = [step_tree_item_from_storage(r) for r in raw_roots]
        return AutoTestCaseStepTreeLoadResult(
            root_steps=root_models,
            step_counter=meta,
            case_only_when_no_steps=case_only,
        )

    async def get_copy_tree(
            self,
            case_id: Optional[int] = None,
            case_code: Optional[str] = None,
            scope: Optional[DataScope] = None,
    ) -> Dict[str, Any]:
        """
        读取用例步骤树并剔除标识字段，生成复制后尚未落库的编辑副本。

        :param case_id: 用例主键ID，与case_code二选一
        :param case_code: 用例标识代码，与case_id二选一
        :param scope: 数据权限上下文，传入时校验用例所属人的读范围
        :return: {"case": {...}, "steps": [...]}；用例无步骤时为 {"case": {...}, "steps": []}
        """
        # 复制树清空标识字段，首次保存按新增处理
        load = await self.get_case_tree(case_id=case_id, case_code=case_code, scope=scope)

        def strip_step_for_copy_model(step: AutoTestStepTreeUpdateItem) -> AutoTestStepTreeUpdateItem:
            """
            递归返回清空标识后的节点副本，不修改入参。
            """
            case_block = step.case
            if isinstance(case_block, dict):
                case_block = {**case_block, "case_id": None, "case_code": None}
            children = [strip_step_for_copy_model(c) for c in (step.children or [])]
            quotes = [strip_step_for_copy_model(q) for q in (step.quote_steps or [])]
            branches = [
                branch.model_copy(update={
                    "branch_children": [strip_step_for_copy_model(child) for child in (branch.branch_children or [])] or None,
                })
                for branch in (step.branch_items or [])
            ]
            return step.model_copy(
                update={
                    "step_id": None,
                    "step_no": None,
                    "step_code": None,
                    "parent_step_id": None,
                    "data_source_id": None,
                    "data_source_name": None,
                    "data_source_desc": None,
                    "case": case_block,
                    "children": children or None,
                    "quote_steps": quotes or [],
                    "branch_items": branches or None,
                }
            )

        if load.case_only_when_no_steps is not None:
            c = load.case_only_when_no_steps.model_copy(update={"case_id": None, "case_code": None})
            return {"case": c.model_dump(mode="json"), "steps": []}

        steps: List[Dict[str, Any]] = []
        case_info: Optional[Dict[str, Any]] = None
        for root in load.root_steps:
            stripped = strip_step_for_copy_model(root)
            steps.append(stripped.model_dump(mode="json"))
            if case_info is None and stripped.case is not None and isinstance(stripped.case, dict):
                case_info = {**stripped.case, "case_id": None, "case_code": None}

        return {"case": case_info or {}, "steps": steps}

    async def get_cases_copy_tree(
            self,
            case_ids: Optional[List[int]] = None,
            case_codes: Optional[List[str]] = None,
            scope: Optional[DataScope] = None,
    ) -> List[Dict[str, Any]]:
        """
        批量读取多个用例的步骤树副本并按入参顺序返回。

        :param case_ids: 用例主键ID列表，与case_codes二选一（同时传递时以case_ids为准，重复ID去重保序）
        :param case_codes: 用例标识代码列表，与case_ids二选一（重复编码去重保序）
        :param scope: 数据权限上下文，传入时逐个校验用例所属人的读范围
        :return: [{"case": {...}, "steps": [...]}] 列表，顺序与入参一致，每组结构与单用例复制副本相同
        :raises ParameterException: case_ids 与 case_codes 同时为空
        :raises NotFoundException: 任一所选用例不存在（首个异常立即上抛，不返回部分结果）
        """
        if not case_ids and not case_codes:
            error_message: str = "参数[case_ids, case_codes]不允许同时为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        if case_ids:
            targets: List[Tuple[Optional[int], Optional[str]]] = [(tid, None) for tid in dict.fromkeys(case_ids)]
        else:
            targets: List[Tuple[Optional[int], Optional[str]]] = [(None, tcd) for tcd in dict.fromkeys(case_codes)]

        copies = await asyncio.gather(*[
            self.get_copy_tree(case_id=target_id, case_code=target_code, scope=scope)
            for target_id, target_code in targets
        ])
        LOGGER.info(f"多用例步骤树副本批量读取完成: 用例数={len(targets)}")
        return list(copies)

    async def get_cases_tree(
            self,
            case_ids: Optional[List[int]] = None,
            case_codes: Optional[List[str]] = None,
            scope: Optional[DataScope] = None,
    ) -> Tuple[List[List[Dict[str, Any]]], int]:
        """
        批量读取多个用例的步骤树，按入参顺序返回每个用例独立的步骤树列表。

        :param case_ids: 用例主键ID列表，与case_codes二选一（同时传递时以case_ids为准，重复ID去重保序）
        :param case_codes: 用例标识代码列表，与case_ids二选一（重复编码去重保序）
        :param scope: 数据权限上下文，传入时逐个校验用例所属人的读范围
        :return: ([[...], [...]], 步骤总数)；每个内层列表结构与单用例/tree接口data一致，外层顺序与入参一致
        :raises ParameterException: case_ids 与 case_codes 同时为空
        :raises NotFoundException: 任一所选用例不存在（首个异常立即上抛，不返回部分结果）
        """
        if not case_ids and not case_codes:
            error_message: str = "参数[case_ids, case_codes]不允许同时为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        if case_ids:
            targets: List[Tuple[Optional[int], Optional[str]]] = [(tid, None) for tid in dict.fromkeys(case_ids)]
        else:
            targets: List[Tuple[Optional[int], Optional[str]]] = [(None, tcd) for tcd in dict.fromkeys(case_codes)]

        loads = await asyncio.gather(*[
            self.get_case_tree(case_id=target_id, case_code=target_code, scope=scope)
            for target_id, target_code in targets
        ])

        groups: List[List[Dict[str, Any]]] = []
        total_steps: int = 0
        for load in loads:
            if load.root_steps:
                groups.append([s.model_dump(mode="json") for s in load.root_steps])
            elif load.case_only_when_no_steps is not None:
                groups.append([{"case": load.case_only_when_no_steps.model_dump(mode="json")}])
            else:
                groups.append([])
            total_steps += load.step_counter.total_steps

        LOGGER.info(f"多用例步骤树批量读取完成: 用例数={len(targets)}, 步骤总数={total_steps}")
        return groups, total_steps

    async def get_cases_splice_tree(
            self,
            case_ids: Optional[List[int]] = None,
            case_codes: Optional[List[str]] = None,
            scope: Optional[DataScope] = None,
    ) -> Tuple[Dict[str, Any], int]:
        """
        批量读取多个用例的步骤树，并按入参顺序拼接为单一节点列表。

        :param case_ids: 用例主键ID列表，与case_codes二选一（同时传递时以case_ids为准，重复ID去重保序）
        :param case_codes: 用例标识代码列表，与case_ids二选一（重复编码去重保序）
        :param scope: 数据权限上下文，传入时逐个校验用例所属人的读范围
        :return: ({"details": [...], "indexes": {...}}, 所有用例步骤总数)
        :raises ParameterException: case_ids 与 case_codes 同时为空
        :raises NotFoundException: 任一所选用例不存在（不返回部分结果）
        """
        # details 按用例连续排列，indexes 记录 case_id→下标区间；total_steps 按步骤树口径汇总
        if not case_ids and not case_codes:
            error_message: str = "参数[case_ids, case_codes]不允许同时为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        if case_ids:
            targets: List[Tuple[Optional[int], Optional[str]]] = [(tid, None) for tid in dict.fromkeys(case_ids)]
        else:
            targets: List[Tuple[Optional[int], Optional[str]]] = [(None, tcd) for tcd in dict.fromkeys(case_codes)]

        loads = await asyncio.gather(*[
            self.get_case_tree(case_id=target_id, case_code=target_code, scope=scope)
            for target_id, target_code in targets
        ])

        total_steps: int = 0
        indexes: Dict[str, List[int]] = {}
        details: List[Dict[str, Any]] = []
        for (target_id, target_code), load in zip(targets, loads):
            start_index: int = len(details)
            if load.root_steps:
                details.extend(s.model_dump(mode="json") for s in load.root_steps)
                resolved_case_id: Optional[int] = load.root_steps[0].case_id
            elif load.case_only_when_no_steps is not None:
                details.append({"case": load.case_only_when_no_steps.model_dump(mode="json")})
                resolved_case_id = load.case_only_when_no_steps.case_id
            else:
                resolved_case_id = target_id
            indexes[str(resolved_case_id)] = list(range(start_index, len(details)))
            # 步数按步骤树口径统计，引用壳不计数
            total_steps += load.step_counter.total_steps

        LOGGER.info(f"多用例步骤树拼接完成: 用例数={len(targets)}, 拼接节点数={len(details)}, 步骤总数={total_steps}")
        return {"details": details, "indexes": indexes}, total_steps

    async def get_step_usage_projects(
            self,
            case_id: Optional[int] = None,
            case_code: Optional[str] = None,
            scope: Optional[DataScope] = None,
    ) -> List[int]:
        """
        从用例步骤树中提取 HTTP/TCP/文件传输步骤与 DB/Redis 操作所选用的应用ID，升序去重。

        :param case_id: 用例主键ID，与case_code二选一
        :param case_code: 用例标识代码，与case_id二选一
        :param scope: 数据权限上下文，传入时校验用例所属人的读范围
        :return: 去重后的project_id列表（升序）
        :raises ParameterException: 步骤中的应用ID不是有效整数
        """
        load = await self.get_case_tree(case_id=case_id, case_code=case_code, scope=scope)
        project_ids: Set[int] = set()

        def _collect_project_id(raw_project_id: Any) -> None:
            """收集合法应用ID；非法数据直接报错。"""
            if not raw_project_id:
                return
            try:
                project_ids.add(int(raw_project_id))
            except (TypeError, ValueError) as exc:
                error_message: str = f"提取步骤所属应用失败, 应用ID[{raw_project_id}]不是有效整数"
                LOGGER.error(error_message)
                raise ParameterException(message=error_message) from exc

        def _norm_step_type(st: Any) -> Optional[AutoTestStepType]:
            """将原始step_type规范为枚举；非法则返回None。"""
            if st is None:
                return None
            if isinstance(st, AutoTestStepType):
                return st
            try:
                return AutoTestStepType(st)
            except (ValueError, TypeError):
                return None

        def recursive_require_project_ids(step: AutoTestStepTreeUpdateItem) -> None:
            """
            递归收集HTTP/TCP/文件传输/DB/Redis步骤上的project_id到外层集合。
            """
            st_e = _norm_step_type(step.step_type)
            if st_e in (AutoTestStepType.HTTP, AutoTestStepType.TCP, AutoTestStepType.FILE_TRANSFER):
                _collect_project_id(step.request_project_id)
            elif st_e == AutoTestStepType.DATABASE:
                for db_operate in step.database_operates or []:
                    _collect_project_id(db_operate.project_id)
            elif st_e == AutoTestStepType.REDIS:
                for redis_operate in step.redis_operates or []:
                    _collect_project_id(redis_operate.project_id)
            for child in step.children or []:
                recursive_require_project_ids(child)
            for quote_step in step.quote_steps or []:
                recursive_require_project_ids(quote_step)

        for node in load.root_steps:
            recursive_require_project_ids(node)

        return sorted(project_ids)

    async def create_step(self, step_in: AutoTestStepCreate, scope: DataScope) -> AutoTestStepModel:
        """
        创建单条步骤。

        :param step_in: 步骤创建schema
        :param scope: 数据权限上下文，步骤归属跟随用例所属人
        :return: 创建或恢复后的步骤实例
        :raises NotFoundException: 用例、父步骤或引用用例不存在
        :raises NoPermissionException: 当前用户不在用例的写入范围内（由 assert_case_writable 抛出）
        :raises DataBaseStorageException: 落库冲突（唯一键或外键无效）
        """
        case_id: int = step_in.case_id
        step_no: int = step_in.step_no
        case_crud = AutoTestCaseCrud()
        case_instance = await case_crud.get_by_id(case_id=case_id, on_error=True, state__not=1)
        await assert_case_writable(scope, case_instance, "新增步骤")

        if step_in.parent_step_id:
            parent_step_id: int = step_in.parent_step_id
            parent_step = await self.get_by_id(step_id=parent_step_id, on_error=True, state__not=1)

            if parent_step.case_id != step_in.case_id:
                error_message: str = (
                    f"根据(step_id={parent_step_id})条件检查步骤信息失败, "
                    f"父级步骤(case_id={parent_step.case_id})和当前步骤(case_id={case_id})不一致"
                )
                LOGGER.error(error_message)
                raise NotFoundException(message=error_message)

        if step_in.quote_case_id:
            quote_case_id: int = step_in.quote_case_id
            quote_case = await case_crud.get_by_id(case_id=quote_case_id, on_error=False, state__not=1)
            if not quote_case:
                error_message: str = (
                    f"根据(case_id={quote_case_id})条件检查用例信息失败, "
                    f"步骤序号(step_no={step_no})引用公共脚本/接口(case_id={quote_case_id})不存在"
                )
                LOGGER.error(error_message)
                raise NotFoundException(message=error_message)

        await _assert_config_mode_references(_step_config_reference_requirements(
            step_type=step_in.step_type,
            request_config_mode=step_in.request_config_mode,
            request_project_id=step_in.request_project_id,
            request_body=step_in.request_body,
            database_operates=step_in.database_operates,
            redis_operates=step_in.redis_operates,
            step_label=step_in.step_name or f"step_no={step_no}",
        ))

        step_dict = step_in.model_dump(exclude_none=True, exclude_unset=True)
        existing_step = await self.model.filter(case_id=case_id, step_no=step_no).first()
        if not existing_step:
            try:
                instance: AutoTestStepModel = await self.create(step_dict)
                return instance
            except IntegrityError as e:
                error_message: str = "新增步骤信息失败, 步骤序号重复或关联用例、父步骤、引用用例无效"
                LOGGER.error(
                    f"{error_message}, "
                    f"关键字段: [case_id={case_id}, step_no={step_no}, parent_step_id={step_in.parent_step_id}, quote_case_id={step_in.quote_case_id}]\n"
                    f"异常回溯: {traceback.format_exc()}"
                )
                raise DataBaseStorageException(message=error_message) from e

        try:
            # 恢复软删步骤不得覆盖原创建人
            step_dict.pop("created_user", None)
            step_dict["state"] = 0
            instance: AutoTestStepModel = await self.update(id=existing_step.id, obj_in=step_dict)
            return instance
        except IntegrityError as e:
            # 基类 update 已处理不存在，此处只处理落库冲突
            error_message: str = "新增步骤信息失败, 步骤数据与现有记录冲突"
            LOGGER.error(
                f"{error_message}, "
                f"关键字段: [case_id={case_id}, step_no={step_no}, step_id={existing_step.id}]\n"
                f"{traceback.format_exc()}"
            )
            raise DataBaseStorageException(message=error_message) from e

    async def update_step(self, step_in: AutoTestStepUpdate, scope: DataScope) -> AutoTestStepModel:
        """
        更新单条步骤，按step_id优先、否则step_code定位。

        :param step_in: 步骤更新schema
        :param scope: 数据权限上下文，步骤归属跟随用例所属人(含迁移后的目标用例)
        :return: 更新后的步骤实例（空更新时为原实例）
        :raises NotFoundException: 步骤/用例/父步骤不存在，或引用用例不是公共家族用例
        :raises DataAlreadyExistsException: 同用例下 step_no 重复
        :raises DataBaseStorageException: 父步骤指向自身/成环，或落库冲突
        """
        step_id: Optional[int] = step_in.step_id
        step_code: Optional[str] = step_in.step_code

        if step_id:
            instance = await self.get_by_id(step_id=step_id, on_error=True, state__not=1)
        else:
            instance = await self.get_by_code(step_code=step_code, on_error=True, state__not=1)
            step_id: int = instance.id

        update_dict: Dict[str, Any] = step_in.model_dump(
            exclude_none=True,
            exclude_unset=True,
            exclude={"step_id", "step_code"}
        )
        self.explicit_restored_null_fields(
            payload=step_in,
            update_dict=update_dict,
            field_names=STEP_CLEARABLE_JSON_FIELDS
        )
        if not update_dict:
            # 空更新直接返回原实例，不落库也不做权限校验
            return instance

        target_case = await AutoTestCaseCrud().get_by_id(
            case_id=step_in.case_id or instance.case_id, on_error=True, state__not=1
        )
        # 迁移目标用例同样按用例资源族校验读写范围
        await assert_case_writable(scope, target_case, "更新步骤")

        if "step_no" in update_dict:
            case_id = update_dict.get("case_id", instance.case_id)
            step_no = update_dict.get("step_no", instance.step_no)
            existing_step = await self.model.filter(
                case_id=case_id,
                step_no=step_no,
                state__not=1
            ).exclude(id=step_id).first()
            if existing_step:
                error_message: str = f"根据(case_id={case_id}, step_no={step_no})条件检查步骤信息失败, 同一用例下步骤序号不允许重复"
                LOGGER.error(error_message)
                raise DataAlreadyExistsException(message=error_message)

        if "parent_step_id" in update_dict:
            parent_step_id: Optional[int] = update_dict["parent_step_id"]
            if parent_step_id:
                parent_step: AutoTestStepModel = await self.model.filter(
                    id=parent_step_id,
                    state__not=1,
                    step_type__in=[AutoTestStepType.IF.value, AutoTestStepType.LOOP.value]
                ).first()
                if not parent_step:
                    error_message: str = (
                        f"根据(id={parent_step_id}, step_type__in=[条件分支, 循环结构])条件检查父级步骤信息失败, "
                        f"记录[id={parent_step_id}]不存在"
                    )
                    LOGGER.error(error_message)
                    raise NotFoundException(message=error_message)

                case_id: int = update_dict.get("case_id", instance.case_id)
                if parent_step.case_id != case_id:
                    error_message: str = f"父级步骤(case_id={parent_step.case_id})和当前步骤(case_id={case_id})不一致"
                    LOGGER.error(error_message)
                    raise NotFoundException(message=error_message)

                if parent_step.id == step_id:
                    error_message: str = f"父级步骤(id={parent_step.id})和当前步骤(id={step_id})冲突, 不能将自身设置为父级步骤"
                    LOGGER.error(error_message)
                    raise DataBaseStorageException(message=error_message)

                visited: Set[int] = set()
                current_parent_id = parent_step.parent_step_id
                while current_parent_id:
                    if current_parent_id == step_id:
                        error_message: str = f"父级步骤(id={parent_step.id})和当前步骤(id={step_id})冲突, 不能将自身设置为父级步骤"
                        LOGGER.error(error_message)
                        raise DataBaseStorageException(message=error_message)
                    if current_parent_id in visited:
                        break
                    visited.add(current_parent_id)
                    parent = await self.get_by_id(step_id=current_parent_id, on_error=False, state__not=1)
                    if not parent:
                        break
                    current_parent_id = parent.parent_step_id

        if "quote_case_id" in update_dict and update_dict["quote_case_id"]:
            quote_case_id: int = update_dict["quote_case_id"]
            quote_case = await AutoTestCaseCrud().get_by_conditions(
                only_one=True,
                on_error=False,
                id=quote_case_id,
                case_type__in=[t.value for t in PUBLIC_CASE_TYPES],
                state__not=1,
            )
            if not quote_case:
                error_message: str = f"根据(id={quote_case_id}, case_type=公共脚本/公共接口)条件检查用例信息失败, 引用公共用例信息不存在"
                LOGGER.error(error_message)
                raise NotFoundException(message=error_message)

        # 仅校验本次显式提交的配置引用，未提交时沿用库内值
        request_mode_submitted: bool = "request_config_mode" in step_in.model_fields_set
        await _assert_config_mode_references(_step_config_reference_requirements(
            step_type=update_dict.get("step_type", instance.step_type),
            request_config_mode=(
                update_dict.get("request_config_mode") if request_mode_submitted else instance.request_config_mode
            ),
            request_project_id=update_dict.get("request_project_id", instance.request_project_id),
            request_body=update_dict.get("request_body", instance.request_body),
            database_operates=step_in.database_operates,
            redis_operates=step_in.redis_operates,
            step_label=update_dict.get("step_name") or instance.step_name or f"步骤ID:{step_id}",
            require_request_mode=request_mode_submitted or "step_type" in step_in.model_fields_set,
        ))

        try:
            # 基类 update 已处理不存在，此处只处理落库冲突
            instance = await self.update(id=step_id, obj_in=update_dict)
            return instance
        except IntegrityError as e:
            error_message: str = "更新步骤信息失败, 步骤序号重复或关联用例、父步骤、引用用例无效"
            LOGGER.error(
                f"{error_message}, "
                f"关键字段: [step_id={step_id}, step_code={step_code}, case_id={instance.case_id}]\n"
                f"{traceback.format_exc()}"
            )
            raise DataBaseStorageException(message=error_message) from e

    async def delete_step(
            self,
            scope: DataScope,
            step_id: Optional[int] = None,
            step_code: Optional[str] = None,
    ) -> AutoTestStepModel:
        """
        物理删除单条步骤，存在未软删子步骤时拒绝。

        :param scope: 数据权限上下文，步骤归属跟随用例所属人
        :param step_id: 步骤主键ID，与step_code二选一
        :param step_code: 步骤标识代码，与step_id二选一
        :return: 删除前的步骤实例快照
        :raises DataAlreadyExistsException: 该步骤仍存在子步骤
        """
        if step_id:
            instance = await self.get_by_id(step_id=step_id, on_error=True, state__not=1)
        else:
            instance = await self.get_by_code(step_code=step_code, on_error=True, state__not=1)
            step_id: int = instance.id

        case_instance = await AutoTestCaseCrud().get_by_id(case_id=instance.case_id, on_error=True, state__not=1)
        await assert_case_writable(scope, case_instance, "删除步骤")

        children_count = await self.model.filter(parent_step_id=step_id, state__not=1).count()
        if children_count > 0:
            error_message: str = (
                f"根据(parent_step_id={step_id})条件检查步骤信息失败, "
                f"记录[id={step_id}]存在{children_count}个子级步骤, 无法直接删除"
            )
            LOGGER.error(error_message)
            raise DataAlreadyExistsException(message=error_message)

        # 单删为物理删除，软删只用于批量与淘汰链路
        await instance.delete()
        # 同步硬删除该步骤关联的数据源
        await AutoTestDataSourceCrud().delete_step_data_sources(case_id=instance.case_id, step_code_list=[instance.step_code])
        return instance

    async def delete_steps_recursive(
            self,
            step_id: Optional[int] = None,
            step_code: Optional[str] = None,
            parent_step_id: Optional[int] = None,
            case_id: Optional[int] = None,
            exclude_step: Optional[Set[Tuple[Optional[int], Optional[str]]]] = None
    ) -> int:
        """
        递归软删除步骤树并返回实际删除数量。

        :param step_id: 单步主键ID，与step_code二选一时删除该步及所有子步骤
        :param step_code: 单步标识代码，与step_id二选一
        :param parent_step_id: 指定父步骤ID时，删除该父步骤下所有子步骤
        :param case_id: 指定用例ID时，删除该用例下所有根步骤(及子步骤)
        :param exclude_step: 不删除的 (step_id, step_code) 集合(仅跳过节点自身，不阻断其子树收集)
        :return: 实际软删除的步骤数量
        :raises NotFoundException: step_id/step_code 定位不到步骤
        """
        if exclude_step is None:
            exclude_step = set()
        # 记录软删步骤，事务提交后清理数据源
        deleted_by_case: Dict[int, List[str]] = {}
        # 后序收集待删步骤，exclude_step 仅跳过节点自身
        pending_steps: List[AutoTestStepModel] = []

        async def collect_step_and_children(step_instance: AutoTestStepModel) -> None:
            """后序收集当前步骤及其所有子步骤，先子后父；exclude_step仅跳过节点自身、不阻断子树收集。"""
            children = await self.model.filter(parent_step_id=step_instance.id, state__not=1).all()
            for child in children:
                await collect_step_and_children(step_instance=child)
            if (step_instance.id, step_instance.step_code) not in exclude_step:
                pending_steps.append(step_instance)

        async with in_transaction():
            if step_id is not None or step_code is not None:
                # 单步骤删除
                conditions: Dict[str, Any] = {"state__not": 1}
                if step_id is not None:
                    conditions["id"] = step_id
                if step_code is not None:
                    conditions["step_code"] = step_code

                step = await self.get_by_conditions(only_one=True, on_error=True, **conditions)
                if step:
                    LOGGER.warning("单个步骤删除: ")
                    await collect_step_and_children(step_instance=step)

            elif parent_step_id is not None:
                # 删除指定父步骤下的所有子步骤
                existing_steps = await self.model.filter(
                    parent_step_id=parent_step_id,
                    state__not=1
                ).all()
                LOGGER.warning("删除指定父级步骤下所有的子级步骤: ")
                for step in existing_steps:
                    if (step.id, step.step_code) not in exclude_step:
                        await collect_step_and_children(step_instance=step)

            elif case_id is not None:
                # 删除指定用例下的所有根步骤（parent_step_id为None的步骤）
                existing_steps = await self.model.filter(
                    case_id=case_id,
                    parent_step_id__isnull=True,
                    state__not=1
                ).all()
                LOGGER.warning("删除指定用例下的所有根步骤(parent_step_id为None的步骤): ")
                for step in existing_steps:
                    if (step.id, step.step_code) not in exclude_step:
                        await collect_step_and_children(step_instance=step)

            # 子树收集完成后单次批量软删
            deleted_count: int = 0
            if pending_steps:
                await self.soft_delete_batch(ids=[step.id for step in pending_steps])
                deleted_count = len(pending_steps)
                for step_instance in pending_steps:
                    deleted_by_case.setdefault(step_instance.case_id, []).append(step_instance.step_code)
                    LOGGER.warning(
                        f"警告: 删除步骤(step_id={step_instance.id}, "
                        f"step_no={step_instance.step_no}, step_code={step_instance.step_code})成功"
                    )

        # 步骤软删除提交后，同步清理对应用例下被删步骤的数据源
        if deleted_by_case:
            data_source_curd = AutoTestDataSourceCrud()
            for ds_case_id, step_codes in deleted_by_case.items():
                await data_source_curd.delete_step_data_sources(case_id=ds_case_id, step_code_list=step_codes)

        return deleted_count

    async def select_steps(self, search: Q, page: int, page_size: int, order: List[str]) -> Tuple[int, List[AutoTestStepModel]]:
        """
        根据条件分页查询步骤列表。

        :param search: Tortoise Q查询条件
        :param page: 页码
        :param page_size: 每页条数
        :param order: 排序字段列表
        :return: 由 (总条数, 当前页记录列表) 组成的元组
        :raises ParameterException: 查询或排序条件包含模型不支持的字段
        """
        try:
            return await self.list(page=page, page_size=page_size, search=search, order=order)
        except FieldError as e:
            error_message: str = "查询步骤信息失败, 查询或排序条件包含不支持的字段"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise ParameterException(message=error_message) from e

    @classmethod
    def _iter_tree_steps(cls, steps_data):
        """
        深度优先遍历步骤树的全部节点：先自身，再children，最后branch_items.branch_children。

        :param steps_data: 根级或某一层的步骤项列表，None/空列表直接结束
        :return: 生成器，逐项产出步骤项
        """
        # 不遍历 quote_steps，引用链不属于当前用例
        for step_data in steps_data or []:
            yield step_data
            yield from cls._iter_tree_steps(getattr(step_data, "children", None))
            for branch in getattr(step_data, "branch_items", None) or []:
                yield from cls._iter_tree_steps(getattr(branch, "branch_children", None))

    @classmethod
    def _validate_public_family_tree(
            cls,
            steps_data: List["AutoTestStepTreeUpdateItem"],
            case_type: "AutoTestCaseType",
            case_project: Optional[int] = None,
    ) -> None:
        """
        校验公共脚本与公共接口家族步骤树约束，并在公共接口场景下就地修正所属应用。

        :param steps_data: 根级步骤树项列表
        :param case_type: 当前用例目标类型(必为公共家族成员)
        :param case_project: 当前用例所属应用ID(公共接口一致性校验与对齐使用)
        :return: None
        :raises ParameterException: 出现引用步骤、数据源绑定或公共接口形态不合法
        """
        if case_type == AutoTestCaseType.PUBLIC_API:
            cls._validate_public_api_tree(steps_data)
            if case_project and len(steps_data) == 1:
                only_step = steps_data[0]
                if getattr(only_step, "request_project_id", None) != case_project:
                    LOGGER.info(
                        f"公共接口请求步骤所属应用自动对齐用例所属应用: "
                        f"{getattr(only_step, 'request_project_id', None)} -> {case_project}"
                    )
                    only_step.request_project_id = case_project
        for step_data in cls._iter_tree_steps(steps_data):
            if step_data.step_type in (AutoTestStepType.QUOTE_PUBLIC_SCRIPT, AutoTestStepType.QUOTE_PUBLIC_API):
                error_message: str = f"用例类型为({case_type.value})时不允许引用其他脚本"
                LOGGER.error(error_message)
                raise ParameterException(message=error_message)
            if getattr(step_data, "data_source_id", None):
                error_message: str = f"用例类型为({case_type.value})时不允许绑定数据源"
                LOGGER.error(error_message)
                raise ParameterException(message=error_message)

    @staticmethod
    def _validate_public_api_tree(steps_data: List["AutoTestStepTreeUpdateItem"]) -> None:
        """
        校验公共接口步骤树形态：有且仅有 1 个 HTTP/TCP 根步骤，且不携带子级结构与数据源。

        :param steps_data: 根级步骤树项列表
        :return: None
        :raises ParameterException: 根步骤数量、类型或结构不符合公共接口约束
        """
        if len(steps_data) != 1:
            error_message: str = f"公共接口用例有且仅需 1 个请求步骤, 当前提交({len(steps_data)})步"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        only_step = steps_data[0]
        if only_step.step_type not in (AutoTestStepType.HTTP, AutoTestStepType.TCP):
            error_message: str = f"公共接口用例仅支持HTTP/TCP请求步骤, 当前步骤类型为({only_step.step_type})"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        if getattr(only_step, "children", None) or getattr(only_step, "branch_items", None):
            error_message: str = "公共接口用例的请求步骤不允许携带子级结构"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        if getattr(only_step, "data_source_id", None):
            error_message: str = "公共接口用例不允许绑定数据源"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

    async def _preload_step_save_cases(
            self,
            flat_nodes: List[Dict[str, Any]],
            case_cache: Dict[int, AutoTestCaseModel],
            parent_step_instance: Optional[AutoTestStepModel],
    ) -> Set[int]:
        """预加载保存涉及的全部用例。"""
        case_ids = {node["step_data"].case_id for node in flat_nodes if node["step_data"].case_id}
        quote_case_ids = {node["step_data"].quote_case_id for node in flat_nodes if node["step_data"].quote_case_id}
        all_case_ids = case_ids | quote_case_ids
        if parent_step_instance is not None and parent_step_instance.case_id:
            all_case_ids.add(parent_step_instance.case_id)
        missing_case_ids = all_case_ids - set(case_cache.keys())
        if missing_case_ids:
            case_rows = await AutoTestCaseModel.filter(id__in=missing_case_ids, state__not=1).all()
            for case_row in case_rows:
                case_cache[case_row.id] = case_row
        return case_ids

    async def _load_step_save_maps(
            self,
            flat_nodes: List[Dict[str, Any]],
            case_ids: Set[int],
            parent_step_id: Optional[int],
            parent_step_instance: Optional[AutoTestStepModel],
    ) -> Tuple[Dict[int, AutoTestStepModel], Dict[str, AutoTestStepModel], Dict[int, List[AutoTestStepModel]]]:
        """一次查询加载保存涉及的步骤，按 id/code 建立索引和父子分组。"""
        step_ids = {node["step_data"].step_id for node in flat_nodes if node["step_data"].step_id}
        step_codes = {node["step_data"].step_code for node in flat_nodes if node["step_data"].step_code}
        parent_ids = {node["step_data"].parent_step_id for node in flat_nodes if node["step_data"].parent_step_id}
        if parent_step_id is not None:
            parent_ids.add(parent_step_id)
        if parent_step_instance is not None and parent_step_instance.id:
            step_ids.add(parent_step_instance.id)
        conditions: List[Q] = []
        if case_ids:
            conditions.append(Q(case_id__in=case_ids))
        if step_ids:
            conditions.append(Q(id__in=step_ids))
            conditions.append(Q(parent_step_id__in=step_ids))
        if step_codes:
            conditions.append(Q(step_code__in=step_codes))
        if parent_ids:
            conditions.append(Q(id__in=parent_ids))
        step_rows: List[AutoTestStepModel] = []
        if conditions:
            step_query = conditions[0]
            for condition in conditions[1:]:
                step_query |= condition
            step_rows = await self.model.filter(step_query).all()

        active_by_id: Dict[int, AutoTestStepModel] = {}
        active_by_code: Dict[str, AutoTestStepModel] = {}
        children_by_parent: Dict[int, List[AutoTestStepModel]] = defaultdict(list)
        for step_row in step_rows:
            if step_row.parent_step_id is not None:
                children_by_parent[step_row.parent_step_id].append(step_row)
            if step_row.state != 1:
                active_by_id[step_row.id] = step_row
                active_by_code[step_row.step_code] = step_row
        if parent_step_instance is not None and parent_step_instance.id:
            active_by_id.setdefault(parent_step_instance.id, parent_step_instance)
        if parent_step_instance is not None and parent_step_instance.step_code:
            active_by_code.setdefault(parent_step_instance.step_code, parent_step_instance)
        return active_by_id, active_by_code, children_by_parent

    async def _resolve_step_save_nodes(
            self,
            flat_nodes: List[Dict[str, Any]],
            active_by_id: Dict[int, AutoTestStepModel],
            active_by_code: Dict[str, AutoTestStepModel],
            children_by_parent: Dict[int, List[AutoTestStepModel]],
            retained_ids: Set[int],
            retained_codes: Set[str],
    ) -> Dict[int, AutoTestStepModel]:
        """解析每个节点的现有步骤，并计算条件分支淘汰项。"""
        stale_by_id: Dict[int, AutoTestStepModel] = {}
        for node in flat_nodes:
            step_data = node["step_data"]
            step_id = step_data.step_id
            step_code = step_data.step_code
            step_instance: Optional[AutoTestStepModel] = None
            if step_id:
                step_instance = active_by_id.get(step_id)
                if step_instance is None:
                    step_instance = await self.get_by_id(step_id=step_id, on_error=True, state__not=1)
            elif step_code:
                step_instance = active_by_code.get(step_code)
                if step_instance is None:
                    step_instance = await self.get_by_code(step_code=step_code, on_error=True, state__not=1)
            node["step_instance"] = step_instance
            node["is_new"] = step_instance is None
            if step_instance is not None:
                if step_data.case_id and int(step_instance.case_id or 0) != int(step_data.case_id):
                    error_message: str = (
                        f"第{node['sid']}步骤更新失败, 步骤[{step_instance.step_code}]不属于用例[case_id={step_data.case_id}], "
                        f"不允许跨用例迁移"
                    )
                    LOGGER.error(error_message)
                    raise ParameterException(message=error_message)
                if step_data.step_type == AutoTestStepType.IF and step_data.branch_items:
                    for child in children_by_parent.get(step_instance.id, []):
                        if child.id in retained_ids or child.step_code in retained_codes:
                            continue
                        stale_by_id[child.id] = child
        for stale_id, stale_row in stale_by_id.items():
            active_by_id.pop(stale_id, None)
            active_by_code.pop(stale_row.step_code, None)
        return stale_by_id

    async def _delete_stale_step_children(self, stale_by_id: Dict[int, AutoTestStepModel]) -> None:
        """删除条件分支淘汰的子步骤及其数据源。"""
        if not stale_by_id:
            return
        stale_rows = list(stale_by_id.values())
        await self.model.filter(id__in=list(stale_by_id.keys())).delete()
        await AutoTestDataSourceCrud().delete_step_data_sources(
            case_id=int(stale_rows[0].case_id or 0),
            step_code_list=[row.step_code for row in stale_rows if row.step_code],
        )

    async def _prepare_new_step_node(
            self,
            node: Dict[str, Any],
            structural_parent_instance: Optional[AutoTestStepModel],
            structural_parent_id: Optional[int],
            instance_by_id: Dict[int, AutoTestStepModel],
            case_cache: Dict[int, AutoTestCaseModel],
            case_crud: AutoTestCaseCrud,
    ) -> AutoTestStepModel:
        """校验并构建新增步骤实例。"""
        step_data = node["step_data"]
        sid = node["sid"]
        if not step_data.case_id:
            error_message = f"第{sid}条步骤新增失败, 参数[case_id]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        if not step_data.step_no:
            error_message = f"第{sid}条步骤新增失败, 参数[step_no]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        if not step_data.step_type:
            error_message = f"第{sid}条步骤新增失败, 参数[step_type]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        if step_data.case_id not in case_cache:
            await _get_case_cached(
                case_cache=case_cache,
                case_crud=case_crud,
                case_id=step_data.case_id,
                on_error=True,
            )
        final_parent_step_id = structural_parent_id if structural_parent_id is not None else step_data.parent_step_id
        if final_parent_step_id:
            if structural_parent_instance is not None and final_parent_step_id == structural_parent_instance.id:
                parent_step = structural_parent_instance
            else:
                parent_step = instance_by_id.get(final_parent_step_id)
            if not parent_step:
                error_message = (
                    f"第{sid}步骤新增失败, "
                    f"根据(step_id={final_parent_step_id})条件查询步骤信息失败, "
                    f"父级步骤不存在"
                )
                LOGGER.error(error_message)
                raise NotFoundException(message=error_message)
            if parent_step.case_id != step_data.case_id:
                error_message = f"父级步骤(case_id={parent_step.case_id})和当前步骤(case_id={step_data.case_id})不一致"
                LOGGER.error(error_message)
                raise DataAlreadyExistsException(message=error_message)
            if parent_step.step_type not in STEP_CONTAINER_TYPES:
                error_message = (
                    f"第{sid}步骤新增失败, "
                    f"父级步骤(id={final_parent_step_id})的类型({parent_step.step_type})不允许包含子步骤"
                    f"(仅允许'循环结构'和'条件分支'类型的步骤包含子步骤)"
                )
                LOGGER.error(error_message)
                raise ParameterException(message=error_message)
        create_step_dict: Dict[str, Any] = step_data.model_dump(
            exclude_none=True,
            exclude={"id", "case", "children", "quote_steps", "quote_case", "step_code", "branch_items"},
        )
        create_step_dict["step_is_skipped"] = bool(getattr(step_data, "step_is_skipped", False))
        if final_parent_step_id is not None:
            create_step_dict["parent_step_id"] = final_parent_step_id
        if node["branch_index"] is not None:
            create_step_dict["branch_index"] = node["branch_index"]
        elif step_data.step_type == AutoTestStepType.IF:
            create_step_dict["branch_index"] = 0
        if step_data.step_type == AutoTestStepType.IF and step_data.branch_items:
            create_step_dict["branch_items"] = [
                branch.model_dump(exclude={"branch_children"}) for branch in step_data.branch_items
            ]
            create_step_dict.pop("loop_conditions", None)
        self.fill_created_user(create_step_dict)
        now = datetime.datetime.now()
        create_step_dict["created_time"] = now
        create_step_dict["updated_time"] = now
        return self.model(**create_step_dict)

    async def _prepare_update_step_node(
            self,
            node: Dict[str, Any],
            step_instance: AutoTestStepModel,
            structural_parent_instance: Optional[AutoTestStepModel],
            structural_parent_id: Optional[int],
            root_parent_instance: Optional[AutoTestStepModel],
            instance_by_id: Dict[int, AutoTestStepModel],
            case_cache: Dict[int, AutoTestCaseModel],
            case_crud: AutoTestCaseCrud,
            model_fields: Set[str],
    ) -> Set[str]:
        """校验并应用更新到步骤实例，返回需要批量更新的字段集合。"""
        step_data = node["step_data"]
        sid = node["sid"]
        update_dict = step_data.model_dump(
            exclude_none=True,
            exclude_unset=True,
            exclude={"id", "case", "children", "quote_steps", "quote_case", "step_code", "branch_items"},
        )
        self.explicit_restored_null_fields(
            payload=step_data,
            update_dict=update_dict,
            field_names=STEP_CLEARABLE_JSON_FIELDS
        )
        update_dict["step_is_skipped"] = bool(getattr(step_data, "step_is_skipped", False))
        if "parent_step_id" not in step_data.model_fields_set and structural_parent_id is not None:
            update_dict["parent_step_id"] = structural_parent_id
        elif step_data.parent_step_id is not None:
            update_dict["parent_step_id"] = step_data.parent_step_id
        elif step_data.parent_step_id is None and structural_parent_id is None:
            update_dict["parent_step_id"] = None
        if node["branch_index"] is not None:
            update_dict["branch_index"] = node["branch_index"]
        elif step_data.step_type == AutoTestStepType.IF:
            update_dict["branch_index"] = 0
        else:
            update_dict["branch_index"] = None
        if step_data.step_type == AutoTestStepType.IF and step_data.branch_items:
            update_dict["branch_items"] = [
                branch.model_dump(exclude={"branch_children"}) for branch in step_data.branch_items
            ]
            update_dict.pop("loop_conditions", None)
        if "case_id" in update_dict:
            case_id = update_dict.get("case_id", step_instance.case_id)
            case_instance = case_cache.get(case_id)
            if case_instance is None:
                case_instance = await _get_case_cached(
                    case_cache=case_cache,
                    case_crud=case_crud,
                    case_id=case_id,
                    on_error=False,
                )
            if not case_instance:
                error_message = (
                    f"第{sid}步骤更新失败, "
                    f"根据(case_id={case_id})条件查询用例信息失败, "
                    f"所属用例信息不存在"
                )
                LOGGER.error(error_message)
                raise NotFoundException(message=error_message)
        if "parent_step_id" in update_dict and update_dict["parent_step_id"]:
            update_parent_step_id: int = update_dict["parent_step_id"]
            if structural_parent_instance is not None and update_parent_step_id == structural_parent_instance.id:
                parent_step = structural_parent_instance
            elif root_parent_instance is not None and update_parent_step_id == root_parent_instance.id:
                parent_step = root_parent_instance
            else:
                parent_step = instance_by_id.get(update_parent_step_id)
            if not parent_step:
                error_message = (
                    f"第{sid}步骤更新失败, "
                    f"根据(step_id={update_parent_step_id})条件查询步骤信息失败, "
                    f"父级步骤信息不存在"
                )
                LOGGER.error(error_message)
                raise NotFoundException(message=error_message)
            case_id = update_dict.get("case_id", step_instance.case_id)
            if parent_step.case_id != case_id:
                error_message = (
                    f"第{sid}步骤更新失败, "
                    f"父级步骤(id={update_parent_step_id})和当前步骤(id={case_id})不一致"
                )
                LOGGER.error(error_message)
                raise DataBaseStorageException(message=error_message)
            if parent_step.step_type not in STEP_CONTAINER_TYPES:
                error_message = (
                    f"第{sid}步骤更新失败, "
                    f"父级步骤(id={update_parent_step_id})的类型({parent_step.step_type})不允许包含子步骤"
                    f"(仅允许'循环结构'和'条件分支'类型的步骤包含子步骤)"
                )
                LOGGER.error(error_message)
                raise ParameterException(message=error_message)
            if parent_step.id == step_instance.id:
                error_message = (
                    f"第{sid}步骤更新失败, "
                    f"父级步骤(id={update_parent_step_id})和当前步骤(id={step_instance.id})冲突, "
                    f"不能将自身设置为父步骤"
                )
                LOGGER.error(error_message)
                raise DataBaseStorageException(message=error_message)
            visited: Set[int] = set()
            current_parent_id = parent_step.parent_step_id
            while current_parent_id:
                if current_parent_id == step_instance.id:
                    error_message = (
                        f"第{sid}步骤更新失败, "
                        f"父级步骤(id={update_parent_step_id})和当前步骤(id={step_instance.id})冲突, "
                        f"不能将自身设置为父步骤"
                    )
                    LOGGER.error(error_message)
                    raise DataBaseStorageException(message=error_message)
                if current_parent_id in visited:
                    break
                visited.add(current_parent_id)
                parent_instance = instance_by_id.get(current_parent_id)
                if not parent_instance:
                    break
                current_parent_id = parent_instance.parent_step_id
        if "quote_case_id" in update_dict and update_dict["quote_case_id"]:
            quote_case_id = update_dict["quote_case_id"]
            if quote_case_id not in case_cache:
                await _get_case_cached(
                    case_cache=case_cache,
                    case_crud=case_crud,
                    case_id=quote_case_id,
                    on_error=True,
                )
        self.fill_updated_user(update_dict)
        step_instance.update_from_dict(update_dict)
        step_instance.updated_time = datetime.datetime.now()
        return {field for field in update_dict.keys() if field in model_fields}

    async def _bulk_create_new_step_nodes(
            self,
            nodes: List[Dict[str, Any]],
            instance_by_id: Dict[int, AutoTestStepModel],
    ) -> None:
        """批量创建新增步骤并回填主键。"""
        new_instances = [node["instance"] for node in nodes]
        try:
            await self.model.bulk_create(new_instances, batch_size=STEP_SAVE_CREATE_BATCH_SIZE)
        except Exception as e:
            error_message = "新增步骤失败, 请稍后重试"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise DataBaseStorageException(message=error_message) from e
        codes = [instance.step_code for instance in new_instances]
        id_rows = await self.model.filter(step_code__in=codes).values_list("step_code", "id")
        id_by_code = dict(id_rows)
        for node in nodes:
            instance = node["instance"]
            instance.id = id_by_code.get(instance.step_code)
            if instance.id is None:
                error_message = f"第{node['sid']}条步骤新增失败, 请稍后重试"
                LOGGER.error(error_message)
                raise DataBaseStorageException(message=error_message)
            instance._saved_in_db = True
            instance_by_id[instance.id] = instance

    async def _bulk_update_existing_steps(
            self,
            update_instance_by_id: Dict[int, AutoTestStepModel],
            update_fields: Set[str],
            model_fields: Set[str],
    ) -> None:
        """批量更新已有步骤。"""
        update_fields.add("updated_time")
        valid_update_fields = [field for field in update_fields if field in model_fields]
        try:
            await self.model.bulk_update(
                list(update_instance_by_id.values()),
                fields=valid_update_fields,
                batch_size=STEP_SAVE_UPDATE_BATCH_SIZE,
            )
        except OperationalError as e:
            raw = e.args[0] if e.args else None
            errno = raw.args[0] if isinstance(raw, BaseException) and getattr(raw, "args", None) else None
            if errno in (1213, 1205):
                error_message = "更新数据失败，操作存在并发冲突，请稍后重试"
            else:
                error_message = "更新步骤失败, 请稍后重试"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise DataBaseStorageException(message=error_message) from e
        except Exception as e:
            error_message = "更新步骤失败, 请稍后重试"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise DataBaseStorageException(message=error_message) from e

    async def _copy_new_step_data_sources(
            self,
            new_nodes: List[Dict[str, Any]],
            case_cache: Dict[int, AutoTestCaseModel],
    ) -> None:
        """为新增步骤复制独立数据源，并回写步骤的数据源指针。"""
        if not new_nodes:
            return
        source_ids = {node["step_data"].data_source_id for node in new_nodes}
        source_rows = await AutoTestDataSourceModel.filter(id__in=source_ids, state__not=1).all()
        source_by_id = {row.id: row for row in source_rows}
        data_source_crud = AutoTestDataSourceCrud()
        new_data_source_instances: List[AutoTestDataSourceModel] = []
        data_source_node_pairs: List[Tuple[Dict[str, Any], AutoTestDataSourceModel]] = []
        data_source_update_by_code: Dict[str, AutoTestStepModel] = {}

        def mark_update(step_instance: AutoTestStepModel) -> None:
            step_instance.updated_time = datetime.datetime.now()
            data_source_update_by_code[step_instance.step_code] = step_instance

        def clear_data_source(step_instance: AutoTestStepModel) -> None:
            step_instance.data_source_id = None
            step_instance.data_source_name = None
            step_instance.data_source_desc = None
            mark_update(step_instance)

        for node in new_nodes:
            step_instance = node["instance"]
            source = source_by_id.get(node["step_data"].data_source_id)
            if not source:
                clear_data_source(step_instance)
                continue
            case_instance = case_cache.get(step_instance.case_id)
            data_source_dict: Dict[str, Any] = {
                "case_id": step_instance.case_id,
                "case_code": case_instance.case_code if case_instance else "",
                "step_id": step_instance.id,
                "step_code": step_instance.step_code,
                "cache_key": make_cache_key(step_instance.case_id, step_instance.step_code),
                "dataset": source.dataset,
                "dataset_names": source.dataset_names or [],
                "dataframe": source.dataframe or [],
                "axis": source.axis,
                "file_name": None,
                "file_desc": None,
                "file_path": None,
                "file_hash": None,
            }
            data_source_crud.fill_created_user(data_source_dict)
            now = datetime.datetime.now()
            data_source_dict["created_time"] = now
            data_source_dict["updated_time"] = now
            data_source_instance = AutoTestDataSourceModel(**data_source_dict)
            new_data_source_instances.append(data_source_instance)
            data_source_node_pairs.append((node, data_source_instance))
        if new_data_source_instances:
            try:
                await AutoTestDataSourceModel.bulk_create(
                    new_data_source_instances,
                    batch_size=STEP_SAVE_CREATE_BATCH_SIZE,
                )
                data_source_codes = [instance.step_code for instance in new_data_source_instances]
                data_source_rows = await AutoTestDataSourceModel.filter(
                    step_code__in=data_source_codes
                ).values_list("step_code", "id")
                data_source_id_by_code = dict(data_source_rows)
                for node, data_source_instance in data_source_node_pairs:
                    step_instance = node["instance"]
                    new_data_source_id = data_source_id_by_code.get(data_source_instance.step_code)
                    if new_data_source_id:
                        step_instance.data_source_id = new_data_source_id
                        mark_update(step_instance)
                    else:
                        clear_data_source(step_instance)
            except Exception:
                LOGGER.error(
                    f"批量复制步骤数据源失败, 改为逐条复制\n{traceback.format_exc()}"
                )
                data_source_codes = [instance.step_code for instance in new_data_source_instances]
                existing_rows = await AutoTestDataSourceModel.filter(
                    step_code__in=data_source_codes
                ).values_list("step_code", "id")
                existing_by_code = dict(existing_rows)
                for node, data_source_instance in data_source_node_pairs:
                    step_instance = node["instance"]
                    new_data_source_id = existing_by_code.get(data_source_instance.step_code)
                    if not new_data_source_id:
                        case_instance = case_cache.get(step_instance.case_id)
                        try:
                            new_data_source_id = await data_source_crud.copy_data_source_for_step(
                                case_id=step_instance.case_id,
                                case_code=case_instance.case_code if case_instance else "",
                                step_id=step_instance.id,
                                step_code=step_instance.step_code,
                                source_data_source_id=node["step_data"].data_source_id,
                            )
                        except Exception:
                            LOGGER.error(
                                f"复制步骤数据源失败(step_code={step_instance.step_code})\n{traceback.format_exc()}"
                            )
                            new_data_source_id = None
                    if new_data_source_id:
                        step_instance.data_source_id = new_data_source_id
                        mark_update(step_instance)
                    else:
                        clear_data_source(step_instance)
        if data_source_update_by_code:
            try:
                await self.model.bulk_update(
                    list(data_source_update_by_code.values()),
                    fields=["data_source_id", "data_source_name", "data_source_desc", "updated_time"],
                    batch_size=STEP_SAVE_UPDATE_BATCH_SIZE,
                )
            except Exception as e:
                error_message = "更新步骤数据源失败, 请稍后重试"
                LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
                raise DataBaseStorageException(message=error_message) from e

    async def batch_update_or_create_steps(
            self,
            steps_data: List[AutoTestStepTreeUpdateItem],
            parent_step_id: Optional[int] = None,
            branch_index: Optional[int] = None,
            parent_step_instance: Optional[AutoTestStepModel] = None,
            case_cache: Optional[Dict[int, AutoTestCaseModel]] = None,
            retained_step_ids: Optional[Set[int]] = None,
            retained_step_codes: Optional[Set[str]] = None,
    ) -> Dict[str, Any]:
        """
        批量保存步骤树：按 step_id/step_code 判定新增或更新，并批量处理条件分支淘汰、数据源复制与子节点。

        :param steps_data: 当前层级的步骤项列表
        :param parent_step_id: 当前层级的父步骤ID（优先于节点自带的 parent_step_id）
        :param branch_index: 当前层级所属分支序号（条件分支子步骤使用）
        :param parent_step_instance: 当前层级父步骤实例
        :param case_cache: 用例实例缓存
        :param retained_step_ids: 整棵提交树中仍保留的 step_id 集合
        :param retained_step_codes: 整棵提交树中仍保留的 step_code 集合
        :return: {"created_count": 新增数, "updated_count": 更新数, "process_detail": {case_id: 已处理 step_code 集合}, "success_detail": 节点摘要列表}
        :raises ParameterException: 跨用例迁移、必填字段缺失、父步骤类型不允许包含子步骤
        :raises DataAlreadyExistsException: 新增时父步骤与当前步骤不属于同一用例
        :raises NotFoundException: 定位的步骤、用例、父步骤或引用用例不存在
        :raises DataBaseStorageException: 落库失败
        """
        created_count: int = 0
        updated_count: int = 0
        processed_step_codes: Dict[int, Set[str]] = {}
        if retained_step_ids is None or retained_step_codes is None:
            collected_ids, collected_codes = _collect_tree_retained_identities(steps_data)
            if retained_step_ids is None:
                retained_step_ids = collected_ids
            if retained_step_codes is None:
                retained_step_codes = collected_codes
        retained_ids = retained_step_ids or set()
        retained_codes = retained_step_codes or set()
        model_fields = set(self.model._meta.fields_map.keys())
        case_crud = AutoTestCaseCrud()
        case_cache = {} if case_cache is None else case_cache

        flat_nodes, nodes_by_depth = _collect_step_tree_nodes(steps_data, branch_index)
        if not flat_nodes:
            return {
                "created_count": created_count,
                "updated_count": updated_count,
                "process_detail": processed_step_codes,
                "success_detail": [],
            }

        case_ids = await self._preload_step_save_cases(flat_nodes, case_cache, parent_step_instance)
        if parent_step_id is None and branch_index is None and steps_data:
            root_case_id = steps_data[0].case_id
            root_case = case_cache.get(root_case_id) if root_case_id else None
            if root_case and root_case.case_type in PUBLIC_CASE_TYPES:
                self._validate_public_family_tree(steps_data, root_case.case_type, root_case.case_project)
            await _assert_config_mode_references(_collect_tree_config_mode_requirements(steps_data))

        active_by_id, active_by_code, children_by_parent = await self._load_step_save_maps(
            flat_nodes, case_ids, parent_step_id, parent_step_instance
        )
        stale_by_id = await self._resolve_step_save_nodes(
            flat_nodes,
            active_by_id,
            active_by_code,
            children_by_parent,
            retained_ids,
            retained_codes,
        )
        await self._delete_stale_step_children(stale_by_id)

        root_parent_instance = parent_step_instance
        if root_parent_instance is None and parent_step_id is not None:
            root_parent_instance = active_by_id.get(parent_step_id)
        instance_by_id: Dict[int, AutoTestStepModel] = dict(active_by_id)
        update_instance_by_id: Dict[int, AutoTestStepModel] = {}
        update_fields: Set[str] = set()

        for depth in sorted(nodes_by_depth.keys()):
            new_nodes_at_level: List[Dict[str, Any]] = []
            for node in nodes_by_depth[depth]:
                parent_node = node["parent_node"]
                if parent_node is not None:
                    structural_parent_instance = parent_node["instance"]
                    structural_parent_id = structural_parent_instance.id
                else:
                    structural_parent_instance = root_parent_instance
                    structural_parent_id = parent_step_id
                if node["is_new"]:
                    node["instance"] = await self._prepare_new_step_node(
                        node,
                        structural_parent_instance,
                        structural_parent_id,
                        instance_by_id,
                        case_cache,
                        case_crud,
                    )
                    new_nodes_at_level.append(node)
                else:
                    step_instance = node["step_instance"]
                    node["instance"] = step_instance
                    update_fields.update(await self._prepare_update_step_node(
                        node,
                        step_instance,
                        structural_parent_instance,
                        structural_parent_id,
                        root_parent_instance,
                        instance_by_id,
                        case_cache,
                        case_crud,
                        model_fields,
                    ))
                    update_instance_by_id[step_instance.id] = step_instance
            if new_nodes_at_level:
                await self._bulk_create_new_step_nodes(new_nodes_at_level, instance_by_id)

        if update_instance_by_id:
            await self._bulk_update_existing_steps(update_instance_by_id, update_fields, model_fields)

        new_nodes_with_ds = [
            node for node in flat_nodes
            if node["is_new"] and getattr(node["step_data"], "data_source_id", None)
        ]
        if new_nodes_with_ds:
            await self._copy_new_step_data_sources(new_nodes_with_ds, case_cache)

        success_detail: List[Dict[str, Any]] = []
        for node in flat_nodes:
            instance = node["instance"]
            success_detail.append({
                "step_no": instance.step_no,
                "step_code": instance.step_code,
                "step_name": instance.step_name,
                "created": node["is_new"],
                "step_id": instance.id,
            })
            processed_step_codes.setdefault(instance.case_id, set()).add(instance.step_code)
            if node["is_new"]:
                created_count += 1
            else:
                updated_count += 1
        return {
            "created_count": created_count,
            "updated_count": updated_count,
            "process_detail": processed_step_codes,
            "success_detail": success_detail
        }

    async def assert_step_no_unique(self, case_id: int) -> None:
        """
        断言同一用例下 step_no 全局唯一，重复即抛异常触发外层事务回滚。

        :param case_id: 用例主键ID
        :return: None
        :raises DataAlreadyExistsException: 同一用例下存在重复 step_no
        """
        # 只统计未软删步骤；保存过程中的瞬时重复不在此拦截
        step_nos: List[int] = await self.model.filter(
            case_id=case_id, state__not=1
        ).values_list("step_no", flat=True)
        seen: Set[int] = set()
        duplicates: Set[int] = set()
        for step_no in step_nos:
            if step_no in seen:
                duplicates.add(step_no)
            seen.add(step_no)
        if duplicates:
            error_message: str = f"用例(case_id={case_id})步骤序号重复, 重复的step_no={sorted(duplicates)}, 同一用例下步骤序号必须唯一"
            LOGGER.error(error_message)
            raise DataAlreadyExistsException(message=error_message)

    async def execute_single_case(
            self,
            case_id: int,
            report_type: AutoTestReportType,
            initial_variables: Optional[List[StepVariablesBase]] = None,
            steps_execute_config: Optional[Dict[str, StepsExecuteConfigBase]] = None,
            task_code: Optional[str] = None,
            batch_code: Optional[str] = None,
            dataset_name: Optional[str] = None,
            round_no: Optional[int] = None,
            preloaded_case: Optional[AutoTestCaseModel] = None,
            preloaded_tree: Optional[AutoTestCaseStepTreeLoadResult] = None,
            inherited_variables: Optional[List[StepVariablesBase]] = None,
            update_case_state: bool = True,
    ) -> Dict[str, Any]:
        """
        执行单个用例：引擎执行不持事务，报告、明细与用例状态单事务落库。

        :param case_id: 用例主键ID
        :param report_type: 报告类型枚举
        :param initial_variables: 任务级初始变量列表，每项含key、value、desc
        :param steps_execute_config: 执行配置（key 为 step_id 或 @@步骤名，DB/Redis 多操作再拼 _@@序号）
        :param task_code: 任务标识代码，可选
        :param batch_code: 批次标识代码，可选
        :param dataset_name: 参数化执行时本次数据集名称，写入报告；数据由 HTTP/TCP 执行器按数据集获取
        :param round_no: 执行轮次(外层执行次数序号, 1起)，写入报告供执行历史按轮次下钻；单次执行为空
        :param preloaded_case: 调用方已查询的用例实例，传入时跳过用例查询(多轮执行复用)
        :param preloaded_tree: 调用方已加载的步骤树数据，传入时跳过步骤树查询(多轮执行复用)
        :param inherited_variables: 变量池传递模式下上一条数据源执行后的累积变量池，合并优先级最高(后者同名覆盖)
        :param update_case_state: 本轮是否回写用例状态；多轮执行由调用方汇总后统一回写
        :return: 含 success、步骤统计、report_code、用例标识、结束时间、执行后变量池与传递开关的结果字典
        :raises ParameterException: 步骤树无任何可执行步骤
        :raises NotFoundException: 用例不存在（未预载时）
        :raises DataBaseStorageException: 报告或明细落库失败（整事务回滚）
        """
        # 本方法不吞异常，执行期/落库期异常由调用方统一兜底
        if not initial_variables or not isinstance(initial_variables, list):
            LOGGER.info(f"初始化变量[initial_variables]为空或非列表类型")
            initial_variables = []

        # 1.查询用例信息（已预载则复用）
        case_crud = AutoTestCaseCrud()
        case_instance = (
            preloaded_case if preloaded_case is not None
            else await case_crud.get_by_id(case_id=case_id, on_error=True, state__not=1)
        )
        case_dict = await case_instance.to_dict(
            include_fields={"id", "case_code", "case_name"},
            replace_fields={"id": "case_id"}
        )
        LOGGER.info(f"查询用例[id={case_id}]成功, 结果: {case_dict}")

        # 变量池传递开关由用例配置决定
        session_transfer_enabled: bool = getattr(
            case_instance, "session_transfer", AutoTestSessionTransfer.DISABLE
        ) == AutoTestSessionTransfer.ENABLED

        # 2.查询步骤树数据（已预载则复用）
        load: AutoTestCaseStepTreeLoadResult = (
            preloaded_tree if preloaded_tree is not None else await self.get_case_tree(case_id)
        )
        tree_data_count: Dict[str, int] = load.step_counter.model_dump()
        if load.step_counter.total_steps == 0:
            error_message: str = f"查询步骤为空, 用例[id={case_id}]没有任何可执行的根步骤"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        LOGGER.info(f"查询用例[id={case_id}]步骤树数据成功, 结果: {tree_data_count}")

        def _merge_session_variables(*parts: List[StepVariablesBase]) -> List[StepVariablesBase]:
            """按 key 合并多段会话变量，后者覆盖前者；key 为空的项直接丢弃。"""
            merged: Dict[str, StepVariablesBase] = {}
            for part in parts:
                for it in part:
                    if it.key:
                        merged[it.key] = it
            return list(merged.values())

        # 3.聚合会话变量：用例变量池 → 步骤树 → initial_variables → inherited_variables，后者覆盖前者；
        # initial_variables 可能来自任务 JSON，先统一转为 StepVariablesBase
        merge_all_variables: List[StepVariablesBase] = _merge_session_variables(
            step_variables_list_from_storage(getattr(case_instance, "session_variables", None)),
            AutoTestToolService.collect_session_variables(load.root_steps),
            step_variables_list_from_storage(initial_variables),
            list(inherited_variables or []),
        )
        LOGGER.info(f"检查用例[id={case_id}]步骤树数据规范成功, 收集会话变量成功")

        # 4.只取根步骤，避免重复执行子节点
        root_steps: List[AutoTestStepTreeUpdateItem] = [s for s in load.root_steps if s.parent_step_id is None]
        if not root_steps:
            error_message: str = f"获取用例[id={case_id}]根步骤失败, 没有任何可执行的根步骤"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        # 5.执行阶段不持事务，落库阶段单事务提交
        engine = AutoTestStepExecutionEngine(save_report=True, task_code=task_code, batch_code=batch_code)
        # 引擎只返回待落库快照
        results, logs, _, statistics, engine_session_variables, defer_create_report, pending_create_details = await engine.execute_case(
            case=case_dict,
            steps=root_steps,
            initial_variables=merge_all_variables,
            steps_execute_config=steps_execute_config,
            report_type=report_type,
            dataset_name=dataset_name,
        )
        # 轮次号由调用方传入，补入报告快照
        if defer_create_report is not None and round_no:
            defer_create_report.round_no = round_no
        async with in_transaction():
            # 报告、明细、用例状态同事务提交
            report_instance = await AutoTestReportCrud().create_report(report_in=defer_create_report)
            await AutoTestDetailCrud().create_details(details_in=list(pending_create_details or []))
            # 单次执行直接回写状态；多轮由调用方统一回写
            if update_case_state:
                await self.finalize_case_execute_state(
                    case_id=case_id,
                    success=statistics.get("failed_steps", 0) == 0,
                    case_last_time=defer_create_report.case_ed_time,
                )
        return {
            "success": statistics.get("failed_steps", 0) == 0,
            "total_steps": statistics.get("total_steps", 0),
            "success_steps": statistics.get("success_steps", 0),
            "failed_steps": statistics.get("failed_steps", 0),
            "passed_ratio": statistics.get("passed_ratio", 0.0),
            "report_code": report_instance.report_code,
            "saved_to_database": True,
            "case_id": case_id,
            "case_code": case_dict.get("case_code"),
            "case_name": case_dict.get("case_name"),
            # 最后一轮结束时间，供多轮聚合
            "case_ed_time": defer_create_report.case_ed_time,
            # 执行后变量池，供下一条数据源串联
            "session_variables": [v.model_dump() for v in (engine_session_variables or [])],
            # 变量池传递开关
            "session_transfer": session_transfer_enabled,
        }

    @classmethod
    async def finalize_case_execute_state(cls, case_id: int, success: bool, case_last_time: Optional[str] = None) -> None:
        """
        回写用例执行状态与最近执行时间（多轮执行的聚合口径）。

        :param case_id: 用例主键ID
        :param success: 本次执行是否成功（跨全部轮次聚合）
        :param case_last_time: 用例结束时间（取最后一轮报告快照）；为空取当前时间
        """
        datetime_now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S.%f")
        case_update_schema = AutoTestCaseUpdate(
            case_id=case_id,
            case_state=success,
            case_last_time=case_last_time or datetime_now,
        )
        await AutoTestCaseCrud().update_case(case_update_schema, scope=DataScope.system())

    @staticmethod
    def _aggregate_case_runs(
            case_id: int,
            case_results: List[Dict[str, Any]],
            *,
            case_ok: bool,
            empty_error: str,
    ) -> Dict[str, Any]:
        """
        将同一用例多轮执行结果汇总为统一字段。

        :param case_id: 用例主键ID
        :param case_results: 多轮执行结果列表
        :param case_ok: 用例整体是否成功
        :param empty_error: 轮次结果为空时的失败原因
        :return: 聚合后的单用例结果字典（含 execute_runs 实际轮次）
        """
        # 步数逐轮累加，passed_ratio 按累计步数重算；success 取 case_ok；无轮次结果时返回 empty_error
        if not case_results:
            return {
                "case_id": case_id,
                "case_code": None,
                "case_name": None,
                "success": False,
                "error": empty_error,
                "saved_to_database": False,
                "execute_runs": 0,
                "total_steps": 0,
                "success_steps": 0,
                "failed_steps": 0,
                "passed_ratio": 0.0,
                "report_code": None,
            }
        last = case_results[-1]
        total_steps = sum(int(r.get("total_steps") or 0) for r in case_results)
        success_steps = sum(int(r.get("success_steps") or 0) for r in case_results)
        failed_steps = sum(int(r.get("failed_steps") or 0) for r in case_results)
        return {
            "case_id": last.get("case_id", case_id),
            "case_code": last.get("case_code"),
            "case_name": last.get("case_name"),
            "success": case_ok,
            "error": "",
            "saved_to_database": all(bool(r.get("saved_to_database")) for r in case_results),
            "execute_runs": len(case_results),
            "total_steps": total_steps,
            "success_steps": success_steps,
            "failed_steps": failed_steps,
            "passed_ratio": round(success_steps / total_steps * 100, 2) if total_steps > 0 else 0.0,
            "report_code": last.get("report_code"),
        }

    async def batch_execute_cases(
            self,
            case_ids: List[int],
            report_type: AutoTestReportType,
            initial_variables: Optional[List[StepVariablesBase]] = None,
            steps_execute_config: Optional[Dict[str, StepsExecuteConfigBase]] = None,
            cases_execute_config: Optional[Dict[str, Any]] = None,
            task_code: Optional[str] = None,
            dataset_enabled: bool = False,
            execute_mode: Optional[AutoTestTaskExecuteMode] = None,
    ) -> Dict[str, Any]:
        """
        批量执行多个用例并汇总成功失败与明细。

        :param case_ids: 用例主键ID列表
        :param report_type: 报告类型枚举
        :param initial_variables: 初始变量列表，每项含key、value、desc
        :param steps_execute_config: 全部用例共用的执行配置
        :param cases_execute_config: 按用例覆盖的执行配置（支持 execute_count、steps_execute_config，优先于全局配置）
        :param task_code: 任务标识代码，可选
        :param dataset_enabled: 任务级数据源全局开关；启用时各用例自动纳入其全部数据场景执行
        :param execute_mode: 任务执行模式(并行执行/串行执行)；为空或串行时用例间顺序执行，并行时用例间并发执行(用例内多轮仍串行)
        :return: 含 batch_code、total_cases、success_cases、failed_cases、success_rate、results 的批次汇总字典
        """
        # batch_code 贯穿本批次；并行模式用例间并发保序，用例内多轮串行
        if not initial_variables or not isinstance(initial_variables, list):
            initial_variables = []

        total_cases: int = len(case_ids)
        success_cases: int = 0
        failed_cases: int = 0
        results: List[Dict[str, Any]] = []
        LOGGER.info(f"{'= ' * 20}批量执行开始{'= ' * 20}")
        LOGGER.info(f"本次批量执行的用例ID列表: {case_ids}")
        batch_code: str = f"{int(datetime.datetime.now().timestamp())}-{uuid.uuid4().hex.upper()}"
        cases_cfg_map: Dict[str, Any] = cases_execute_config if isinstance(cases_execute_config, dict) else {}

        # 仅显式并行时并发，其余按串行执行
        is_parallel: bool = execute_mode == AutoTestTaskExecuteMode.PARALLEL
        if is_parallel:
            # 并行派发并保持结果顺序与入参一致
            results = list(await asyncio.gather(*[
                self._execute_one_case(
                    case_id=case_id,
                    report_type=report_type,
                    initial_variables=initial_variables,
                    steps_execute_config=steps_execute_config,
                    cases_cfg_map=cases_cfg_map,
                    task_code=task_code,
                    batch_code=batch_code,
                    dataset_enabled=dataset_enabled,
                ) for case_id in case_ids
            ]))
        else:
            for case_id in case_ids:
                results.append(await self._execute_one_case(
                    case_id=case_id,
                    report_type=report_type,
                    initial_variables=initial_variables,
                    steps_execute_config=steps_execute_config,
                    cases_cfg_map=cases_cfg_map,
                    task_code=task_code,
                    batch_code=batch_code,
                    dataset_enabled=dataset_enabled,
                ))
        for result in results:
            if result.get("success"):
                success_cases += 1
            else:
                failed_cases += 1

        LOGGER.info(f"{'= ' * 20}批量执行结束{'= ' * 20}")
        success_rate = round(success_cases / total_cases * 100, 2) if total_cases > 0 else 0.0
        return {
            "batch_code": batch_code,
            "total_cases": total_cases,
            "success_cases": success_cases,
            "failed_cases": failed_cases,
            "success_rate": success_rate,
            "results": results,
        }

    async def _execute_one_case(
            self,
            case_id: int,
            report_type: AutoTestReportType,
            initial_variables: List[StepVariablesBase],
            steps_execute_config: Optional[Dict[str, StepsExecuteConfigBase]],
            cases_cfg_map: Dict[str, Any],
            task_code: Optional[str],
            batch_code: str,
            dataset_enabled: bool,
    ) -> Dict[str, Any]:
        """
        执行单个用例的全部轮次并聚合为统一结果，轮次为执行次数乘数据场景。

        :param case_id: 用例主键ID
        :param report_type: 报告类型枚举
        :param initial_variables: 初始变量列表，每项含key、value、desc
        :param steps_execute_config: 全部用例共用的执行配置
        :param cases_cfg_map: 按case_id的执行配置映射，优先于steps_execute_config
        :param task_code: 任务标识代码，可选
        :param batch_code: 批次标识代码
        :param dataset_enabled: 任务级数据源全局开关
        :return: 单用例聚合结果字典（含 execute_runs 实际轮次）
        """
        try:
            # 用例级配置兼容字符串/整数 case_id；非字典视为未配置
            case_cfg = (cases_cfg_map.get(str(case_id)) or cases_cfg_map.get(case_id) or {})
            if not isinstance(case_cfg, dict):
                case_cfg = {}
            # 用例级步骤配置优先，未配置时回落全局
            per_steps_cfg = case_cfg.get("steps_execute_config")
            if per_steps_cfg is None:
                per_steps_cfg = steps_execute_config
            # 空配置与未配置都表示无覆盖，统一传空字典
            per_steps_cfg = per_steps_cfg or {}
            # 启用数据源开关时纳入该用例的全部数据场景
            dataset_names = await _load_case_dataset_names(case_id) if dataset_enabled else []
            if not isinstance(dataset_names, list):
                dataset_names = []
            dataset_names = [str(x) for x in dataset_names if x is not None and str(x).strip()]

            raw_exec_count = case_cfg.get("execute_count", 1)
            try:
                execute_count = int(raw_exec_count)
            except (TypeError, ValueError):
                execute_count = 1
            # 执行次数限制在 1..9999
            execute_count = max(1, min(execute_count, 9999))

            # 用例与步骤树只加载一次，供多轮执行复用
            preloaded_case = await AutoTestCaseCrud().get_by_id(case_id=case_id, on_error=True, state__not=1)
            preloaded_tree = await self.get_case_tree(case_id)

            LOGGER.info(
                f"==> 执行[id={case_id}]开始: "
                f"[execute_count={execute_count}, datasets={len(dataset_names)}]"
            )
            case_results: List[Dict[str, Any]] = []
            # 正常路径至少执行一轮，空结果时使用 empty_error
            if dataset_names:
                # 轮次号与执行历史“第N次执行”口径一致
                for round_no in range(1, execute_count + 1):
                    # 变量池传递仅在同一轮次内的多条数据源间累积
                    inherited_variables: List[StepVariablesBase] = []
                    for ds_name in dataset_names:
                        one = await self.execute_single_case(
                            case_id=case_id,
                            initial_variables=initial_variables,
                            steps_execute_config=per_steps_cfg,
                            report_type=report_type,
                            task_code=task_code,
                            batch_code=batch_code,
                            dataset_name=ds_name,
                            round_no=round_no,
                            preloaded_case=preloaded_case,
                            preloaded_tree=preloaded_tree,
                            inherited_variables=inherited_variables or None,
                            update_case_state=False,
                        )
                        inherited_variables = (
                            step_variables_list_from_storage(one.get("session_variables"))
                            if one.get("session_transfer") else []
                        )
                        one.pop("session_variables", None)
                        case_results.append(one)
                        LOGGER.info(
                            f"用例[id={case_id}]第[{round_no}/{execute_count}]次执行完成: "
                            f"[dataset={ds_name}, success={one.get('success', False)}]"
                        )
                empty_error = "未执行任何数据集"
            elif execute_count > 1:
                for run_idx in range(execute_count):
                    one = await self.execute_single_case(
                        case_id=case_id,
                        initial_variables=initial_variables,
                        steps_execute_config=per_steps_cfg,
                        report_type=report_type,
                        task_code=task_code,
                        batch_code=batch_code,
                        round_no=run_idx + 1,
                        preloaded_case=preloaded_case,
                        preloaded_tree=preloaded_tree,
                        update_case_state=False,
                    )
                    case_results.append(one)
                    LOGGER.info(
                        f"用例[id={case_id}]第[{run_idx + 1}/{execute_count}]次执行完成: "
                        f"[success={one.get('success', False)}]"
                    )
                empty_error = "未执行任何次数"
            else:
                case_results.append(await self.execute_single_case(
                    case_id=case_id,
                    initial_variables=initial_variables,
                    steps_execute_config=per_steps_cfg,
                    report_type=report_type,
                    task_code=task_code,
                    batch_code=batch_code,
                    round_no=1,
                    preloaded_case=preloaded_case,
                    preloaded_tree=preloaded_tree,
                    update_case_state=False,
                ))
                empty_error = "未执行"

            case_ok = bool(case_results) and all(r.get("success") for r in case_results)
            # 全部轮次成功才成功，结束时间取最后一轮
            await self.finalize_case_execute_state(
                case_id=case_id,
                success=case_ok,
                case_last_time=case_results[-1].get("case_ed_time") if case_results else None,
            )
            result = self._aggregate_case_runs(
                case_id=case_id,
                case_results=case_results,
                case_ok=case_ok,
                empty_error=empty_error,
            )
        except Exception as e:
            error_message: str = "执行用例失败, 请稍后重试"
            LOGGER.error(f"{error_message}, 关键字段: [case_id={case_id}]\n{traceback.format_exc()}")
            result = self._aggregate_case_runs(
                case_id=case_id,
                case_results=[],
                case_ok=False,
                empty_error=error_message,
            )
            try:
                await self.finalize_case_execute_state(case_id=case_id, success=False)
            except Exception as finalize_error:
                LOGGER.error(f"用例[id={case_id}]异常兜底状态回写失败: {finalize_error}")
        LOGGER.info(f"==> 执行用例[id={case_id}]结束")
        return result
