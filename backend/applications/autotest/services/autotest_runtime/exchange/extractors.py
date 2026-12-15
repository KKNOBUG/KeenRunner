# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : extractors.py
@DateTime: 2025/12/28 16:15
"""
from __future__ import annotations

import re
from typing import Any, Callable, Dict, List, Optional, Tuple, Union
from xml.etree import ElementTree

import orjson
from jsonpath_ng import parse as jsonpath_parse

from backend.applications.autotest.services.autotest_runtime.context import ExchangeContext
from backend.applications.autotest.services.autotest_runtime.util_kv import KvUtils
from backend.common.xpath_utils import XPathUtils

# 二段式JSONPath分隔符：第一段定位外层字段，第二段在该字段内部的JSON继续定位
JSON_STAGE_SEPARATOR: str = "@JSON@"


class Extractors:
    """提取值实现与统一入口：JSON/XML/Text/Headers/Cookies/Form-Data/变量池。"""

    # extract_from_source先按规范化source查EXTRACTORS注册表，未命中时回退到DB/Redis
    # 操作结果（source为请求中配置的variable_name）提取

    @classmethod
    def _extract_json_payload(
            cls,
            *,
            data: Optional[Union[list, dict]],
            expr: Optional[str],
            range_type: str,
            index: Optional[Any],
            operation_type: str,
            empty_message: str,
    ) -> Any:
        """
        从JSON对象根据ALL/SOME与可选index提取。

        :param data: 响应或请求JSON（dict/list）
        :param expr: JSONPath；SOME模式必填
        :param range_type: all或some（已小写）
        :param index: 多匹配列表下标；越界抛ValueError
        :param operation_type: 错误信息前缀（变量提取/断言验证）
        :param empty_message: data为空时的错误文案
        :return: 提取值
        """
        # index仅校验上界（index >= 长度抛ValueError）；负数按Python下标语义取倒数元素；
        # 提取值不是list时忽略index
        if data is None:
            raise ValueError(empty_message)
        if range_type == "all":
            return data
        if not expr:
            raise ValueError(f"【{operation_type}】模式[SOME]下参数[expr]是必须的, 并且需要有效的JSONPath表达式")
        try:
            extract_value = Extractors._resolve_json_path(data=data, expr=expr)
        except Exception as e:
            raise ValueError(str(e)) from e
        if isinstance(extract_value, list) and index is not None:
            try:
                index_int = int(index)
            except (ValueError, TypeError) as e:
                raise ValueError(f"【{operation_type}】参数[index]必须是整数类型, 错误描述: {e}") from e
            if index_int >= len(extract_value):
                raise ValueError(
                    f"【{operation_type}】数组越界, "
                    f"给定索引[{index_int}]不可大于数组长度[{len(extract_value)}]"
                )
            return extract_value[index_int]
        return extract_value

    @classmethod
    def _extract_xml_payload(
            cls,
            *,
            text: Optional[str],
            expr: Optional[str],
            range_type: str,
            index: Optional[Any],
            operation_type: str,
            empty_message: str,
            invalid_xml_message: str,
    ) -> Any:
        """
        从XML文本根据XPath与可选index提取元素文本或序列化片段。

        :param text: XML字符串
        :param expr: XPath；SOME模式必填
        :param range_type: all或some
        :param index: 多匹配下标；缺省取最后一个
        :param operation_type: 错误信息前缀
        :param empty_message: 正文为空时的错误文案
        :param invalid_xml_message: 解析失败时的错误文案前缀
        :return: 叶子元素返回text；有子节点时返回整元素序列化；ALL时返回原文
        """
        # index缺省时取最后一个匹配（兼容按最新节点取值的使用习惯）；负数按Python下标语义取倒数元素
        if not text:
            raise ValueError(empty_message)
        if range_type == "all":
            return text
        if not expr:
            raise ValueError(f"【{operation_type}】模式[SOME]下参数[expr]是必须的, 并且需要有效的XPath表达式")
        try:
            # 兼容默认命名空间/属性路径：统一走query_all，属性返回属性值，元素返回元素值
            values = XPathUtils.query_all(text, expr)
            if not values:
                raise ValueError(f"【{operation_type}】XPath表达式[{expr}]未匹配到元素")
            if index is not None:
                try:
                    index_int = int(index)
                except (ValueError, TypeError) as e:
                    raise ValueError(f"【{operation_type}】参数[index]必须是整数类型, 错误描述: {e}") from e
                if index_int >= len(values):
                    raise ValueError(
                        f"【{operation_type}】数组越界, "
                        f"给定索引[{index_int}]不可大于数组长度[{len(values)}]"
                    )
                return values[index_int]
            return values[-1]
        except ElementTree.ParseError as e:
            raise ValueError(f"{invalid_xml_message}, 错误描述: {e}") from e
        except ValueError:
            raise
        except Exception as e:
            raise ValueError(f"【{operation_type}】XPath表达式[{expr}]执行失败, 错误: {e}") from e

    @classmethod
    def _extract_text_payload(
            cls,
            *,
            text: Optional[str],
            expr: Optional[str],
            range_type: str,
            index: Optional[Any] = None,
            operation_type: str = "变量提取",
            empty_message: str = "内容为空",
    ) -> Any:
        """
        从纯文本根据正则提取匹配串，可选指定分组。

        :param text: 请求或响应正文
        :param expr: 正则表达式；SOME模式必填
        :param range_type: all或some
        :param index: 分组编号；None或0取整个匹配串(group(0))，正整数N取第N个捕获分组(group(N))，负数-1取最后一个分组、-2取倒数第二个分组，以此类推（与JSON/XML负索引语义一致）
        :param operation_type: 错误信息前缀
        :param empty_message: 正文为空时的错误文案
        :return: 匹配到的分组值；ALL时返回原文
        """
        # 使用re.search（取首个匹配）并开启re.S，使.可跨行匹配
        if not text:
            raise ValueError(empty_message)
        if range_type == "all":
            return text
        if not expr:
            raise ValueError(f"【{operation_type}】模式[SOME]下参数[expr]是必须的, 并且需要有效的正则表达式")
        try:
            match = re.search(expr, text, re.S)
            if not match:
                raise ValueError(f"【{operation_type}】正则表达式[{expr}]未匹配到内容")
            if index is None or int(index) == 0:
                return match.group(0)
            index_int = int(index)
            group_count = len(match.groups())
            if index_int < 0:
                # 负数索引：-1 取最后一个分组，-2 取倒数第二个，以此类推
                actual_index = group_count + index_int + 1
                if actual_index <= 0:
                    raise ValueError(
                        f"【{operation_type}】分组索引[{index_int}]超出范围, 正则表达式共有[{group_count}]个分组(可用范围: -{group_count}~-1 或 0~{group_count})"
                    )
                return match.group(actual_index)
            if index_int > group_count:
                raise ValueError(
                    f"【{operation_type}】分组索引[{index_int}]超出范围, 正则表达式共有[{group_count}]个分组(可用范围: 0~{group_count})"
                )
            return match.group(index_int)
        except re.error as e:
            raise ValueError(f"【{operation_type}】正则表达式执行失败, 错误描述: {e}") from e

    @classmethod
    def _extract_mapping_payload(
            cls,
            *,
            data: Optional[Dict[str, Any]],
            expr: Optional[str],
            range_type: str,
            operation_type: str,
            empty_message: str,
            miss_message: str,
    ) -> Any:
        """
        从Headers/Cookies等映射根据JSONPath提取。

        :param data: 映射字典
        :param expr: JSONPath；SOME模式必填
        :param range_type: all或some
        :param operation_type: 错误信息前缀
        :param empty_message: 映射为空时的错误文案
        :param miss_message: 提取异常消息为空时的兜底文案
        :return: 提取值；ALL时返回整个映射
        """
        if not data:
            raise ValueError(empty_message)
        if range_type == "all":
            return data
        if not expr:
            raise ValueError(f"【{operation_type}】模式[SOME]下参数[expr]是必须的, 并且需要有效JSONPath表达式")
        try:
            return Extractors._resolve_json_path(data=data, expr=expr)
        except Exception as e:
            raise ValueError(str(e) or miss_message) from e

    @classmethod
    def _quote_non_ascii_identifiers(cls, expr: str) -> str:
        """
        将点号子段中的非ASCII键名改写为括号字符串形式。

        :param expr: 原始JSONPath表达式
        :return: 改写后的表达式
        """
        # jsonpath-ng词法器的标识符规则仅接受ASCII字母/下划线，中文等键名（如 $.部门名称）
        # 在词法阶段即被拒绝；括号字符串形式为标准JSONPath写法且可正常解析；字符串字面量
        # （如过滤器中的比较值）不参与改写，避免破坏原语义
        parts = re.split(r"('(?:[^'\\]|\\.)*'|\"(?:[^\"\\]|\\.)*\")", expr)
        for i in range(0, len(parts), 2):
            parts[i] = re.sub(
                r"(\.{1,2})(\w+)",
                lambda m: m.group(0) if m.group(2).isascii() else (
                    f"{m.group(1)}['{m.group(2)}']" if m.group(1) == ".." else f"['{m.group(2)}']"
                ),
                parts[i],
            )
        return "".join(parts)

    @classmethod
    def _find_json_path_values(cls, *, data: Any, expr: str) -> List[Any]:
        """
        按JSONPath查找全部匹配值，非ASCII键名解析失败时改写后重试。

        :param data: 待查找的JSON对象(dict/list)
        :param expr: 以$开头的JSONPath表达式
        :return: 命中值列表，未命中为空列表
        :raises ValueError: 表达式解析失败
        """
        # jsonpath-ng词法器仅接受ASCII字母/下划线，中文等非ASCII键名（如 $.部门名称）
        # 在词法阶段即被拒绝；改写为['键名']后重试，仍失败按原错误抛出
        try:
            json_path_expr = jsonpath_parse(expr)
        except Exception as first_error:
            try:
                json_path_expr = jsonpath_parse(cls._quote_non_ascii_identifiers(expr))
            except Exception:
                raise ValueError(f"【JSONPath表达式】执行失败, {first_error}") from first_error
        return [match.value for match in json_path_expr.find(data)]

    @classmethod
    def _split_json_stage_expr(cls, expr: str) -> Tuple[str, Optional[str]]:
        """
        拆分二段式JSONPath表达式，字符串字面量内的分隔符不参与拆分。

        :param expr: 原始JSONPath表达式，可含outer@JSON@inner两段形式
        :return: (第一段表达式, 第二段表达式)；单段表达式第二段为None
        :raises ValueError: 分隔符多于一个、两侧表达式为空
        """
        # 引号状态机逐字符扫描，避免过滤器中的字符串字面量（如 [?(@.name=='a@JSON@b')]）被误拆
        segments: List[str] = []
        quote: str = ""
        escaped: bool = False
        start: int = 0
        index: int = 0
        while index < len(expr):
            char = expr[index]
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif quote:
                if char == quote:
                    quote = ""
            elif char in ("'", '"'):
                quote = char
            elif expr.startswith(JSON_STAGE_SEPARATOR, index):
                segments.append(expr[start:index])
                index += len(JSON_STAGE_SEPARATOR)
                start = index
                continue
            index += 1
        segments.append(expr[start:])
        if len(segments) == 1:
            return expr, None
        if len(segments) > 2:
            raise ValueError(
                f"【JSONPath表达式】二段式写法仅支持一个{JSON_STAGE_SEPARATOR}分隔符, "
                f"当前出现{len(segments) - 1}个"
            )
        outer_expr: str = segments[0].strip()
        inner_expr: str = segments[1].strip()
        if not outer_expr or not inner_expr:
            raise ValueError(f"【JSONPath表达式】二段式写法{JSON_STAGE_SEPARATOR}两侧表达式不允许为空")
        # 第二段允许省略$.前缀（与数据源报文替换口径一致），缺失时补齐
        if not inner_expr.startswith("$"):
            inner_expr = "$." + inner_expr
        return outer_expr, inner_expr

    @staticmethod
    def _resolve_json_stage_data(value: Any, *, outer_expr: str) -> Union[dict, list]:
        """
        将第一段取值转换为第二段JSONPath的查找数据。

        :param value: 第一段JSONPath取到的值
        :param outer_expr: 第一段表达式，仅用于错误文案
        :return: 解析后的dict或list
        :raises ValueError: 取值不是JSON字符串、JSON解析失败或类型不支持
        """
        # 外层字段常以字符串承载转义JSON，解析后交给第二段；本身是对象/数组时直接作为第二段数据
        if isinstance(value, str):
            text = value.strip()
            if not text.startswith(("{", "[")):
                raise ValueError(
                    f"【JSONPath表达式】第一段[{outer_expr}]的取值不是JSON字符串, 无法执行第二段"
                )
            try:
                return orjson.loads(text)
            except orjson.JSONDecodeError as e:
                raise ValueError(
                    f"【JSONPath表达式】第一段[{outer_expr}]的取值不是有效JSON, 错误描述: {e}"
                ) from e
        if isinstance(value, (dict, list)):
            return value
        raise ValueError(
            f"【JSONPath表达式】第一段[{outer_expr}]的取值类型为{type(value).__name__}, "
            f"二段式提取仅支持JSON字符串、对象或数组"
        )

    @classmethod
    def _resolve_json_path(cls, data: Any, expr: str) -> Any:
        """
        使用JSONPath表达式从data中取值，支持标准单段与outer@JSON@inner二段式写法。

        :param data: 待取值的对象(dict/list或嵌套结构)
        :param expr: 非空字符串，单段如$.a.b、$.data[0].id；二段式如$.payload@JSON@$.name
        :return: 单匹配时返回该值，多匹配时返回值的列表
        :raises ValueError: 表达式非法、分段不完整、任一段未匹配或第一段取值无法参与第二段查找
        """
        # 单段：单匹配返回该值，多匹配返回值的列表；二段式：第一段必须唯一命中，
        # 取值为JSON字符串时解析后交给第二段，为对象/数组时直接作为第二段数据源
        expr = str(expr).strip()
        if not expr:
            raise ValueError(f"【JSONPath表达式】必须是非空字符串")
        if not expr.startswith("$"):
            raise ValueError(f"【JSONPath表达式】必须以$.字符开头")
        if data is None:
            raise ValueError(f"【JSONPath表达式】数据源不允许为空")

        outer_expr, inner_expr = cls._split_json_stage_expr(expr)
        if inner_expr is None:
            values = cls._find_json_path_values(data=data, expr=expr)
            if not values:
                raise ValueError(f"【JSONPath表达式】匹配失败, 请检查数据源是否包含表达式")
            return values[0] if len(values) == 1 else values

        outer_values = cls._find_json_path_values(data=data, expr=outer_expr)
        if not outer_values:
            raise ValueError(
                f"【JSONPath表达式】第一段[{outer_expr}]匹配失败, 请检查数据源是否包含该字段"
            )
        if len(outer_values) > 1:
            raise ValueError(
                f"【JSONPath表达式】第一段[{outer_expr}]命中{len(outer_values)}个值, "
                f"二段式写法要求第一段唯一命中"
            )
        inner_data = cls._resolve_json_stage_data(value=outer_values[0], outer_expr=outer_expr)
        values = cls._find_json_path_values(data=inner_data, expr=inner_expr)
        if not values:
            raise ValueError(
                f"【JSONPath表达式】第二段[{inner_expr}]匹配失败, 请检查第一段字段内是否包含该路径"
            )
        return values[0] if len(values) == 1 else values

    @classmethod
    def extract_from_source(
            cls,
            *,
            source: str,
            expr: Optional[str],
            range_type: Optional[str] = "SOME",
            index: Optional[Any] = None,
            response_text: Optional[str] = None,
            response_json: Optional[Union[list, dict]] = None,
            response_headers: Optional[Dict[str, Any]] = None,
            response_cookies: Optional[Dict[str, Any]] = None,
            request_text: Optional[str] = None,
            request_json: Optional[Union[list, dict]] = None,
            request_headers: Optional[Dict[str, Any]] = None,
            request_cookies: Optional[Dict[str, Any]] = None,
            request_form_data: Optional[Dict[str, Any]] = None,
            session_variables_lookup: Optional[Dict[str, Any]] = None,
            operation_type: str = "变量提取",
    ) -> Any:
        """
        从source指定来源根据表达式提取值，未命中注册表时回退DB/Redis逻辑。

        :param source: 来源类型或DB/Redis的variable_name
        :param expr: 提取表达式（JSONPath/XPath/正则）
        :param range_type: ALL返回整段数据，SOME根据expr取值
        :param index: 多匹配结果列表下标；越界抛ValueError
        :param response_text: 响应正文
        :param response_json: 响应JSON，或DB/Redis操作结果
        :param response_headers: 响应头
        :param response_cookies: 响应Cookie
        :param request_text: 请求正文
        :param request_json: 请求JSON
        :param request_headers: 请求头
        :param request_cookies: 请求Cookie映射
        :param request_form_data: 请求Form-Data/X-WWW-Form-Urlencoded合并映射
        :param session_variables_lookup: 变量池字典
        :param operation_type: 错误信息前缀
        :return: 提取得到的值
        :raises ValueError: 来源不被允许、表达式未匹配或索引越界
        """
        # 取数顺序：注册表查表 → Cookie头补齐 → DB/Redis操作结果回退；均不匹配时抛
        # ValueError，错误文案区分「存储变量未找到」与「数据源类型不允许」
        # source键统一去空白+小写后查注册表，兼容调用方传入大小写/空白差异
        range_type_n: str = (range_type or "SOME").strip().lower()
        source_key: str = (source or "").strip().lower()
        # Cookie头未单独传入时从请求头补齐，保证request cookie提取与真实请求一致
        resolved_request_cookies = request_cookies
        if resolved_request_cookies is None and request_headers:
            resolved_request_cookies = KvUtils.parse_cookie_header(request_headers)

        ctx = ExchangeContext(
            response_text=response_text,
            response_json=response_json,
            response_headers=response_headers,
            response_cookies=response_cookies,
            request_text=request_text,
            request_json=request_json,
            request_headers=request_headers,
            request_cookies=resolved_request_cookies,
            request_form_data=request_form_data,
            session_lookup=session_variables_lookup,
        )
        extractor = EXTRACTORS.get(source_key)
        if extractor is not None:
            return extractor(ctx, expr, range_type_n, index, operation_type)

        # 数据库/Redis 请求步骤：source 为「请求」里配置的 variable_name；response_json 为 List[Dict]
        # 注册表未命中：尝试按DB/Redis操作结果回退（response_json为操作结果列表而非报文）
        source_strip: str = (source or "").strip()
        if source_strip and isinstance(response_json, list) and response_json:
            all_operates_response_safe: bool = all(
                isinstance(op_resp, dict) and (
                        "variable_name" in op_resp or "sql_data" in op_resp or "redis_data" in op_resp
                )
                for op_resp in response_json
            )
            expr_executive_data: Any = None
            is_redis_response: bool = any(
                isinstance(op_resp, dict) and "redis_data" in op_resp for op_resp in response_json
            )
            for op_resp in response_json:
                if isinstance(op_resp, dict) and source_strip in op_resp.get("variable_name", []):
                    # 同名存储变量不break：后执行的操作覆盖先执行的(与变量池同名覆盖语义一致)；
                    # 执行异常的操作sql_data/redis_data为None，不视为覆盖，保留前序有效数据
                    if "redis_data" in op_resp:
                        op_data: Any = op_resp["redis_data"]
                    else:
                        op_data: Any = op_resp.get("sql_data")
                    if op_data is not None:
                        expr_executive_data = op_data
            if expr_executive_data is not None:
                return Extractors._extract_json_payload(
                    data=expr_executive_data,
                    expr=expr,
                    range_type=range_type_n,
                    index=index,
                    operation_type=operation_type,
                    empty_message=f"【{operation_type}】未找到可提取的执行结果数据",
                )
            if all_operates_response_safe:
                step_label = "Redis具体操作" if is_redis_response else "数据库具体操作"
                raise ValueError(
                    f"【{operation_type}】未找到存储变量[{source_strip}]对应的执行结果, "
                    f"请与「{step_label}」中的 variable_name 一致"
                )

        raise ValueError(f"【{operation_type}】数据源源类型 {source} 不被允许")


def _register_extractors() -> Dict[str, Callable[..., Any]]:
    """
    构建source规范化键到提取函数的注册表。

    :return: source_key -> (ctx, expr, range_type, index, operation_type) -> Any
    """
    E = Extractors

    def json_side(side: str) -> Callable[..., Any]:
        """注册JSON侧请求/响应提取器；返回的_run根据侧从ctx取JSON并提取。"""

        def _run(ctx: ExchangeContext, expr: Optional[str], range_type: str, index: Any, operation_type: str) -> Any:
            """从请求或响应JSON根据表达式提取。"""
            data = ctx.response_json if side == "response" else ctx.request_json
            label = "响应" if side == "response" else "请求"
            return E._extract_json_payload(
                data=data, expr=expr, range_type=range_type, index=index,
                operation_type=operation_type,
                empty_message=f"【{operation_type}】{label}内容不是有效的JSON数据",
            )

        return _run

    def xml_side(side: str) -> Callable[..., Any]:
        """注册XML侧请求/响应提取器；返回的_run根据侧从ctx取文本并提取。"""

        def _run(ctx: ExchangeContext, expr: Optional[str], range_type: str, index: Any, operation_type: str) -> Any:
            """从请求或响应XML文本根据表达式提取。"""
            text = ctx.response_text if side == "response" else ctx.request_text
            label = "响应" if side == "response" else "请求"
            return E._extract_xml_payload(
                text=text, expr=expr, range_type=range_type, index=index,
                operation_type=operation_type,
                empty_message=f"【{operation_type}】{label}内容不是有效的XML数据",
                invalid_xml_message=f"【{operation_type}】{label}内容不是有效的XML格式",
            )

        return _run

    def text_side(side: str) -> Callable[..., Any]:
        """注册Text侧请求/响应提取器；返回的_run根据侧从ctx取文本并提取。"""

        def _run(ctx: ExchangeContext, expr: Optional[str], range_type: str, index: Any, operation_type: str) -> Any:
            """从请求或响应纯文本根据表达式提取，index指定正则分组编号。"""
            text = ctx.response_text if side == "response" else ctx.request_text
            label = "响应" if side == "response" else "请求"
            return E._extract_text_payload(
                text=text,
                expr=expr,
                range_type=range_type,
                index=index,
                operation_type=operation_type,
                empty_message=f"【{operation_type}】{label}内容不是有效的Text数据",
            )

        return _run

    def mapping_side(attr: str, empty: str, miss_prefix: str) -> Callable[..., Any]:
        """注册Headers/Cookies等映射字段提取器；返回的_run从ctx.attr取值。"""

        def _run(ctx: ExchangeContext, expr: Optional[str], range_type: str, index: Any, operation_type: str) -> Any:
            """从映射字段根据表达式提取。"""
            data = getattr(ctx, attr)
            return E._extract_mapping_payload(
                data=data, expr=expr, range_type=range_type,
                operation_type=operation_type,
                empty_message=f"【{operation_type}】{empty}",
                miss_message=f"【{operation_type}】{miss_prefix}: {expr}",
            )

        return _run

    def session_vars(ctx: ExchangeContext, expr: Optional[str], range_type: str, index: Any, operation_type: str) -> Any:
        """从变量池session_lookup根据JSONPath取值。"""
        if not expr:
            raise ValueError(f"【{operation_type}】模式[SOME]下参数[expr]是必须的, 并且需要是有效JSONPath表达式")
        if ctx.session_lookup is None:
            raise ValueError(f"【{operation_type}】变量池未提供")
        if not isinstance(ctx.session_lookup, dict):
            raise ValueError(
                f"【{operation_type}】变量池类型不被允许: {type(ctx.session_lookup)}; "
                f"仅支持 Dict[str, Any] 并使用 JSONPath 取值"
            )
        try:
            return E._resolve_json_path(data=ctx.session_lookup, expr=expr)
        except Exception as e:
            raise ValueError(str(e) or f"【{operation_type}】变量池 JSONPath匹配失败: {expr}") from e

    return {
        # 报文侧：response/request × json/xml/text；映射侧：headers/cookie/form-data；变量池两个别名
        "response json": json_side("response"),
        "request json": json_side("request"),
        "response xml": xml_side("response"),
        "request xml": xml_side("request"),
        "response text": text_side("response"),
        "request text": text_side("request"),
        "response headers": mapping_side(
            "response_headers", "响应 Headers 为空", "响应 Headers JSONPath匹配失败"
        ),
        "request headers": mapping_side(
            "request_headers", "请求 Headers 为空", "请求 Headers JSONPath匹配失败"
        ),
        "response cookie": mapping_side(
            "response_cookies", "响应 Cookies 为空", "响应 Cookies JSONPath匹配失败"
        ),
        "request cookie": mapping_side(
            "request_cookies", "请求 Cookies 为空", "请求 Cookies JSONPath匹配失败"
        ),
        "request form-data": mapping_side(
            "request_form_data", "请求 Form-Data 为空", "请求 Form-Data JSONPath匹配失败"
        ),
        "session_variables": session_vars,
        "变量池": session_vars,
    }


# 规范化 source 键 -> 提取可调用对象；由 extract_from_source 优先查表
EXTRACTORS: Dict[str, Callable[..., Any]] = _register_extractors()
