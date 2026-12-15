# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : accept_user_view.py
@DateTime: 2026/12/14
"""
import traceback

from fastapi import APIRouter, Body, Query

from backend.applications.user.models.accept_user_model import AcceptUser
from backend.applications.user.models.user_model import User
from backend.applications.user.schemas.accept_user_schema import (
    AcceptUserBatchDelete,
    AcceptUserCreate,
    AcceptUserSelect,
    AcceptUserTokenOut,
    AcceptUserTokenReset,
    AcceptUserTokenRevoke,
    AcceptUserUpdate,
)
from backend.applications.user.services.accept_user_service import AcceptUserService
from backend.configure import GLOBAL_CONFIG, LOGGER
from backend.core.exceptions import (
    DataAlreadyExistsException,
    DataBaseStorageException,
    NoPermissionException,
    NotFoundException,
    ParameterException,
)
from backend.core.responses import (
    DataAlreadyExistsResponse,
    DataBaseStorageResponse,
    FailureResponse,
    NotFoundResponse,
    ParameterResponse,
    SuccessResponse,
)

# 权限端点：第三方系统账号管理，仅超管或管理员角色可调用
accept_user_secure = APIRouter()


def _build_token_out(accept_user: AcceptUser, user: User, token: str) -> dict:
    """
    组装令牌签发响应。

    :param accept_user: 第三方系统账号元数据
    :param user: 关联系统用户
    :param token: 明文访问令牌
    :return: 令牌签发响应字典
    """
    return AcceptUserTokenOut(
        accept_user_id=accept_user.id,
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


@accept_user_secure.post("/accept/create", summary="新增第三方系统账号", description="注册第三方系统账号并签发长期访问令牌")
async def create_accept_user(
        accept_in: AcceptUserCreate = Body(..., description="第三方系统账号信息"),
):
    """
    注册第三方系统账号并一次性返回访问令牌。

    :param accept_in: 第三方系统账号入参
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
    except DataBaseStorageException as e:
        return DataBaseStorageResponse(message=str(e.message))
    except Exception:
        error_message: str = "暂时无法新增第三方系统账号，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [username={accept_in.username}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/search", summary="查询第三方系统账号列表", description="根据条件分页查询第三方系统账号列表")
async def search_accept_users(
        accept_in: AcceptUserSelect = Body(..., description="查询条件"),
):
    """
    分页查询第三方系统账号。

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
        error_message: str = "暂时无法查询第三方系统账号，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [page={accept_in.page}, page_size={accept_in.page_size}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/get", summary="查询第三方系统账号", description="根据ID查询第三方系统账号详情")
async def get_accept_user(
        accept_user_id: int = Query(..., description="第三方系统账号ID"),
):
    """
    查询单个第三方系统账号详情。

    :param accept_user_id: 第三方系统账号ID
    :return: 统一响应，data 为账号详情
    """
    try:
        data = await AcceptUserService.get_accept_user(accept_user_id=accept_user_id)
        return SuccessResponse(message="查询成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法查询第三方系统账号，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [accept_user_id={accept_user_id}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/update", summary="更新第三方系统账号", description="更新第三方系统账号的非敏感字段")
async def update_accept_user(
        accept_in: AcceptUserUpdate = Body(..., description="第三方系统账号信息"),
):
    """
    更新第三方系统账号的非敏感字段。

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
        error_message: str = "暂时无法更新第三方系统账号，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [accept_user_id={accept_in.accept_user_id}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/token_reset", summary="重置第三方系统访问令牌", description="重置第三方系统账号的访问令牌并吊销旧令牌")
async def reset_accept_user_token(
        accept_in: AcceptUserTokenReset = Body(..., description="第三方系统账号令牌重置信息"),
):
    """
    重置第三方系统账号的访问令牌。

    :param accept_in: 令牌重置入参
    :return: 统一响应，data 含新明文访问令牌
    """
    try:
        accept_user, user, token = await AcceptUserService.reset_token(
            accept_user_id=accept_in.accept_user_id,
            expire_policy=accept_in.expire_policy,
        )
        return SuccessResponse(message="重置成功", data=_build_token_out(accept_user, user, token), total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法重置第三方系统访问令牌，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [accept_user_id={accept_in.accept_user_id}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/token_revoke", summary="注销第三方系统访问令牌", description="一键注销第三方系统账号当前保存的访问令牌")
async def revoke_accept_user_token(
        accept_in: AcceptUserTokenRevoke = Body(..., description="第三方系统账号令牌注销信息"),
):
    """
    一键注销第三方系统账号当前访问令牌。

    :param accept_in: 令牌注销入参
    :return: 统一响应，data 为注销后的账号信息
    """
    try:
        accept_user, user = await AcceptUserService.revoke_token(accept_user_id=accept_in.accept_user_id)
        data = await AcceptUserService.serialize(accept_user, user)
        return SuccessResponse(message="注销成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法注销第三方系统访问令牌，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [accept_user_id={accept_in.accept_user_id}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/delete", summary="删除第三方系统账号", description="根据ID软删除第三方系统账号并吊销访问令牌")
async def delete_accept_user(
        accept_user_id: int = Query(..., description="第三方系统账号ID"),
):
    """
    软删除单个第三方系统账号。

    :param accept_user_id: 第三方系统账号ID
    :return: 统一响应，data 为删除后的账号信息
    """
    try:
        accept_user, user = await AcceptUserService.delete_accept_user(accept_user_id=accept_user_id)
        data = await AcceptUserService.serialize(accept_user, user)
        return SuccessResponse(message="删除成功", data=data, total=1)
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法删除第三方系统账号，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [accept_user_id={accept_user_id}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@accept_user_secure.post("/accept/deletes", summary="批量删除第三方系统账号", description="根据ID列表批量软删除第三方系统账号并吊销访问令牌")
async def delete_accept_users(
        accept_in: AcceptUserBatchDelete = Body(..., description="第三方系统账号ID列表"),
):
    """
    批量软删除第三方系统账号。

    :param accept_in: 批量删除入参
    :return: 统一响应，data 中 deleted 为实际删除的账号ID列表
    """
    try:
        deleted_ids = await AcceptUserService.delete_accept_users(accept_in.accept_user_ids or [])
        return SuccessResponse(
            message="批量删除成功",
            data={"deleted": deleted_ids},
            total=len(deleted_ids),
        )
    except NoPermissionException:
        raise
    except Exception:
        error_message: str = "暂时无法批量删除第三方系统账号，请稍后重试"
        LOGGER.error(
            f"{error_message}, "
            f"关键字段: [accept_user_ids={accept_in.accept_user_ids}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)
