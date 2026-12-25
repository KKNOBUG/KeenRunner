# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_case_model.py
@DateTime: 2025/12/28 16:15
"""
from tortoise import fields

from backend.applications.base.services.scaffold import (
    MaintainMixin,
    ReserveFields,
    ScaffoldModel,
    StateModel,
    TimestampMixin,
    UpperCharField,
    unique_identify,
)
from backend.enums import AutoTestCaseType, AutoTestCaseAttr, AutoTestSessionTransfer


class AutoTestCaseModel(ScaffoldModel, MaintainMixin, TimestampMixin, StateModel, ReserveFields):
    case_name = fields.CharField(max_length=255, index=True, description="用例名称")
    case_desc = fields.CharField(max_length=2048, null=True, description="用例描述")
    # case_tags 存储为List[int]格式, 每个元素都是AutoTestTagModel表记录的主键
    case_tags = fields.JSONField(default=None, null=True, description="用例所属标签")
    case_type = fields.CharEnumField(AutoTestCaseType, default=None, null=True, description="用例所属类型")
    case_attr = fields.CharEnumField(AutoTestCaseAttr, default=None, null=True, description="用例所属属性")
    case_code = fields.CharField(max_length=64, default=unique_identify, unique=True, description="用例标识代码")
    case_steps = fields.IntField(default=0, ge=0, description="用例步骤数量")
    case_state = fields.BooleanField(null=True, description="用例执行状态")
    case_version = fields.IntField(default=1, ge=1, description="用例更新版本")
    case_project = fields.IntField(default=1, ge=1, index=True, description="用例所属应用")
    # 仅保存目录ID；目录路径由闭包关系计算，NULL表示应用根目录
    case_folder_id = fields.BigIntField(null=True, default=None, ge=1, description="用例所属文件夹ID")
    case_last_time = fields.DatetimeField(null=True, description="用例最后一次执行时间")
    # session_variables 存储为List[Dict[str, Any]]格式, 每个元素均包含key、value、desc项
    session_variables = fields.JSONField(default=None, null=True, description="会话变量(初始变量池)")
    # session_transfer 为用例级全局设置, 仅数据源条数>1时有意义; 启用时同一轮次内下一条数据源执行前不清空变量池, 前序变量累积覆盖传递, 跨轮次重置回初始池
    session_transfer = fields.CharEnumField(AutoTestSessionTransfer, default=AutoTestSessionTransfer.DISABLE, description="变量池传递开关")
    # owner_user 创建时等于创建人员created_user, 修改时不记录、用例转让时记录实际操作人员
    owner_user = UpperCharField(max_length=16, default=None, null=True, index=True, description="用例所属人员")

    class Meta:
        table = "krun_autotest_case"
        table_description = "自动化测试-用例信息表"
        unique_together = (
            ("case_project", "case_name", "case_type", "owner_user"),
        )
        indexes = (
            ("case_project", "state", "created_time"),
            ("case_project", "case_name", "case_type"),
            ("case_project", "case_name", "state"),
            ("case_project", "owner_user", "state"),
            ("case_folder_id", "state"),
            ("case_name", "state"),
        )
        ordering = ["-updated_time"]

    def __str__(self):
        return f"AutoTestCaseModel(case_name={self.case_name}, case_type={self.case_type}, case_code={self.case_code})"
