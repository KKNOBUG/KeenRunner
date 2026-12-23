# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : xml_replace.py
@DateTime: 2025/12/28 16:15
"""
from __future__ import annotations

from typing import Any, Callable, Dict, List, Optional
from xml.etree import ElementTree

from backend.applications.autotest.services.autotest_runtime.datagram.value_adapter import (
    expand_dataset_general_value,
    expand_dataset_special_value,
    is_dataset_not_send_value,
)
from backend.common.xml_utils import XmlUtils
from backend.common.xpath_utils import XPathUtils
from backend.configure import LOGGER


class XmlDatagram:
    """按XPath映射更新XML请求报文，注入值统一展开特殊值并转为wire文本。"""

    @staticmethod
    def replace_xml_datagram(
            body_map: Optional[Dict[str, Any]] = None,
            request_text: Optional[str] = None,
            *,
            logger_object: Optional[Callable[[str], None]] = None,
    ) -> Optional[str]:
        """
        数据驱动报文替换：根据XPath将body_map写入XML格式的请求报文。

        :param body_map: XPath表达式->注入值的映射
        :param request_text: XML报文字符串，可携带传输封装头/签名域
        :param logger_object: 可选的步骤日志回调；传入时未命中明细同步写入步骤日志
        :return: 替换后的XML字符串；无命中时原样返回
        :raises ValueError: 报文非合法XML、XPath表达式执行失败或序列化失败
        """
        if not request_text:
            return request_text

        body_map = body_map or {}
        if not body_map:
            return request_text

        prefix, xml_part = XmlUtils.split_xml_message(request_text)
        if not xml_part:
            raise ValueError("【报文替换】请求报文未找到有效的XML区域")
        try:
            parsed = XmlUtils.parse(xml_part)
        except ElementTree.ParseError as e:
            raise ValueError(f"【报文替换】请求报文不是有效的XML格式, 错误描述: {e}") from e

        missed_paths: List[str] = []
        changed = False
        for xpath_expr, xpath_value in body_map.items():
            if not xpath_expr:
                continue
            if is_dataset_not_send_value(xpath_value):
                try:
                    deleted = XPathUtils.delete_in_place(parsed.root, xpath_expr)
                except Exception as e:
                    raise ValueError(f"【报文替换】XPath表达式[{xpath_expr}]执行失败, 错误: {e}") from e
                if deleted:
                    changed = True
                else:
                    missed_paths.append(xpath_expr)
                continue
            adapted_value = expand_dataset_general_value(
                value=expand_dataset_special_value(value=xpath_value)
            )
            try:
                updated = XPathUtils.update_in_place(parsed.root, xpath_expr, adapted_value)
            except Exception as e:
                raise ValueError(f"【报文替换】XPath表达式[{xpath_expr}]执行失败, 错误: {e}") from e
            if updated:
                changed = True
            else:
                missed_paths.append(xpath_expr)

        if missed_paths:
            message = f"【报文替换】数据源路径在报文中未命中, 已跳过: {', '.join(missed_paths)}"
            LOGGER.warning(message)
            if logger_object is not None:
                logger_object(message)

        if not changed:
            return request_text

        try:
            serialized = XmlUtils.serialize(
                parsed.root,
                namespaces=parsed.namespaces,
                declaration=parsed.declaration,
            )
            return f"{prefix}{serialized}"
        except Exception as e:
            raise ValueError(f"【报文替换】XML报文序列化失败, 错误: {e}") from e
