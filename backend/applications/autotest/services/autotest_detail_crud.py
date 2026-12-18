# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_detail_crud
@DateTime: 2025/11/27 14:25
"""
import json
import math
import traceback
from typing import Any, Dict, Optional, List, Tuple, Set

from tortoise.exceptions import IntegrityError, FieldError
from tortoise.expressions import Q

from backend.applications.autotest.models.autotest_detail_model import AutoTestDetailModel
from backend.applications.autotest.schemas.autotest_detail_schema import (
    AutoTestDetailCreate,
    AutoTestDetailUpdate,
    AutoTestDetailBatchDelete,
)
from backend.applications.autotest.services.autotest_case_crud import AutoTestCaseCrud
from backend.applications.autotest.services.autotest_report_crud import AutoTestReportCrud
from backend.applications.base.services.scaffold import ScaffoldCrud
from backend.configure import LOGGER
from backend.core.exceptions import (
    NotFoundException,
    ParameterException,
    DataBaseStorageException,
    NoPermissionException,
)
from backend.enums import AutoTestStepType
from backend.services import DataScope

BRANCH_TYPE_ORDER = {"if": 0, "elif": 1, "else": 2}


class AutoTestDetailCrud(ScaffoldCrud[AutoTestDetailModel, AutoTestDetailCreate, AutoTestDetailUpdate]):
    # 明细轻量列清单：分页查询与树模式全量查询共用，保证两模式返回字段结构一致
    DETAIL_LIGHT_COLUMNS: Tuple[str, ...] = (
        "id", "case_id", "case_code", "report_code", "parent_step_id",
        "step_id", "step_no", "step_code", "step_name", "step_type", "step_state", "step_elapsed",
        "step_exec_except", "loop_cycles", "branch_index", "branch_match", "dataset_name",
        "response_elapsed", "request_env_name", "request_config_name", "request_config_mode", "database_operates",
        "step_st_time", "created_user",
    )
    # 明细树专用列：在轻量列基础上补命中分支快照，仅树接口使用，列表接口保持原列不变
    DETAIL_TREE_COLUMNS: Tuple[str, ...] = DETAIL_LIGHT_COLUMNS + ("branch_items",)

    def __init__(self):
        """绑定明细模型，供基类通用CRUD复用。"""
        super().__init__(model=AutoTestDetailModel)

    async def get_by_id(self, detail_id: int, on_error: bool = False, **kwargs) -> Optional[AutoTestDetailModel]:
        """
        根据主键ID查询明细。

        :param detail_id: 明细主键ID，必填
        :param on_error: 未找到时是否抛出异常
        :param kwargs: 额外过滤条件
        :return: 明细实例或None
        :raises ParameterException: detail_id 为空
        :raises NotFoundException: on_error=True 且记录不存在
        """
        if not detail_id:
            error_message: str = "查询明细信息失败, 参数[detail_id]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        instance = await self.get_or_none(id=detail_id, **kwargs)
        if not instance and on_error:
            error_message: str = f"查询明细信息失败, 记录[id={detail_id}]不存在"
            LOGGER.error(error_message)
            raise NotFoundException(message=error_message)
        return instance

    async def get_by_code(self, detail_code: str, on_error: bool = False, **kwargs) -> Optional[AutoTestDetailModel]:
        """
        按报告标识代码取其下第一条明细：报告内明细不唯一，仅供报告级定位。

        :param detail_code: 报告标识代码 report_code
        :param on_error: 未找到时是否抛出异常
        :param kwargs: 额外过滤条件
        :return: 明细实例或None
        :raises ParameterException: detail_code 为空
        :raises NotFoundException: on_error=True 且报告下无明细
        """
        if not detail_code:
            error_message: str = "查询明细信息失败, 参数[detail_code]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        instance = await self.model.filter(report_code=detail_code, **kwargs).first()
        if not instance and on_error:
            error_message: str = f"查询明细信息失败, 记录[detail_code={detail_code}]不存在"
            LOGGER.error(error_message)
            raise NotFoundException(message=error_message)
        return instance

    async def create_detail(self, detail_in: AutoTestDetailCreate, *, skip_report_check: bool = False) -> AutoTestDetailModel:
        """
        创建执行明细，校验用例与报告存在，可跳过报告校验。

        :param detail_in: 明细创建schema
        :param skip_report_check: 为True时不校验报告是否存在
        :return: 创建后的明细实例
        :raises NotFoundException: 关联用例或报告不存在/已软删
        :raises DataBaseStorageException: 落库失败（唯一约束冲突或其他异常）
        """
        case_id: int = detail_in.case_id
        case_code: str = detail_in.case_code
        await AutoTestCaseCrud().get_by_conditions(
            only_one=True,
            on_error=True,
            id=case_id,
            case_code=case_code,
            state__not=1,
        )
        if not skip_report_check:
            report_code: str = detail_in.report_code
            await AutoTestReportCrud().get_by_conditions(
                only_one=True,
                on_error=True,
                case_id=case_id,
                case_code=case_code,
                report_code=report_code,
                state__not=1,
            )
        try:
            report_dict = detail_in.model_dump(exclude_none=True, exclude_unset=True)
            instance = await self.create(report_dict)
            return instance
        except IntegrityError as e:
            error_message: str = "新增明细信息失败, 明细记录重复或关联数据无效"
            LOGGER.error(
                f"{error_message}, "
                f"关键字段: [report_code={detail_in.report_code}, case_id={case_id}, case_code={case_code}, step_code={detail_in.step_code}]\n"
                f"异常回溯: {traceback.format_exc()}"
            )
            raise DataBaseStorageException(message=error_message) from e
        except Exception as e:
            error_message: str = "新增明细信息失败, 暂时无法保存执行明细，请稍后重试"
            LOGGER.error(
                f"{error_message}, "
                f"关键字段: [report_code={detail_in.report_code}, case_id={case_id}, case_code={case_code}, step_code={detail_in.step_code}]\n"
                f"异常回溯: {traceback.format_exc()}"
            )
            raise DataBaseStorageException(message=error_message) from e

    async def create_details(self, details_in: List[AutoTestDetailCreate]) -> List[AutoTestDetailModel]:
        """
        批量创建执行明细，仅供执行/调试落库事务内使用。

        :param details_in: 明细创建schema列表
        :return: 创建后的明细实例列表(自增主键不回填)
        :raises DataBaseStorageException: 任一明细写入失败（含唯一约束冲突）
        """
        if not details_in:
            return []
        try:
            instances: List[AutoTestDetailModel] = []
            for detail in details_in:
                detail_dict = detail.model_dump(exclude_none=True, exclude_unset=True)
                self.fill_created_user(detail_dict)
                instances.append(self.model(**detail_dict))
            await self.model.bulk_create(instances)
            return instances
        except IntegrityError as e:
            error_message: str = "批量新增明细信息失败, 明细记录重复或关联数据无效"
            LOGGER.error(
                f"{error_message}, "
                f"关键字段: [detail_count={len(details_in)}]\n"
                f"异常回溯: {traceback.format_exc()}"
            )
            raise DataBaseStorageException(message=error_message) from e
        except Exception as e:
            error_message: str = "批量新增明细信息失败, 暂时无法保存执行明细，请稍后重试"
            LOGGER.error(
                f"{error_message}, "
                f"关键字段: [detail_count={len(details_in)}]\n"
                f"{traceback.format_exc()}"
            )
            raise DataBaseStorageException(message=error_message) from e

    async def update_detail(self, detail_in: AutoTestDetailUpdate, scope: DataScope) -> AutoTestDetailModel:
        """
        更新明细，需提供detail_id或report_code与step_code定位。

        :param detail_in: 明细更新schema
        :param scope: 数据权限上下文
        :return: 更新后的明细实例
        :raises ParameterException: 定位参数不足（detail_id 与 report_code+step_code 均未给全）
        :raises NotFoundException: 用例/报告/明细不存在或已软删
        :raises NoPermissionException: 明细创建人不在当前用户可操作范围
        :raises DataBaseStorageException: 落库失败
        """
        case_id: Optional[int] = detail_in.case_id
        case_code: Optional[str] = detail_in.case_code
        await AutoTestCaseCrud().get_by_conditions(
            only_one=True,
            on_error=True,
            id=case_id,
            case_code=case_code,
            state__not=1,
        )
        report_code = detail_in.report_code
        await AutoTestReportCrud().get_by_conditions(
            only_one=True,
            on_error=True,
            case_id=case_id,
            case_code=case_code,
            report_code=report_code,
            state__not=1,
        )
        detail_id: Optional[int] = detail_in.detail_id
        step_code: Optional[str] = detail_in.step_code
        if not detail_id and (not report_code or not step_code):
            error_message: str = f"参数[detail_id]或[report_code, step_code]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        if detail_id:
            instance = await self.get_by_id(detail_id=detail_id, on_error=True, state__not=1)
        else:
            instance = await self.get_by_conditions(
                only_one=True,
                on_error=True,
                report_code=report_code,
                step_code=step_code,
                state__not=1,
            )
            detail_id = instance.id
        await scope.load_owners([instance.created_user])
        if not scope.can_write(instance.created_user):
            error_message: str = f"更新明细信息失败, 明细[{instance.step_name}]创建人[{instance.created_user}]不在当前用户可操作范围内"
            LOGGER.error(error_message)
            raise NoPermissionException(message=error_message)
        try:
            update_dict = detail_in.model_dump(
                exclude_none=True,
                exclude_unset=True,
                exclude={"report_code", "step_code", "case_code", "case_id", "detail_id"}
            )
            instance = await self.update(id=detail_id, obj_in=update_dict)
            return instance
        except IntegrityError as e:
            error_message: str = "更新明细信息失败, 明细记录重复或关联数据无效"
            LOGGER.error(
                f"{error_message}, "
                f"关键字段: [detail_id={detail_id}, report_code={report_code}, step_code={step_code}]\n"
                f"{traceback.format_exc()}"
            )
            raise DataBaseStorageException(message=error_message) from e

    async def delete_detail(
            self,
            scope: DataScope,
            detail_id: Optional[int] = None,
            step_code: Optional[str] = None,
            report_code: Optional[str] = None
    ) -> AutoTestDetailModel:
        """
        物理删除明细，需提供detail_id或report_code与step_code。

        :param scope: 数据权限上下文
        :param detail_id: 明细主键ID，与(report_code, step_code)二选一
        :param step_code: 步骤标识代码
        :param report_code: 报告标识代码
        :return: 删除前的明细实例快照
        :raises ParameterException: 定位参数不足
        :raises NotFoundException: 明细不存在或已软删
        :raises NoPermissionException: 明细创建人不在当前用户可删除范围
        """
        if not detail_id and (not report_code or not step_code):
            error_message: str = f"参数[detail_id]或[report_code, step_code]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        if detail_id:
            instance = await self.get_by_id(detail_id=detail_id, on_error=True, state__not=1)
        else:
            instance = await self.get_by_conditions(
                only_one=True,
                on_error=True,
                report_code=report_code,
                step_code=step_code,
                state__not=1,
            )
        await scope.load_owners([instance.created_user])
        if not scope.can_delete(instance.created_user):
            error_message: str = f"删除明细信息失败, 明细[{instance.step_name}]创建人[{instance.created_user}]不在当前用户可删除范围内"
            LOGGER.error(error_message)
            raise NoPermissionException(message=error_message)
        await instance.delete()
        return instance

    async def delete_details(self, scope: DataScope, detail_in: AutoTestDetailBatchDelete) -> int:
        """
        批量物理删除明细；先全量校验归属，任一明细无权则整批拒绝。

        :param scope: 数据权限上下文
        :param detail_in: 明细ID列表入参
        :return: 实际删除的明细数量
        :raises NotFoundException: 任一目标明细不存在或已软删
        :raises NoPermissionException: 任一明细创建人不在当前用户可删除范围
        """
        detail_ids: List[int] = list(dict.fromkeys(int(did) for did in detail_in.detail_ids))
        targets: List[AutoTestDetailModel] = await self.model.filter(id__in=detail_ids, state__not=1).all()
        target_ids: Set[int] = {instance.id for instance in targets}
        missing_ids: List[int] = [did for did in detail_ids if did not in target_ids]
        if missing_ids:
            error_message: str = f"批量删除明细失败, 记录[id={missing_ids}]不存在"
            LOGGER.error(error_message)
            raise NotFoundException(message=error_message)

        # 全有或全无：先逐条校验归属，避免部分明细已删、后续被拒
        await scope.load_owners([instance.created_user for instance in targets])
        for instance in targets:
            if not scope.can_delete(instance.created_user):
                error_message: str = f"批量删除明细失败, 明细[{instance.step_name}]创建人[{instance.created_user}]不在当前用户可删除范围内"
                LOGGER.error(error_message)
                raise NoPermissionException(message=error_message)

        await self.model.filter(id__in=list(target_ids)).delete()
        return len(target_ids)

    async def select_details(self, search: Q, page: int, page_size: int, order: List[str]) -> Tuple[int, List[Dict[str, Any]]]:
        """
        根据条件分页查询明细列表：轻量列，不含请求、响应、变量等大字段数据。

        :param search: Tortoise Q查询条件
        :param page: 页码
        :param page_size: 每页条数
        :param order: 排序字段列表
        :return: (总条数, 当前页轻量列字典列表，大字段请通过/get详情接口按行获取)
        :raises ParameterException: 查询/排序字段不被ORM支持
        """
        try:
            query = self.model.filter(search)
            total = await query.count()
            page_offset = (page - 1) * page_size
            order_fields = self.normalize_order_fields(order)
            dataset = await query.offset(page_offset).limit(page_size).order_by(*order_fields).values(*self.DETAIL_LIGHT_COLUMNS)
            return total, dataset
        except FieldError as e:
            error_message: str = "查询明细信息失败, 查询或排序条件包含不支持的字段"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise ParameterException(message=error_message) from e

    async def select_tree_details(self, search: Q, order: List[str]) -> Tuple[int, List[Dict[str, Any]]]:
        """
        查询明细树数据源：全量轻量列 + 命中分支快照，不分页；返回平铺行非树，供build_detail_tree组装。

        :param search: Tortoise Q查询条件
        :param order: 排序字段列表(固定执行时间线序, 保证父行先于子行)
        :return: (总条数, 明细树列字典列表)
        :raises ParameterException: 查询/排序字段不被ORM支持
        """
        try:
            query = self.model.filter(search)
            order_fields = self.normalize_order_fields(order)
            rows = await query.order_by(*order_fields).values(*self.DETAIL_TREE_COLUMNS)
            return len(rows), rows
        except FieldError as e:
            error_message: str = "查询明细树失败, 查询或排序条件包含不支持的字段"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise ParameterException(message=error_message) from e

    @staticmethod
    def _node_detail_id(node: Dict[str, Any]) -> Optional[int]:
        """取节点明细ID，兼容视图已改名detail_id与调用方仍传id两种形态。"""
        detail_id = node.get("detail_id", node.get("id"))
        return detail_id if isinstance(detail_id, int) else None

    @staticmethod
    def _is_failed(node: Dict[str, Any]) -> bool:
        """明细执行状态是否为失败，保持与既有only_failed口径一致。"""
        return node.get("step_state") in (False, 0)

    @staticmethod
    def _to_seconds(value: Any) -> Optional[float]:
        """耗时字段转秒，空值/非法值/非有限值返回None。"""
        if value is None or value == "":
            return None
        try:
            seconds = float(value)
        except (TypeError, ValueError):
            return None
        return seconds if math.isfinite(seconds) else None

    @staticmethod
    def _first_branch_type(branch_items: Any) -> Optional[str]:
        """从命中分支快照取分支类型；明细快照通常只有命中项一条。"""
        if not branch_items:
            return None
        item = branch_items
        if isinstance(item, str):
            try:
                item = json.loads(item)
            except (TypeError, ValueError):
                return None
        if isinstance(item, list):
            item = item[0] if item else None
        if not isinstance(item, dict):
            return None
        branch_type = item.get("branch_type")
        return branch_type if branch_type in ("if", "elif", "else") else None

    @staticmethod
    def _build_rounds(loop_node: Dict[str, Any]) -> List[Dict[str, Any]]:
        """
        按loop_cycles把循环节点的直接子行切分为轮次，并在裁剪前计算每轮全量摘要。

        :param loop_node: 已完成后序汇总的循环节点
        :return: 轮次摘要列表(含内部_direct_ids，裁剪后清理)
        """
        groups: List[Dict[str, Any]] = []
        for child in loop_node.get("children") or []:
            cycle = child.get("loop_cycles")
            if groups and groups[-1]["cycle"] == cycle:
                groups[-1]["children"].append(child)
            else:
                groups.append({"cycle": cycle, "children": [child]})

        # 没有任何轮次标记时不平铺分组，与前端既有降级口径一致
        if not groups or not any(group["cycle"] is not None for group in groups):
            return []

        rounds: List[Dict[str, Any]] = []
        for group in groups:
            count = 0
            failed = 0
            elapsed = 0.0
            has_elapsed = False
            branch_types: Set[str] = set()
            direct_ids: Set[Optional[int]] = set()
            for child in group["children"]:
                count += 1 + int(child.get("descendant_count") or 0)
                failed += (1 if AutoTestDetailCrud._is_failed(child) else 0) + int(
                    child.get("descendant_failed_count") or 0
                )
                child_elapsed = child.get("_subtree_elapsed")
                if child_elapsed is not None:
                    elapsed += float(child_elapsed)
                    has_elapsed = True
                branch_types.update(child.get("_branch_types") or set())
                direct_ids.add(AutoTestDetailCrud._node_detail_id(child))
            rounds.append({
                "cycle": group["cycle"],
                "count": count,
                "failed": failed,
                "elapsed": round(elapsed, 6) if has_elapsed else None,
                "branch_types": sorted(branch_types, key=lambda item: BRANCH_TYPE_ORDER.get(item, 99)),
                "_direct_ids": direct_ids,
            })
        return rounds

    @staticmethod
    def _decorate_full_tree(nodes: List[Dict[str, Any]]) -> None:
        """
        对完整明细树做后序汇总：子节点数/失败数/叶子耗时、命中分支类型、循环轮次。

        汇总必须在only_failed裁剪前完成，否则父节点与轮次只能看到被裁剪后的子集。
        descendant_* 均为“子孙节点”口径(不含节点自身)；耗时只累计叶子步骤，避免容器重复计时。
        """
        for node in nodes:
            children = node.get("children") or []
            AutoTestDetailCrud._decorate_full_tree(children)

            descendant_count = 0
            descendant_failed = 0
            descendant_elapsed = 0.0
            has_descendant_elapsed = False
            subtree_elapsed = 0.0
            has_subtree_elapsed = False
            branch_types: Set[str] = set()

            for child in children:
                descendant_count += 1 + int(child.get("descendant_count") or 0)
                descendant_failed += (1 if AutoTestDetailCrud._is_failed(child) else 0) + int(
                    child.get("descendant_failed_count") or 0
                )
                child_elapsed = child.get("_subtree_elapsed")
                if child_elapsed is not None:
                    descendant_elapsed += float(child_elapsed)
                    has_descendant_elapsed = True
                    subtree_elapsed += float(child_elapsed)
                    has_subtree_elapsed = True
                branch_types.update(child.get("_branch_types") or set())

            # 叶子步骤用自己的耗时填充子树耗时；容器只累计子步骤，避免重复计时
            if not children:
                own_seconds = AutoTestDetailCrud._to_seconds(node.get("step_elapsed"))
                if own_seconds is not None:
                    subtree_elapsed = own_seconds
                    has_subtree_elapsed = True

            own_branch_type = AutoTestDetailCrud._first_branch_type(node.get("branch_items"))
            if own_branch_type:
                branch_types.add(own_branch_type)

            node["descendant_count"] = descendant_count
            node["descendant_failed_count"] = descendant_failed
            node["descendant_elapsed"] = round(descendant_elapsed, 6) if has_descendant_elapsed else None
            node["_subtree_elapsed"] = round(subtree_elapsed, 6) if has_subtree_elapsed else None
            node["_branch_types"] = branch_types

            if node.get("step_type") == AutoTestStepType.LOOP.value:
                rounds = AutoTestDetailCrud._build_rounds(node)
                node["rounds"] = rounds
                # 全量轮次数在裁剪后仍保留，供前端展示“报告共N轮”
                node["round_count"] = len(rounds)

    @staticmethod
    def _clean_internal_fields(node: Dict[str, Any]) -> None:
        """清理仅用于汇总的内部字段，避免进入接口响应。"""
        node.pop("_subtree_elapsed", None)
        node.pop("_branch_types", None)
        rounds = node.get("rounds")
        if rounds:
            node["rounds"] = [
                {key: value for key, value in round_info.items() if key != "_direct_ids"}
                for round_info in rounds
            ]

    @staticmethod
    def build_detail_tree(rows: List[Dict[str, Any]], only_failed: bool = False) -> List[Dict[str, Any]]:
        """
        按执行时间线序单遍扫描组装明细树：rows需父行先于子行，即按步骤开始时间加id排序。

        :param rows: 时间线序明细字典列表
        :param only_failed: 是否仅保留失败节点及其祖先链
        :return: 树结构列表(每个节点含children、tree_node、parent_detail_id与全量汇总字段)
        """
        # 组装规则：
        # - 以step_id记录"最近活跃父行"：子行归属时间上最近的同步骤容器行(兼容嵌套容器多圈多行)
        # - parent_step_id为NULL或父行缺失(存量报告/孤儿明细)时归为根节点，宁降级不丢行
        # - 生成层级路径序号tree_node(1、1.1、2.1)供前端展示；children恒输出，无子记录时为空列表
        # - 汇总(子节点数/失败数/耗时/轮次)在裁剪前完成，保证only_failed下统计仍为完整执行口径
        # - only_failed=True时仅保留失败步骤及其祖先链，循环轮次只保留裁剪后仍有子节点的轮次
        last_node_by_step_id: Dict[int, Dict[str, Any]] = {}
        roots: List[Dict[str, Any]] = []
        for row in rows:
            node: Dict[str, Any] = {**row, "children": []}
            parent_step_id = row.get("parent_step_id")
            parent = last_node_by_step_id.get(parent_step_id) if parent_step_id is not None else None
            if parent is not None:
                parent_detail_id = AutoTestDetailCrud._node_detail_id(parent)
                if parent_detail_id is not None:
                    node["parent_detail_id"] = parent_detail_id
                parent["children"].append(node)
            else:
                roots.append(node)
            # 登记当前行作为该 step_id 的“最近活跃父行”，供后续同容器子行挂载
            last_node_by_step_id[row.get("step_id")] = node

        AutoTestDetailCrud._decorate_full_tree(roots)

        def walk(nodes: List[Dict[str, Any]], prefix: str) -> List[Dict[str, Any]]:
            """自底向上生成tree_node并按only_failed裁剪保留祖先链：children恒输出，无子为空列表。"""
            kept: List[Dict[str, Any]] = []
            for index, node in enumerate(nodes):
                node["tree_node"] = f"{prefix}.{index + 1}" if prefix else str(index + 1)
                children = walk(node["children"], node["tree_node"]) if node["children"] else []
                is_failed = AutoTestDetailCrud._is_failed(node)
                if not only_failed or is_failed or children:
                    node["children"] = children
                    # 裁剪后只保留仍有子节点存活的轮次；摘要仍为裁剪前全量口径
                    if node.get("step_type") == AutoTestStepType.LOOP.value and node.get("rounds"):
                        kept_ids = {AutoTestDetailCrud._node_detail_id(child) for child in children}
                        node["rounds"] = [
                            round_info for round_info in node["rounds"]
                            if round_info.get("_direct_ids", set()) & kept_ids
                        ]
                    AutoTestDetailCrud._clean_internal_fields(node)
                    kept.append(node)
            return kept

        return walk(roots, "")
