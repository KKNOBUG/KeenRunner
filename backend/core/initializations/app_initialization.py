# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : app_initialization.py
@DateTime: 2025/1/17 21:55
"""
import os
import shutil
import sys
import traceback
from typing import Dict, Any

import tortoise.exceptions
from aerich import Command
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError, ResponseValidationError
from fastapi.openapi.docs import get_swagger_ui_html
from starlette.exceptions import HTTPException
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.gzip import GZipMiddleware
from starlette.requests import Request
from starlette.responses import HTMLResponse
from starlette.staticfiles import StaticFiles
from tortoise.contrib.fastapi import register_tortoise
from tortoise.exceptions import DoesNotExist

from backend.configure import PROJECT_CONFIG, LOGGER
from backend.core.exceptions import BaseExceptions, NoPermissionException
from backend.core.exceptions.http_exceptions import (
    request_validation_exception_handler,
    response_validation_exception_handler,
    http_exception_handler,
    no_permission_exception_handler,
    base_exceptions_handler,
    null_point_exception_handler,
    app_exception_handler,
)
from backend.core.middlewares.app_middleware import logging_middleware
from backend.core.middlewares.auth_middleware import auth_middleware
from backend.core.middlewares.request_context_middleware import request_context_middleware
from backend.enums import ResourceTag


def _migration_app_dir() -> str:
    return os.path.join(PROJECT_CONFIG.MIGRATION_DIR, "models")


def _has_migration_files() -> bool:
    app_dir = _migration_app_dir()
    if not os.path.isdir(app_dir):
        return False
    return any(
        name.endswith(".py") and name != "__init__.py"
        for name in os.listdir(app_dir)
    )


def _clean_empty_migration_app_dir() -> None:
    """清理无迁移文件的models目录。"""
    app_dir = _migration_app_dir()
    if not os.path.isdir(app_dir) or _has_migration_files():
        return
    LOGGER.warning(f"检测到空的迁移目录(无 .py 迁移文件), 清理后重新 init-db: {app_dir}")
    shutil.rmtree(app_dir)


async def register_database(app: FastAPI) -> None:
    config: Dict[str, Any] = {
        "connections": PROJECT_CONFIG.DATABASE_CONNECTIONS,
        "apps": {
            "models": {
                "models": PROJECT_CONFIG.APPLICATIONS_MODELS,
                "default_connection": "default"
            }
        },
        "use_tz": False,
        "timezone": "Asia/Shanghai",
    }
    register_tortoise(
        app=app,
        config=config,
        generate_schemas=False,
        add_exception_handlers=PROJECT_CONFIG.SERVER_DEBUG,
    )

    # 确保迁移目录存在
    if not os.path.exists(PROJECT_CONFIG.MIGRATION_DIR):
        os.makedirs(PROJECT_CONFIG.MIGRATION_DIR)

    # 初始化Aerich命令
    command = Command(
        app='models',
        tortoise_config=config,
        location=PROJECT_CONFIG.MIGRATION_DIR,
    )

    # 初始化数据库和迁移，当safe=True时，若aerich/业务表已存在则跳过建表；safe=False可能重建表导致丢数据。
    _clean_empty_migration_app_dir()
    try:
        await command.init_db(safe=True)
    except FileExistsError:
        # 已有迁移文件时属正常情况；若仍无迁移文件，说明目录被非预期内容占用
        if not _has_migration_files():
            LOGGER.error(f"Aerich init_db 命令执行失败: 迁移目录非空且无迁移文件: {_migration_app_dir()}")
            raise

    await command.init()
    if not PROJECT_CONFIG.aerich_should_run_on_startup:
        LOGGER.warning(
            "跳过 Aerich 数据迁移指令: \n"
            f"操作系统: {PROJECT_CONFIG.SERVER_SYSTEM}, \n"
            f"调试开关: {PROJECT_CONFIG.SERVER_DEBUG}, \n"
            f"迁移开关: {PROJECT_CONFIG.DATABASE_AUTO_MIGRATION}, \n"
            f"生产环境(Linux操作系统)始终执行迁移指令, 不提供关闭选项; "
            f"开发环境(Windows操作系统)仅当显示打开[DATABASE_AUTO_MIGRATION]时执行迁移指令。"
        )
        return

    # 生成迁移文件；no_input=True：无人值守场景遇同类型删列+增列默认按 rename 处理，避免 aerich click.prompt 等待 stdin 卡死启动
    try:
        await command.migrate(name="auto_migrate", no_input=True)
    except AttributeError as e:
        LOGGER.error(f"无法从数据库中检索模型历史记录, 请检查[migration]与[aerich]表记录是否一致: {e}\n错误回溯: {traceback.format_exc()}")
        if PROJECT_CONFIG.aerich_should_run_on_startup:
            shutil.rmtree(PROJECT_CONFIG.MIGRATION_DIR)
            await command.init_db(safe=True)
        else:
            raise RuntimeError("数据库迁移元数据与本地[migration]不一致, 无法进行迁移, 请手工修复或从备份恢复后再启动应用") from e
    except Exception as e:
        err_msg = str(e)
        # 空库/未执行init-db命令：应真正初始化建表，不能fake upgrade迁移
        if "init-db" in err_msg or "init_db" in err_msg:
            LOGGER.warning(f"迁移元数据缺失, 执行 init-db 初始化: {e}")
            _clean_empty_migration_app_dir()
            try:
                await command.init_db(safe=True)
            except FileExistsError:
                if not _has_migration_files():
                    raise
            await command.upgrade(run_in_transaction=True)
            return
        LOGGER.warning(f"数据库迁移警告, 数据库已有本次迁移字段: {e}")
        await command.upgrade(run_in_transaction=True, fake=True)
        return

    # 应用迁移
    await command.upgrade(run_in_transaction=True)


# 注册异常处理器
def register_exceptions(app: FastAPI) -> None:
    # 当 FastAPI 在解析和验证请求数据时发现问题，会触发 RequestValidationError 异常
    app.add_exception_handler(
        exc_class_or_status_code=RequestValidationError,
        handler=request_validation_exception_handler
    )
    # 当 FastAPI 在解析和验证响应数据时发现问题，会触发 ResponseValidationError 异常
    app.add_exception_handler(
        exc_class_or_status_code=ResponseValidationError,
        handler=response_validation_exception_handler
    )
    # 当发生 HTTP 相关的异常时，如 403 禁止访问、404 未找到等，会触发 HTTPException 异常
    app.add_exception_handler(
        exc_class_or_status_code=HTTPException,
        handler=http_exception_handler
    )
    # 业务层数据越权(如删除他人数据)统一映射为403，须先于通用Exception兜底注册
    app.add_exception_handler(
        exc_class_or_status_code=NoPermissionException,
        handler=no_permission_exception_handler
    )
    # 其余项目自定义业务异常统一按告警记录并还原业务提示，避免被通用兜底改写为未知错误
    app.add_exception_handler(
        exc_class_or_status_code=BaseExceptions,
        handler=base_exceptions_handler
    )
    # 当使用 Tortoise ORM 进行数据库查询时，如果查询结果为空，会触发 DoesNotExist 异常
    app.add_exception_handler(
        exc_class_or_status_code=DoesNotExist,
        handler=null_point_exception_handler
    )
    # 当发生未被其他特定异常处理器处理的异常时，会触发此函数
    app.add_exception_handler(IOError, app_exception_handler)
    app.add_exception_handler(OSError, app_exception_handler)
    app.add_exception_handler(KeyError, app_exception_handler)
    app.add_exception_handler(ValueError, app_exception_handler)
    app.add_exception_handler(IndexError, app_exception_handler)
    app.add_exception_handler(TypeError, app_exception_handler)
    app.add_exception_handler(MemoryError, app_exception_handler)
    app.add_exception_handler(ImportError, app_exception_handler)
    app.add_exception_handler(TimeoutError, app_exception_handler)
    app.add_exception_handler(RuntimeError, app_exception_handler)
    app.add_exception_handler(AttributeError, app_exception_handler)
    app.add_exception_handler(FileExistsError, app_exception_handler)
    app.add_exception_handler(FileNotFoundError, app_exception_handler)
    app.add_exception_handler(NotADirectoryError, app_exception_handler)
    app.add_exception_handler(tortoise.exceptions.BaseORMException, app_exception_handler)
    app.add_exception_handler(
        exc_class_or_status_code=Exception,
        handler=app_exception_handler
    )


def register_middlewares(app: FastAPI):
    # 注册 CORS 中间件，CORS（跨域资源共享）中间件用于处理跨域请求，允许不同域名的客户端访问服务器资源
    app.add_middleware(
        CORSMiddleware,
        allow_origins=PROJECT_CONFIG.CORS_ORIGINS,
        allow_credentials=PROJECT_CONFIG.CORS_ALLOW_CREDENTIALS,
        allow_methods=PROJECT_CONFIG.CORS_ALLOW_METHODS,
        allow_headers=PROJECT_CONFIG.CORS_ALLOW_HEADERS,
        expose_headers=PROJECT_CONFIG.CORS_EXPOSE_METHODS,
        max_age=PROJECT_CONFIG.CORS_MAX_AGE,
    )
    # 注册 HTTP 请求中间件
    app.middleware('http')(auth_middleware)
    # 先做认证拦截，再做审计日志记录
    app.middleware('http')(logging_middleware)
    # 后做日志追溯链
    app.middleware('http')(request_context_middleware)
    # GZip压缩置于最外层：大JSON响应(执行明细/报告等)传输量压缩8~15倍，浏览器经Content-Encoding自动解压
    app.add_middleware(GZipMiddleware, minimum_size=1024)


async def enhancer_swagger_docs_html(request: Request) -> HTMLResponse:
    """docs 文档页: 复用FastAPI默认模板, 在</body>前注入增强脚本。"""
    response = get_swagger_ui_html(
        openapi_url=PROJECT_CONFIG.APP_OPENAPI_URL,
        title=f"{PROJECT_CONFIG.APP_TITLE} - Swagger UI",
    )
    html = response.body.decode("utf-8")
    enhancer_tag = (
        f'<script src="{PROJECT_CONFIG.APP_OPENAPI_ENHANCER_URL}'
        f'?v={PROJECT_CONFIG.APP_VERSION}"></script>'
    )
    if "</body>" not in html:
        return response
    return HTMLResponse(html.replace("</body>", f"{enhancer_tag}</body>", 1))


def register_routers(app: FastAPI) -> None:
    # 挂载静态文件
    app.mount("/static", StaticFiles(directory=PROJECT_CONFIG.STATIC_DIR), name="static")
    app.openapi_version = PROJECT_CONFIG.APP_OPENAPI_VERSION
    swagger_modules = sys.modules["fastapi.openapi.docs"].get_swagger_ui_html.__kwdefaults__
    swagger_modules["swagger_js_url"] = f"{PROJECT_CONFIG.APP_OPENAPI_JS_URL}?v={PROJECT_CONFIG.APP_VERSION}"
    swagger_modules["swagger_css_url"] = f"{PROJECT_CONFIG.APP_OPENAPI_CSS_URL}?v={PROJECT_CONFIG.APP_VERSION}"
    swagger_modules["swagger_favicon_url"] = PROJECT_CONFIG.APP_OPENAPI_FAVICON_URL
    redoc_modules = sys.modules["fastapi.openapi.docs"].get_redoc_html.__kwdefaults__
    redoc_modules["redoc_js_url"] = PROJECT_CONFIG.APP_OPENAPI_JS_URL_REDOC
    redoc_modules["redoc_favicon_url"] = PROJECT_CONFIG.APP_OPENAPI_FAVICON_URL_REDOC
    app.add_route(PROJECT_CONFIG.APP_DOCS_URL, enhancer_swagger_docs_html, name="enhancer_swagger_docs_html")

    # 导入路由蓝图
    from backend.applications.base.views import router_secure, menu_secure, role_secure, audit_secure, file_secure
    from backend.applications.base.views.security_view import security_public
    from backend.applications.department.views.department_view import dept
    from backend.applications.user.views.user_view import user_public, user_self, user_secure
    from backend.applications.user.views.user_preference_view import user_preference_self
    from backend.applications.user.views.accept_user_view import accept_user_secure
    from backend.applications.toolbox.views import toolbox
    from backend.applications.autotest.views import autotest, autotest_public
    from backend.applications.performance.views import performance
    from backend.services import DependAuth, DependLoginUser, DependPermission, DependSuperUser

    # 挂在路由蓝图
    app.include_router(router=router_secure, prefix="/base", tags=[ResourceTag.ROUTER.desc], dependencies=[DependPermission])
    app.include_router(router=menu_secure, prefix="/base", tags=[ResourceTag.MENU.desc], dependencies=[DependPermission])
    app.include_router(router=role_secure, prefix="/base", tags=[ResourceTag.ROLE.desc], dependencies=[DependPermission])
    app.include_router(router=audit_secure, prefix="/base", tags=[ResourceTag.AUDIT.desc], dependencies=[DependPermission])
    app.include_router(router=file_secure, prefix="/base", tags=[ResourceTag.FILE.desc], dependencies=[DependPermission])
    app.include_router(router=security_public, prefix="/base/security", tags=[ResourceTag.SECURITY.desc])
    app.include_router(router=user_public, prefix="/user", tags=["系统管理:用户"])
    app.include_router(router=user_self, prefix="/user", tags=["系统管理:用户"], dependencies=[DependAuth, DependLoginUser])
    app.include_router(router=user_preference_self, prefix="/user", tags=["系统管理:用户"], dependencies=[DependAuth, DependLoginUser])
    app.include_router(router=user_secure, prefix="/user", tags=["系统管理:用户"], dependencies=[DependPermission])
    app.include_router(router=accept_user_secure, prefix="/user", tags=["系统管理:用户"], dependencies=[DependPermission, DependSuperUser])
    app.include_router(router=dept, prefix="/dept", tags=[ResourceTag.DEPT.desc], dependencies=[DependPermission])
    app.include_router(router=toolbox, prefix="/toolbox", tags=[ResourceTag.TOOLBOX.desc], dependencies=[DependPermission])
    app.include_router(router=autotest, prefix="/autotest", dependencies=[DependPermission])
    app.include_router(router=autotest_public, prefix="/autotest")
    app.include_router(router=performance, prefix="/perf", dependencies=[DependPermission])
