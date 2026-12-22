# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : json_replace.py
@DateTime: 2025/12/28 16:15
"""
from __future__ import annotations

from typing import Any, Callable, Dict, List, Optional, Union

import orjson
from jsonpath_ng import parse

from backend.applications.autotest.services.autotest_runtime.datagram.value_adapter import (
    DatasetValueAdapter,
    expand_dataset_special_value,
    expand_dataset_general_value,
    is_dataset_not_send_value,
)
from backend.common import JSONPathUtils
from backend.configure import LOGGER

# 类型参考查询异常哨兵：与“字段值本身为None”区分开，适配器对哨兵走原样接受线路
_QUERY_UNRESOLVED = object()


class JsonDatagram:
    """按JSONPath映射更新JSON请求报文，覆盖请求头、body、form/urlencoded与query参数四类通道。"""

    @staticmethod
    def _jsonpath_hits(json_path: str, *candidates: Any) -> bool:
        """
        判定JSONPath是否在任一候选数据中命中；两段内嵌路径仅按第一段判定。

        :param json_path: JSONPath表达式，可含'outer@JSON@inner'两段形式
        :param candidates: 候选数据（dict/list或可解析为dict的JSON字符串）
        :return: 任一候选命中即为True
        """
        if not json_path or not isinstance(json_path, str):
            return False

        outer_path = json_path.split("@JSON@", 1)[0].strip()
        if not outer_path:
            return False

        try:
            expr = parse(outer_path)
        except Exception:
            return False
        for data in candidates:
            if data is None:
                continue
            if isinstance(data, str):
                try:
                    data = orjson.loads(data) if data.strip() else None
                except (TypeError, orjson.JSONDecodeError):
                    continue
            if not isinstance(data, (dict, list)):
                continue
            if expr.find(data):
                return True

        return False

    @staticmethod
    def _query_target_value(datagram: Dict[str, Any], json_path: str) -> Any:
        """
        查询JSONPath在报文中的当前字段值，作为dataset值类型适配参考。

        :param datagram: 报文字典
        :param json_path: JSONPath表达式
        :return: 当前字段值；未命中返回空列表；异常返回哨兵对象
        """
        # 未命中返回空列表、多命中或容器值返回列表本身，两者经适配器原样接受不做类型转换由用户负责；
        # 查询异常返回 _QUERY_UNRESOLVED 哨兵同样走原样接受线路，与字段值为 null 的语义区分开
        try:
            return JSONPathUtils.query(datagram, json_path)
        except Exception:
            return _QUERY_UNRESOLVED

    @staticmethod
    def _adapt_json_value(json_value: Any, datagram: Dict[str, Any], query_path: str, type_adapted: bool) -> Any:
        """
        解析注入值：body通道按报文原字段类型适配，可转换则转换、无法转换原样接受由用户负责；
        字符串通道即type_adapted为False时wire文本直写，不做贴合判断也不做类型参考查询。

        :param json_value: dataset字段值(字符串通道调用前已转wire文本)
        :param datagram: 类型参考查询的数据容器(body通道为报文字典或两段式inner子文档)
        :param query_path: 类型参考查询用的JSONPath(两段式时为inner路径)
        :param type_adapted: JSON body通道True；header/form/urlencoded等字符串通道False
        :return: 适配后的注入值
        """
        if not type_adapted:
            return json_value
        return DatasetValueAdapter.adapt(
            raw_value=json_value,
            target_value=JsonDatagram._query_target_value(
                datagram=datagram,
                json_path=query_path
            )
        )

    @staticmethod
    def _delete_jsonpath(
            datagram: Dict[str, Any],
            json_path: str,
            split_symbol: str = "@JSON@",
    ) -> None:
        """
        按JSONPath删除字段，支持'outer@JSON@inner'两段内嵌路径；无匹配时保持原报文。

        :param datagram: 待删除的JSON报文字典，原地修改
        :param json_path: JSONPath表达式
        :param split_symbol: 两段路径的分隔符，默认'@JSON@'
        :return: None
        """
        if not json_path or not isinstance(json_path, str):
            return
        if not split_symbol or split_symbol not in json_path:
            JSONPathUtils.delete(datagram, json_path)
            return

        json_parts: List[str] = json_path.split(split_symbol)
        if len(json_parts) != 2:
            JSONPathUtils.delete(datagram, json_path)
            return

        outer_path, inner_path = json_parts[0].strip(), json_parts[1].strip()
        if not outer_path or not inner_path:
            return

        # 与更新侧保持同一单前缀归一规则，避免查询侧与写入侧命中口径不一致
        inner_path = inner_path if inner_path.startswith("$.") else "$." + inner_path
        outer_value: Optional[Union[str, List[Any], Dict[str, Any]]] = JSONPathUtils.query(datagram, outer_path)
        if outer_value == [] or outer_value is None:
            return

        if isinstance(outer_value, list):
            if len(outer_value) != 1:
                return
            outer_value = outer_value[0]

        if isinstance(outer_value, str):
            try:
                inner_obj = orjson.loads(outer_value) if outer_value.strip() else {}
            except (TypeError, orjson.JSONDecodeError):
                return
            updated_inner_json = JSONPathUtils.delete(inner_obj, inner_path)
            if isinstance(updated_inner_json, str):
                JSONPathUtils.update(datagram, outer_path, updated_inner_json)
            return

        if isinstance(outer_value, dict):
            JSONPathUtils.delete(outer_value, inner_path)
            JSONPathUtils.update(datagram, outer_path, outer_value)
            return

    @staticmethod
    def _by_jsonpath_modify_inner_content(
            datagram: Dict[str, Any],
            json_path: str,
            json_value: Any,
            split_symbol: str = "@JSON@",
            type_adapted: bool = True,
    ) -> None:
        """
        根据两段内嵌JSONPath定位并更新字段值，无@JSON@分隔符时退化为普通单段JSONPath更新。

        :param datagram: 待更新的JSON报文字典
        :param json_path: 形如'outer@JSON@inner'的两段JSONPath，无分隔符时根据单段处理
        :param json_value: 要写入的目标值(dataset值，按报文原字段类型适配后写入)
        :param split_symbol: 两段路径的分隔符，默认'@JSON@'
        :param type_adapted: 是否按报文原字段类型适配dataset值；JSON body通道为True，header/form/urlencoded等字符串通道传False即wire文本直接写入不做贴合判断
        """
        # 两段式语义：第一段定位字符串JSON或dict字段，第二段在其内部JSON继续定位更新，最后回写第一段字段
        # （如 $.escape_field@JSON@$.name）；边界：分隔符非2次时原值直接写入不拆段；
        # 外层多命中/非字符串或dict/JSON解析失败/内层未命中时均跳过该路径不报错
        if not json_path or not isinstance(json_path, str):
            return
        if not split_symbol or split_symbol not in json_path:
            adapted = JsonDatagram._adapt_json_value(
                json_value=json_value,
                datagram=datagram,
                query_path=json_path,
                type_adapted=type_adapted
            )
            JSONPathUtils.update(datagram, json_path, adapted)
            return

        json_parts: List[str] = json_path.split(split_symbol)
        if len(json_parts) != 2:
            JSONPathUtils.update(json_data=datagram, json_path=json_path, value=json_value)
            return

        outer_path, inner_path = json_parts[0].strip(), json_parts[1].strip()
        if not outer_path or not inner_path:
            return

        # 统一为单前缀形态：第二段带$.时不再重复加前缀，
        # 避免'$.$.x'写入侧(jsonpath_ng容错命中)与查询侧(jsonpath库未命中)行为不一致
        inner_path = inner_path if inner_path.startswith("$.") else "$." + inner_path
        outer_value: Optional[Union[str, List[Any], Dict[str, Any]]] = JSONPathUtils.query(datagram, outer_path)
        if outer_value == [] or outer_value is None:
            return

        # JSONPath 多命中时 query 返回 list：仅单元素时按单命中继续；字段值本身为 list 时无法区分，按元素数处理
        if isinstance(outer_value, list):
            if len(outer_value) != 1:
                return
            outer_value = outer_value[0]

        if isinstance(outer_value, str):
            try:
                inner_obj = orjson.loads(outer_value) if outer_value.strip() else {}
            except (TypeError, orjson.JSONDecodeError):
                return
            adapted = JsonDatagram._adapt_json_value(
                json_value=json_value,
                datagram=inner_obj,
                query_path=inner_path,
                type_adapted=type_adapted
            )
            updated_inner_json = JSONPathUtils.update(inner_obj, inner_path, adapted)
            if not isinstance(updated_inner_json, str):
                return
            JSONPathUtils.update(datagram, outer_path, updated_inner_json)
            return

        if isinstance(outer_value, dict):
            adapted = JsonDatagram._adapt_json_value(
                json_value=json_value,
                datagram=outer_value,
                query_path=inner_path,
                type_adapted=type_adapted
            )
            updated_inner_json = JSONPathUtils.update(outer_value, inner_path, adapted)
            if not isinstance(updated_inner_json, str):
                return
            try:
                updated_inner_obj = orjson.loads(updated_inner_json)
            except (TypeError, orjson.JSONDecodeError):
                updated_inner_obj = outer_value
            JSONPathUtils.update(datagram, outer_path, updated_inner_obj)
            return

        # 其他类型暂不处理
        return

    @staticmethod
    def _by_jsonpath_modify_request_header(json_path: str) -> str:
        """
        从JSONPath提取HTTP请求头字段名。

        :param json_path: JSONPath字符串
        :return: 头字段名；无效时返回空串
        """
        # 例如$.Content-Type -> Content-Type
        if not json_path or not isinstance(json_path, str):
            return ""
        parts = json_path.strip().split("$.", 1)
        return parts[-1].strip() if parts and parts[-1] else ""

    @staticmethod
    def _resolve_header_key(headers: Optional[Dict[str, Any]], key: str) -> Optional[str]:
        """
        按HTTP头大小写不敏感规则定位实际键名，写回时保留原始大小写。

        :param headers: 请求头字典
        :param key: 数据源路径提取出的头字段名
        :return: 实际键名；未命中返回None
        """
        if not headers or not key:
            return None
        if key in headers:
            return key
        lower_key = key.lower()
        for existing_key in headers:
            if str(existing_key).lower() == lower_key:
                return existing_key
        return None

    @staticmethod
    def _apply_path_map(datagram: Dict[str, Any], path_map: Dict[str, Any], *, type_adapted: bool) -> None:
        """
        将JSONPath映射批量写入一个映射容器，统一JSON body与form/urlencoded/params的注入差异。

        :param datagram: 目标映射，原地修改
        :param path_map: JSONPath->值
        :param type_adapted: True按原字段类型适配（JSON body）；False使用wire文本（字符串通道）
        :return: None
        """
        # #不发送：直接按路径删除字段；字符串通道（type_adapted=False）先展开特殊值再转wire文本，直接写入不做类型贴合
        for json_path, json_value in path_map.items():
            if not json_path:
                continue
            if is_dataset_not_send_value(json_value):
                JsonDatagram._delete_jsonpath(datagram, json_path)
                continue
            JsonDatagram._by_jsonpath_modify_inner_content(
                datagram=datagram,
                json_path=json_path,
                json_value=json_value if type_adapted else expand_dataset_general_value(
                    value=expand_dataset_special_value(value=json_value)
                ),
                type_adapted=type_adapted,
            )

    @staticmethod
    def _by_jsonpath_modify_request_params(
            path_map: Dict[str, Any],
            *,
            request_body: Any,
            form_data: Optional[Dict[str, Any]],
            urlencoded: Optional[Dict[str, Any]],
            params: Optional[Dict[str, Any]] = None,
    ) -> Any:
        """
        将JSONPath映射写入body/form/urlencoded/query params，原地修改dict，找不到路径则忽略。

        :param path_map: JSONPath->值的映射
        :param request_body: 原始body（dict或可解析为dict的JSON字符串）
        :param form_data: form-data字典，原地修改；可为None
        :param urlencoded: x-www-form-urlencoded字典，原地修改；可为None
        :param params: URL查询参数字典，原地修改；可为None
        :return: 写入后的request_body
        """
        # body 为JSON字符串且解析成功时返回解析后的dict（原字符串不保留）；解析失败或无映射时原样返回入参
        if not path_map:
            return request_body

        rb = request_body
        if isinstance(rb, dict):
            JsonDatagram._apply_path_map(rb, path_map, type_adapted=True)
        elif isinstance(rb, str):
            try:
                payload_dict = orjson.loads(rb) if rb.strip() else {}
                if isinstance(payload_dict, dict):
                    JsonDatagram._apply_path_map(payload_dict, path_map, type_adapted=True)
                    rb = payload_dict
            except (TypeError, orjson.JSONDecodeError):
                pass
        if isinstance(form_data, dict):
            JsonDatagram._apply_path_map(form_data, path_map, type_adapted=False)
        if isinstance(urlencoded, dict):
            JsonDatagram._apply_path_map(urlencoded, path_map, type_adapted=False)
        if isinstance(params, dict):
            JsonDatagram._apply_path_map(params, path_map, type_adapted=False)
        return rb

    @staticmethod
    def replace_json_datagram(
            *,
            head_map: Optional[Dict[str, Any]] = None,
            body_map: Optional[Dict[str, Any]] = None,
            request_body: Any = None,
            request_headers: Optional[Dict[str, Any]] = None,
            form_data: Optional[Dict[str, Any]] = None,
            urlencoded: Optional[Dict[str, Any]] = None,
            params: Optional[Dict[str, Any]] = None,
            logger_object: Optional[Callable[[str], None]] = None,
    ) -> Dict[str, Any]:
        """
        数据驱动报文替换：根据head_map/body_map将JSONPath应用到请求头、body/form/urlencoded/query参数；
        路径在所有通道均未命中时汇总告警跳过。

        :param head_map: 请求头JSONPath->值
        :param body_map: 报文体JSONPath->值
        :param request_body: 原始body（dict或可解析为dict的JSON字符串）
        :param request_headers: 请求头字典；可为None
        :param form_data: form-data字典；可为None
        :param urlencoded: x-www-form-urlencoded字典；可为None
        :param params: URL查询参数字典；可为None
        :param logger_object: 可选的步骤日志回调
        :return: 含headers/request_body/form_data/urlencoded/params的字典
        """
        head_map = head_map or {}
        body_map = body_map or {}
        body_channels = (request_body, form_data, urlencoded, params)
        missed_paths: List[str] = []

        for json_path in head_map:
            if not json_path:
                continue
            header_key = JsonDatagram._by_jsonpath_modify_request_header(json_path)
            if JsonDatagram._resolve_header_key(request_headers, header_key) is not None:
                continue
            missed_paths.append(json_path)

        for json_path in body_map:
            if not json_path or JsonDatagram._jsonpath_hits(json_path, *body_channels):
                continue
            missed_paths.append(json_path)

        if request_headers is not None:
            for json_path, json_value in head_map.items():
                if not json_path:
                    continue
                key = JsonDatagram._by_jsonpath_modify_request_header(json_path)
                actual_key = JsonDatagram._resolve_header_key(request_headers, key)
                if actual_key is not None:
                    if is_dataset_not_send_value(json_value):
                        request_headers.pop(actual_key, None)
                    else:
                        request_headers[actual_key] = expand_dataset_general_value(
                            value=expand_dataset_special_value(value=json_value)
                        )

        rb = request_body
        rb = JsonDatagram._by_jsonpath_modify_request_params(
            path_map=body_map,
            request_body=rb,
            form_data=form_data,
            urlencoded=urlencoded,
            params=params,
        )
        if missed_paths:
            message = f"【报文替换】数据源路径在报文中未命中已跳过: {', '.join(missed_paths)}"
            LOGGER.warning(message)
            if logger_object is not None:
                logger_object(message)
        return {
            "headers": request_headers,
            "request_body": rb,
            "form_data": form_data,
            "urlencoded": urlencoded,
            "params": params,
        }
