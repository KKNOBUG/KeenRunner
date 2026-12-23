# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : xml_utils.py
@DateTime: 2026/10/23
"""
from __future__ import annotations

import io
import re
import threading
from dataclasses import dataclass
from typing import Callable, Iterable, List, Optional, Tuple
from xml.etree import ElementTree
from xml.sax.saxutils import quoteattr

__all__ = ["ParsedXml", "XmlUtils"]


@dataclass(frozen=True)
class ParsedXml:
    root: ElementTree.Element
    namespaces: Tuple[Tuple[str, str], ...] = ()
    declaration: Optional[str] = None


class XmlUtils:
    # 剥离可避免 ElementTree 对“Unicode 字符串携带 encoding 声明”的限制，也便于解析后原样回填。
    _DECLARATION_RE = re.compile(r"^\s*(<\?xml[^>]*\?>)\s*", re.IGNORECASE)
    # 传输封装头之后的真实 XML 起点：优先 XML 声明，其次行首标签，最后兼容同行拼接标签
    _XML_DECLARATION_RE = re.compile(r"<\?xml(?=[\s?>])", re.IGNORECASE)
    _XML_LINE_START_TAG_RE = re.compile(r"(?m)^[ \t]*(<[A-Za-z_][\w:.-]*(?:\s|/?>))")
    _XML_INLINE_START_TAG_RE = re.compile(r"(?:^|\})[ \t]*(<[A-Za-z_][\w:.-]*(?:\s|/?>))")
    # 起始标签内未被引号包裹的占位符（如 Ccy=${Amt}）
    _PLACEHOLDER_RE = re.compile(r"\$\{[^}]+}")
    # ElementTree 内部保留前缀：ns0/ns1/...，不允许业务侧注册
    _RESERVED_PREFIX_RE = re.compile(r"^ns\d+$", re.IGNORECASE)
    # register_namespace 操作进程级 _namespace_map，序列化期间串行化并恢复现场
    _namespace_lock = threading.RLock()

    # ==================== 解析 ====================

    @classmethod
    def split_declaration(cls, xml_text: str) -> Tuple[Optional[str], str]:
        """
        拆分 XML 声明与正文。

        :param xml_text: 原始 XML 文本
        :return: (声明文本或None, 去掉声明后的正文)
        """
        if not isinstance(xml_text, str):
            return None, ""
        matched = cls._DECLARATION_RE.match(xml_text)
        if not matched:
            return None, xml_text
        return matched.group(1), xml_text[matched.end():]

    @classmethod
    def collect_namespaces(cls, xml_text: str) -> Tuple[Tuple[str, str], ...]:
        """
        按文档声明顺序收集 (prefix, uri) 列表，保留默认命名空间前缀""。

        :param xml_text: XML 正文（不含声明）
        :return: 命名空间映射元组；解析失败时返回空元组
        """
        if not xml_text or not xml_text.strip():
            return ()
        try:
            events = ElementTree.iterparse(
                io.BytesIO(xml_text.encode("utf-8")),
                events=("start-ns",),
            )
            return tuple(element for _, element in events)
        except (ElementTree.ParseError, ValueError, OSError):
            return ()

    @classmethod
    def find_xml_start(cls, xml_text: str) -> int:
        """
        定位真实 XML 文档起点，忽略传输封装头、签名域等前置内容。

        :param xml_text: 完整报文文本
        :return: XML 起点下标；未找到返回 -1
        """
        if not isinstance(xml_text, str) or not xml_text:
            return -1
        declaration = cls._XML_DECLARATION_RE.search(xml_text)
        if declaration:
            return declaration.start()
        line_tag = cls._XML_LINE_START_TAG_RE.search(xml_text)
        if line_tag:
            return line_tag.start(1)
        inline_tag = cls._XML_INLINE_START_TAG_RE.search(xml_text)
        if inline_tag:
            return inline_tag.start(1)
        return -1

    @classmethod
    def split_xml_message(cls, xml_text: str) -> Tuple[str, str]:
        """
        将完整报文拆为传输封装前缀与真实 XML 文档。

        :param xml_text: 完整报文文本
        :return: (封装前缀, XML文档)；未识别到XML时返回(原文, "")
        """
        if not isinstance(xml_text, str) or not xml_text:
            return "", ""
        start = cls.find_xml_start(xml_text)
        if start < 0:
            return xml_text, ""
        return xml_text[:start], xml_text[start:]

    @classmethod
    def parse(cls, xml_text: str) -> ParsedXml:
        """
        解析 XML 文本，保留声明、注释与处理指令。

        :param xml_text: 原始 XML 文本
        :return: ParsedXml 解析结果
        :raises ElementTree.ParseError: XML 非法或内容为空
        """
        declaration, body = cls.split_declaration(xml_text)
        if not body or not body.strip():
            raise ElementTree.ParseError("XML content is empty")
        # insert_comments/insert_pis：默认解析器会丢弃注释与处理指令，导致报文被静默改写；
        # 这两类节点在报文签名/审计场景可能需要保留，因此显式保留。
        parser = ElementTree.XMLParser(
            target=ElementTree.TreeBuilder(insert_comments=True, insert_pis=True)
        )
        root = ElementTree.fromstring(body, parser=parser)
        return ParsedXml(
            root=root,
            namespaces=cls.collect_namespaces(body),
            declaration=declaration,
        )

    # ==================== 序列化 ====================

    @classmethod
    def serialize(
            cls,
            root: ElementTree.Element,
            *,
            namespaces: Optional[Iterable[Tuple[str, str]]] = None,
            declaration: Optional[str] = None,
            include_declaration: bool = True,
    ) -> str:
        """
        序列化 XML 根节点，保留默认命名空间/原始前缀/未使用的命名空间声明并可选回填 XML 声明。

        :param root: XML 根节点
        :param namespaces: 原始 (prefix, uri) 列表；为空时由 ElementTree 自行处理
        :param declaration: 原始 XML 声明
        :param include_declaration: 是否输出 XML 声明
        :return: XML 文本
        """
        namespace_items = tuple(namespaces or ())
        root_tag = root.tag if isinstance(root.tag, str) else ""
        root_uri = root_tag[1:].split("}", 1)[0] if root_tag.startswith("{") else None

        preferred_root_prefix: Optional[str] = "" if root_uri else None
        if root_uri:
            for prefix, uri in namespace_items:
                if uri != root_uri:
                    continue
                preferred_root_prefix = "" if (prefix == "" or cls._RESERVED_PREFIX_RE.match(prefix or "")) else prefix
                break

        namespace_map = getattr(ElementTree, "_namespace_map", None)
        previous_map = dict(namespace_map) if isinstance(namespace_map, dict) else None
        with cls._namespace_lock:
            try:
                registered_uris: set = set()
                used_prefixes: dict = {}
                for prefix, uri in namespace_items:
                    if not uri or prefix == "xml":
                        continue
                    if uri == root_uri and preferred_root_prefix is not None:
                        prefix = preferred_root_prefix
                    if prefix == "" and uri != root_uri:
                        continue
                    if cls._RESERVED_PREFIX_RE.match(prefix or ""):
                        continue
                    if uri in registered_uris:
                        continue
                    if prefix in used_prefixes and used_prefixes[prefix] != uri:
                        continue
                    try:
                        ElementTree.register_namespace(prefix, uri)
                        used_prefixes[prefix] = uri
                        registered_uris.add(uri)
                    except ValueError:
                        continue
                if root_uri and root_uri not in registered_uris:
                    try:
                        ElementTree.register_namespace(preferred_root_prefix or "", root_uri)
                    except ValueError:
                        pass
                body = ElementTree.tostring(root, encoding="unicode")
            finally:
                # 恢复进程级命名空间映射，避免不同报文/线程之间前缀互相污染
                if previous_map is not None:
                    namespace_map.clear()
                    namespace_map.update(previous_map)

        body = cls.restore_unused_namespaces(body, namespace_items, root_uri)
        if declaration and include_declaration:
            return f"{declaration}{body}"
        return body

    @classmethod
    def restore_unused_namespaces(
            cls,
            body: str,
            namespace_items: Tuple[Tuple[str, str], ...],
            root_uri: Optional[str],
    ) -> str:
        """
        把原文声明过但序列化后丢失的未使用命名空间补回根节点起始标签。

        :param body: ElementTree序列化后的XML正文
        :param namespace_items: 原始按文档顺序收集的(prefix, uri)列表
        :param root_uri: 根节点命名空间URI，无命名空间时为None
        :return: 补回未使用命名空间声明后的XML正文
        """
        if not namespace_items or not body.startswith("<"):
            return body
        tag_end = body.find(">")
        if tag_end == -1:
            return body
        start_tag = body[:tag_end]
        self_closing = start_tag.endswith("/")
        if self_closing:
            start_tag = start_tag[:-1]

        existing = re.findall(r'xmlns(?::([\w.-]+))?="([^"]*)"', start_tag)
        present_pairs = {(prefix, uri) for prefix, uri in existing}
        present_uris = {uri for _, uri in existing}
        present_prefixes = {prefix: uri for prefix, uri in existing}

        additions: List[str] = []
        added_uris: set = set()
        added_prefixes: dict = {}
        for prefix, uri in namespace_items:
            if not uri or prefix == "xml" or cls._RESERVED_PREFIX_RE.match(prefix or ""):
                continue
            if (prefix, uri) in present_pairs or uri in present_uris or uri in added_uris:
                continue
            if prefix == "" and uri != root_uri:
                continue
            if present_prefixes.get(prefix, uri) != uri or added_prefixes.get(prefix, uri) != uri:
                continue
            declaration = f"xmlns:{prefix}={quoteattr(uri)}" if prefix else f"xmlns={quoteattr(uri)}"
            additions.append(declaration)
            added_uris.add(uri)
            added_prefixes[prefix] = uri

        if not additions:
            return body
        insertion = " " + " ".join(additions)
        closing = "/>" if self_closing else ">"
        return f"{start_tag}{insertion}{closing}{body[tag_end + 1:]}"

    # ==================== 文本级原位替换 ====================

    SEGMENT_TEXT = "text"
    SEGMENT_ATTRIBUTE = "attribute"
    SEGMENT_CDATA = "cdata"
    SEGMENT_COMMENT = "comment"
    SEGMENT_PI = "pi"
    # 起始标签内未被引号包裹的占位符（属性值/标签结构的模板补全位）
    SEGMENT_TAG = "tag"

    # 起始标签内的属性值：= 后跟双引号或单引号包裹的内容，仅捕获值本身用于原位替换
    _ATTR_VALUE_RE = re.compile(r"""=\s*(?:"([^"]*)"|'([^']*)')""")

    @classmethod
    def replace_text_segments(cls, xml_text: str, transform: Callable[[str, str, Optional[str]], str]) -> str:
        """
        在原始XML文本上原位替换可编辑片段，其余字节原样保留，不做解析与重序列化。

        :param xml_text: 原始XML文本
        :param transform: 片段替换回调，入参为(片段文本, 片段类型, 属性引号字符)；类型为SEGMENT系列常量，
                          CDATA传入含包裹标记的完整区域，其余片段为内容本身；属性值引号为对应引号字符，
                          其余片段为None；返回替换后文本，返回原值表示该片段不变
        :return: 仅可编辑片段被替换、其余字节与原文完全一致的XML文本
        """
        if not xml_text:
            return xml_text
        edits: List[Tuple[int, int, str]] = []
        index = 0
        length = len(xml_text)
        while index < length:
            if xml_text[index] != "<":
                next_tag = xml_text.find("<", index)
                segment_end = length if next_tag == -1 else next_tag
                cls.collect_segment_edit(xml_text, index, segment_end, cls.SEGMENT_TEXT, None, transform, edits)
                index = segment_end
                continue
            if xml_text.startswith("<!--", index):
                close = xml_text.find("-->", index + 4)
                if close == -1:
                    cls.collect_segment_edit(xml_text, index, length, cls.SEGMENT_TEXT, None, transform, edits)
                    break
                cls.collect_segment_edit(xml_text, index + 4, close, cls.SEGMENT_COMMENT, None, transform, edits)
                index = close + 3
            elif xml_text.startswith("<![CDATA[", index):
                close = xml_text.find("]]>", index + 9)
                if close == -1:
                    cls.collect_segment_edit(xml_text, index, length, cls.SEGMENT_TEXT, None, transform, edits)
                    break
                cls.collect_segment_edit(xml_text, index, close + 3, cls.SEGMENT_CDATA, None, transform, edits)
                index = close + 3
            elif xml_text.startswith("<?", index):
                close = xml_text.find("?>", index + 2)
                if close == -1:
                    cls.collect_segment_edit(xml_text, index, length, cls.SEGMENT_TEXT, None, transform, edits)
                    break
                cls.collect_segment_edit(xml_text, index + 2, close, cls.SEGMENT_PI, None, transform, edits)
                index = close + 2
            elif xml_text.startswith("<!", index):
                index = cls.scan_declaration_end(xml_text, index)
            else:
                tag_end = cls.scan_tag_end(xml_text, index)
                if tag_end == -1:
                    cls.collect_segment_edit(xml_text, index, length, cls.SEGMENT_TEXT, None, transform, edits)
                    break
                if not xml_text.startswith("</", index):
                    cls.collect_attribute_edits(xml_text, index, tag_end, transform, edits)
                index = tag_end
        if not edits:
            return xml_text
        for start, end, replacement in sorted(edits, key=lambda item: item[0], reverse=True):
            xml_text = xml_text[:start] + replacement + xml_text[end:]
        return xml_text

    @staticmethod
    def collect_segment_edit(
            xml_text: str,
            start: int,
            end: int,
            kind: str,
            quote: Optional[str],
            transform: Callable[[str, str, Optional[str]], str],
            edits: List[Tuple[int, int, str]],
    ) -> None:
        """
        对单个可编辑片段调用transform并在发生变化时记录替换区间。

        :param xml_text: 原始XML文本
        :param start: 片段起始下标
        :param end: 片段结束下标（不含）
        :param kind: 片段类型，SEGMENT系列常量
        :param quote: 属性引号字符，非属性片段为None
        :param transform: 片段替换回调
        :param edits: 替换区间收集列表，原地追加(start, end, 替换文本)
        :return: None
        """
        segment = xml_text[start:end]
        replacement = transform(segment, kind, quote)
        if replacement != segment:
            edits.append((start, end, replacement))

    @classmethod
    def collect_attribute_edits(
            cls,
            xml_text: str,
            tag_start: int,
            tag_end: int,
            transform: Callable[[str, str, Optional[str]], str],
            edits: List[Tuple[int, int, str]],
    ) -> None:
        """
        扫描起始标签内各属性值与未加引号的占位符并记录替换区间，标签名/属性名/引号/空白不动。

        :param xml_text: 原始XML文本
        :param tag_start: 起始标签起始下标
        :param tag_end: 起始标签结束下标（含>之后）
        :param transform: 片段替换回调
        :param edits: 替换区间收集列表，原地追加
        :return: None
        """
        quoted_ranges: List[Tuple[int, int]] = []
        for matched in cls._ATTR_VALUE_RE.finditer(xml_text, tag_start, tag_end):
            if matched.group(1) is not None:
                quote, value_start, value_end = '"', matched.start(1), matched.end(1)
            else:
                quote, value_start, value_end = "'", matched.start(2), matched.end(2)
            quoted_ranges.append((value_start, value_end))
            cls.collect_segment_edit(xml_text, value_start, value_end, cls.SEGMENT_ATTRIBUTE, quote, transform, edits)
        for matched in cls._PLACEHOLDER_RE.finditer(xml_text, tag_start, tag_end):
            if any(start <= matched.start() and matched.end() <= end for start, end in quoted_ranges):
                continue
            cls.collect_segment_edit(xml_text, matched.start(), matched.end(), cls.SEGMENT_TAG, None, transform, edits)

    @staticmethod
    def scan_tag_end(xml_text: str, start: int) -> int:
        """
        从起始标签扫描到真正的>边界，引号内的>不视为边界。

        :param xml_text: 原始XML文本
        :param start: 标签起始下标（指向<）
        :return: >之后一位的下标；未找到闭合>时返回-1
        """
        quote: Optional[str] = None
        index = start + 1
        length = len(xml_text)
        while index < length:
            char = xml_text[index]
            if quote is not None:
                if char == quote:
                    quote = None
            elif char in ('"', "'"):
                quote = char
            elif char == ">":
                return index + 1
            index += 1
        return -1

    @staticmethod
    def scan_declaration_end(xml_text: str, start: int) -> int:
        """
        扫描DOCTYPE等声明的结束边界，兼容内部子集方括号与引号内的>。

        :param xml_text: 原始XML文本
        :param start: 声明起始下标（指向<）
        :return: 声明结束>之后一位的下标；未闭合时返回文本末尾
        """
        quote: Optional[str] = None
        depth = 0
        index = start + 2
        length = len(xml_text)
        while index < length:
            char = xml_text[index]
            if quote is not None:
                if char == quote:
                    quote = None
            elif char in ('"', "'"):
                quote = char
            elif char == "[":
                depth += 1
            elif char == "]":
                depth -= 1
            elif char == ">" and depth == 0:
                return index + 1
            index += 1
        return length
