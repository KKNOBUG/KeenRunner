# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : base_response.py
@DateTime: 2025/1/16 16:14
"""
from typing import Optional, Union, List, Any, Dict

import orjson
from fastapi.encoders import jsonable_encoder
from starlette.responses import JSONResponse

from backend.enums import Code, Status, Message


class BaseResponse(JSONResponse):
    http_status_code = 200
    code: Code = Code.CODE200
    status: Status = Status.SUCCESS
    message: Optional[str] = None
    data: Optional[Union[str, List, Dict[str, Any]]] = None
    total: Optional[int] = None

    def __init__(
            self,
            http_status_code: Optional[int] = None,
            code: Optional[Code] = None,
            status: Optional[Status] = None,
            message: Optional[str] = None,
            data: Optional[dict] = None,
            total: Optional[int] = None,
            use_orjson: bool = False,
            **kwargs
    ):

        if http_status_code and isinstance(http_status_code, int):
            self.http_status_code = http_status_code

        if code and isinstance(code, Code):
            self.code = code.value

        if status and isinstance(status, Status):
            self.status = status.value

        if message and isinstance(message, str):
            status: bool = "错误代码" in message and "错误信息" in message
            self.message = orjson.loads(message)["错误信息"] if status else message
        elif message and isinstance(message, Message):
            self.message = message.value

        if data or isinstance(data, (int, str, list, dict)):
            self.data = data

        if total or isinstance(total, (int, float)):
            self.total = total

        resp = dict(
            code=self.code,
            status=self.status,
            message=self.message,
            data=data,
            total=total
        )

        # use_orjson 快通道：仅用于已确认 payload 为 JSON 原生类型的读接口，跳过 jsonable_encoder，避免与 JSONResponse.render 的 json.dumps 重复编码。
        self._use_orjson = use_orjson
        super(BaseResponse, self).__init__(
            status_code=self.http_status_code,
            content=resp if use_orjson else jsonable_encoder(resp),
            **kwargs
        )

    def render(self, content: Any) -> bytes:
        """优先使用 orjson 渲染；遇到非原生类型时回退到统一 jsonable_encoder 链路。"""
        if self._use_orjson:
            try:
                return orjson.dumps(content, default=jsonable_encoder)
            except TypeError:
                return super().render(jsonable_encoder(content))
        return super().render(content)
