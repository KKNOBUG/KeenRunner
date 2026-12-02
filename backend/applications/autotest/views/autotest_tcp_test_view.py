# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_tcp_test_view
@DateTime: 2026/7/21 10:00:00
"""
import traceback

from fastapi import APIRouter

from backend.applications.autotest.services.autotest_tcp_test_service import TcpTestServerService
from backend.configure import LOGGER
from backend.core.exceptions import ParameterException
from backend.core.responses import SuccessResponse, FailureResponse, ParameterResponse

autotest_tcp_test = APIRouter()


@autotest_tcp_test.post(path="/start", summary="启动TCP测试服务器", description="启动9093～9101内置TCP测试端口，覆盖七类帧回显及silent/close行为")
async def start_tcp_test_server():
    """
    启动全部内置TCP测试端口。

    :return: 统一HTTP响应，data含frame各端口状态快照列表
    """
    try:
        frame_statuses = await TcpTestServerService.start()
        return SuccessResponse(message="启动成功", data={"frame": frame_statuses})
    except ParameterException as e:
        return ParameterResponse(message=str(e.message))
    except Exception as e:
        LOGGER.error(f"启动TCP测试服务器失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法启动TCP测试服务器，请稍后重试")


@autotest_tcp_test.post(path="/stop", summary="停止TCP测试服务器", description="停止全部内置TCP测试端口")
async def stop_tcp_test_server():
    """
    停止全部内置TCP测试端口。

    :return: 统一HTTP响应，data含frame各端口状态快照列表
    """
    try:
        frame_statuses = await TcpTestServerService.stop()
        return SuccessResponse(message="停止成功", data={"frame": frame_statuses})
    except Exception as e:
        LOGGER.error(f"停止TCP测试服务器失败，异常描述: {e}\n{traceback.format_exc()}")
        return FailureResponse(message="暂时无法停止TCP测试服务器，请稍后重试")


@autotest_tcp_test.get(path="/status", summary="查询TCP测试服务器状态", description="查询内置TCP测试端口运行状态、连接计数与最近收发诊断快照")
async def get_tcp_test_server_status():
    """
    查询全部内置TCP测试端口状态。

    :return: 统一HTTP响应，data含frame各端口状态快照列表
    """
    return SuccessResponse(message="查询成功", data={"frame": TcpTestServerService.status()})
