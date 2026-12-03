# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_case_transfer_crud.py
@DateTime: 2026/8/17
"""
import traceback
from typing import Optional, List, Tuple

from tortoise.exceptions import IntegrityError, FieldError
from tortoise.expressions import Q
from tortoise.transactions import in_transaction

from backend.applications.autotest.models.autotest_case_transfer_model import AutoTestCaseTransferModel
from backend.applications.autotest.schemas.autotest_case_transfer_schema import AutoTestCaseTransferCreate
from backend.applications.autotest.services.autotest_case_crud import AutoTestCaseCrud
from backend.applications.base.services.scaffold import ScaffoldCrud
from backend.configure import LOGGER
from backend.core.exceptions import (
    NotFoundException,
    ParameterException,
    DataBaseStorageException,
    DataAlreadyExistsException,
)
from backend.services import get_current_username, normalize_username


class AutoTestCaseTransferCrud(ScaffoldCrud[AutoTestCaseTransferModel, AutoTestCaseTransferCreate, AutoTestCaseTransferCreate]):
    """用例转让CRUD：记录转让流水并在事务内改写用例归属，不改created_user/case_version，updated_user记录转让操作人。"""

    def __init__(self):
        """绑定转让记录模型，供基类通用CRUD复用。"""
        super().__init__(model=AutoTestCaseTransferModel)

    async def get_by_id(self, transfer_id: int, on_error: bool = False, **kwargs) -> Optional[AutoTestCaseTransferModel]:
        """
        根据主键ID查询转让记录。

        :param transfer_id: 转让记录主键ID，必填
        :param on_error: 未找到时是否抛出异常
        :param kwargs: 额外过滤条件
        :return: 转让记录或None
        :raises ParameterException: transfer_id 为空
        :raises NotFoundException: on_error=True 且记录不存在
        """
        if not transfer_id:
            error_message: str = "查询用例转让记录失败, 参数[transfer_id]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        instance = await self.get_or_none(id=transfer_id, **kwargs)
        if not instance and on_error:
            error_message: str = f"查询用例转让记录失败, 记录[id={transfer_id}]不存在"
            LOGGER.error(error_message)
            raise NotFoundException(message=error_message)
        return instance

    async def transfer_case(self, transfer_in: AutoTestCaseTransferCreate, allow_admin: bool = False) -> AutoTestCaseTransferModel:
        """
        转让用例所属人：仅所属人本人或管理员可操作，写入转让记录并改owner_user，不改created_user与case_version。

        :param transfer_in: 转让入参
        :param allow_admin: 操作人是否为管理员(超管或管理员角色)，是则不受“仅所属人可转让”限制
        :return: 新增的转让记录
        :raises ParameterException: 转入人为空、登录态为空、用例无归属人、非所属人且非管理员操作、转入人与当前所属人相同
        :raises NotFoundException: 用例不存在或已软删
        :raises DataAlreadyExistsException: 转入人名下已存在同应用同类型同名用例
        :raises DataBaseStorageException: 事务落库失败（并发冲突或状态已变）
        """
        case_id: int = transfer_in.case_id
        next_owner_user = normalize_username(transfer_in.next_owner_user)
        if not next_owner_user:
            error_message: str = "转让用例失败, 参数[next_owner_user]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        operator = get_current_username()
        if not operator:
            error_message: str = "转让用例失败, 当前登录账号为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        case_crud = AutoTestCaseCrud()
        case_instance = await case_crud.get_by_id(case_id=case_id, on_error=True, state__not=1)
        prev_owner_user = normalize_username(case_instance.owner_user)
        if not prev_owner_user:
            error_message: str = "转让用例失败, 所属人员不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        if prev_owner_user != operator and not allow_admin:
            error_message: str = "转让用例失败, 仅所属人或管理员可转让"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        if prev_owner_user == next_owner_user:
            error_message: str = "转让用例失败, 转入人与当前所属人相同"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        existing_case = await case_crud.get_by_owner(
            case_project=case_instance.case_project,
            case_name=case_instance.case_name,
            case_type=case_instance.case_type,
            owner_user=next_owner_user,
        )
        if existing_case:
            message_error: str = "转让用例失败, 转入人名下已存在同应用同类型同名称的用例"
            LOGGER.error(
                f"{message_error}, "
                f"查询条件: ["
                f"case_project={case_instance.case_project}, "
                f"case_name={case_instance.case_name}, "
                f"case_type={case_instance.case_type}, "
                f"owner_user={next_owner_user}"
                f"]"
            )
            raise DataAlreadyExistsException(message=message_error)

        try:
            async with in_transaction():
                # 先改归属再记流水：任一写入失败均回滚，避免出现“有转让记录但归属未变”
                # 转让仅变更归属、不算用例内容修改：不递增case_version；
                # updated_user/updated_time随本次写库刷新，记录转让操作人(所属人本人或管理员)与操作时间
                await case_crud.update(
                    id=case_id,
                    obj_in={"owner_user": next_owner_user},
                )
                instance = await self.create({
                    "case_id": case_id,
                    "prev_owner_user": prev_owner_user,
                    "next_owner_user": next_owner_user,
                    "transfer_desc": transfer_in.transfer_desc,
                })
                LOGGER.info(
                    f"转让用例成功: case_id={case_id}, "
                    f"prev_owner_user={prev_owner_user}, next_owner_user={next_owner_user}, created_user={operator}"
                )
                return instance
        except IntegrityError as e:
            error_message: str = "转让用例失败, 转入人名下已存在同应用同类型同名称用例"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise DataBaseStorageException(message=error_message) from e

    async def select_transfers(self, search: Q, page: int, page_size: int, order: List[str]) -> Tuple[int, List[AutoTestCaseTransferModel]]:
        """
        根据条件分页查询转让记录。

        :param search: Tortoise Q查询条件
        :param page: 页码
        :param page_size: 每页条数
        :param order: 排序字段列表
        :return: 总条数与当前页记录
        :raises ParameterException: 查询/排序字段不被ORM支持
        """
        try:
            return await self.list(page=page, page_size=page_size, search=search, order=order)
        except FieldError as e:
            error_message: str = "查询用例转让记录失败, 查询或排序条件包含不支持的字段"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise ParameterException(message=error_message) from e
