# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : auth_session_service.py
@DateTime: 2026/12/26
"""
import secrets
import time
from datetime import datetime, timedelta, timezone
from typing import Optional, Tuple

import orjson
import redis.asyncio as aioredis

from backend.applications.base.schemas.token_schema import JWTPayload
from backend.applications.user.models.user_model import User
from backend.configure import GLOBAL_CONFIG, LOGGER, PROJECT_CONFIG
from backend.core.exceptions import NoAuthenticateException, NoPermissionException
from backend.services.password import create_access_token

# ==================== Redis Key 约定：统一 KRUN 前缀 ====================
REDIS_KEY_PREFIX: str = "KRUN:AUTH"
# 活跃刷新令牌：值为会话JSON，TTL为滑动有效期
REFRESH_ACTIVE_KEY: str = REDIS_KEY_PREFIX + ":REFRESH:{token}"
# 已旋转令牌墓碑：值为最近一次续签响应JSON，用于并发重放宽限与重用攻击检测
REFRESH_ROTATED_KEY: str = REDIS_KEY_PREFIX + ":REFRESH_ROTATED:{token}"
# 用户刷新令牌索引集合：登出/重用攻击时按用户整体吊销
REFRESH_SESSIONS_KEY: str = REDIS_KEY_PREFIX + ":REFRESH_SESSIONS:{user_id}"
LOGIN_FAIL_KEY: str = REDIS_KEY_PREFIX + ":LOGIN_FAIL:{username}"
LOGIN_LOCK_KEY: str = REDIS_KEY_PREFIX + ":LOGIN_LOCK:{username}"

# 旋转宽限窗口：多标签页并发续签时，旧令牌在窗口内重放返回同一响应，避免误判为重用攻击
ROTATE_REPLAY_SECONDS: int = 30
REFRESH_TOKEN_BYTES: int = 48

_redis_client: Optional[aioredis.Redis] = None


def _get_redis() -> aioredis.Redis:
    """获取平台认证会话Redis客户端（懒加载单例，decode_responses开启）。"""
    global _redis_client
    if _redis_client is None:
        _redis_client = aioredis.from_url(PROJECT_CONFIG.REDIS_URL, decode_responses=True)
    return _redis_client


def _refresh_sliding_ttl() -> int:
    """刷新令牌滑动有效期秒数。"""
    return int(PROJECT_CONFIG.AUTH_REFRESH_TOKEN_EXPIRE_DAYS * 86400)


def _absolute_session_ttl() -> int:
    """刷新会话绝对上限秒数。"""
    return int(PROJECT_CONFIG.AUTH_REFRESH_TOKEN_ABSOLUTE_EXPIRE_DAYS * 86400)


class AuthSessionService:
    """刷新令牌会话管理：签发、旋转续签、重用检测与按用户吊销。"""

    @staticmethod
    def _issue_access_token(user: User) -> Tuple[str, datetime]:
        """
        按当前用户状态签发访问令牌。

        :param user: 用户实例，token_version取库内当前值
        :return: (访问令牌, UTC过期时间)
        """
        expire_time = datetime.now(timezone.utc) + timedelta(minutes=PROJECT_CONFIG.AUTH_JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
        access_token = create_access_token(
            data=JWTPayload(
                user_id=user.id,
                username=user.username,
                state=user.state,
                is_superuser=user.is_superuser,
                token_version=user.token_version,
                exp=expire_time,
            )
        )
        return access_token, expire_time

    @classmethod
    async def issue(cls, user: User) -> str:
        """
        登录成功后签发刷新令牌并登记用户会话索引。

        :param user: 已通过认证的用户实例
        :return: 刷新令牌明文
        """
        token = secrets.token_urlsafe(REFRESH_TOKEN_BYTES)
        session = {
            "user_id": int(user.id),
            "token_version": int(user.token_version),
            "absolute_exp": time.time() + _absolute_session_ttl(),
        }
        redis = _get_redis()
        await redis.setex(REFRESH_ACTIVE_KEY.format(token=token), _refresh_sliding_ttl(), orjson.dumps(session))
        # 索引集合同步设置绝对上限TTL：长期不续签的账号不残留无期限集合
        sessions_key = REFRESH_SESSIONS_KEY.format(user_id=int(user.id))
        await redis.sadd(sessions_key, token)
        await redis.expire(sessions_key, _absolute_session_ttl())
        return token

    @classmethod
    async def renew(cls, refresh_token: str) -> dict:
        """
        旋转刷新令牌并签发新令牌对；旧令牌立即作废，重放旧令牌按宽限或重用攻击处理。

        :param refresh_token: 当前持有的刷新令牌
        :return: {access_token, refresh_token, exp}，exp为本地时间字符串
        :raises NoAuthenticateException: 会话失效、版本吊销、绝对超时或检测到令牌重用
        """
        redis = _get_redis()
        # GETDEL原子取出并作废旧令牌（依赖Redis>=6.2），并发续签只有一个请求能取得会话
        raw = await redis.getdel(REFRESH_ACTIVE_KEY.format(token=refresh_token))
        if raw is None:
            return await cls._handle_inactive_token(refresh_token)
        session = orjson.loads(raw)
        user_id = int(session["user_id"])
        if time.time() >= float(session["absolute_exp"]):
            await cls.revoke_user(user_id)
            raise NoAuthenticateException(message="登录已过期，请重新登录")
        user: Optional[User] = await User.filter(id=user_id, state__not=1).first()
        # 版本号不一致说明已登出/改密/删号，刷新令牌必须随之失效
        if not user or int(session["token_version"]) != int(user.token_version):
            await cls.revoke_user(user_id)
            raise NoAuthenticateException(message="登录状态已失效，请重新登录")

        access_token, expire_time = cls._issue_access_token(user)
        new_refresh_token = secrets.token_urlsafe(REFRESH_TOKEN_BYTES)
        response = {
            "access_token": access_token,
            "refresh_token": new_refresh_token,
            "exp": expire_time.astimezone().strftime(GLOBAL_CONFIG.DATETIME_FORMAT2),
        }
        absolute_remaining = max(int(float(session["absolute_exp"]) - time.time()), 1)
        sliding_ttl = min(_refresh_sliding_ttl(), absolute_remaining)
        await redis.setex(
            REFRESH_ACTIVE_KEY.format(token=new_refresh_token),
            sliding_ttl,
            orjson.dumps(session),
        )
        # 墓碑保留至会话绝对上限：窗口内重放返回同一响应，窗口外重放判定为重用攻击
        tombstone = {
            "user_id": user_id,
            "rotated_at": time.time(),
            "response": response,
        }
        await redis.setex(
            REFRESH_ROTATED_KEY.format(token=refresh_token),
            absolute_remaining,
            orjson.dumps(tombstone),
        )
        sessions_key = REFRESH_SESSIONS_KEY.format(user_id=user_id)
        await redis.srem(sessions_key, refresh_token)
        await redis.sadd(sessions_key, new_refresh_token)
        await redis.expire(sessions_key, absolute_remaining)
        return response

    @classmethod
    async def _handle_inactive_token(cls, refresh_token: str) -> dict:
        """
        处理未命中活跃会话的续签请求：宽限重放幂等返回，窗口外重放按重用攻击吊销。

        :param refresh_token: 未命中活跃会话的刷新令牌
        :return: 宽限窗口内的最近一次续签响应
        :raises NoAuthenticateException: 令牌无效或检测到重用攻击
        """
        redis = _get_redis()
        raw = await redis.get(REFRESH_ROTATED_KEY.format(token=refresh_token))
        if raw is not None:
            tombstone = orjson.loads(raw)
            if time.time() - float(tombstone["rotated_at"]) <= ROTATE_REPLAY_SECONDS:
                return tombstone["response"]
            user_id = int(tombstone["user_id"])
            LOGGER.warning(f"检测到刷新令牌重用, 已吊销该用户全部会话, 关键字段: [user_id={user_id}]")
            await cls.revoke_user(user_id)
            raise NoAuthenticateException(message="登录状态已失效，请重新登录")
        raise NoAuthenticateException(message="登录已过期，请重新登录")

    @classmethod
    async def revoke_user(cls, user_id: int) -> None:
        """
        吊销用户全部刷新令牌；访问令牌由token_version机制独立吊销。

        :param user_id: 用户ID
        :return: None
        """
        redis = _get_redis()
        sessions_key = REFRESH_SESSIONS_KEY.format(user_id=user_id)
        tokens = await redis.smembers(sessions_key)
        if tokens:
            await redis.delete(*[REFRESH_ACTIVE_KEY.format(token=token) for token in tokens])
        await redis.delete(sessions_key)


def _login_identity(username: str) -> str:
    """归一登录账号：MySQL账号匹配不区分大小写，锁定计数必须共享同一key，防止大小写变体绕过锁定。"""
    return username.strip().lower()


class LoginAttemptGuard:
    """登录失败锁定：连续失败超过阈值后锁定账号一段时间，登录成功清零。"""

    @classmethod
    async def assert_login_allowed(cls, username: str) -> None:
        """
        校验账号是否处于锁定期。

        :param username: 登录账号
        :return: None
        :raises NoPermissionException: 账号处于锁定期
        """
        locked = await _get_redis().get(LOGIN_LOCK_KEY.format(username=_login_identity(username)))
        if locked is not None:
            raise NoPermissionException(
                message=f"登录失败次数过多，账号已锁定，请{PROJECT_CONFIG.AUTH_LOGIN_LOCK_MINUTES}分钟后重试"
            )

    @classmethod
    async def record_login_failure(cls, username: str) -> None:
        """
        累计一次登录失败，超过阈值时写入锁定标记。

        :param username: 登录账号
        :return: None
        """
        redis = _get_redis()
        lock_ttl = PROJECT_CONFIG.AUTH_LOGIN_LOCK_MINUTES * 60
        fail_key = LOGIN_FAIL_KEY.format(username=_login_identity(username))
        failures = await redis.incr(fail_key)
        if failures == 1:
            await redis.expire(fail_key, lock_ttl)
        if failures > PROJECT_CONFIG.AUTH_LOGIN_FAIL_MAX_ATTEMPTS:
            await redis.setex(LOGIN_LOCK_KEY.format(username=_login_identity(username)), lock_ttl, "1")
            await redis.delete(fail_key)
            LOGGER.warning(f"登录失败次数超限, 账号已锁定, 关键字段: [username={_login_identity(username)}]")

    @classmethod
    async def reset_login_failures(cls, username: str) -> None:
        """
        登录成功后清零失败计数与锁定标记。

        :param username: 登录账号
        :return: None
        """
        identity = _login_identity(username)
        await _get_redis().delete(
            LOGIN_FAIL_KEY.format(username=identity),
            LOGIN_LOCK_KEY.format(username=identity),
        )
