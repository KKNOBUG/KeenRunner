# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : password.py
@DateTime: 2025/1/18 12:10
"""
import jwt
from passlib import pwd
from passlib.context import CryptContext

from backend.applications.base.schemas.token_schema import JWTPayload
from backend.configure import PROJECT_CONFIG

pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")

# 普通用户与第三方系统账号统一的初始密码
DEFAULT_RESET_PASSWORD: str = "KFuser01@!"


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def generate_password() -> str:
    return pwd.genword()


def create_access_token(*, data: JWTPayload) -> str:
    """签发访问令牌；仅序列化实际声明，避免空字段进入 JWT 载荷。"""
    payload: dict = data.model_dump(exclude_none=True)
    encoded_jwt = jwt.encode(
        payload,
        PROJECT_CONFIG.AUTH_SECRET_KEY,
        algorithm=PROJECT_CONFIG.AUTH_JWT_ALGORITHM
    )
    return encoded_jwt

