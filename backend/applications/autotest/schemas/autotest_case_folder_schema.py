# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_case_folder_schema.py
@DateTime: 2026/12/25 16:30:00
"""
from typing import Optional

from pydantic import BaseModel, Field, field_validator, model_validator


class AutoTestCaseFolderCreate(BaseModel):
    """新建用例文件夹入参。"""

    project_id: int = Field(..., ge=1, description="所属应用ID")
    parent_id: int = Field(default=0, ge=0, description="父文件夹ID，0表示应用根目录")
    folder_name: str = Field(..., max_length=128, description="文件夹名称")
    order: int = Field(default=0, description="同级排序")

    @field_validator("folder_name", mode="before")
    @classmethod
    def _validate_folder_name(cls, value):
        """文件夹名称去空白且不能为空。"""
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("参数[folder_name]不允许为空")
        return value


class AutoTestCaseFolderUpdate(BaseModel):
    """重命名或调整用例文件夹排序入参。"""

    folder_id: int = Field(..., ge=1, description="文件夹ID")
    folder_name: Optional[str] = Field(None, max_length=128, description="文件夹名称")
    order: Optional[int] = Field(None, description="同级排序")

    @field_validator("folder_name", mode="before")
    @classmethod
    def _validate_folder_name(cls, value):
        """文件夹名称去空白且不能为空。"""
        if isinstance(value, str):
            value = value.strip()
            if not value:
                raise ValueError("参数[folder_name]不允许为空")
        return value

    @model_validator(mode="after")
    def _validate_update_fields(self) -> "AutoTestCaseFolderUpdate":
        """至少提交一个可更新字段。"""
        if self.folder_name is None and self.order is None:
            raise ValueError("参数[folder_name/order]不允许同时为空")
        return self


class AutoTestCaseFolderSearch(BaseModel):
    """应用及文件夹树查询入参，支持按层加载和服务端搜索。"""

    project_id: Optional[int] = Field(None, ge=1, description="所属应用ID")
    parent_id: Optional[int] = Field(None, ge=0, description="父文件夹ID")
    keyword: Optional[str] = Field(None, max_length=128, description="应用或文件夹名称关键字")
    page: int = Field(default=1, ge=1, description="页码")
    page_size: int = Field(default=100, ge=1, le=500, description="每页数量")

    @field_validator("keyword", mode="before")
    @classmethod
    def _normalize_keyword(cls, value):
        """搜索关键字去首尾空白。"""
        return value.strip() if isinstance(value, str) else value
