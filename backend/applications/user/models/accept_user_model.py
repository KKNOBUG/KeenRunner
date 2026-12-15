# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : accept_user_model.py
@DateTime: 2026/12/14
"""
from tortoise import fields

from backend.applications.base.services.scaffold import (
    MaintainMixin,
    ScaffoldModel,
    TimestampMixin,
)
from backend.enums import WhiteListTokenExpirePolicy


class AcceptUser(ScaffoldModel, MaintainMixin, TimestampMixin):
    """白名单用户账号元数据模型。"""

    user_id = fields.BigIntField(unique=True, index=True, description="关联系统用户ID")
    token = fields.TextField(null=True, description="当前访问令牌")
    expire_policy = fields.CharEnumField(
        WhiteListTokenExpirePolicy,
        default=WhiteListTokenExpirePolicy.TWELVE_MONTHS,
        max_length=16,
        description="令牌有效期策略",
    )
    expire_time = fields.DatetimeField(null=True, index=True, description="令牌过期时间")
    description = fields.CharField(max_length=255, null=True, description="令牌用途说明")

    class Meta:
        table = "krun_accept_user"

    def __str__(self):
        return f"AcceptUser(user_id={self.user_id}, expire_policy={self.expire_policy})"
