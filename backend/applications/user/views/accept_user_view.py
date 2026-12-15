# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : accept_user_view.py
@DateTime: 2026/12/14
"""
import traceback
from typing import Optional

from fastapi import APIRouter, Body, Query

from backend.applications.user.models.accept_user_model import AcceptUser
from backend.applications.user.models.user_model import User
from backend.applications.user.schemas.accept_user_schema import (
    AcceptUserBatchDelete,
    AcceptUserCreate,
    AcceptUserSelect,
    AcceptUserTokenOut,
    AcceptUserTokenRenew,
    AcceptUserTokenRevoke,
    AcceptUserUpdate,
)
from backend.applications.user.services.accept_user_service import AcceptUserService
from backend.configure import GLOBAL_CONFIG, LOGGER
from backend.core.exceptions import (
    DataAlreadyExistsException,
    NoPermissionException,
    NotFoundException,
    ParameterException,
)
from backend.core.responses import (
    DataAlreadyExistsResponse,
    FailureResponse,
    NotFoundResponse,
    ParameterResponse,
    SuccessResponse,
)

# 权限端点：白名单用户管理，仅超管或管理员角色可调用
accept_user_secure = APIRouter()


def _build_token_out(accept_user: AcceptUser, user: User, token: str) -> dict:
    """
    组装令牌签发响应。

    :param accept_user: 白名单用户元数据
    :param user: 关联系统用户
    :param token: 明文访问令牌
    :return: 令牌签发响应字典
    """
    return AcceptUserTokenOut(
        user_id=user.id,
        username=user.username,
        alias=user.alias,
        state=user.state,
        access_token=token,
        expire_policy=accept_user.expire_policy.value,
        expire_time=(
            accept_user.expire_time.strftime(GLOBAL_CONFIG.DATETIME_FORMAT2)
            if accept_user.expire_time
            else None
        ),
    ).model_dump()


@accept_user_secure.post("/accept/create", summary="新增白名单用户", description="注册白名单用户并签发长期访问令牌")
async def create_accept_user(
        accept_in: AcceptUserCreate = Body(..., description="白名单用户信息"),
):
    """
    注册白名单用户并一次性返回访问令牌。

    :param accept_in: 白名单用户入参
    :return: 统一响应，data 含账号信息与明文访问令牌
    """
    try:
        accept_user, user, token = await AcceptUserService.create_accept_user(accept_in)
        return SuccessResponse(message="新增成功", data=_build_token_out(accept_user, user, token), total=1)
    except DataAlreadyExistsException as e:
        return DataAlreadyExistsResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法新增白名单用户，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [username={accept_in.username}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/search", summary="查询白名单用户列表", description="根据条件分页查询白名单用户列表")
async def search_accept_users(
        accept_in: AcceptUserSelect = Body(..., description="查询条件"),
):
    """
    分页查询白名单用户。

    :param accept_in: 查询入参
    :return: 统一响应，data 为账号列表，total 为总条数
    """
    try:
        total, data = await AcceptUserService.search_accept_users(accept_in)
        return SuccessResponse(message="查询成功", data=data, total=total)
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法查询白名单用户，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [page={accept_in.page}, page_size={accept_in.page_size}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/get", summary="查询白名单用户", description="根据用户ID或账号查询白名单用户详情")
async def get_accept_user(
        user_id: Optional[int] = Query(default=None, description="系统用户ID"),
        username: Optional[str] = Query(default=None, description="白名单用户账号"),
):
    """
    查询单个白名单用户详情。

    :param user_id: 系统用户ID
    :param username: 白名单用户账号
    :return: 统一响应，data 为账号详情
    """
    try:
        data = await AcceptUserService.get_accept_user(user_id=user_id, username=username)
        return SuccessResponse(message="查询成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法查询白名单用户，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [user_id={user_id}, username={username}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/update", summary="更新白名单用户", description="更新白名单用户的非敏感字段")
async def update_accept_user(
        accept_in: AcceptUserUpdate = Body(..., description="白名单用户信息"),
):
    """
    更新白名单用户的非敏感字段。

    :param accept_in: 更新入参
    :return: 统一响应，data 为更新后的账号信息
    """
    try:
        accept_user, user = await AcceptUserService.update_accept_user(accept_in)
        data = await AcceptUserService.serialize(accept_user, user)
        return SuccessResponse(message="更新成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法更新白名单用户，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [user_id={accept_in.user_id}, username={accept_in.username}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/token_renew", summary="续签白名单用户访问令牌", description="延长有效期；无令牌时补发新令牌")
async def renew_accept_user_token(
        accept_in: AcceptUserTokenRenew = Body(..., description="白名单用户令牌续签信息"),
):
    """
    续签白名单用户的访问令牌，当前无令牌时补发新令牌。

    :param accept_in: 令牌续签入参，user_id 或 username 至少提供一个
    :return: 统一响应，data 含续签后的有效期与当前访问令牌
    """
    try:
        accept_user, user, token, reissued = await AcceptUserService.renew_token(accept_in)
        message: str = "补发成功" if reissued else "续签成功"
        return SuccessResponse(message=message, data=_build_token_out(accept_user, user, token), total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法续签白名单用户访问令牌，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [user_id={accept_in.user_id}, username={accept_in.username}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/token_revoke", summary="注销白名单用户访问令牌", description="一键注销白名单用户当前保存的访问令牌")
async def revoke_accept_user_token(
        accept_in: AcceptUserTokenRevoke = Body(..., description="白名单用户令牌注销信息"),
):
    """
    一键注销白名单用户当前访问令牌。

    :param accept_in: 令牌注销入参
    :return: 统一响应，data 为注销后的账号信息
    """
    try:
        accept_user, user = await AcceptUserService.revoke_token(accept_in)
        data = await AcceptUserService.serialize(accept_user, user)
        return SuccessResponse(message="注销成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法注销白名单用户访问令牌，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [user_id={accept_in.user_id}, username={accept_in.username}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/delete", summary="删除白名单用户", description="根据用户ID或账号软删除白名单用户并吊销访问令牌")
async def delete_accept_user(
        user_id: Optional[int] = Query(default=None, description="系统用户ID"),
        username: Optional[str] = Query(default=None, description="白名单用户账号"),
):
    """
    软删除单个白名单用户。

    :param user_id: 系统用户ID
    :param username: 白名单用户账号
    :return: 统一响应，data 为删除后的账号信息
    """
    try:
        accept_user, user = await AcceptUserService.delete_accept_user(user_id=user_id, username=username)
        data = await AcceptUserService.serialize(accept_user, user)
        return SuccessResponse(message="删除成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法删除白名单用户，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [user_id={user_id}, username={username}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/deletes", summary="批量删除白名单用户", description="根据用户ID或账号列表批量软删除白名单用户并吊销访问令牌")
async def delete_accept_users(
        accept_in: AcceptUserBatchDelete = Body(..., description="白名单用户删除条件"),
):
    """
    批量软删除白名单用户。

    :param accept_in: 批量删除入参，user_ids 或 usernames 至少提供一个
    :return: 统一响应，data 中 deleted 为实际删除的系统用户ID列表
    """
    try:
        deleted_ids = await AcceptUserService.delete_accept_users(accept_in)
        return SuccessResponse(
            message="批量删除成功",
            data={"deleted": deleted_ids},
            total=len(deleted_ids),
        )
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法批量删除白名单用户，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [user_ids={accept_in.user_ids}, usernames={accept_in.usernames}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)
