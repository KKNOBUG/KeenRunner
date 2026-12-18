# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : user_preference_crud.py
@DateTime: 2026/12/18
"""
import traceback
from typing import Any, Dict, Optional

from tortoise.exceptions import IntegrityError
from tortoise.transactions import in_transaction

from backend.applications.base.services.scaffold import ScaffoldCrud
from backend.applications.user.models.user_preference_model import UserPreference
from backend.applications.user.schemas.user_preference_schema import (
    APPEARANCE_DEFAULTS,
    UserPreferenceSave,
    UserPreferenceSelect,
)
from backend.configure import GLOBAL_CONFIG, LOGGER
from backend.core.exceptions import DataBaseStorageException, ParameterException


class UserPreferenceCrud(ScaffoldCrud[UserPreference, UserPreferenceSave, UserPreferenceSave]):
    """用户界面偏好数据访问层。"""

    def __init__(self):
        super().__init__(model=UserPreference)

    @staticmethod
    def build_effective_value(stored: Optional[Dict[str, Any]]) -> Dict[str, Any]:
        """
        以默认值为底、库内已存值为覆盖，得到一份完整偏好。

        :param stored: 库内已存偏好字典，可为空
        :return: 补齐默认键后的偏好字典
        """
        effective: Dict[str, Any] = dict(APPEARANCE_DEFAULTS)
        if isinstance(stored, dict):
            for key in APPEARANCE_DEFAULTS:
                if key in stored:
                    effective[key] = stored[key]
        return effective

    async def get_preference(
            self,
            user_id: int,
            query_in: Optional[UserPreferenceSelect] = None,
    ) -> Dict[str, Any]:
        """
        查询指定用户的界面偏好，无记录时返回默认值。

        :param user_id: 用户ID
        :param query_in: 查询入参，为空时按默认分组查询
        :return: 含需要、版本号与更新时间的偏好数据
        """
        if not user_id:
            raise ParameterException(message="查询偏好设置失败, 参数[user_id]不允许为空")
        preference_key: str = query_in.preference_key if query_in else "appearance"
        instance: Optional[UserPreference] = await UserPreference.get_or_none(
            user_id=user_id,
            preference_key=preference_key,
        )
        if instance is None:
            return {
                "preference_key": preference_key,
                "preference_value": self.build_effective_value(None),
                "preference_version": 1,
                "is_default": True,
                "updated_time": None,
            }
        return {
            "preference_key": instance.preference_key,
            "preference_value": self.build_effective_value(instance.preference_value),
            "preference_version": instance.preference_version,
            "is_default": False,
            "updated_time": instance.updated_time.strftime(GLOBAL_CONFIG.DATETIME_FORMAT2),
        }

    async def save_preference(
            self,
            user_id: int,
            save_in: UserPreferenceSave,
            created_user: Optional[str] = None,
    ) -> Dict[str, Any]:
        """
        保存用户界面偏好：与库内已存值做字段级合并，未提交的键保持原值。

        :param user_id: 用户ID
        :param save_in: 保存入参
        :param created_user: 当前登录账号，用于回填创建人
        :return: 合并后的完整偏好
        :raises DataBaseStorageException: 唯一键或存储异常
        """
        if not user_id:
            raise ParameterException(message="保存偏好设置失败, 参数[user_id]不允许为空")
        preference_key: str = save_in.preference_key
        try:
            async with in_transaction() as connection:
                instance: Optional[UserPreference] = await UserPreference.get_or_none(
                    user_id=user_id,
                    preference_key=preference_key,
                    using_db=connection,
                )
                stored: Dict[str, Any] = instance.preference_value if instance else None
                merged: Dict[str, Any] = self.build_effective_value(stored)
                merged.update(save_in.preference_value)
                version: int = save_in.preference_version or (instance.preference_version if instance else 1)
                if instance is None:
                    instance = await UserPreference.create(
                        user_id=user_id,
                        preference_key=preference_key,
                        preference_value=merged,
                        preference_version=version,
                        created_user=created_user,
                        updated_user=created_user,
                        using_db=connection,
                    )
                else:
                    instance.preference_value = merged
                    instance.preference_version = version
                    instance.updated_user = created_user
                    await instance.save(using_db=connection, update_fields=["preference_value", "preference_version", "updated_user", "updated_time"])
        except IntegrityError:
            error_message: str = "保存偏好设置失败, 并发写入冲突, 请重试"
            LOGGER.error(f"{error_message}, 关键字段: [user_id={user_id}, preference_key={preference_key}]\n异常回溯: {traceback.format_exc()}")
            raise DataBaseStorageException(message=error_message)
        return await self.get_preference(user_id=user_id, query_in=UserPreferenceSelect(preference_key=preference_key))

    async def reset_preference(
            self,
            user_id: int,
            query_in: Optional[UserPreferenceSelect] = None,
    ) -> int:
        """
        重置界面偏好：物理删除该用户该分组的记录，后续读取回落默认值。

        偏好属于个人界面配置，没有审计与追溯价值，故不复用软删除语义。

        :param user_id: 用户ID
        :param query_in: 查询入参，为空时按默认分组重置
        :return: 删除的记录数
        """
        if not user_id:
            raise ParameterException(message="重置偏好设置失败, 参数[user_id]不允许为空")
        preference_key: str = query_in.preference_key if query_in else "appearance"
        deleted: int = await UserPreference.filter(
            user_id=user_id,
            preference_key=preference_key,
        ).delete()
        return deleted
