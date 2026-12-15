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
    THIRD_PARTY = (9, "第三方系统账号")

    @classmethod
    def is_third_party(cls, user_type: Optional[int]) -> bool:
        """
        判断用户类型是否为第三方系统账号。

        :param user_type: 用户类型字段原始值
        :return: 第三方系统账号返回True，其余返回False
        """
        try:
            return int(user_type) == cls.THIRD_PARTY.value
        except (TypeError, ValueError):
            return False


class ThirdPartyTokenExpirePolicy(StringEnum):
    """第三方系统访问令牌有效期策略。"""

    THREE_MONTHS = ("three_months", "3个月")
    SIX_MONTHS = ("six_months", "6个月")
    TWELVE_MONTHS = ("twelve_months", "12个月")
    PERMANENT = ("permanent", "永久有效")
