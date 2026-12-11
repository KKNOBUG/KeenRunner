# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : backend_main.py
@DateTime: 2025/1/12 19:41
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from tortoise import Tortoise
from tortoise.exceptions import DBConnectionError

from backend.core.initializations import (
    init_database_table,
    register_database,
    register_exceptions,
    register_middlewares,
    register_routers,
)
from backend.core.initializations.permission_contract import bind_route_contracts, validate_route_contracts
from backend.core.responses import SuccessResponse

try:
    from backend.configure import LOGGER, PROJECT_CONFIG
    from backend.configure.logging_config import loguru_logging

    # 应用日志按天复用初始化：gunicorn 各 worker 独立 import 本模块，均落到当天同一执行日志文件
    loguru_logging()
except ImportError as e:
    from backend.core.exceptions import NotImplementedException

    raise NotImplementedException(message="导入依赖配置失败,请检查 configure.project_config.py 文件") from e


@asynccontextmanager
async def lifespan(app: FastAPI):
    bind_route_contracts(app)
    validate_route_contracts(app)
    try:
        await register_database(app)
    except DBConnectionError as e:
        raise RuntimeError(f"数据库连接失败, 请检查主机地址是否可达: {e}") from e
    await init_database_table(app)

    yield

    # 关停时释放业务DB/Redis连接池，避免进程退出后连接残留；单池失败不阻断关停
    from backend.common.cache.redis_connection_pool import get_app_redis_pool
    from backend.common.database.database_connection_pool import get_app_database_pool

    try:
        await get_app_database_pool().close()
    except Exception as e:
        LOGGER.warning(f"关停时释放数据库连接池失败: {e}")
    try:
        await get_app_redis_pool().close()
    except Exception as e:
        LOGGER.warning(f"关停时释放Redis连接失败: {e}")

    await Tortoise.close_connections()


app = FastAPI(
    docs_url=None,
    title=PROJECT_CONFIG.APP_TITLE,
    description=PROJECT_CONFIG.APP_DESCRIPTION,
    version=PROJECT_CONFIG.APP_VERSION,
    redoc_url=PROJECT_CONFIG.APP_REDOC_URL,
    openapi_url=PROJECT_CONFIG.APP_OPENAPI_URL,
    debug=PROJECT_CONFIG.SERVER_DEBUG,
    lifespan=lifespan,
)

register_exceptions(app)
register_middlewares(app)
register_routers(app)


@app.get("/")
async def root():
    return SuccessResponse(message="FastAPI Started Successfully!")


if __name__ == '__main__':
    import uvicorn

    uvicorn.run(
        app=PROJECT_CONFIG.SERVER_APP,
        host=PROJECT_CONFIG.SERVER_HOST,
        port=PROJECT_CONFIG.SERVER_PORT,
        log_config=None,
        log_level=None,
    )

    # 记录依赖：pip list --format=freeze > requirements.txt
    # Redis停止：终端执行 sudo lsof -i:6379 | grep -v PID | awk '{print $2}' | xargs sudo kill -9
    # Redis停止：终端执行 sudo lsof -i:6379 | grep -v PID | awk '{print $2}' | xargs sudo kill -9 2>/dev/null
    # Redis启动：终端执行 /usr/local/bin/redis-server
    # redis配置文件：/usr/local/etc/redis-6.2.9/redis.conf
    # redis持久文件：/usr/local/etc/redis-6.2.9/dump
    # echo "alias redis-server='/usr/local/bin/redis-server /usr/local/etc/redis-6.2.9/redis.conf'" >> ~/.zshrc
    # source ~/.zshrc
    # redis-server

    # MacOS: gunicorn -c backend/gunicorn.conf.py backend.backend_main:app
    # MacOS: OBJC_DISABLE_INITIALIZE_FORK_SAFETY=YES backend/.venv/bin/gunicorn -c backend/gunicorn.conf.py backend.backend_main:app

    # git archive --format=zip --output=/Users/yangkai/Downloads/ForkRunner.zip origin/master