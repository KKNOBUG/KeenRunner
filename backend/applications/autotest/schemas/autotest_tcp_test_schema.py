# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_tcp_test_schema
@DateTime: 2026/11/19 10:00:00
"""
from typing import List, Literal, Optional

from pydantic import BaseModel, Field

from backend.enums import AutoTestTcpDatagramLength, AutoTestTcpEndSymbol, AutoTestTcpRadix


class AutoTestTcpTestServerConfig(BaseModel):
    """TCP测试服务器单端口配置。"""

    port: int = Field(ge=1, le=65535, description="监听端口")
    tcp_radix: Optional[AutoTestTcpRadix] = Field(default=None, description="TCP报文头进制数")
    tcp_radix_length: Optional[int] = Field(default=None, ge=2, le=10, description="TCP长度位宽度")
    tcp_datagram_length: Optional[AutoTestTcpDatagramLength] = Field(default=None, description="TCP报文总长度")
    tcp_request_end_symbol: Optional[AutoTestTcpEndSymbol] = Field(default=None, description="TCP请求报文结束符")
    tcp_response_end_symbol: Optional[str] = Field(default=None, max_length=64, description="TCP响应报文结束符")
    tcp_hex_string: Optional[bool] = Field(default=None, description="TCP HEX报文开关")
    tcp_encoding: Optional[str] = Field(default=None, max_length=32, description="TCP文本编码")
    behavior: Literal["echo", "silent", "close"] = Field(default="echo", description="成功读取请求后的响应行为")


DEFAULT_TCP_TEST_SERVER_CONFIGS: List[AutoTestTcpTestServerConfig] = [
    # 9091 帧诊断：10进制/8位长度位/不包含长度位 | 原样回显完整请求帧
    AutoTestTcpTestServerConfig(
        port=9091,
        tcp_radix=AutoTestTcpRadix.DECIMAL,
        tcp_radix_length=8,
        tcp_datagram_length=AutoTestTcpDatagramLength.EXCLUDE,
    ),
    # 9092 帧诊断：16进制/4位长度位/包含长度位 | 原样回显完整请求帧
    AutoTestTcpTestServerConfig(
        port=9092,
        tcp_radix=AutoTestTcpRadix.HEX,
        tcp_radix_length=4,
        tcp_datagram_length=AutoTestTcpDatagramLength.INCLUDE,
    ),
    # 9093 帧诊断：进制不使用/请求与响应结束符\r\n | 原样回显完整请求帧
    AutoTestTcpTestServerConfig(
        port=9093,
        tcp_radix=AutoTestTcpRadix.NONE,
        tcp_request_end_symbol=AutoTestTcpEndSymbol.CRLF,
        tcp_response_end_symbol="\\r\\n",
    ),
    # 9094 帧诊断：10进制/8位长度位/不包含长度位/HEX开启 | 原样回显完整请求帧
    AutoTestTcpTestServerConfig(
        port=9094,
        tcp_radix=AutoTestTcpRadix.DECIMAL,
        tcp_radix_length=8,
        tcp_datagram_length=AutoTestTcpDatagramLength.EXCLUDE,
        tcp_hex_string=True,
    ),
    # 9095 帧诊断：10进制/8位长度位/不包含长度位/GBK编码 | 原样回显完整请求帧
    AutoTestTcpTestServerConfig(
        port=9095,
        tcp_radix=AutoTestTcpRadix.DECIMAL,
        tcp_radix_length=8,
        tcp_datagram_length=AutoTestTcpDatagramLength.EXCLUDE,
        tcp_encoding="GBK",
    ),
    # 9096 帧诊断：RAW(进制不使用且无结束符) | 原样回显完整请求帧
    AutoTestTcpTestServerConfig(
        port=9096,
        tcp_radix=AutoTestTcpRadix.NONE,
    ),
    # 9097 帧诊断：10进制/8位长度位/不包含长度位+结束符\r\n共存 | 长度前缀优先并原样回显
    AutoTestTcpTestServerConfig(
        port=9097,
        tcp_radix=AutoTestTcpRadix.DECIMAL,
        tcp_radix_length=8,
        tcp_datagram_length=AutoTestTcpDatagramLength.EXCLUDE,
        tcp_request_end_symbol=AutoTestTcpEndSymbol.CRLF,
        tcp_response_end_symbol="\\r\\n",
    ),
    # 9098 行为模拟：10进制/8位长度位/不包含长度位 | silent完整读取后不回复
    AutoTestTcpTestServerConfig(
        port=9098,
        tcp_radix=AutoTestTcpRadix.DECIMAL,
        tcp_radix_length=8,
        tcp_datagram_length=AutoTestTcpDatagramLength.EXCLUDE,
        behavior="silent",
    ),
    # 9099 行为模拟：RAW(进制不使用且无结束符) | close完整读取后立即关闭
    AutoTestTcpTestServerConfig(
        port=9099,
        tcp_radix=AutoTestTcpRadix.NONE,
        behavior="close",
    ),
]
