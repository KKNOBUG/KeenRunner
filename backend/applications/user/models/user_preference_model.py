# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : user_preference_model.py
@DateTime: 2026/12/18
"""
from tortoise import fields

from backend.applications.base.services.scaffold import (
    MaintainMixin,
    ScaffoldModel,
    TimestampMixin,
)


class UserPreference(ScaffoldModel, MaintainMixin, TimestampMixin):
    """
    用户界面偏好模型。

    一人一组偏好，按 preference_key 分组（当前仅 appearance），偏好内容整体存 JSON：
    界面侧的键会持续演进，用 JSON + 版本号可只做加法扩展，避免每次新增开关都要改表。
    """

    user_id = fields.BigIntField(index=True, description="所属系统用户ID")
    preference_key = fields.CharField(max_length=64, default="appearance", description="偏好分组标识")
    preference_value = fields.JSONField(default=dict, description="偏好内容(界面配置快照)")
    preference_version = fields.IntField(default=1, ge=1, description="偏好结构版本号")

    class Meta:
        table = "krun_user_preference"
        table_description = "系统管理-用户界面偏好表"
        unique_together = (
            ("user_id", "preference_key"),
        )
        indexes = (
            ("user_id", "preference_key"),
        )
        ordering = ["-updated_time"]

    def __str__(self):
        return f"UserPreference(user_id={self.user_id}, preference_key={self.preference_key})"
