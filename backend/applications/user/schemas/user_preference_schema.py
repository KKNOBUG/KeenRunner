# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : user_preference_schema.py
@DateTime: 2026/12/18
"""
from typing import Dict, Optional

from pydantic import BaseModel, Field, field_validator

# 界面偏好键白名单：新增键时同批更新本表与前端 DEFAULT_PREFERENCES，
# 后端只落库已知键，历史行缺键由默认值补齐（expand-only，不改旧数据）
APPEARANCE_DEFAULTS: Dict[str, object] = {
    "themeMode": "auto",
    "primaryColor": "#F4511E",
    "layoutMode": "vertical",
    "showHeader": True,
    "showBreadcrumb": True,
    "showSidebar": True,
    "showTags": True,
    "showFooter": False,
    "watermarkEnabled": False,
    "watermarkText": "",
    "floatingAssistant": False,
    "reduceMotion": False,
}

BOOLEAN_PREFERENCE_KEYS: frozenset = frozenset({
    "showHeader", "showBreadcrumb", "showSidebar", "showTags", "showFooter",
    "watermarkEnabled", "floatingAssistant", "reduceMotion",
})

# 枚举型偏好的合法取值（与前端 THEME_MODE_OPTIONS / LAYOUT_PRESETS 同口径）
THEME_MODE_VALUES: frozenset = frozenset({"light", "dark", "auto"})
LAYOUT_MODE_VALUES: frozenset = frozenset({"vertical", "double", "horizontal"})


class UserPreferenceBase(BaseModel):
    """用户界面偏好公共字段。"""

    preference_key: str = Field(default="appearance", max_length=64, description="偏好分组标识")

    @field_validator("preference_key", mode="before")
    @classmethod
    def _normalize_key(cls, value):
        """分组标识去空白并转小写，空值回落默认分组。"""
        if value is None:
            return "appearance"
        text = str(value).strip().lower()
        return text or "appearance"


class UserPreferenceSelect(UserPreferenceBase):
    """查询用户界面偏好入参。"""


class UserPreferenceSave(UserPreferenceBase):
    """保存用户界面偏好入参（字段级合并，未提交的键保持原值）。"""

    preference_value: Dict[str, object] = Field(..., description="偏好内容(仅包含需要更新的键)")
    preference_version: Optional[int] = Field(default=None, ge=1, description="偏好结构版本号")

    @field_validator("preference_value")
    @classmethod
    def _validate_value(cls, value: Dict[str, object]):
        """
        校验偏好内容只包含白名单键，且取值类型/枚举合法。

        :param value: 前端提交的偏好字典
        :return: 去除首尾空白后的偏好字典
        """
        if not isinstance(value, dict):
            raise ValueError("参数[preference_value]必须为对象")
        if not value:
            raise ValueError("参数[preference_value]不允许为空")
        unknown_keys = [key for key in value if key not in APPEARANCE_DEFAULTS]
        if unknown_keys:
            raise ValueError(f"不支持的偏好项: {', '.join(sorted(unknown_keys))}")
        for key, item in value.items():
            if key in BOOLEAN_PREFERENCE_KEYS:
                if not isinstance(item, bool):
                    raise ValueError(f"参数[{key}]必须为布尔类型")
            elif key == "themeMode":
                if item not in THEME_MODE_VALUES:
                    raise ValueError(f"参数[themeMode]取值范围: {'/'.join(sorted(THEME_MODE_VALUES))}")
            elif key == "layoutMode":
                if item not in LAYOUT_MODE_VALUES:
                    raise ValueError(f"参数[layoutMode]取值范围: {'/'.join(sorted(LAYOUT_MODE_VALUES))}")
            elif key == "primaryColor":
                text = str(item or "").strip().upper()
                if len(text) != 7 or not text.startswith("#"):
                    raise ValueError("参数[primaryColor]必须为 #RRGGBB 格式")
                int(text[1:], 16)
                value[key] = text
            elif key == "watermarkText":
                if not isinstance(item, str):
                    raise ValueError("参数[watermarkText]必须为字符串")
                if len(item) > 40:
                    raise ValueError("参数[watermarkText]长度不能超过40")
        return value


class UserPreferenceReset(UserPreferenceBase):
    """重置用户界面偏好入参（删除该分组，读取时回落默认值）。"""
