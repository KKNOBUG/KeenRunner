# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_tcp_test_service
@DateTime: 2026/11/19 10:00:00
"""
import asyncio
import datetime
import traceback
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

from backend.applications.autotest.schemas.autotest_tcp_test_schema import (
    AutoTestTcpTestServerConfig,
    DEFAULT_TCP_TEST_SERVER_CONFIGS,
)
from backend.applications.autotest.services.autotest_runtime.protocol_tcp import (
    TCP_MAX_RESPONSE_BYTES,
    TcpFrameConfig,
    resolve_tcp_frame_config,
    tcp_enum_value,
)
from backend.common import TcpFrameMode
from backend.configure import LOGGER, PROJECT_CONFIG
from backend.core.exceptions import ParameterException


@dataclass(frozen=True)
class TcpMockRequest:
    """TCP Mock读取到的一帧请求。"""

    raw_frame: bytes  # 实际收到的完整请求帧，成功时原样回写
    body: bytes  # 去掉长度前缀或结束符后的请求正文，仅用于诊断


class TcpMockRequestError(ValueError):
    """TCP Mock请求帧解析或完整性校验失败。"""


class TcpTestServer:
    """按单端口帧配置读取请求并执行回显、沉默或关闭行为。"""

    _READ_TIMEOUT = 10.0  # 长度前缀及结束符帧的单次读取超时
    _RAW_IDLE_TIMEOUT = 1.0  # RAW无显式边界时用于判定请求结束的静默窗口
    _SILENT_HOLD_TIMEOUT = 60.0  # silent行为等待客户端主动断开的最长时长

    def __init__(self) -> None:
        self._server: Optional[asyncio.Server] = None  # 当前监听套接字
        self._host: str = ""  # 监听地址
        self._port: int = 0  # 监听端口
        self._behavior: str = "echo"  # 当前端口的响应行为
        self._frame_config: Any = None  # 由端口配置推导出的帧配置
        self._frame_desc: Dict[str, Any] = {}  # 状态接口展示的帧配置快照
        self._exchange_count: int = 0  # 当前实例累计连接次数
        self._last_report: Dict[str, Any] = {}  # 最近一次连接的处理快照

    @property
    def is_running(self) -> bool:
        """以监听套接字是否存在作为运行状态。"""
        return self._server is not None

    async def start(self, config: AutoTestTcpTestServerConfig, host: str) -> Dict[str, Any]:
        """
        按端口配置启动TCP测试服务器。

        :param config: 单端口帧与行为配置
        :param host: 监听地址
        :return: 启动后的状态快照
        :raises ParameterException: 编码非法或结束符模式缺少请求结束符
        """
        frame_config: TcpFrameConfig = resolve_tcp_frame_config(config)
        if frame_config.frame_mode == TcpFrameMode.TERMINATOR and not frame_config.request_end_symbol:
            raise ParameterException(message=f"端口[{config.port}]结束符模式必须配置请求结束符")

        await self.stop()
        self._host = host
        self._port = config.port
        self._behavior = config.behavior
        self._frame_config = frame_config
        self._exchange_count = 0
        self._last_report = {}
        self._frame_desc = {
            "frame_mode": frame_config.frame_mode.value,
            "tcp_radix": tcp_enum_value(config.tcp_radix) or "不使用",
            "tcp_radix_length": frame_config.radix_length,
            "tcp_datagram_length": tcp_enum_value(config.tcp_datagram_length) or "不包含长度位",
            "tcp_request_end_symbol": tcp_enum_value(config.tcp_request_end_symbol) or "无",
            "tcp_response_end_symbol": (config.tcp_response_end_symbol or "").strip() or "无",
            "tcp_hex_string": frame_config.hex_string,
            "tcp_encoding": frame_config.encoding,
            "behavior": self._behavior,
        }
        self._server = await asyncio.start_server(
            self._handle_client,
            host,
            self._port,
            limit=max(TCP_MAX_RESPONSE_BYTES, 65536),
        )
        LOGGER.info(f"TCP测试服务器启动: {host}:{self._port}, 帧配置: {self._frame_desc}")
        return self.status()

    async def stop(self) -> None:
        """停止监听新连接，重复调用保持幂等。"""
        if self._server is not None:
            self._server.close()
            await self._server.wait_closed()
            self._server = None
            LOGGER.info(f"TCP测试服务器已停止: {self._host}:{self._port}")

    def status(self) -> Dict[str, Any]:
        """
        返回单端口运行状态与最近处理快照。

        :return: 状态字典
        """
        return {
            "is_running": self.is_running,
            "host": self._host,
            "port": self._port,
            "frame_config": self._frame_desc,
            "exchange_count": self._exchange_count,
            "last_report": self._last_report,
        }

    @staticmethod
    async def _close_writer(writer: asyncio.StreamWriter) -> None:
        """
        关闭连接并忽略对端先行断开产生的清理异常。

        :param writer: 连接写端
        :return: None
        """
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass

    @staticmethod
    async def _read_exactly(
            reader: asyncio.StreamReader,
            size: int,
            timeout: float,
            phase: str,
    ) -> bytes:
        """
        在指定超时内读取恰好数量的字节。

        :param reader: 连接读端
        :param size: 期待读取的字节数
        :param timeout: 单次读取超时秒数
        :param phase: 读取阶段名称
        :return: 完整读取到的字节
        :raises TcpMockRequestError: 读取超时或对端提前关闭
        """
        chunks: List[bytes] = []
        received = 0
        while received < size:
            try:
                chunk = await asyncio.wait_for(reader.read(size - received), timeout=timeout)
            except asyncio.TimeoutError as e:
                raise TcpMockRequestError(
                    f"读取{phase}超时({timeout}s): 期待{size}字节, 实收{received}字节"
                ) from e
            if not chunk:
                raise TcpMockRequestError(
                    f"读取{phase}失败: 对端提前关闭连接, 期待{size}字节, 实收{received}字节"
                )
            chunks.append(chunk)
            received += len(chunk)
        return b"".join(chunks)

    async def _read_request(self, reader: asyncio.StreamReader, report: Dict[str, Any]) -> TcpMockRequest:
        """
        按当前端口帧模式读取一帧请求。

        :param reader: 连接读端
        :param report: 当前连接的诊断快照
        :return: 完整请求帧与正文
        """
        frame_mode = self._frame_config.frame_mode
        if frame_mode == TcpFrameMode.LENGTH_PREFIX:
            return await self._read_length_prefix(reader, report)
        if frame_mode == TcpFrameMode.TERMINATOR:
            return await self._read_terminator(reader, report)
        return await self._read_raw(reader, report)

    async def _read_length_prefix(self, reader: asyncio.StreamReader, report: Dict[str, Any]) -> TcpMockRequest:
        """
        读取并校验长度前缀帧。

        :param reader: 连接读端
        :param report: 当前连接的诊断快照
        :return: 完整请求帧与正文
        :raises TcpMockRequestError: 前缀非法、长度口径非法或正文不完整
        """
        cfg = self._frame_config
        prefix = await self._read_exactly(reader, cfg.radix_length, self._READ_TIMEOUT, "长度前缀")
        prefix_text = prefix.decode("ascii", errors="replace")
        report["prefix_text"] = prefix_text
        try:
            declared = int(prefix_text, cfg.radix)
        except ValueError as e:
            raise TcpMockRequestError(
                f"长度前缀[{prefix_text}]不是合法的{cfg.radix_length}位{cfg.radix}进制数字, "
                f"请检查帧模式、进制和长度位宽度"
            ) from e

        report["declared_length"] = declared
        body_length = declared - cfg.radix_length if cfg.include_length_prefix else declared
        if body_length < 0:
            if cfg.include_length_prefix:
                raise TcpMockRequestError(
                    f"长度前缀声明总长度[{declared}]小于长度位宽度[{cfg.radix_length}], "
                    f"请检查是否包含长度位的配置"
                )
            raise TcpMockRequestError(f"长度前缀声明正文长度[{declared}]不能为负数")
        if body_length > TCP_MAX_RESPONSE_BYTES:
            raise TcpMockRequestError(
                f"长度前缀声明正文{body_length}字节, 超出最大限制({TCP_MAX_RESPONSE_BYTES} bytes)"
            )

        report["expect_body_length"] = body_length
        body = await self._read_exactly(reader, body_length, self._READ_TIMEOUT, "请求正文")
        return TcpMockRequest(raw_frame=prefix + body, body=body)

    async def _read_terminator(self, reader: asyncio.StreamReader, report: Dict[str, Any]) -> TcpMockRequest:
        """
        读取至请求结束符并保留原始结束符字节。

        :param reader: 连接读端
        :param report: 当前连接的诊断快照
        :return: 完整请求帧与正文
        :raises TcpMockRequestError: 读取超时、对端关闭或报文超限
        """
        symbol = self._frame_config.request_end_symbol
        buffer = bytearray()
        while True:
            try:
                chunk = await asyncio.wait_for(reader.read(65536), timeout=self._READ_TIMEOUT)
            except asyncio.TimeoutError as e:
                raise TcpMockRequestError(
                    f"读取请求结束符超时({self._READ_TIMEOUT}s): 已收{len(buffer)}字节, "
                    f"仍未匹配到结束符{symbol!r}"
                ) from e
            if not chunk:
                raise TcpMockRequestError(
                    f"对端提前关闭连接: 已收{len(buffer)}字节, 仍未匹配到请求结束符{symbol!r}"
                )
            buffer.extend(chunk)
            scan_from = max(0, len(buffer) - len(chunk) - len(symbol) + 1)
            index = buffer.find(symbol, scan_from)
            if index >= 0:
                frame_end = index + len(symbol)
                report["terminator_found"] = True
                return TcpMockRequest(
                    raw_frame=bytes(buffer[:frame_end]),
                    body=bytes(buffer[:index]),
                )
            if len(buffer) > TCP_MAX_RESPONSE_BYTES:
                raise TcpMockRequestError(
                    f"请求数据超过最大限制({TCP_MAX_RESPONSE_BYTES} bytes)仍未匹配到结束符{symbol!r}"
                )

    async def _read_raw(self, reader: asyncio.StreamReader, report: Dict[str, Any]) -> TcpMockRequest:
        """
        读取RAW请求至对端关闭或静默窗口结束。

        :param reader: 连接读端
        :param report: 当前连接的诊断快照
        :return: 完整请求帧与正文
        :raises TcpMockRequestError: 请求正文超过最大限制
        """
        chunks: List[bytes] = []
        total = 0
        while True:
            try:
                chunk = await asyncio.wait_for(reader.read(65536), timeout=self._RAW_IDLE_TIMEOUT)
            except asyncio.TimeoutError:
                report["request_end_reason"] = f"静默{self._RAW_IDLE_TIMEOUT}s"
                break
            if not chunk:
                report["request_end_reason"] = "对端关闭连接"
                break
            total += len(chunk)
            if total > TCP_MAX_RESPONSE_BYTES:
                raise TcpMockRequestError(f"RAW请求正文超出最大限制({TCP_MAX_RESPONSE_BYTES} bytes)")
            chunks.append(chunk)
        body = b"".join(chunks)
        return TcpMockRequest(raw_frame=body, body=body)

    def _build_error_frame(self, message: str) -> bytes:
        """
        按当前端口帧配置封装纯文本错误响应。

        :param message: 面向用户的错误描述
        :return: 完整错误响应帧
        """
        cfg = self._frame_config
        payload = message.encode(cfg.encoding, errors="replace")
        if cfg.frame_mode == TcpFrameMode.LENGTH_PREFIX:
            value = len(payload) + cfg.radix_length if cfg.include_length_prefix else len(payload)
            prefix_text = format(value, "d" if cfg.radix == 10 else "x").zfill(cfg.radix_length)
            if len(prefix_text) > cfg.radix_length:
                raise ValueError(f"错误响应长度[{value}]超出长度位宽度[{cfg.radix_length}]")
            return prefix_text.encode("ascii") + payload
        if cfg.frame_mode == TcpFrameMode.TERMINATOR:
            return payload + (cfg.response_end_symbol or cfg.request_end_symbol)
        return payload

    async def _write_error(self, writer: asyncio.StreamWriter, message: str, report: Dict[str, Any]) -> None:
        """
        尽最大努力返回错误帧，发送结果不影响原始解析结论。

        :param writer: 连接写端
        :param message: 面向用户的错误描述
        :param report: 当前连接的诊断快照
        :return: None
        """
        try:
            frame = self._build_error_frame(message)
            writer.write(frame)
            await writer.drain()
            report["error_response_bytes"] = len(frame)
        except Exception as e:
            report["errors"].append(f"错误响应发送失败: {e}")
            LOGGER.warning(f"TCP测试服务器错误响应发送失败(端口{self._port}): {e}")

    async def _handle_client(self, reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        """
        处理一次短连接请求并记录完整诊断快照。

        :param reader: 连接读端
        :param writer: 连接写端
        :return: None
        """
        self._exchange_count += 1
        cfg = self._frame_config
        report: Dict[str, Any] = {
            "exchange_no": self._exchange_count,
            "peer": str(writer.get_extra_info("peername")),
            "time": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "frame_mode": cfg.frame_mode.value,
            "radix": cfg.radix,
            "radix_length": cfg.radix_length,
            "include_length_prefix": cfg.include_length_prefix,
            "hex_string": cfg.hex_string,
            "encoding": cfg.encoding,
            "behavior": self._behavior,
            "success": False,
            "errors": [],
        }
        self._last_report = report
        LOGGER.info(f"TCP测试服务器收到连接: 端口={self._port}, 对端={report['peer']}, 第{self._exchange_count}次")
        try:
            request = await self._read_request(reader, report)
            report["request_bytes"] = len(request.body)
            report["request_hex"] = request.body.hex().upper()
            report["request_text"] = request.body.decode(cfg.encoding, errors="replace")[:4096]
            if self._behavior == "silent":
                report["action"] = "完整读取请求后保持连接不回复"
                try:
                    await asyncio.wait_for(reader.read(), timeout=self._SILENT_HOLD_TIMEOUT)
                    report["hold_result"] = "客户端已断开"
                except asyncio.TimeoutError:
                    report["hold_result"] = f"保持{self._SILENT_HOLD_TIMEOUT}s后由服务器关闭"
                except ConnectionError:
                    report["hold_result"] = "客户端连接已重置"
            elif self._behavior == "close":
                report["action"] = "完整读取请求后立即关闭且不回复"
            else:
                report["action"] = "原样回显完整请求帧"
                writer.write(request.raw_frame)
                await writer.drain()
                report["response_bytes"] = len(request.body)
            report["success"] = True
        except TcpMockRequestError as e:
            message = f"TCP Mock请求解析失败(端口{self._port}): {e}"
            report["errors"].append(message)
            LOGGER.warning(message)
            await self._write_error(writer, message, report)
        except ConnectionError as e:
            report["errors"].append(f"TCP连接异常: {e}")
            LOGGER.warning(f"TCP测试服务器连接异常(端口{self._port}): {e}")
        except Exception as e:
            report["errors"].append(f"处理异常: {type(e).__name__}: {e}")
            LOGGER.error(f"TCP测试服务器处理异常(端口{self._port}): {e}\n{traceback.format_exc()}")
        finally:
            await self._close_writer(writer)


class TcpTestServerManager:
    """按端口管理TCP测试服务器实例及其启停状态。"""

    def __init__(self) -> None:
        self._servers: Dict[int, TcpTestServer] = {}  # 端口与服务器实例的映射

    async def start(self, host: str, configs: List[AutoTestTcpTestServerConfig]) -> List[Dict[str, Any]]:
        """
        启动目标端口集合并回停未列入配置的存量端口。

        :param host: 统一监听地址
        :param configs: 目标端口配置
        :return: 各端口启动后的状态快照
        """
        target_ports = {config.port for config in configs}
        for port in list(self._servers):
            if port not in target_ports:
                await self._servers.pop(port).stop()

        statuses: List[Dict[str, Any]] = []
        started: List[TcpTestServer] = []
        try:
            for config in configs:
                server = self._servers.get(config.port)
                if server is None:
                    server = TcpTestServer()
                    self._servers[config.port] = server
                started.append(server)
                statuses.append(await server.start(config, host))
        except Exception:
            for server in started:
                await server.stop()
            raise
        return statuses

    async def stop(self) -> List[Dict[str, Any]]:
        """
        停止全部端口并保留状态查询所需实例。

        :return: 停止后的状态快照列表
        """
        for server in self._servers.values():
            await server.stop()
        return self.status()

    def status(self) -> List[Dict[str, Any]]:
        """
        返回全部已创建端口的状态。

        :return: 状态快照列表
        """
        return [server.status() for server in self._servers.values()]


_tcp_test_server_manager = TcpTestServerManager()


class TcpTestServerService:
    """为TCP测试服务器管理视图提供启停与状态查询入口。"""

    @staticmethod
    async def start() -> List[Dict[str, Any]]:
        """
        按内置配置启动全部TCP测试端口。

        :return: 各端口状态快照列表
        """
        return await _tcp_test_server_manager.start(PROJECT_CONFIG.SERVER_HOST, DEFAULT_TCP_TEST_SERVER_CONFIGS)

    @staticmethod
    async def stop() -> List[Dict[str, Any]]:
        """
        停止全部TCP测试端口。

        :return: 各端口状态快照列表
        """
        return await _tcp_test_server_manager.stop()

    @staticmethod
    def status() -> List[Dict[str, Any]]:
        """
        查询全部TCP测试端口状态。

        :return: 各端口状态快照列表
        """
        return _tcp_test_server_manager.status()
