# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : user_enum.py
@DateTime: 2026/12/14
"""
from typing import Optional

from backend.enums.base_enum_cls import IntegerEnum, StringEnum


class UserType(IntegerEnum):
    """用户类型。"""

    NORMAL = (0, "普通用户")
    THIRD_PARTY = (9, "白名单用户")

    @classmethod
    def is_whitelist_user(cls, user_type: Optional[int]) -> bool:
        """
        判断用户类型是否为白名单用户。

        :param user_type: 用户类型字段原始值
        :return: 白名单用户返回True，其余返回False
        """
        try:
            return int(user_type) == cls.THIRD_PARTY.value
        except (TypeError, ValueError):
            return False


class WhiteListTokenExpirePolicy(StringEnum):
    """白名单用户访问令牌有效期策略。"""

    TEN_MINUTES = "10分钟"
    ONE_HOUR = "1小时"
    ONE_DAY = "1天"
    ONE_WEEK = "1周"
    ONE_MONTH = "1个月"
    THREE_MONTHS = "3个月"
    SIX_MONTHS = "6个月"
    TWELVE_MONTHS = "12个月"
    PERMANENT = "永久有效"
