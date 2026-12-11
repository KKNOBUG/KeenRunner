# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : resolver.py
@DateTime: 2025/12/28 16:15
"""
from __future__ import annotations

import re
import traceback
from datetime import datetime
from typing import Any, Callable, List, Optional, Tuple, Union
from xml.sax.saxutils import escape as xml_escape

import orjson

from backend.applications.autotest.schemas.autotest_step_schema import StepVariablesBase
from backend.applications.autotest.services.autotest_runtime.context import coerce_variable_resolver
from backend.applications.autotest.services.autotest_runtime.placeholders.arithmetic import PlaceholderArithmetic
from backend.applications.autotest.services.autotest_runtime.placeholders.functions import PlaceholderFunctions
from backend.applications.autotest.services.autotest_runtime.sandbox import UserCodeSandbox
from backend.common.xml_utils import XmlUtils


class PlaceholderResolver:
    """占位符解析器：递归处理 str/dict/list/XML 中的 ${...}。"""

    # 单个占位符支持变量名与 GenerateUtils 辅助函数两种形态；全部占位符解析成功且骨架为合法算式时走安全算术求值，否则按字符串拼接/JSON 序列化输出；解析失败的占位符保留原文

    @classmethod
    def resolve_placeholder_inner(cls, inner: str, is_core_engine: bool, finished_variables: Optional[Any]) -> Any:
        """
        解析单个${...}花括号内的文本：含括号视为GenerateUtils函数, 否则根据变量名解析。

        :param inner: 占位符花括号内文本(如\"a\"或\"generate_uuid()\")会进行strip
        :param is_core_engine: True时finished_variables需提供get_variable(name)
        :param finished_variables: 核心引擎上下文或变量列表(List[Dict], 每项含key/value)
        :return: 解析到的变量值或函数执行结果
        :raises KeyError: 无可用变量源或变量未定义
        :raises AttributeError: 辅助函数调用失败（未定义/参数不匹配/执行异常）
        """
        inner = inner.strip()
        # 只要同时含左右括号即按函数调用处理，不校验是否为合法调用形态，非法形态由函数执行器拒绝
        if "(" in inner and ")" in inner:
            return PlaceholderFunctions.execute_func_string_single(inner)
        resolver = coerce_variable_resolver(
            finished_variables=finished_variables,
            is_core_engine=is_core_engine,
        )
        if resolver is None:
            raise KeyError(f"变量({inner!r})未定义: 当前无可用变量源")
        return resolver.get_variable(inner)

    @classmethod
    def resolve_string_placeholders(
            cls,
            content: str,
            logger_object: Callable,
            is_core_engine: bool,
            finished_variables: Optional[Any],
            value_formatter: Optional[Callable[[Any], str]] = None,
    ) -> str:
        """
        解析str内所有${...}：先占位符求值；失败则保留原${...}；全成功则视情况整式算术或拼接。

        :param content: 待解析的str内容
        :param logger_object: 日志回调, 签名为(str) -> None
        :param is_core_engine: True时finished_variables需提供get_variable
        :param finished_variables: 核心引擎上下文或变量列表
        :param value_formatter: 拼接路径下解析值的格式化回调, 缺省用通用字符串化; XML场景传入转义回调避免注入值破坏报文
        :return: 占位符替换后的字符串
        """
        # 失败按占位符粒度降级：未定义变量/非法函数调用记录日志后保留原文，空占位符同样保留；
        # 全成功时仅当骨架满足算术条件且全部值可数值化才求值，否则逐段拼接（dict/list 以 JSON 输出，None 为空串）
        formatter = value_formatter or PlaceholderArithmetic.formatter_resolved_placeholders
        if "${" not in content:
            return content
        regularly_matched: List[re.Match[str]] = list(UserCodeSandbox.RE_PLACEHOLDER.finditer(content))
        if not regularly_matched:
            return content

        # 三元组: match(匹配对象), value(替换值), failed_content(失败的原文)
        # 第三项: 非None时表示解析失败, 应保留原文；None表示解析成功(值可以是: None)
        regularly_slots: List[Tuple[re.Match[str], Optional[Any], Optional[str]]] = []
        for match in regularly_matched:
            inner: str = match.group(1).strip()
            if not inner:
                logger_object(f"【参数替换】获取数据失败: \n\t不允许使用空字符串, 保留原值")
                regularly_slots.append((match, None, match.group(0)))
                continue
            try:
                value = cls.resolve_placeholder_inner(inner, is_core_engine, finished_variables)
                logger_object("【参数替换】获取数据成功: \n\t${" + inner + "}  >>>>>  " + str(value))
                regularly_slots.append((match, value, None))
            except (KeyError, AttributeError) as e:
                logger_object(f"【参数替换】获取数据异常: \n\t错误描述: {e}")
                regularly_slots.append((match, None, match.group(0)))

        if any(failed_content is not None for match, value, failed_content in regularly_slots):
            return PlaceholderArithmetic.split_placeholders(
                content=content,
                regularly_slots=regularly_slots,
                to_string=formatter
            )

        if not PlaceholderArithmetic.is_calculate_placeholder_expr(content=content, regularly_slots=regularly_slots):
            return PlaceholderArithmetic.split_placeholders(
                content=content,
                regularly_slots=regularly_slots,
                to_string=formatter
            )

        resolved_values: List[Any] = [value for match, value, failed_content in regularly_slots]
        calculated_nums: List[Optional[float]] = [PlaceholderArithmetic.is_calculated_numeric(v) for v in resolved_values]
        if not all(cn is not None for cn in calculated_nums):
            return PlaceholderArithmetic.split_placeholders(
                content=content,
                regularly_slots=regularly_slots,
                to_string=formatter
            )

        calculated_numeric: List[float] = [number for number in calculated_nums if number is not None]
        reg_matches: List[re.Match[str]] = [match for match, value, failed_content in regularly_slots]
        merged: str = PlaceholderArithmetic.build_numeric_merged_expr(content, reg_matches, calculated_numeric).strip()
        if (
                merged
                and len(merged) <= PlaceholderArithmetic.MAX_ARITH_EXPR_CHARS
                and PlaceholderArithmetic.RE_ARITHMETIC_ONLY.fullmatch(merged)
        ):
            try:
                calculated_result: Union[int, float] = PlaceholderArithmetic.safe_calculation_expr(merged)
                formatted_result: str = PlaceholderArithmetic.formatter_calculated_result(calculated_result)
                logger_object(f"【变量运算】算式求值成功: \n\t{content} >>>>> {merged} >>>>> {formatted_result}")
                return formatted_result
            except Exception as e:
                logger_object(f"【变量运算】算式求值失败: \n\t{content} >>>>> {merged} >>>>> {e}, 改为根据字符串拼接")

        return PlaceholderArithmetic.split_placeholders(
            content=content,
            regularly_slots=regularly_slots,
            to_string=formatter
        )

    @staticmethod
    def xml_value_formatter(kind: str, quote: Optional[str]) -> Callable[[Any], str]:
        """
        构造XML场景的注入值格式化回调，按片段类型决定转义策略。

        :param kind: 片段类型，取XmlUtils的SEGMENT系列常量；CDATA整段转义在调用处处理，不经过本回调
        :param quote: 属性引号字符，非属性片段为None；属性值额外转义对应引号避免提前闭合
        :return: 接收解析值返回XML安全文本的格式化回调
        """
        base = PlaceholderArithmetic.formatter_resolved_placeholders
        # 注释与PI是字面量区域，旧链路序列化即原样输出，注入值不做转义
        if kind in (XmlUtils.SEGMENT_COMMENT, XmlUtils.SEGMENT_PI):
            return base
        # 仅转义注入值，原文骨架与既有实体由文本级替换原样保留，不会二次转义
        if kind != XmlUtils.SEGMENT_ATTRIBUTE:
            return lambda value: xml_escape(base(value))
        # 属性值内的字面\t\n\r会被XML规范化为空格，须用字符引用保留（对齐旧ElementTree序列化）
        entities = {'\t': "&#9;", '\n': "&#10;", '\r': "&#13;", quote: "&quot;" if quote == '"' else "&apos;"}
        return lambda value: xml_escape(base(value), entities)

    @classmethod
    def resolve_xml_placeholders(
            cls,
            xml_text: str,
            logger_object: Callable,
            is_core_engine: bool = False,
            finished_variables: Optional[Any] = None,
    ) -> str:
        """
        在原始XML报文上原位解析各可编辑片段内的占位符，支持算术表达式，未涉及片段的字节原样保留。

        :param xml_text: XML报文字符串
        :param logger_object: 日志回调, 签名为(str) -> None
        :param is_core_engine: True时finished_variables提供get_variable
        :param finished_variables: 核心引擎上下文或变量列表
        :return: 占位符替换后的XML字符串，命名空间声明位置与原始排版保留；含占位符的CDATA按旧口径转为转义文本
        """
        # 文本级原位替换：不解析不重序列化，完整保留命名空间声明/注释/空白与原始排版，
        # 避免往返改写破坏发往目标服务器的真实报文；按文本段/属性值粒度解析，与JSON字段级行为对齐；
        # 含占位符的CDATA对齐旧ElementTree往返口径：包裹丢弃、内容并入普通文本统一转义
        if not xml_text or not isinstance(xml_text, str):
            return xml_text
        if "${" not in xml_text:
            return xml_text

        def transform(segment: str, kind: str, quote: Optional[str]) -> str:
            """对单个可编辑片段解析占位符，注入值按片段类型决定转义策略。"""
            if "${" not in segment:
                return segment
            if kind == XmlUtils.SEGMENT_CDATA:
                # CDATA是字面量区域，注入值先原样拼入再对整段统一转义一次，
                # 与旧链路解析后按普通文本序列化的结果一致，避免包裹内出现字面实体
                resolved = cls.resolve_string_placeholders(
                    content=segment.removeprefix("<![CDATA[").removesuffix("]]>"),
                    logger_object=logger_object,
                    is_core_engine=is_core_engine,
                    finished_variables=finished_variables,
                )
                return xml_escape(resolved)
            return cls.resolve_string_placeholders(
                content=segment,
                logger_object=logger_object,
                is_core_engine=is_core_engine,
                finished_variables=finished_variables,
                value_formatter=cls.xml_value_formatter(kind, quote),
            )

        return XmlUtils.replace_text_segments(xml_text, transform)

    @classmethod
    def resolve_placeholders(cls, value: Any, logger_object: Callable, is_core_engine: bool = False, finished_variables: Optional[Any] = None) -> Any:
        """
        递归解析str/dict/list中的${...}占位符，全部占位符可数值化且骨架合法时安全求值，否则字符串拼接。

        :param value: 待解析对象
        :param logger_object: 日志回调，签名(str) -> None
        :param is_core_engine: True时finished_variables需提供get_variable
        :param finished_variables: 引擎上下文或StepVariablesBase列表
        :return: 结构形状不变；dict/list/StepVariablesBase为新建对象
        """
        # 特殊分支：以 "{" / "[" 开头且含占位符的 str 先按 JSON 解析——成功则逐字段解析后重新序列化为紧凑 JSON
        # （结构不变、原空白排版不保留），解析失败则原串返回、不做占位符替换；
        # list 中的 StepVariablesBase 按项 model_copy 后仅替换 value，入参对象不被修改；
        # dict/list 递归异常或整体异常时记录日志并返回原值，不向上抛异常
        try:
            if isinstance(value, str):
                if "${" in value and value.startswith(("{", "[")):
                    try:
                        value_json = orjson.loads(value)
                    except orjson.JSONDecodeError:
                        return value

                    def _treatment(node: Any) -> Any:
                        """递归处理JSON反序列化后的dict/list/str中的占位符。"""
                        if isinstance(node, dict):
                            for ck, cv in node.items():
                                node[ck] = _treatment(cv)
                            return node
                        if isinstance(node, list):
                            return [_treatment(item) for item in node]
                        if isinstance(node, str) and "${" in node:
                            return cls.resolve_string_placeholders(
                                content=node,
                                logger_object=logger_object,
                                is_core_engine=is_core_engine,
                                finished_variables=finished_variables,
                            )
                        return node

                    if not isinstance(value_json, (dict, list)):
                        return value
                    return orjson.dumps(_treatment(value_json)).decode("UTF-8")

                return cls.resolve_string_placeholders(
                    content=value,
                    logger_object=logger_object,
                    is_core_engine=is_core_engine,
                    finished_variables=finished_variables
                )

            if isinstance(value, dict):
                try:
                    return {
                        k: cls.resolve_placeholders(
                            value=v,
                            logger_object=logger_object,
                            is_core_engine=is_core_engine,
                            finished_variables=finished_variables
                        )
                        for k, v in value.items()
                    }
                except Exception as e:
                    logger_object(
                        f"【参数替换】解析字典中的占位符时发生异常: \n\t"
                        f"键: {list(value.keys())}\n\t"
                        f"错误描述: {e}\n\t"
                        f"错误类型: {type(e).__name__}\n\t"
                        f"错误时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n\t"
                        f"错误回溯: {traceback.format_exc()}"
                    )
                    return value

            if isinstance(value, list):
                result: List[Any] = []
                for item in value:
                    if isinstance(item, StepVariablesBase):
                        result.append(item.model_copy(update={
                            "value": cls.resolve_placeholders(
                                value=item.value,
                                logger_object=logger_object,
                                is_core_engine=is_core_engine,
                                finished_variables=finished_variables,
                            )
                        }))
                    else:
                        result.append(cls.resolve_placeholders(
                            value=item,
                            logger_object=logger_object,
                            is_core_engine=is_core_engine,
                            finished_variables=finished_variables,
                        ))
                return result
            return value
        except Exception as e:
            logger_object(
                f"【参数替换】解析占位符时发生异常: \n\t"
                f"错误描述: {e}, \n"
                f"错误类型: {type(e).__name__}, \n"
                f"错误时间: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}, \n"
                f"错误回溯: {traceback.format_exc()}\n"
            )
            return value
