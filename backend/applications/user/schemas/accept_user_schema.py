# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : accept_user_schema.py
@DateTime: 2026/12/14
"""
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

from backend.applications.user.schemas.user_schema import UserCreate
from backend.enums import WhiteListTokenExpirePolicy
from backend.services import DEFAULT_RESET_PASSWORD


class AcceptUserCreate(UserCreate):
    """新增白名单用户入参。"""

    password: str = Field(default=DEFAULT_RESET_PASSWORD, min_length=1, max_length=32, description="用户密码(明文，最长32位)")
    user_type: int = Field(default=9, ge=0, le=9, description="用户类型(白名单用户为9)")
    description: Optional[str] = Field(default=None, max_length=255, description="用途说明")
    expire_policy: WhiteListTokenExpirePolicy = Field(default=WhiteListTokenExpirePolicy.PERMANENT, description="令牌有效期策略")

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
        """白名单用户不允许成为超级管理员。"""
        if value:
            raise ValueError("白名单用户不允许设置为超级管理员")
        return value


class RequireUserIdentity(BaseModel):
    """按用户表主键或账号定位白名单用户。"""

    user_id: Optional[int] = Field(default=None, ge=1, description="系统用户ID")
    username: Optional[str] = Field(default=None, max_length=16, description="白名单用户账号")

    @model_validator(mode="after")
    def _validate_identity(self):
        """用户ID与账号至少提供一个。"""
        if self.user_id is None and not (self.username or "").strip():
            raise ValueError("参数[user_id, username]至少提供一个")
        return self


class AcceptUserUpdate(RequireUserIdentity):
    """更新白名单用户入参，仅开放非敏感字段。"""

    alias: Optional[str] = Field(default=None, max_length=32, description="白名单用户名称")
    description: Optional[str] = Field(default=None, max_length=255, description="用途说明")
    role_ids: Optional[List[int]] = Field(default=None, description="角色ID列表")
    dept_id: Optional[int] = Field(default=None, ge=1, description="所属部门ID(可选)")
    state: Optional[int] = Field(default=None, ge=0, le=1, description="状态(0:启用, 1:禁用)")

    @model_validator(mode="before")
    @classmethod
    def _reject_token_fields(cls, data):
        """更新接口不支持修改令牌有效期，避免字段被静默忽略。"""
        if isinstance(data, dict) and ({"expire_policy", "expire_time"} & data.keys()):
            raise ValueError("更新接口不支持修改令牌有效期，请使用续签接口")
        return data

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
    """白名单用户分页查询入参。"""

    page: int = Field(default=1, ge=1, description="页码")
    page_size: int = Field(default=10, ge=10, le=99999, description="每页数量")
    order: List[str] = Field(default_factory=lambda: ["id"], description="排序字段")

    username: Optional[str] = Field(default=None, max_length=16, description="白名单用户账号")
    alias: Optional[str] = Field(default=None, max_length=32, description="白名单用户名称")
    state: Optional[int] = Field(default=0, ge=0, le=1, description="状态(0:启用, 1:禁用)")
    expire_policy: Optional[WhiteListTokenExpirePolicy] = Field(default=None, description="令牌有效期策略")


class AcceptUserTokenRenew(RequireUserIdentity):
    """续签白名单用户访问令牌有效期入参。"""

    expire_policy: Optional[WhiteListTokenExpirePolicy] = Field(default=None, description="令牌有效期策略")


class AcceptUserTokenRevoke(RequireUserIdentity):
    """一键注销白名单用户访问令牌入参。"""


class AcceptUserBatchDelete(BaseModel):
    """批量删除白名单用户入参。"""

    user_ids: Optional[List[int]] = Field(default=None, description="系统用户ID列表")
    usernames: Optional[List[str]] = Field(default=None, description="白名单用户账号列表")

    @model_validator(mode="after")
    def _validate_identity(self):
        """用户ID列表与账号列表至少提供一个。"""
        if not (self.user_ids or []) and not [name for name in (self.usernames or []) if str(name).strip()]:
            raise ValueError("参数[user_ids, usernames]至少提供一个")
        return self


class AcceptUserTokenOut(BaseModel):
    """白名单用户访问令牌签发结果。"""

    user_id: int = Field(..., description="关联系统用户ID")
    username: str = Field(..., description="白名单用户账号")
    alias: str = Field(..., description="白名单用户名称")
    state: int = Field(..., description="状态(0:启用, 1:禁用)")
    access_token: str = Field(..., description="访问令牌")
    expire_policy: str = Field(..., description="令牌有效期策略")
    expire_time: Optional[str] = Field(default=None, description="令牌过期时间(空表示永久有效)")
