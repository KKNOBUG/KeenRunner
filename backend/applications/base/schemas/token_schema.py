# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : token_schema.py
@DateTime: 2025/1/18 12:07
"""
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator


class CredentialsSchema(BaseModel):
    """登录凭证入参（密码以RSA密文传输，校验时解密为明文）。"""

    username: str = Field(..., min_length=1, max_length=32, description="用户账号[电子邮箱或手机号码]")
    password: str = Field(..., min_length=1, max_length=344, description="用户密码[RSA-2048加密密文]")

    @field_validator("username", mode="before")
    @classmethod
    def _validate_username(cls, value):
        """登录账号去空白。"""
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("参数[username]不允许为空")
        return value

    @field_validator("password", mode="after")
    @classmethod
    def _decrypt_password(cls, value: str) -> str:
        """把传输密文还原为登录明文，明文直传按参数错误拒绝。"""
        # 惰性导入：backend.services 包初始化会反向导入本模块，顶层导入会形成循环依赖
        from backend.services.transport_crypto import decrypt_login_password
        plain_password: str = decrypt_login_password(value)
        if not plain_password:
            raise ValueError("参数[password]不允许为空")
        if len(plain_password) > 32:
            raise ValueError("参数[password]长度不能超过32位")
        return plain_password


class TokenRenewSchema(BaseModel):
    """刷新令牌续签入参。"""

    refresh_token: str = Field(..., min_length=16, max_length=256, description="刷新令牌")


class JWTOut(BaseModel):
    """登录成功返回的令牌与用户信息。"""

    access_token: str = Field(..., description="访问令牌")
    refresh_token: str = Field(..., description="刷新令牌")
    user_id: int = Field(..., description="用户ID")
    username: str = Field(..., max_length=32, description="用户账号")
    alias: str = Field(..., max_length=64, description="用户姓名")
    email: Optional[str] = Field(default=None, max_length=64, description="用户邮箱(非必填)")
    phone: Optional[str] = Field(default=None, max_length=20, description="用户电话")
    motto: Optional[str] = Field(default=None, max_length=255, description="用户签名")
    avatar: Optional[str] = Field(default=None, max_length=255, description="用户头像")
    state: int = Field(..., description="状态(0:启用, 1:禁用)")
    is_superuser: bool = Field(..., description="是否为超级管理员")
    last_login: Optional[str] = Field(default=None, description="最后一次登录时间")
    exp: Optional[str] = Field(..., description="令牌过期时间")


class JWTPayload(BaseModel):
    """JWT 载荷字段。"""

    user_id: int = Field(..., description="用户ID")
    username: str = Field(..., max_length=32, description="用户账号")
    state: int = Field(..., description="用户状态")
    is_superuser: bool = Field(..., description="是否为超级管理员")
    token_version: int = Field(default=0, description="Token版本号")
    exp: datetime = Field(..., description="令牌过期时间")
