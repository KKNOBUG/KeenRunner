# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : user_preference_view.py
@DateTime: 2026/12/18
"""
import traceback
from typing import Optional

from fastapi import APIRouter, Body, Depends

from backend.applications.user.models.user_model import User
from backend.applications.user.schemas.user_preference_schema import (
    UserPreferenceReset,
    UserPreferenceSave,
    UserPreferenceSelect,
)
from backend.applications.user.services.user_preference_crud import UserPreferenceCrud
from backend.configure import LOGGER
from backend.core.exceptions import DataBaseStorageException, NotFoundException, ParameterException
from backend.core.responses import (
    DataBaseStorageResponse,
    FailureResponse,
    NotFoundResponse,
    ParameterResponse,
    SuccessResponse,
)
from backend.services import DependLoginUser, get_current_username
from backend.services.dependency import get_login_user

# 仅认证端点：当前登录用户的界面偏好，只读写自身数据，不做 RBAC 鉴权
user_preference_self = APIRouter()


async def get_user_preference_crud() -> UserPreferenceCrud:
    """
    获取用户偏好 CRUD 服务实例。

    :return: UserPreferenceCrud 实例
    """
    return UserPreferenceCrud()


DependUserPreferenceCrud = Depends(get_user_preference_crud)


@user_preference_self.post("/preference/get", summary="查询界面偏好", description="查询当前登录用户的界面偏好，无记录时返回默认值")
async def get_user_preference(
        query_in: Optional[UserPreferenceSelect] = Body(default=None, description="查询入参，可省略"),
        current_user: User = DependLoginUser,
        preference_crud: UserPreferenceCrud = DependUserPreferenceCrud,
):
    """
    查询当前登录用户的界面偏好。

    :param query_in: 查询入参，省略时按默认分组查询
    :param current_user: 当前登录用户
    :param preference_crud: 偏好 CRUD 服务
    :return: 统一响应，data 为补齐默认键后的偏好数据
    """
    try:
        data = await preference_crud.get_preference(
            user_id=current_user.id,
            query_in=query_in or UserPreferenceSelect(),
        )
        return SuccessResponse(message="查询成功", data=data, total=1)
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception:
        error_message: str = "暂时无法查询偏好设置，请稍后重试"
        LOGGER.error(f"{error_message}, 关键字段: [user_id={current_user.id}]\n异常回溯: {traceback.format_exc()}")
        return FailureResponse(message=error_message)


@user_preference_self.post("/preference/save", summary="保存界面偏好", description="字段级保存当前登录用户的界面偏好，未提交的键保持原值")
async def save_user_preference(
        save_in: UserPreferenceSave = Body(..., description="偏好内容"),
        current_user: User = DependLoginUser,
        preference_crud: UserPreferenceCrud = DependUserPreferenceCrud,
):
    """
    保存当前登录用户的界面偏好。

    :param save_in: 保存入参，preference_value 只需提交发生变化的键
    :param current_user: 当前登录用户
    :param preference_crud: 偏好 CRUD 服务
    :return: 统一响应，data 为合并后的完整偏好
    """
    try:
        data = await preference_crud.save_preference(
            user_id=current_user.id,
            save_in=save_in,
            created_user=get_current_username() or str(current_user.username).upper(),
        )
        return SuccessResponse(message="保存成功", data=data, total=1)
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except DataBaseStorageException as e:
        return DataBaseStorageResponse(message=str(e.message))
    except Exception:
        error_message: str = "暂时无法保存偏好设置，请稍后重试"
        LOGGER.error(
            f"{error_message}, 关键字段: [user_id={current_user.id}, preference_key={save_in.preference_key}]\n"
            f"异常回溯: {traceback.format_exc()}"
        )
        return FailureResponse(message=error_message)


@user_preference_self.post("/preference/reset", summary="重置界面偏好", description="删除当前登录用户的界面偏好，后续读取回落默认值")
async def reset_user_preference(
        reset_in: Optional[UserPreferenceReset] = Body(default=None, description="重置入参，可省略"),
        current_user: User = DependLoginUser,
        preference_crud: UserPreferenceCrud = DependUserPreferenceCrud,
):
    """
    重置当前登录用户的界面偏好。

    :param reset_in: 重置入参，省略时按默认分组重置
    :param current_user: 当前登录用户
    :param preference_crud: 偏好 CRUD 服务
    :return: 统一响应，data 为重置后的默认偏好
    """
    try:
        await preference_crud.reset_preference(
            user_id=current_user.id,
            query_in=reset_in or UserPreferenceSelect(),
        )
        data = await preference_crud.get_preference(
            user_id=current_user.id,
            query_in=reset_in or UserPreferenceSelect(),
        )
        return SuccessResponse(message="重置成功", data=data, total=1)
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except NotFoundException as e:
        return NotFoundResponse(message=str(e.message))
    except Exception:
        error_message: str = "暂时无法重置偏好设置，请稍后重试"
        LOGGER.error(f"{error_message}, 关键字段: [user_id={current_user.id}]\n异常回溯: {traceback.format_exc()}")
        return FailureResponse(message=error_message)
