# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_file_transfer_service.py
@DateTime: 2026/12/29
"""
import asyncio
import os
import posixpath
import re
import traceback
import uuid
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime
from typing import Any, AsyncIterator, Dict, List, Optional, Tuple

import aiofiles
import aiofiles.os
import asyncssh
from fastapi import UploadFile

from backend.configure import LOGGER, PROJECT_CONFIG
from backend.core.exceptions import ParameterException
from backend.services.transport_crypto import decrypt_password

FILE_TRANSFER_MAX_SIZE: int = 20 * 1024 * 1024
FILE_TRANSFER_CHUNK_SIZE: int = 1024 * 1024
FILE_TRANSFER_CONNECT_TIMEOUT: float = 15.0
FILE_TRANSFER_UPLOAD_ROOT: str = os.path.join(PROJECT_CONFIG.OUTPUT_UPLOAD_DIR, "file_transfer")
FILE_TRANSFER_DOWNLOAD_ROOT: str = os.path.join(PROJECT_CONFIG.OUTPUT_DOWNLOAD_DIR, "file_transfer")
FILE_TRANSFER_PUBLIC_KEY: str = os.path.join(PROJECT_CONFIG.OUTPUT_SSH_DIR, "ED25519_PUBLIC_KEY")
FILE_TRANSFER_PRIVATE_KEY: str = os.path.join(PROJECT_CONFIG.OUTPUT_SSH_DIR, "ED25519_PRIVATE_KEY")
FILE_TRANSFER_KNOWN_HOSTS: str = os.path.join(PROJECT_CONFIG.OUTPUT_SSH_DIR, "known_hosts")
FILE_TRANSFER_OPERATION_LOCAL_UPLOAD: str = "local_upload"
FILE_TRANSFER_OPERATION_HOST_DOWNLOAD: str = "host_download"
FILE_TRANSFER_OPERATION_HOST_TRANSFER: str = "host_transfer"
FILE_TRANSFER_OPERATIONS = frozenset({
    FILE_TRANSFER_OPERATION_LOCAL_UPLOAD,
    FILE_TRANSFER_OPERATION_HOST_DOWNLOAD,
    FILE_TRANSFER_OPERATION_HOST_TRANSFER,
})
_WINDOWS_PATH_RE = re.compile(r"^[a-zA-Z]:[\\/]")
_STORAGE_UUID_PREFIX_RE = re.compile(r"^[0-9a-f]{32}_")


@dataclass(frozen=True)
class SftpConfig:
    host: str
    port: int
    username: str
    password: Optional[str] = None
    use_key: bool = True


class AutoTestFileTransferService:
    """文件传输步骤的载荷规范化、暂存路径边界与SFTP传输。"""

    @staticmethod
    def _safe_filename(raw_name: Any) -> str:
        name = os.path.basename(str(raw_name or "").replace("\\", "/")).strip()
        name = re.sub(r"[\x00-\x1f]", "", name)
        if not name or name in (".", ".."):
            raise ParameterException(message="文件名称非法，请更正后重试")
        if len(name.encode("utf-8")) > 200:
            raise ParameterException(message="文件名称过长，请缩短后重试")
        return name

    @staticmethod
    async def _date_dir(root: str) -> str:
        today = datetime.now()
        path = os.path.join(root, str(today.year), f"{today.month:02d}", f"{today.day:02d}")
        await aiofiles.os.makedirs(path, exist_ok=True)
        return path

    @staticmethod
    def _remove_partial_file(file_path: str) -> None:
        try:
            if os.path.isfile(file_path):
                os.remove(file_path)
        except OSError as e:
            LOGGER.warning(f"删除文件传输未完成产物失败, filename={os.path.basename(file_path)}, error={e}")

    @staticmethod
    def ensure_ssh_key_pair() -> str:
        """原子确保密钥对存在，始终以既有私钥推导公钥，不覆盖已部署的私钥。"""
        key_dir = os.path.dirname(FILE_TRANSFER_PRIVATE_KEY)
        os.makedirs(key_dir, mode=0o700, exist_ok=True)
        os.chmod(key_dir, 0o700)

        if os.path.isfile(FILE_TRANSFER_PRIVATE_KEY):
            os.chmod(FILE_TRANSFER_PRIVATE_KEY, 0o600)
            private_key = asyncssh.read_private_key(FILE_TRANSFER_PRIVATE_KEY)
        else:
            candidate_key = asyncssh.generate_private_key("ssh-ed25519")
            private_bytes = candidate_key.export_private_key(format_name="openssh")
            tmp_private = f"{FILE_TRANSFER_PRIVATE_KEY}.{uuid.uuid4().hex}.tmp"
            try:
                fd = os.open(tmp_private, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
                with os.fdopen(fd, "wb") as fp:
                    fp.write(private_bytes)
                os.chmod(tmp_private, 0o600)
                # 先写满临时文件再原子硬链接占位，避免并发读取方看到未写完的空文件
                try:
                    os.link(tmp_private, FILE_TRANSFER_PRIVATE_KEY)
                    private_key = candidate_key
                except FileExistsError:
                    private_key = asyncssh.read_private_key(FILE_TRANSFER_PRIVATE_KEY)
            finally:
                if os.path.exists(tmp_private):
                    os.remove(tmp_private)

        public_text = private_key.export_public_key().decode("utf-8").strip()
        tmp_public = f"{FILE_TRANSFER_PUBLIC_KEY}.{uuid.uuid4().hex}.tmp"
        try:
            with open(tmp_public, "w", encoding="utf-8") as fp:
                fp.write(public_text + "\n")
            os.replace(tmp_public, FILE_TRANSFER_PUBLIC_KEY)
        finally:
            AutoTestFileTransferService._remove_partial_file(tmp_public)
        return public_text

    @staticmethod
    def validate_linux_path(
            path: Any,
            *,
            field_name: str = "服务器路径",
            allow_trailing_slash: bool = True,
            allow_placeholders: bool = False,
    ) -> str:
        """校验Linux绝对路径；配置期允许${...}，运行期禁止残留未解析占位符。"""
        text = str(path or "").strip()
        if not text:
            raise ParameterException(message=f"参数[{field_name}]不允许为空")
        if "\x00" in text:
            raise ParameterException(message=f"参数[{field_name}]不能包含空字符")
        if "\\" in text or _WINDOWS_PATH_RE.match(text):
            raise ParameterException(message=f"参数[{field_name}]必须是Linux绝对路径")
        if not text.startswith("/") and not (allow_placeholders and text.startswith("${")):
            raise ParameterException(message=f"参数[{field_name}]必须是Linux绝对路径")
        if ".." in text.split("/"):
            raise ParameterException(message=f"参数[{field_name}]必须是Linux绝对路径")
        if not allow_placeholders and "${" in text:
            raise ParameterException(message=f"参数[{field_name}]包含未解析的变量占位符")
        if not allow_trailing_slash and text.endswith("/"):
            raise ParameterException(message=f"参数[{field_name}]必须指向具体文件，不能以 / 结尾")
        return text

    @staticmethod
    def to_output_relative_path(abs_path: str) -> str:
        return os.path.relpath(abs_path, os.path.abspath(PROJECT_CONFIG.OUTPUT_DIR))

    @staticmethod
    def _resolve_within_roots(
            file_path: Any,
            *,
            roots: Tuple[str, ...],
            must_exist: bool = True,
    ) -> str:
        raw = str(file_path or "").strip()
        if not raw:
            raise ParameterException(message="文件路径不允许为空")
        lexical_path = os.path.abspath(raw if os.path.isabs(raw) else os.path.join(PROJECT_CONFIG.OUTPUT_DIR, raw))
        real_candidate = os.path.realpath(lexical_path)
        allowed_root_reals = tuple(os.path.realpath(root) for root in roots)
        if not any(real_candidate.startswith(root + os.sep) for root in allowed_root_reals):
            raise ParameterException(message="文件路径不在文件传输暂存或产物目录内")
        if must_exist and not os.path.isfile(real_candidate):
            raise ParameterException(message=f"文件传输本地文件不存在: {os.path.basename(lexical_path)}")
        return lexical_path

    @classmethod
    def resolve_staged_file(cls, file_path: Any, *, must_exist: bool = True) -> str:
        """解析本地上传暂存目录内的文件绝对路径。"""
        return cls._resolve_within_roots(file_path, roots=(FILE_TRANSFER_UPLOAD_ROOT,), must_exist=must_exist)

    @classmethod
    def resolve_artifact_file(cls, file_path: Any, *, must_exist: bool = True) -> str:
        """解析允许下载或中转的本地产物（限上传暂存与SFTP下载目录）。"""
        return cls._resolve_within_roots(
            file_path,
            roots=(FILE_TRANSFER_UPLOAD_ROOT, FILE_TRANSFER_DOWNLOAD_ROOT),
            must_exist=must_exist,
        )

    @classmethod
    def normalize_payload(cls, payload: Any) -> Dict[str, Any]:
        """规范化步骤request_body为唯一operations结构；仅做结构与路径边界校验，不依赖磁盘文件已存在。"""
        if not isinstance(payload, dict):
            raise ParameterException(message="文件传输配置必须是JSON对象")
        raw_operations = payload.get("operations")
        if not isinstance(raw_operations, list) or not raw_operations:
            raise ParameterException(message="文件传输至少需要配置一条操作")

        operations = []
        for index, item in enumerate(raw_operations):
            if not isinstance(item, dict):
                raise ParameterException(message=f"文件传输第{index + 1}条操作配置必须是JSON对象")
            operation = str(item.get("operation") or "").strip()
            if operation not in FILE_TRANSFER_OPERATIONS:
                raise ParameterException(message=f"文件传输第{index + 1}条操作类型不支持，请重新选择")
            is_download = operation == FILE_TRANSFER_OPERATION_HOST_DOWNLOAD
            remote_path = cls.validate_linux_path(
                item.get("remote_path"),
                field_name=f"第{index + 1}条服务器路径",
                allow_trailing_slash=not is_download,
                allow_placeholders=True,
            )
            variable_name = str(item.get("variable_name") or "").strip()
            if len(variable_name) > 128:
                raise ParameterException(message=f"文件传输第{index + 1}条变量名称长度不能超过128字符")
            if operation == FILE_TRANSFER_OPERATION_HOST_TRANSFER and not variable_name:
                raise ParameterException(message=f"文件传输第{index + 1}条主机文件中转的变量名称不允许为空")
            if operation == FILE_TRANSFER_OPERATION_LOCAL_UPLOAD:
                variable_name = ""
                raw_file = item.get("local_file")
                if not isinstance(raw_file, dict):
                    raise ParameterException(message=f"文件传输第{index + 1}条本地文件上传必须先选择并暂存文件")
                staged_abs = cls.resolve_staged_file(raw_file.get("storage_path"), must_exist=False)
                local_file: Optional[Dict[str, Any]] = {
                    "original_name": cls._safe_filename(raw_file.get("original_name") or os.path.basename(staged_abs)),
                    "storage_path": cls.to_output_relative_path(staged_abs),
                    "size": raw_file.get("size") if isinstance(raw_file.get("size"), int) else None,
                }
            else:
                local_file = None

            operations.append({
                "operation": operation,
                "remote_path": remote_path,
                "variable_name": variable_name or None,
                "local_file": local_file,
            })
        return {"operations": operations}

    @classmethod
    async def save_upload_files(cls, upload_files: List[UploadFile]) -> List[Dict[str, Any]]:
        """单请求批量暂存上传文件；任一文件超限或写入失败时清理本批全部落盘文件。"""
        if not upload_files:
            raise ParameterException(message="请选择要上传的文件")
        dst_dir = await cls._date_dir(FILE_TRANSFER_UPLOAD_ROOT)
        created_paths: List[str] = []
        results: List[Dict[str, Any]] = []
        try:
            for upload_file in upload_files:
                filename = cls._safe_filename(upload_file.filename)
                storage_path = os.path.join(dst_dir, f"{uuid.uuid4().hex}_{filename}")
                created_paths.append(storage_path)
                size = 0
                async with aiofiles.open(storage_path, "wb") as fp:
                    while True:
                        chunk = await upload_file.read(FILE_TRANSFER_CHUNK_SIZE)
                        if not chunk:
                            break
                        size += len(chunk)
                        if size > FILE_TRANSFER_MAX_SIZE:
                            raise ParameterException(message=f"文件[{filename}]大小不能超过20M")
                        await fp.write(chunk)
                results.append({
                    "original_name": filename,
                    "storage_path": cls.to_output_relative_path(storage_path),
                    "size": size,
                })
            return results
        except Exception as e:
            for path in created_paths:
                cls._remove_partial_file(path)
            if isinstance(e, ParameterException):
                raise
            LOGGER.error(f"文件传输批量暂存上传文件失败, file_count={len(upload_files)}\n{traceback.format_exc()}")
            raise ParameterException(message="暂存上传文件失败，请稍后重试") from e
        finally:
            for upload_file in upload_files:
                await upload_file.close()

    @staticmethod
    def build_sftp_config(resolved: Any) -> SftpConfig:
        host = str(getattr(resolved, "config_host", None) or "").strip()
        if not host:
            raise ParameterException(message="文件传输环境配置未维护服务器主机地址")
        port_raw = str(getattr(resolved, "config_port", None) or "22").strip() or "22"
        if not port_raw.isdecimal() or not 1 <= int(port_raw) <= 65535:
            raise ParameterException(message=f"文件传输环境配置端口无效: {port_raw}")
        username = str(getattr(resolved, "config_username", None) or "").strip()
        if not username:
            raise ParameterException(message="文件传输环境配置未维护服务器用户名")
        password_cipher = str(getattr(resolved, "config_password", None) or "").strip()
        use_key = bool(getattr(resolved, "is_no_password", None)) or not password_cipher
        password = None
        if not use_key:
            try:
                password = decrypt_password(password_cipher)
            except ValueError as e:
                raise ParameterException(message="文件传输环境配置密码密文无效，请重新维护密码") from None
        return SftpConfig(host=host, port=int(port_raw), username=username, password=password, use_key=use_key)

    @staticmethod
    @asynccontextmanager
    async def open_sftp_client(config: SftpConfig) -> AsyncIterator[asyncssh.SFTPClient]:
        """建立一个SFTP会话供本步骤多条操作复用；存在known_hosts文件时强制校验主机指纹。"""
        kwargs: Dict[str, Any] = {
            "host": config.host,
            "port": config.port,
            "username": config.username,
            "known_hosts": FILE_TRANSFER_KNOWN_HOSTS if os.path.isfile(FILE_TRANSFER_KNOWN_HOSTS) else None,
            "connect_timeout": FILE_TRANSFER_CONNECT_TIMEOUT,
        }
        # 限定认证方式：避免密码模式下先尝试本机默认私钥/agent导致触发远端MaxAuthTries锁号
        if config.use_key:
            await asyncio.to_thread(AutoTestFileTransferService.ensure_ssh_key_pair)
            kwargs["client_keys"] = [FILE_TRANSFER_PRIVATE_KEY]
            kwargs["preferred_auth"] = ["publickey"]
        else:
            kwargs["password"] = config.password
            kwargs["preferred_auth"] = ["password"]
        try:
            conn = await asyncssh.connect(**kwargs)
        except asyncssh.PermissionDenied:
            raise ParameterException(message="SFTP认证失败，请检查用户名、密码或公钥配置是否正确") from None
        except (ConnectionRefusedError, TimeoutError, OSError, asyncssh.ConnectionLost) as e:
            LOGGER.warning(f"SFTP连接失败, host={config.host}, port={config.port}, error_type={type(e).__name__}, detail={e}")
            raise ParameterException(message=f"无法连接SFTP服务器（{config.host}:{config.port}），请检查主机地址、端口或网络后重试") from None
        except asyncssh.Error as e:
            LOGGER.warning(f"SFTP握手异常, host={config.host}, port={config.port}, error_type={type(e).__name__}, detail={e}")
            raise ParameterException(message="SFTP连接协商失败，请联系管理员检查目标服务器SSH配置") from None

        async with conn:
            try:
                sftp = await conn.start_sftp_client()
            except asyncssh.Error as e:
                LOGGER.warning(f"SFTP子系统启动失败, host={config.host}, port={config.port}, error_type={type(e).__name__}, detail={e}")
                raise ParameterException(message=f"目标服务器未开启或不支持SFTP服务（{config.host}:{config.port}），请联系管理员检查后重试") from None
            async with sftp:
                yield sftp

    @staticmethod
    def default_file_name(file_path: str) -> str:
        """从暂存文件名剥离存储UUID前缀，返回可读文件名。"""
        return _STORAGE_UUID_PREFIX_RE.sub("", posixpath.basename(file_path))

    @classmethod
    async def upload_file(
            cls,
            sftp: asyncssh.SFTPClient,
            local_path: Any,
            remote_path: str,
            *,
            filename: Optional[str] = None,
    ) -> str:
        abs_local = cls.resolve_artifact_file(local_path, must_exist=True)
        if os.path.getsize(abs_local) > FILE_TRANSFER_MAX_SIZE:
            raise ParameterException(message="本地文件大小不能超过20M")
        target_path = cls.validate_linux_path(remote_path, field_name="服务器路径")
        if target_path.endswith("/"):
            clean_name = cls._safe_filename(filename or cls.default_file_name(abs_local))
            target_path = f"{target_path}{clean_name}"
        parent = posixpath.dirname(target_path) or "/"
        try:
            await sftp.makedirs(parent, exist_ok=True)
            await sftp.put(abs_local, target_path)
        except Exception as e:
            LOGGER.warning(f"远端文件上传失败, target={target_path}, error_type={type(e).__name__}, detail={e}")
            raise ParameterException(message=f"远端文件上传失败: {target_path}，请检查目录写入权限或网络后重试") from None
        return target_path

    @classmethod
    async def download_file(cls, sftp: asyncssh.SFTPClient, remote_path: str) -> Dict[str, Any]:
        source_path = cls.validate_linux_path(
            remote_path,
            field_name="服务器路径",
            allow_trailing_slash=False,
        )
        filename = cls._safe_filename(posixpath.basename(source_path))
        dst_dir = await cls._date_dir(FILE_TRANSFER_DOWNLOAD_ROOT)
        local_path = os.path.join(dst_dir, f"{uuid.uuid4().hex}_{filename}")
        try:
            attrs = await sftp.stat(source_path)
            remote_size = getattr(attrs, "size", None)
            if remote_size is not None and int(remote_size) > FILE_TRANSFER_MAX_SIZE:
                raise ParameterException(message="远端文件大小不能超过20M")
            await sftp.get(source_path, local_path)
            local_size = os.path.getsize(local_path)
            if local_size > FILE_TRANSFER_MAX_SIZE:
                raise ParameterException(message="远端文件大小不能超过20M")
        except Exception as e:
            cls._remove_partial_file(local_path)
            if isinstance(e, asyncssh.SFTPNoSuchFile):
                raise ParameterException(message=f"远端文件不存在: {source_path}") from None
            if isinstance(e, ParameterException):
                raise
            LOGGER.warning(f"远端文件下载失败, path={source_path}, error_type={type(e).__name__}, detail={e}")
            raise ParameterException(message=f"远端文件下载失败: {source_path}，请检查路径、权限或网络后重试") from None
        abs_local = cls.resolve_artifact_file(local_path)
        return {
            "original_name": filename,
            "storage_path": cls.to_output_relative_path(abs_local),
            "size": os.path.getsize(abs_local),
        }
