# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_case_folder_view.py
@DateTime: 2026/12/25 16:30:00
"""
import traceback

from fastapi import APIRouter, Body, Depends, Query

from backend.applications.autotest.schemas.autotest_case_folder_schema import (
    AutoTestCaseFolderCreate,
    AutoTestCaseFolderSearch,
    AutoTestCaseFolderUpdate,
)
from backend.applications.autotest.services.autotest_case_folder_crud import AutoTestCaseFolderCrud
from backend.configure import LOGGER
from backend.core.exceptions import (
    DataAlreadyExistsException,
    NoPermissionException,
    NotFoundException,
    ParameterException,
)
from backend.core.responses import (
    DataAlreadyExistsResponse,
    FailureResponse,
    NotFoundResponse,
    ParameterResponse,
    SuccessResponse,
)
from backend.services import DataScope, DependTagScope

autotest_case_folder = APIRouter()


@autotest_case_folder.post("/search", summary="查询用例目录树", description="按权限查询应用、直接子目录或搜索裁剪树")
async def search_case_folders(
    search_in: AutoTestCaseFolderSearch = Body(..., description="目录树查询条件"),
    folder_crud: AutoTestCaseFolderCrud = Depends(AutoTestCaseFolderCrud),
    scope: DataScope = DependTagScope,
):
    """
    查询应用根节点、直接子目录或搜索裁剪树。

    :param search_in: 查询条件
    :param folder_crud: 用例目录服务
    :param scope: 数据权限上下文
    :return: 统一分页响应
    """
    try:
        data, total = await folder_crud.search_nodes(scope, search_in)
        return SuccessResponse(message="查询成功", data=data, total=total)
    except NoPermissionException:
        raise
    except NotFoundException as error:
        return NotFoundResponse(message=str(error.message))
    except ParameterException as error:
        return ParameterResponse(message=str(error.message))
    except Exception:
        LOGGER.error(f"查询用例目录树失败\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法查询用例目录树，请稍后重试")


@autotest_case_folder.get("/get", summary="查询用例目录详情", description="查询目录及其祖先面包屑")
async def get_case_folder(
    folder_id: int = Query(..., ge=1, description="文件夹ID"),
    folder_crud: AutoTestCaseFolderCrud = Depends(AutoTestCaseFolderCrud),
    scope: DataScope = DependTagScope,
):
    """
    查询目录详情及面包屑。

    :param folder_id: 文件夹ID
    :param folder_crud: 用例目录服务
    :param scope: 数据权限上下文
    :return: 统一响应
    """
    try:
        data = await folder_crud.get_folder(scope, folder_id)
        return SuccessResponse(message="查询成功", data=data, total=1)
    except NoPermissionException:
        raise
    except NotFoundException as error:
        return NotFoundResponse(message=str(error.message))
    except Exception:
        LOGGER.error(f"查询用例目录详情失败\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法查询用例目录详情，请稍后重试")


@autotest_case_folder.post("/create", summary="新建用例目录", description="在应用写权限内新建目录")
async def create_case_folder(
    folder_in: AutoTestCaseFolderCreate = Body(..., description="目录信息"),
    folder_crud: AutoTestCaseFolderCrud = Depends(AutoTestCaseFolderCrud),
    scope: DataScope = DependTagScope,
):
    """
    新建目录并生成闭包关系。

    :param folder_in: 新建目录入参
    :param folder_crud: 用例目录服务
    :param scope: 数据权限上下文
    :return: 统一响应
    """
    try:
        folder = await folder_crud.create_folder(folder_in, scope)
        return SuccessResponse(message="新增成功", data={"folder_id": folder.id}, total=1)
    except NoPermissionException:
        raise
    except NotFoundException as error:
        return NotFoundResponse(message=str(error.message))
    except ParameterException as error:
        return ParameterResponse(message=str(error.message))
    except DataAlreadyExistsException as error:
        return DataAlreadyExistsResponse(message=str(error.message))
    except Exception:
        LOGGER.error(f"新建用例目录失败\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法新建用例目录，请稍后重试")


@autotest_case_folder.post("/update", summary="更新用例目录", description="在应用写权限内重命名目录或调整排序")
async def update_case_folder(
    folder_in: AutoTestCaseFolderUpdate = Body(..., description="目录信息"),
    folder_crud: AutoTestCaseFolderCrud = Depends(AutoTestCaseFolderCrud),
    scope: DataScope = DependTagScope,
):
    """
    重命名目录或调整排序。

    :param folder_in: 更新目录入参
    :param folder_crud: 用例目录服务
    :param scope: 数据权限上下文
    :return: 统一响应
    """
    try:
        folder = await folder_crud.update_folder(folder_in, scope)
        return SuccessResponse(message="更新成功", data={"folder_id": folder.id}, total=1)
    except NoPermissionException:
        raise
    except NotFoundException as error:
        return NotFoundResponse(message=str(error.message))
    except ParameterException as error:
        return ParameterResponse(message=str(error.message))
    except DataAlreadyExistsException as error:
        return DataAlreadyExistsResponse(message=str(error.message))
    except Exception:
        LOGGER.error(f"更新用例目录失败\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法更新用例目录，请稍后重试")


@autotest_case_folder.delete("/delete", summary="删除用例目录", description="仅允许删除无子目录且无任何状态用例的空目录")
async def delete_case_folder(
    folder_id: int = Query(..., ge=1, description="文件夹ID"),
    folder_crud: AutoTestCaseFolderCrud = Depends(AutoTestCaseFolderCrud),
    scope: DataScope = DependTagScope,
):
    """
    删除空目录及其闭包关系。

    :param folder_id: 文件夹ID
    :param folder_crud: 用例目录服务
    :param scope: 数据权限上下文
    :return: 统一响应
    """
    try:
        await folder_crud.delete_folder(scope, folder_id)
        return SuccessResponse(message="删除成功", data={"folder_id": folder_id}, total=1)
    except NoPermissionException:
        raise
    except NotFoundException as error:
        return NotFoundResponse(message=str(error.message))
    except ParameterException as error:
        return ParameterResponse(message=str(error.message))
    except Exception:
        LOGGER.error(f"删除用例目录失败\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法删除用例目录，请稍后重试")
