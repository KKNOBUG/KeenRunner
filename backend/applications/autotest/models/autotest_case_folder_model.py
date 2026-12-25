# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_case_folder_model.py
@DateTime: 2026/12/25 16:30:00
"""
from tortoise import fields

from backend.applications.base.services.scaffold import (
    MaintainMixin,
    ScaffoldModel,
    TimestampMixin,
)


class AutoTestCaseFolderModel(ScaffoldModel, MaintainMixin, TimestampMixin):
    """用例文件夹主表，parent_id 是目录层级的业务事实源。"""

    project_id = fields.BigIntField(ge=1, description="所属应用ID")
    parent_id = fields.BigIntField(default=0, ge=0, description="父文件夹ID，0表示应用根目录")
    folder_name = fields.CharField(max_length=128, description="文件夹名称")
    order = fields.IntField(default=0, description="同级排序")

    class Meta:
        table = "krun_autotest_case_folder"
        table_description = "API自动化-用例文件夹"
        unique_together = (("project_id", "parent_id", "folder_name"),)


class AutoTestCaseFolderClosureModel(ScaffoldModel, TimestampMixin):
    """目录闭包关系，由主表 parent_id 派生，不允许独立维护。"""

    ancestor_id = fields.BigIntField(ge=1, description="祖先文件夹ID")
    descendant_id = fields.BigIntField(ge=1, description="子孙文件夹ID")
    depth = fields.IntField(default=0, ge=0, description="祖先到子孙的距离，自身为0")

    class Meta:
        table = "krun_autotest_case_folder_closure"
        table_description = "API自动化-用例文件夹闭包关系"
        unique_together = (("ancestor_id", "descendant_id"),)
        indexes = (
            ("ancestor_id", "depth"),
            ("descendant_id", "depth"),
        )
