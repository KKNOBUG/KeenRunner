# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : accept_user_schema.py
@DateTime: 2026/12/14
"""
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

from backend.applications.user.schemas.user_schema import UserCreate
from backend.enums import ThirdPartyTokenExpirePolicy
from backend.services import DEFAULT_RESET_PASSWORD


class AcceptUserCreate(UserCreate):
    """新增第三方系统账号入参。"""

    password: str = Field(default=DEFAULT_RESET_PASSWORD, min_length=1, max_length=32, description="用户密码(明文，最长32位)")
    user_type: int = Field(default=9, ge=0, le=9, description="用户类型")
    description: Optional[str] = Field(default=None, max_length=255, description="用途说明")
    expire_policy: ThirdPartyTokenExpirePolicy = Field(default=ThirdPartyTokenExpirePolicy.PERMANENT, description="访问令牌有效期策略")

    @field_validator("description", mode="before")
    @classmethod
    def _normalize_description(cls, value):
        """用途说明去空白，空白按未填写处理。"""
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value

    @field_validator("is_superuser")
    @classmethod
    def _reject_superuser(cls, value: bool) -> bool:
        """第三方系统账号不允许成为超级管理员。"""
        if value:
            raise ValueError("第三方系统账号不允许设置为超级管理员")
        return value


class AcceptUserUpdate(BaseModel):
    """更新第三方系统账号入参，仅开放非敏感字段。"""

    accept_user_id: int = Field(..., ge=1, description="第三方系统账号ID")
    alias: Optional[str] = Field(default=None, max_length=32, description="第三方系统名称")
    description: Optional[str] = Field(default=None, max_length=255, description="用途说明")
    role_ids: Optional[List[int]] = Field(default=None, description="角色ID列表")
    dept_id: Optional[int] = Field(default=None, ge=1, description="所属部门ID(可选)")
    expire_policy: Optional[ThirdPartyTokenExpirePolicy] = Field(default=None, description="访问令牌有效期策略")
    state: Optional[int] = Field(default=None, ge=0, le=1, description="状态(0:启用, 1:禁用)")

    @field_validator("alias", mode="before")
    @classmethod
    def _normalize_alias(cls, value):
        """名称去空白；显式传空时拒绝。"""
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("参数[alias]不允许为空")
            return value
        return value

    @field_validator("description", mode="before")
    @classmethod
    def _normalize_description(cls, value):
        """用途说明去空白，空白按未填写处理。"""
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value


class AcceptUserSelect(BaseModel):
    """第三方系统账号分页查询入参。"""

    page: int = Field(default=1, ge=1, description="页码")
    page_size: int = Field(default=10, ge=10, le=99999, description="每页数量")
    order: List[str] = Field(default_factory=lambda: ["id"], description="排序字段")
    username: Optional[str] = Field(default=None, max_length=16, description="第三方系统账号")
    alias: Optional[str] = Field(default=None, max_length=32, description="第三方系统名称")
    state: Optional[int] = Field(default=0, ge=0, le=1, description="状态(0:启用, 1:禁用)")
    expire_policy: Optional[ThirdPartyTokenExpirePolicy] = Field(default=None, description="访问令牌有效期策略")


class AcceptUserTokenReset(BaseModel):
    """重置第三方系统访问令牌入参。"""

    accept_user_id: int = Field(..., ge=1, description="第三方系统账号ID")
    expire_policy: Optional[ThirdPartyTokenExpirePolicy] = Field(default=None, description="访问令牌有效期策略")


class AcceptUserTokenRevoke(BaseModel):
    """一键注销第三方系统访问令牌入参。"""

    accept_user_id: int = Field(..., ge=1, description="第三方系统账号ID")


class AcceptUserBatchDelete(BaseModel):
    """批量删除第三方系统账号入参。"""

    accept_user_ids: Optional[List[int]] = Field(default=None, description="第三方系统账号ID列表")


class AcceptUserTokenOut(BaseModel):
    """第三方系统访问令牌签发结果。"""

    accept_user_id: int = Field(..., description="第三方系统账号ID")
    user_id: int = Field(..., description="关联系统用户ID")
    username: str = Field(..., description="第三方系统账号")
    alias: str = Field(..., description="第三方系统名称")
    state: int = Field(..., description="状态(0:启用, 1:禁用)")
    access_token: str = Field(..., description="访问令牌")
    expire_policy: str = Field(..., description="访问令牌有效期策略")
    expire_time: Optional[str] = Field(default=None, description="令牌过期时间(空表示永久有效)")
