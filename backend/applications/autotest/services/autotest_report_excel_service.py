# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_report_excel_service
@DateTime: 2026/12/24 11:00
"""
from typing import Any, Dict, List, Sequence

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.worksheet import Worksheet

__all__ = ["ReportExcelService"]


class ReportExcelService:
    """执行报告 Excel 导出：按历史记录/执行报告抽屉的列表口径生成工作簿。"""

    HISTORY_SHEET_NAME: str = "执行历史"
    BATCH_SHEET_NAME: str = "执行报告"
    TASK_BATCH_SHEET_NAME: str = "任务执行历史"
    TASK_SCRIPT_SHEET_NAME: str = "任务执行列表"

    HEADER_FILL = PatternFill(fill_type="solid", fgColor="FFFFFF00")
    HEADER_FONT = Font(name="微软雅黑", size=12, bold=True)
    CELL_FONT = Font(name="微软雅黑", size=12)
    CELL_ALIGNMENT = Alignment(horizontal="center", vertical="center", wrap_text=True)
    CELL_BORDER = Border(
        left=Side(style="thin", color="FF000000"),
        right=Side(style="thin", color="FF000000"),
        top=Side(style="thin", color="FF000000"),
        bottom=Side(style="thin", color="FF000000"),
    )
    ROW_HEIGHT: int = 40
    COLUMN_WIDTH_MIN: int = 10
    COLUMN_WIDTH_MAX: int = 60

    @classmethod
    def build_history_workbook(cls, rows: List[Dict[str, Any]]) -> Workbook:
        """
        生成执行历史工作簿：一行 = 一次执行（批次代表行）。

        :param rows: search_reports 返回的执行维度报告行
        :return: 填充完成的工作簿
        """
        columns: Sequence[str] = (
            "序号", "脚本名称", "数据源", "通过率",
            "执行结果", "执行环境", "执行人员", "执行耗时", "执行时间", "批次标识", "报告标识",
        )
        values: List[List[Any]] = [
            [
                index,
                row.get("case_name") or "",
                cls._dataset_text(row),
                row.get("step_pass_ratio") or "",
                cls._case_state_text(row.get("case_state")),
                cls._involve_envs_text(row),
                row.get("created_user") or "",
                row.get("case_elapsed") or "",
                row.get("case_st_time") or "",
                row.get("batch_code") or "",
                row.get("report_code") or "",
            ]
            for index, row in enumerate(rows, start=1)
        ]
        return cls._build_workbook(cls.HISTORY_SHEET_NAME, columns, values)

    @classmethod
    def build_batch_workbook(cls, rows: List[Dict[str, Any]]) -> Workbook:
        """
        生成执行报告工作簿：一行 = 同批次内一条数据源报告。

        :param rows: search_batch_reports 返回的报告行
        :return: 填充完成的工作簿
        """
        columns: Sequence[str] = (
            "序号", "脚本名称", "数据源", "通过率",
            "执行结果", "执行环境", "执行人员", "执行耗时", "执行时间", "批次标识", "报告标识",
        )
        values: List[List[Any]] = [
            [
                index,
                row.get("case_name") or "",
                cls._dataset_text(row),
                row.get("step_pass_ratio") or "",
                cls._case_state_text(row.get("case_state")),
                cls._involve_envs_text(row),
                row.get("created_user") or "",
                row.get("case_elapsed") or "",
                row.get("case_st_time") or "",
                row.get("batch_code") or "",
                row.get("report_code") or "",
            ]
            for index, row in enumerate(rows, start=1)
        ]
        return cls._build_workbook(cls.BATCH_SHEET_NAME, columns, values)

    @classmethod
    def build_task_batch_workbook(cls, rows: List[Dict[str, Any]]) -> Workbook:
        """
        生成任务执行历史工作簿：一行 = 一次任务执行的批次汇总。

        :param rows: export_task_batches 返回的批次汇总行
        :return: 填充完成的工作簿
        """
        columns: Sequence[str] = (
            "序号", "任务名称", "执行结果", "用例数量", "成功数量", "失败数量", "通过率",
            "执行环境", "执行人员", "执行时间", "结束时间", "执行耗时", "批次标识"
        )
        values: List[List[Any]] = [
            [
                index,
                row.get("task_name") or "",
                cls._status_text(row.get("task_exec_status")),
                row.get("task_bind_script") or 0,
                row.get("task_exec_passed") or 0,
                row.get("task_exec_failed") or 0,
                cls._pass_rate_text(row.get("task_pass_rate")),
                cls._involve_envs_text(row),
                row.get("created_user") or "",
                cls._elapsed_text(row.get("task_elapsed")),
                row.get("task_st_time") or "",
                row.get("task_ed_time") or "",
                row.get("batch_code") or "",
            ]
            for index, row in enumerate(rows, start=1)
        ]
        return cls._build_workbook(cls.TASK_BATCH_SHEET_NAME, columns, values)

    @classmethod
    def build_task_script_workbook(cls, rows: List[Dict[str, Any]]) -> Workbook:
        """
        生成任务执行列表工作簿：一行 = 批次内一个脚本。

        :param rows: export_batch_scripts 返回的脚本汇总行
        :return: 填充完成的工作簿
        """
        columns: Sequence[str] = (
            "用例ID", "用例名称", "执行结果", "执行次数",  "通过率",
            "执行环境", "执行人员", "执行耗时", "执行时间", "结束时间",
        )
        values: List[List[Any]] = [
            [
                row.get("case_id") if row.get("case_id") is not None else "",
                row.get("case_name") or "",
                cls._status_text(row.get("case_exec_status")),
                row.get("case_execute_count") or 0,
                cls._pass_rate_text(row.get("case_pass_rate")),
                cls._involve_envs_text(row),
                row.get("created_user") or "",
                cls._elapsed_text(row.get("case_elapsed")),
                row.get("case_st_time") or "",
                row.get("case_ed_time") or "",
            ]
            for index, row in enumerate(rows, start=1)
        ]
        return cls._build_workbook(cls.TASK_SCRIPT_SHEET_NAME, columns, values)

    @staticmethod
    def _status_text(value: Any) -> str:
        """状态展示文案：枚举与字符串原样输出。"""
        return "" if value is None else str(value)

    @staticmethod
    def _pass_rate_text(value: Any) -> str:
        """把通过率数值格式化为百分比文本。"""
        if value is None or value == "":
            return ""
        try:
            return f"{float(value):.2f}%"
        except (TypeError, ValueError):
            return str(value)

    @staticmethod
    def _elapsed_text(value: Any) -> str:
        """把秒数格式化为前端表格同口径的耗时文本。"""
        try:
            seconds: float = float(value)
        except (TypeError, ValueError):
            return ""
        if seconds <= 0:
            return "-"
        if seconds < 60:
            return f"{seconds:.2f}s"
        minutes: int = int(seconds // 60)
        return f"{minutes}m{seconds - minutes * 60:.1f}s"

    @staticmethod
    def _case_state_text(case_state: Any) -> str:
        """执行结果展示文案：兼容布尔与存量字符串形态。"""
        if case_state is True or case_state == "true":
            return "成功"
        if case_state is False or case_state == "false":
            return "失败"
        return ""

    @staticmethod
    def _dataset_text(row: Dict[str, Any]) -> str:
        """数据源展示文案：多数据源批次行展示场景数，单报告行展示数据源名称。"""
        if row.get("has_multiple_dataset"):
            return f"{row.get('dataset_count') or 0} 个数据场景"
        return row.get("dataset_name") or "未使用数据源"

    @staticmethod
    def _involve_envs_text(row: Dict[str, Any]) -> str:
        """涉及环境展示文案：按名称去空白后以顿号连接。"""
        envs = row.get("involve_envs")
        if not isinstance(envs, list):
            return ""
        return "、".join(str(env).strip() for env in envs if str(env).strip())

    @classmethod
    def _build_workbook(cls, sheet_name: str, columns: Sequence[str], rows: List[List[Any]]) -> Workbook:
        """
        按统一表头与样式生成单页工作簿。

        :param sheet_name: 页签名
        :param columns: 表头
        :param rows: 数据行
        :return: 工作簿
        """
        workbook = Workbook()
        sheet: Worksheet = workbook.active
        sheet.title = sheet_name
        sheet.append(list(columns))
        for row in rows:
            normalized: List[Any] = ["" if value is None else value for value in row]
            sheet.append(normalized)
            # 用例/数据源等字段来自用户输入，强制按文本写入，避免 "=" 开头被Excel当作公式执行
            for column_index, value in enumerate(normalized, start=1):
                if isinstance(value, str) and value.startswith(("=", "+", "-", "@")):
                    sheet.cell(row=sheet.max_row, column=column_index).data_type = "s"
        cls._style_sheet(sheet, len(columns), len(rows))
        return workbook

    @classmethod
    def _style_sheet(cls, sheet: Worksheet, column_count: int, row_count: int) -> None:
        """
        应用表头样式、单元格边框与列宽自适应。

        :param sheet: 目标页签
        :param column_count: 列数
        :param row_count: 数据行数
        """
        sheet.row_dimensions[1].height = cls.ROW_HEIGHT
        for cell in sheet[1]:
            cell.font = cls.HEADER_FONT
            cell.fill = cls.HEADER_FILL
            cell.alignment = cls.CELL_ALIGNMENT
            cell.border = cls.CELL_BORDER
        for row in sheet.iter_rows(min_row=2, max_row=row_count + 1, max_col=column_count):
            sheet.row_dimensions[row[0].row].height = cls.ROW_HEIGHT
            for cell in row:
                cell.font = cls.CELL_FONT
                cell.alignment = cls.CELL_ALIGNMENT
                cell.border = cls.CELL_BORDER
        for column_index in range(1, column_count + 1):
            max_length: int = max(
                len(str(sheet.cell(row=row_index, column=column_index).value or ""))
                for row_index in range(1, row_count + 2)
            )
            width: int = min(max(max_length + 2, cls.COLUMN_WIDTH_MIN), cls.COLUMN_WIDTH_MAX)
            sheet.column_dimensions[get_column_letter(column_index)].width = width
