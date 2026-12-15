# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : accept_user_service.py
@DateTime: 2026/12/14
"""
import traceback
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Optional, Tuple, Union

from dateutil.relativedelta import relativedelta
from tortoise.exceptions import IntegrityError
from tortoise.expressions import F
from tortoise.transactions import in_transaction

from backend.applications.base.models.role_model import Role
from backend.applications.base.schemas.token_schema import JWTPayload
from backend.applications.department.models.dept_model import Department
from backend.applications.department.services.department_crud import DepartmentCrud
from backend.applications.user.models.accept_user_model import AcceptUser
from backend.applications.user.models.user_model import User
from backend.applications.user.schemas.accept_user_schema import (
    AcceptUserCreate,
    AcceptUserSelect,
    AcceptUserUpdate,
)
from backend.applications.user.services.user_crud import UserCrud
from backend.configure import GLOBAL_CONFIG, LOGGER
from backend.core.exceptions import (
    DataAlreadyExistsException,
    DataBaseStorageException,
    NotFoundException,
    ParameterException,
)
from backend.enums import BuiltinRoleCode, WhiteListTokenExpirePolicy, UserType
from backend.services import create_access_token, get_password_hash

PERMANENT_TOKEN_EXPIRE_AT: datetime = datetime(9999, 12, 31, 23, 59, 59, tzinfo=timezone.utc)

# 有效期策略对应的时间偏移；永久有效不在映射内
TOKEN_EXPIRE_OFFSETS: Dict[WhiteListTokenExpirePolicy, Union[timedelta, relativedelta]] = {
    WhiteListTokenExpirePolicy.TEN_MINUTES: timedelta(minutes=10),
    WhiteListTokenExpirePolicy.ONE_HOUR: timedelta(hours=1),
    WhiteListTokenExpirePolicy.ONE_DAY: timedelta(days=1),
    WhiteListTokenExpirePolicy.ONE_WEEK: timedelta(weeks=1),
    WhiteListTokenExpirePolicy.ONE_MONTH: relativedelta(months=1),
    WhiteListTokenExpirePolicy.THREE_MONTHS: relativedelta(months=3),
    WhiteListTokenExpirePolicy.SIX_MONTHS: relativedelta(months=6),
    WhiteListTokenExpirePolicy.TWELVE_MONTHS: relativedelta(months=12),
}

# 列表排序仅允许用户表字段
ALLOWED_ORDER_FIELDS: frozenset = frozenset({
    "id", "username", "alias", "state",
    "created_time", "updated_time", "last_login",
})


class AcceptUserService:
    """白名单用户服务。"""

    @classmethod
    async def create_accept_user(cls, data: AcceptUserCreate) -> Tuple[AcceptUser, User, str]:
        """
        创建白名单用户并签发长期访问令牌。

        :param data: 新增入参
        :return: 元数据、关联用户与明文访问令牌
        :raises DataAlreadyExistsException: 账号已存在
        :raises ParameterException: 角色或部门非法
        """
        username: str = str(data.username).strip().upper()
        if await User.filter(username=username).exists():
            error_message: str = f"新增失败, 白名单用户[{username}]已存在"
            LOGGER.error(error_message)
            raise DataAlreadyExistsException(message=error_message)

        roles: List[Role] = await cls._load_roles(data.role_ids, use_default=True)
        expire_time: Optional[datetime] = cls._resolve_expire_time(data.expire_policy)
        user_data: Dict = data.model_dump(exclude={"description", "expire_policy", "role_ids"})
        user_data["username"] = username
        user_data["password"] = get_password_hash(password=data.password)
        user_data["user_type"] = UserType.THIRD_PARTY.value
        user_data["is_superuser"] = False
        user_data["dept_id"] = await cls._resolve_dept(data.dept_id)

        try:
            async with in_transaction():
                user: User = await UserCrud().create(user_data)
                await user.roles.add(*roles)
                token: str = cls._issue_token(user)
                accept_user: AcceptUser = await AcceptUser.create(
                    user_id=user.id,
                    expire_policy=data.expire_policy,
                    expire_time=expire_time,
                    description=data.description,
                    token=token,
                )
        except IntegrityError as e:
            error_message: str = f"新增失败, 白名单用户[{username}]已存在"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise DataAlreadyExistsException(message=error_message) from e
        except Exception as e:
            error_message: str = "暂时无法新增白名单用户，请稍后重试"
            LOGGER.error(
                f"{error_message}, "
                f"关键字段: [username={username}]\n{traceback.format_exc()}"
            )
            raise DataBaseStorageException(message=error_message) from e

        LOGGER.info(f"白名单用户[{username}]创建成功, user_id={user.id}")
        return accept_user, user, token

    @classmethod
    async def reset_token(
            cls,
            accept_user_id: int,
            expire_policy: Optional[WhiteListTokenExpirePolicy] = None,
    ) -> Tuple[AcceptUser, User, str]:
        """
        重置白名单用户的访问令牌并吊销旧令牌。

        :param accept_user_id: 白名单用户ID
        :param expire_policy: 新的有效期策略，不传沿用原策略
        :return: 元数据、关联用户与新明文访问令牌
        :raises NotFoundException: 账号不存在
        :raises ParameterException: 账号已禁用
        """
        accept_user: Optional[AcceptUser] = await AcceptUser.filter(id=accept_user_id).first()
        if not accept_user:
            raise NotFoundException(message=f"未找到[id={accept_user_id}]的白名单用户记录，请稍后重试")
        user: Optional[User] = await User.filter(
            id=accept_user.user_id,
            user_type=UserType.THIRD_PARTY.value,
        ).first()
        if not user:
            raise NotFoundException(message=f"未找到[id={accept_user_id}]的白名单用户记录，请稍后重试")
        if user.state == 1:
            raise ParameterException(message="重置失败, 白名单用户已禁用，请先启用后再重置")

        policy: WhiteListTokenExpirePolicy = expire_policy or accept_user.expire_policy
        async with in_transaction():
            user.token_version += 1
            await user.save(update_fields=["token_version"])
            accept_user.expire_policy = policy
            accept_user.expire_time = cls._resolve_expire_time(policy)
            token: str = cls._issue_token(user)
            accept_user.token = token
            await accept_user.save(update_fields=["expire_policy", "expire_time", "token"])

        LOGGER.info(f"白名单用户[id={accept_user.id}]访问令牌重置成功, user_id={user.id}")
        return accept_user, user, token

    @classmethod
    async def revoke_token(cls, accept_user_id: int) -> Tuple[AcceptUser, User]:
        """
        一键注销白名单用户的当前访问令牌。

        :param accept_user_id: 白名单用户ID
        :return: 元数据与关联用户
        :raises NotFoundException: 账号不存在
        """
        accept_user: Optional[AcceptUser] = await AcceptUser.filter(id=accept_user_id).first()
        if not accept_user:
            raise NotFoundException(message=f"未找到[id={accept_user_id}]的白名单用户记录，请稍后重试")
        user: Optional[User] = await User.filter(
            id=accept_user.user_id,
            user_type=UserType.THIRD_PARTY.value,
        ).first()
        if not user:
            raise NotFoundException(message=f"未找到[id={accept_user_id}]的白名单用户记录，请稍后重试")

        async with in_transaction():
            user.token_version += 1
            await user.save(update_fields=["token_version"])
            accept_user.token = None
            await accept_user.save(update_fields=["token"])

        LOGGER.info(f"白名单用户[id={accept_user.id}]访问令牌注销成功, user_id={user.id}")
        return accept_user, user

    @classmethod
    async def update_accept_user(cls, data: AcceptUserUpdate) -> Tuple[AcceptUser, User]:
        """
        更新白名单用户的非敏感字段。

        :param data: 更新入参
        :return: 元数据与关联用户
        :raises NotFoundException: 账号不存在
        :raises ParameterException: 角色、部门或字段非法
        """
        accept_user: Optional[AcceptUser] = await AcceptUser.filter(id=data.accept_user_id).first()
        if not accept_user:
            raise NotFoundException(message=f"未找到[id={data.accept_user_id}]的白名单用户记录，请稍后重试")
        user: Optional[User] = await User.filter(
            id=accept_user.user_id,
            user_type=UserType.THIRD_PARTY.value,
        ).first()
        if not user:
            raise NotFoundException(message=f"未找到[id={data.accept_user_id}]的白名单用户记录，请稍后重试")

        fields_set = data.model_fields_set
        roles: Optional[List[Role]] = None
        if "role_ids" in fields_set:
            roles = await cls._load_roles(data.role_ids or [])
        if "dept_id" in fields_set:
            await cls._assert_dept(data.dept_id)

        meta_fields: List[str] = []
        async with in_transaction():
            user_fields: List[str] = []
            if "alias" in fields_set:
                if not data.alias:
                    raise ParameterException(message="更新失败, 白名单用户名称不允许为空")
                user.alias = data.alias
                user_fields.append("alias")
            if "dept_id" in fields_set:
                user.dept_id = data.dept_id
                user_fields.append("dept_id")
            if "state" in fields_set and data.state is not None:
                user.state = data.state
                user_fields.append("state")
                if data.state == 1:
                    user.token_version += 1
                    user_fields.append("token_version")
                    accept_user.token = None
                    meta_fields.append("token")
            if user_fields:
                await user.save(update_fields=user_fields)

            if roles is not None:
                await user.roles.clear()
                if roles:
                    await user.roles.add(*roles)

            if "description" in fields_set:
                accept_user.description = data.description
                meta_fields.append("description")
            if "expire_policy" in fields_set and data.expire_policy is not None:
                accept_user.expire_policy = data.expire_policy
                accept_user.expire_time = cls._resolve_expire_time(data.expire_policy)
                meta_fields.extend(["expire_policy", "expire_time"])
            if meta_fields:
                await accept_user.save(update_fields=meta_fields)

        return accept_user, user

    @classmethod
    async def delete_accept_user(cls, accept_user_id: int) -> Tuple[AcceptUser, User]:
        """
        软删除白名单用户并吊销其全部访问令牌。

        :param accept_user_id: 白名单用户ID
        :return: 元数据与关联用户
        :raises NotFoundException: 账号不存在
        """
        accept_user: Optional[AcceptUser] = await AcceptUser.filter(id=accept_user_id).first()
        if not accept_user:
            raise NotFoundException(message=f"未找到[id={accept_user_id}]的白名单用户记录，请稍后重试")
        user: Optional[User] = await User.filter(
            id=accept_user.user_id,
            user_type=UserType.THIRD_PARTY.value,
        ).first()
        if not user:
            raise NotFoundException(message=f"未找到[id={accept_user_id}]的白名单用户记录，请稍后重试")

        async with in_transaction():
            user.state = 1
            user.token_version += 1
            await user.save(update_fields=["state", "token_version"])
            accept_user.token = None
            await accept_user.save(update_fields=["token"])

        LOGGER.info(f"白名单用户[id={accept_user.id}]删除成功, user_id={user.id}")
        return accept_user, user

    @classmethod
    async def delete_accept_users(cls, accept_user_ids: List[int]) -> List[int]:
        """
        批量软删除白名单用户并吊销其全部访问令牌。

        :param accept_user_ids: 白名单用户ID列表
        :return: 实际删除的白名单用户ID列表
        """
        unique_ids: List[int] = list(dict.fromkeys(accept_user_ids or []))
        if not unique_ids:
            return []
        accept_users: List[AcceptUser] = await AcceptUser.filter(id__in=unique_ids).all()
        user_ids: List[int] = [instance.user_id for instance in accept_users]
        if not user_ids:
            return []

        async with in_transaction():
            await User.filter(
                id__in=user_ids,
                user_type=UserType.THIRD_PARTY.value,
            ).update(state=1, token_version=F("token_version") + 1)
            await AcceptUser.filter(id__in=unique_ids).update(token=None)

        deleted_ids: List[int] = [instance.id for instance in accept_users]
        LOGGER.info(f"白名单用户批量删除成功, 关键字段: [accept_user_ids={deleted_ids}]")
        return deleted_ids

    @classmethod
    async def search_accept_users(cls, data: AcceptUserSelect) -> Tuple[int, List[Dict]]:
        """
        分页查询白名单用户。

        :param data: 查询入参
        :return: 总数与账号字典列表
        """
        query = User.filter(user_type=UserType.THIRD_PARTY.value)
        if data.username:
            query = query.filter(username__contains=str(data.username).strip().upper())
        if data.alias:
            query = query.filter(alias__contains=str(data.alias).strip())
        if data.state is not None:
            query = query.filter(state=data.state)
        if data.expire_policy is not None:
            user_ids: List[int] = await AcceptUser.filter(
                expire_policy=data.expire_policy.value
            ).values_list("user_id", flat=True)
            query = query.filter(id__in=list(user_ids))

        total: int = await query.count()
        order: List[str] = cls._normalize_order(data.order)
        users: List[User] = await query.order_by(*order).offset(
            (data.page - 1) * data.page_size
        ).limit(data.page_size).prefetch_related("roles")
        accept_user_map: Dict[int, AcceptUser] = {
            instance.user_id: instance
            for instance in await AcceptUser.filter(user_id__in=[user.id for user in users])
        }
        result: List[Dict] = [
            await cls.serialize(
                accept_user_map.get(user.id),
                user,
                roles=list(user.roles.related_objects),
            )
            for user in users
        ]
        return total, result

    @classmethod
    async def get_accept_user(cls, accept_user_id: int) -> Dict:
        """
        查询单个白名单用户详情。

        :param accept_user_id: 白名单用户ID
        :return: 账号字典
        :raises NotFoundException: 账号不存在
        """
        accept_user: Optional[AcceptUser] = await AcceptUser.filter(id=accept_user_id).first()
        if not accept_user:
            raise NotFoundException(message=f"未找到[id={accept_user_id}]的白名单用户记录，请稍后重试")

        user: Optional[User] = await User.filter(
            id=accept_user.user_id,
            user_type=UserType.THIRD_PARTY.value,
        ).prefetch_related("roles").first()
        if not user:
            raise NotFoundException(message=f"未找到[id={accept_user_id}]的白名单用户记录，请稍后重试")

        return await cls.serialize(
            accept_user,
            user,
            roles=list(user.roles.related_objects),
            include_token=True,
        )

    @classmethod
    async def _load_roles(cls, role_ids: List[int], use_default: bool = False) -> List[Role]:
        """
        校验并加载白名单用户可绑定的角色。

        :param role_ids: 角色ID列表
        :param use_default: 角色为空时是否默认绑定普通用户角色
        :return: 角色实例列表
        :raises ParameterException: 角色为空、不存在或包含管理员角色
        """
        unique_ids: List[int] = list(dict.fromkeys(role_ids or []))
        if not unique_ids:
            if not use_default:
                raise ParameterException(message="白名单用户至少需要绑定一个角色")
            # 如果role_ids为空默认绑定USER角色
            default_role: Optional[Role] = await Role.filter(code=BuiltinRoleCode.USER.value).first()
            if not default_role:
                raise ParameterException(message="未找到普通用户角色，请先初始化系统角色")
            return [default_role]
        # 如果传了role_ids则去重后查询
        roles: List[Role] = await Role.filter(id__in=unique_ids)
        found_ids = {role.id for role in roles}
        missing_ids = [role_id for role_id in unique_ids if role_id not in found_ids]
        if missing_ids:
            raise ParameterException(message=f"角色信息不存在, 非法角色ID: {missing_ids}")
        if any(role.code == BuiltinRoleCode.ADMIN.value for role in roles):
            raise ParameterException(message="白名单用户不允许绑定管理员角色")
        return roles

    @classmethod
    async def _resolve_dept(cls, dept_id: Optional[int]) -> int:
        """
        解析白名单用户所属部门，未指定时使用默认测试部门。

        :param dept_id: 入参部门ID，空值表示使用默认部门
        :return: 最终绑定的部门ID
        :raises ParameterException: 指定部门不存在或已禁用
        :raises NotFoundException: 默认部门不存在
        """
        if dept_id is not None:
            await cls._assert_dept(dept_id)
            return dept_id

        default_dept: Optional[Department] = await DepartmentCrud().get_by_code(
            code="AUTOTEST_DEPT",
            name="技术测试团队",
            on_error=True,
        )
        return default_dept.id

    @classmethod
    async def _assert_dept(cls, dept_id: Optional[int]) -> None:
        """
        校验部门引用存在且启用。

        :param dept_id: 部门ID，空值表示不绑定部门
        :return: None
        :raises ParameterException: 部门不存在或已禁用
        """
        if dept_id is None:
            return
        if not await Department.filter(id=dept_id, state=0).exists():
            raise ParameterException(message=f"未找到[id={dept_id}]的启用部门记录，请稍后重试")

    @classmethod
    def _resolve_expire_time(cls, policy: WhiteListTokenExpirePolicy) -> Optional[datetime]:
        """
        按有效期策略计算过期时间。

        :param policy: 有效期策略
        :return: 过期时间，永久有效返回None
        """
        offset: Optional[Union[timedelta, relativedelta]] = TOKEN_EXPIRE_OFFSETS.get(policy)
        if offset is None:
            return None
        return datetime.now() + offset

    @classmethod
    def _issue_token(cls, user: User) -> str:
        """
        为白名单用户签发长期访问令牌。

        :param user: 已落库的白名单用户
        :return: 明文访问令牌
        """
        return create_access_token(
            data=JWTPayload(
                user_id=user.id,
                username=user.username,
                state=user.state,
                is_superuser=False,
                token_version=user.token_version,
                exp=PERMANENT_TOKEN_EXPIRE_AT,
            )
        )

    @classmethod
    async def serialize(
            cls,
            accept_user: Optional[AcceptUser],
            user: User,
            roles: Optional[List[Role]] = None,
            include_token: bool = False,
    ) -> Dict:
        """
        组装白名单用户返回结构。

        :param accept_user: 元数据，缺失时按空值输出
        :param user: 关联系统用户
        :param roles: 已预取的角色列表，空值时按需查询
        :param include_token: 是否返回当前保存的访问令牌
        :return: 账号字典
        """
        data: Dict = await user.to_dict(
            exclude_fields=["password"],
            replace_fields={"id": "user_id"},
        )
        data["accept_user_id"] = accept_user.id if accept_user else None
        data["description"] = accept_user.description if accept_user else None
        data["expire_policy"] = (
            accept_user.expire_policy.value
            if accept_user and accept_user.expire_policy
            else WhiteListTokenExpirePolicy.PERMANENT.value
        )
        data["expire_time"] = (
            accept_user.expire_time.strftime(GLOBAL_CONFIG.DATETIME_FORMAT2)
            if accept_user and accept_user.expire_time
            else None
        )
        if include_token:
            data["access_token"] = accept_user.token if accept_user else None
        if roles is None:
            roles = await user.roles.all()
        data["roles"] = [
            await role.to_dict(replace_fields={"id": "role_id"})
            for role in roles
        ]
        return data

    @classmethod
    def _normalize_order(cls, order: Optional[List[str]]) -> List[str]:
        """
        规范化排序字段并拒绝用户表之外的字段。

        :param order: 原始排序字段列表
        :return: 可用于排序的字段列表
        """
        cleaned: List[str] = UserCrud.normalize_order_fields(order)
        for item in cleaned:
            if item.lstrip("-") not in ALLOWED_ORDER_FIELDS:
                raise ParameterException(message=f"排序字段[{item}]不合法，请检查排序参数的写法")
        return cleaned or ["id"]
