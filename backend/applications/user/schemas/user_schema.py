# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : user_schema.py
@DateTime: 2025/1/18 11:58
"""
import re
from typing import Optional, List

from pydantic import BaseModel, EmailStr, Field, field_validator

from backend.applications.base.services.scaffold import UpperStr


class UserBase(BaseModel):
    """用户公共字段。"""

    username: Optional[str] = Field(default=None, max_length=16, description="用户账号")
    alias: Optional[str] = Field(default=None, max_length=32, description="用户姓名")
    phone: Optional[str] = Field(default=None, max_length=20, description="用户电话")
    email: Optional[EmailStr] = Field(default=None, max_length=64, description="用户邮箱(非必填)")
    motto: Optional[str] = Field(default=None, max_length=255, description="用户签名")
    avatar: Optional[str] = Field(default=None, max_length=255, description="用户头像")
    address: Optional[str] = Field(default=None, max_length=255, description="用户住址")
    gender: Optional[int] = Field(default=None, le=2, description="用户性别: 0未知 1男 2女")
    user_type: Optional[int] = Field(default=None, le=9, description="用户类型：0xx 1xx 2xx")
    is_superuser: Optional[bool] = Field(default=None, description="是否为超级管理员")
    emergency_name: Optional[str] = Field(default=None, max_length=32, description="紧急联系人")
    emergency_phone: Optional[str] = Field(default=None, max_length=20, description="紧急联系电话")
    dept_id: Optional[int] = Field(default=None, description="所属部门ID")
    role_ids: Optional[List[int]] = Field(default=None, description="角色ID列表")

    @field_validator("email", mode="before")
    @classmethod
    def _normalize_email(cls, value):
        """邮箱非必填：空白输入统一按未填写处理，避免空串触发邮箱格式校验。"""
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value


class UserCreate(UserBase):
    """新增用户入参。"""

    username: str = Field(..., min_length=1, max_length=16, description="用户账号")
    password: str = Field(..., min_length=1, max_length=32, description="用户密码(明文，最长32位)")
    alias: str = Field(..., max_length=32, description="用户姓名")
    email: Optional[EmailStr] = Field(default=None, max_length=64, description="用户邮箱(非必填)")
    gender: int = Field(default=0, ge=0, le=2, description="用户性别: 0未知 1男 2女")
    avatar: str = Field(default="/static/avatar/default/20250101010101.png", max_length=255, description="用户头像")
    user_type: int = Field(default=0, ge=0, le=9, description="用户类型：0xx 1xx 2xx")
    is_superuser: bool = Field(default=False, description="是否为超级管理员")
    role_ids: Optional[List[int]] = Field(default_factory=list, description="角色ID列表")
    created_user: Optional[UpperStr] = Field(default=None, max_length=16, description="创建人员")

    @field_validator("username", mode="before")
    @classmethod
    def _validate_username(cls, value):
        """用户账号去空白。"""
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("参数[username]不允许为空")
        return value

    def create_dict(self):
        """
        转为落库字典：排除未设置字段，并移除role_ids（角色单独绑定）。

        :return: 可直接传入 UserCrud.create 的字段字典
        """
        data = self.model_dump(exclude_unset=True)
        data.pop("role_ids", None)
        return data


class UserUpdate(UserBase):
    """更新用户入参。"""

    user_id: int = Field(..., ge=1, description="用户ID")
    state: Optional[int] = Field(default=None, description="状态(0:启用, 1:禁用)")
    updated_user: Optional[UpperStr] = Field(None, max_length=16, description="更新人员")
    password: Optional[str] = Field(default=None, description="禁止通过本接口修改密码，传值将被拒绝")

    @field_validator("username", mode="before")
    @classmethod
    def _validate_username(cls, value):
        """用户账号去空白。"""
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("参数[username]不允许为空")
        return value


class UserSelfUpdate(BaseModel):
    """当前用户个人资料更新入参（仅开放姓名/邮箱/电话安全字段）。"""

    alias: str = Field(..., min_length=1, max_length=32, description="用户姓名")
    email: Optional[EmailStr] = Field(default=None, max_length=64, description="用户邮箱(非必填)")
    phone: Optional[str] = Field(default=None, max_length=20, description="用户电话")

    @field_validator("alias", mode="before")
    @classmethod
    def _validate_alias(cls, value):
        """用户姓名去空白，纯空白按未填写拒绝。"""
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("参数[alias]不允许为空")
        return value

    @field_validator("email", mode="before")
    @classmethod
    def _normalize_email(cls, value):
        """邮箱非必填：空白输入统一按未填写处理，避免空串触发邮箱格式校验。"""
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value

    @field_validator("phone", mode="before")
    @classmethod
    def _normalize_phone(cls, value):
        """电话非必填：空白输入统一按未填写处理，落库保持None而非空串。"""
        if isinstance(value, str):
            value = value.strip()
            return value or None
        return value


class UserBatchDelete(BaseModel):
    """批量删除用户入参。"""

    user_ids: Optional[List[int]] = Field(None, description="用户ID列表")


class UserSelect(UserBase):
    """分页查询用户入参。"""

    page: int = Field(default=1, ge=1, description="页码")
    page_size: int = Field(default=10, ge=10, le=99999, description="每页数量")
    order: List[str] = Field(default_factory=lambda: ["id"], description="排序字段")
    state: Optional[int] = Field(default=0, description="状态(0:启用, 1:禁用)")
    role_id: Optional[int] = Field(default=None, ge=1, description="所属角色ID")
    dept_include_children: bool = Field(default=False, description="是否包含所选部门的全部子孙部门")


class UpdatePassword(BaseModel):
    """用户修改密码入参。"""

    old_password: str = Field(..., min_length=8, max_length=32, description="旧密码(明文，8-32位且包含字母和数字)")
    new_password: str = Field(..., min_length=8, max_length=32, description="新密码(明文，8-32位且包含字母和数字)")

    @field_validator("new_password")
    @classmethod
    def _validate_new_password(cls, value: str) -> str:
        """新密码复杂度：8-32位且同时包含字母与数字。"""
        if not 8 <= len(value) <= 32:
            raise ValueError("新密码长度需为8-32位")
        if not re.search(r"[A-Za-z]", value) or not re.search(r"\d", value):
            raise ValueError("新密码必须同时包含字母和数字")
        return value


class PasswordEncrypt(BaseModel):
    """生成密码密文入参。"""

    password: str = Field(..., min_length=1, max_length=245, description="待加密密码明文(UTF-8最长245字节)")

    @field_validator("password", mode="after")
    @classmethod
    def _validate_password_bytes(cls, value: str) -> str:
        """明文按UTF-8编码后不得超过RSA PKCS1 v1.5单块上限245字节。"""
        if len(value.encode("utf-8")) > 245:
            raise ValueError("参数[password]使用UTF-8编码后不能超过245字节")
        return value
