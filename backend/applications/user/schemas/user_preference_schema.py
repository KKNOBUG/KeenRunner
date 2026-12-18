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
    # 无障碍：全局灰度
    "grayscale": False,
    # 顶栏
    "headerBgColor": "",
    "headerTextColor": "",
    "headerGradient": False,
    # 侧边栏
    "sidebarCollapsed": False,
    "sidebarLogo": True,
    "sidebarBgColor": "",
    "sidebarTextColor": "",
    "sidebarActiveBgColor": "",
    "sidebarGradient": False,
    "sidebarAccordion": True,
    # 面包屑
    "breadcrumbIcon": True,
    "breadcrumbSeparator": "/",
    # 标签栏
    "tagsIcon": False,
    "tagsDraggable": False,
    "tagsStyle": "card",
    # 底栏
    "footerBgColor": "",
    "footerTextColor": "",
    "footerGradient": False,
    # 智能悬浮球
    "assistantSize": 72,
    "assistantOpacity": 100,
    "assistantSide": "right",
    "assistantOffset": 62,
    "assistantIdleFade": True,
    # 通用
    "watermarkEnabled": False,
    "watermarkText": "",
    "watermarkFontSize": 12,
    "floatingAssistant": False,
    "reduceMotion": False,
}

BOOLEAN_PREFERENCE_KEYS: frozenset = frozenset({
    "showHeader", "showBreadcrumb", "showSidebar", "showTags", "showFooter",
    "grayscale", "headerGradient", "sidebarCollapsed", "sidebarLogo",
    "sidebarGradient", "sidebarAccordion", "breadcrumbIcon", "tagsIcon", "tagsDraggable",
    "footerGradient", "watermarkEnabled", "floatingAssistant", "reduceMotion",
    "assistantIdleFade",
})

# 颜色类偏好键：空串表示跟随主题，其余按 #RRGGBB 校验
COLOR_PREFERENCE_KEYS: frozenset = frozenset({
    "primaryColor",
    "headerBgColor", "headerTextColor",
    "sidebarBgColor", "sidebarTextColor", "sidebarActiveBgColor",
    "footerBgColor", "footerTextColor",
})

# 枚举型偏好的合法取值（与前端 THEME_MODE_OPTIONS / LAYOUT_PRESETS 同口径）
THEME_MODE_VALUES: frozenset = frozenset({"light", "dark", "auto"})
LAYOUT_MODE_VALUES: frozenset = frozenset({"vertical", "double", "horizontal"})
TAGS_STYLE_VALUES: frozenset = frozenset({"card", "line"})
ASSISTANT_SIDE_VALUES: frozenset = frozenset({"left", "right"})

# 悬浮球数值偏好：键 -> (下限, 上限)，与前端 ASSISTANT_*_RANGE 同口径
ASSISTANT_NUMERIC_RANGES: Dict[str, tuple] = {
    "assistantSize": (48, 120),
    "assistantOpacity": (60, 100),
    "assistantOffset": (8, 92),
}
BREADCRUMB_SEPARATOR_VALUES: frozenset = frozenset({"/", ">", "·", "→"})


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
            elif key == "tagsStyle":
                if item not in TAGS_STYLE_VALUES:
                    raise ValueError(f"参数[tagsStyle]取值范围: {'/'.join(sorted(TAGS_STYLE_VALUES))}")
            elif key == "breadcrumbSeparator":
                if item not in BREADCRUMB_SEPARATOR_VALUES:
                    raise ValueError(f"参数[breadcrumbSeparator]取值范围: {'/'.join(sorted(BREADCRUMB_SEPARATOR_VALUES))}")
            elif key in COLOR_PREFERENCE_KEYS:
                # 空串表示跟随主题：允许清空自定义色，其余必须是 #RRGGBB
                text = str(item or "").strip().upper()
                if text == "":
                    value[key] = ""
                    continue
                if len(text) != 7 or not text.startswith("#"):
                    raise ValueError(f"参数[{key}]必须为空或 #RRGGBB 格式")
                int(text[1:], 16)
                value[key] = text
            elif key == "watermarkText":
                if not isinstance(item, str):
                    raise ValueError("参数[watermarkText]必须为字符串")
                if len(item) > 40:
                    raise ValueError("参数[watermarkText]长度不能超过40")
            elif key == "assistantSide":
                if item not in ASSISTANT_SIDE_VALUES:
                    raise ValueError(f"参数[assistantSide]取值范围: {'/'.join(sorted(ASSISTANT_SIDE_VALUES))}")
            elif key in ASSISTANT_NUMERIC_RANGES:
                if isinstance(item, bool) or not isinstance(item, int):
                    raise ValueError(f"参数[{key}]必须为整数")
                low, high = ASSISTANT_NUMERIC_RANGES[key]
                if not low <= item <= high:
                    raise ValueError(f"参数[{key}]取值范围: {low}~{high}")
            elif key == "watermarkFontSize":
                # 布尔在 Python 里是 int 的子类，需显式排除
                if isinstance(item, bool) or not isinstance(item, int):
                    raise ValueError("参数[watermarkFontSize]必须为整数")
                if not 10 <= item <= 30:
                    raise ValueError("参数[watermarkFontSize]取值范围: 10~30")
        return value


class UserPreferenceReset(UserPreferenceBase):
    """重置用户界面偏好入参（删除该分组，读取时回落默认值）。"""
