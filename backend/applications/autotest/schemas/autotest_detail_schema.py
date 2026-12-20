# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_detail_schema
@DateTime: 2025/11/27 10:42
"""
from typing import Optional, List, Dict, Any, Type, Union

import orjson
from pydantic import BaseModel, Field, field_validator, model_validator

from backend.applications.autotest.schemas.autotest_step_schema import StepVariablesBase
from backend.applications.base.services.scaffold import UpperStr
from backend.enums import AutoTestStepType, HTTPMethod, AutoTestReqArgsType, AutoTestAssertionOperation

NON_DICT_TYPE: Type = Optional[Dict[str, Any]]
NON_LIST_DICT_TYPE: Type = Optional[List[Dict[str, Any]]]


class DataBaseOperates(BaseModel):
    """步骤执行明细中的单条数据库操作字段模型。"""

    index: int = Field(..., ge=0, description="数据库操作序号")
    env_name: str = Field(..., max_length=128, description="数据库操作环境名称")
    name: str = Field(..., max_length=128, description="数据库操作名称")
    expr: str = Field(..., max_length=4096, description="数据库操作SQL语句")
    project_id: int = Field(..., ge=1, description="所属应用ID")
    project_name: str = Field(..., max_length=128, description="所属应用名称")
    variable_name: List[str] = Field(..., description="存储变量名称")
    config_name: str = Field(..., max_length=128, description="所属环境配置名称")
    database_name: str = Field(..., max_length=128, description="所属数据库名称")
    desc: Optional[str] = Field(None, max_length=2048, description="数据库操作描述")


class RedisOperates(BaseModel):
    """步骤执行明细中的单条Redis操作字段模型。"""

    index: int = Field(..., ge=0, description="Redis操作序号")
    env_name: str = Field(..., max_length=128, description="Redis操作环境名称")
    name: str = Field(..., max_length=128, description="Redis操作名称")
    expr: str = Field(..., max_length=4096, description="Redis命令")
    project_id: int = Field(..., ge=1, description="所属应用ID")
    project_name: str = Field(..., max_length=128, description="所属应用名称")
    variable_name: List[str] = Field(..., description="存储变量名称")
    config_name: str = Field(..., max_length=128, description="所属环境配置名称")
    database_name: str = Field(..., max_length=128, description="Redis库编号")
    desc: Optional[str] = Field(None, max_length=2048, description="Redis操作描述")


class ConditionsBase(BaseModel):
    """条件循环判断基础字段模型。"""

    condition_expr: str = Field(..., max_length=128, description="条件表达式")
    condition_compare: str = Field(..., max_length=128, description="条件比较符")
    condition_value: Optional[Any] = Field(None, description="条件比对值")

    @field_validator("condition_compare", mode="before")
    @classmethod
    def _validate_condition_compare(cls, v: Any) -> str:
        """
        校验并规范化条件比较符为AutoTestAssertionOperation枚举值。

        :param v: 原始比较符
        :return: 规范化后的比较符字符串
        """
        if v is None or (isinstance(v, str) and not str(v).strip()):
            raise ValueError("参数[condition_compare]不允许为空")
        return AutoTestAssertionOperation(str(v).strip()).value


class AutoTestDetailReqBase(BaseModel):
    """步骤执行明细请求字段基础模型。"""

    request_url: Optional[str] = Field(default=None, max_length=2048, description="请求地址")
    request_port: Optional[str] = Field(default=None, max_length=16, description="请求端口")
    request_method: Optional[HTTPMethod] = Field(default=None, max_length=16, description="请求方法")

    request_project_id: Optional[int] = Field(default=None, ge=1, description="请求应用ID")
    request_args_type: Optional[AutoTestReqArgsType] = Field(default=None, description="请求参数类型")
    request_config_name: Optional[str] = Field(default=None, max_length=128, description="请求环境配置名称")
    request_config_mode: Optional[str] = Field(default=None, max_length=64, description="请求环境配置逻辑标识")
    request_env_name: Optional[str] = Field(default=None, max_length=128, description="请求环境名称")

    request_header: NON_DICT_TYPE = Field(default=None, description="请求头信息")
    request_params: NON_DICT_TYPE = Field(default=None, description="请求路径参数")
    request_form_data: NON_DICT_TYPE = Field(default=None, description="请求表单数据")
    request_form_file: NON_DICT_TYPE = Field(default=None, description="请求文件路径")
    request_form_urlencoded: NON_DICT_TYPE = Field(default=None, description="请求键值对数据")
    request_body: NON_DICT_TYPE = Field(default=None, description="请求体数据(JSON)")
    request_text: Optional[str] = Field(default=None, description="请求体数据(Raw)")


class AutoTestDetailResBase(BaseModel):
    """步骤执行明细响应字段基础模型。"""

    response_cookie: NON_DICT_TYPE = Field(default=None, description="响应信息(cookies)")
    response_header: NON_DICT_TYPE = Field(default=None, description="响应信息(headers)")
    response_body: Union[NON_DICT_TYPE, NON_LIST_DICT_TYPE] = Field(default=None, description="响应信息(body)")
    response_text: Optional[str] = Field(default=None, description="响应信息(text)")
    response_elapsed: Optional[str] = Field(default=None, max_length=16, description="响应信息(elapsed)")


class AutoTestDetailVarBase(BaseModel):
    """步骤执行明细变量/断言/操作快照基础字段模型。"""

    loop_conditions: Optional[ConditionsBase] = Field(default=None, description="条件循环判断条件")

    # 条件分支快照：仅记录本次命中的那一条（列表长度通常为1）；branch_index 给子步骤归属用
    branch_items: NON_LIST_DICT_TYPE = Field(default=None, description="本次命中的条件分支快照(仅命中项,不含子步骤)")
    branch_index: Optional[int] = Field(default=None, ge=0, description="所属分支序号快照(条件分支子步骤)")
    branch_match: Optional[int] = Field(default=None, ge=0, description="本次命中的分支序号快照(条件分支父步骤)")
    session_variables: Optional[List[StepVariablesBase]] = Field(default=None, description="会话变量(所有步骤的执行结果持续累积)")
    defined_variables: Optional[List[StepVariablesBase]] = Field(default=None, description="定义变量(用户自定义、引用函数的结果)")
    extract_variables: NON_LIST_DICT_TYPE = Field(default=None, description="提取变量(从请求控制器、上下文中提取、执行代码结果)")
    assert_validators: NON_LIST_DICT_TYPE = Field(default=None, description="断言规则(支持对数据对象进行不同表达式的断言验证)")
    database_operates: Optional[List[DataBaseOperates]] = Field(default=None, description="数据库请求操作列表")
    redis_operates: Optional[List[RedisOperates]] = Field(default=None, description="Redis请求操作列表")
    datagram_field_compare: NON_LIST_DICT_TYPE = Field(default=None, description="报文比对配置列表")
    step_exec_logger: Optional[str] = Field(default=None, description="步骤执行日志")
    step_exec_except: Optional[str] = Field(default=None, description="步骤错误描述")

    @field_validator(
        "session_variables",
        "defined_variables",
        "extract_variables",
        "assert_validators",
        "datagram_field_compare",
        "branch_items",
        mode="before",
    )
    @classmethod
    def _validate_empty_list_to_none(cls, v: Any) -> Any:
        """
        声明字段为空数组时归一为null值。

        :param v: 原始值
        :return: 空数组时返回None，其余原样返回
        """
        if isinstance(v, list) and not v:
            return None
        return v

    @field_validator("step_exec_logger", mode="before")
    @classmethod
    def _validate_step_exec_logger(cls, v: Any) -> Optional[str]:
        """
        将step_exec_logger规范为多行文本或null。

        :param v: 原始日志字段
        :return: 规范化后的日志文本
        """
        if v is None:
            return None
        if isinstance(v, list):
            out = [str(x) for x in v if x is not None and str(x) != ""]
            return "\n".join(out) if out else None
        text = str(v).strip()
        return text or None

    @field_validator('database_operates', 'redis_operates', mode='before')
    @classmethod
    def _validate_database_operates(cls, v):
        """
        将单条database_operates对象包装为列表。

        :param v: 原始值
        :return: 列表形式或原值
        """
        if v is None:
            return None
        if isinstance(v, dict):
            return [v]
        if isinstance(v, list):
            return v or None
        return v

    @model_validator(mode='before')
    @classmethod
    def _validate_json_fields(cls, v):
        """
        将嵌套模型/复杂字段转为可JSON序列化结构；失败时置空并写入step_exec_logger。

        :param v: 原始入参字典或其它类型
        :return: 规范化后的入参
        """
        if not isinstance(v, dict):
            return v
        executive_logger: List[str] = []
        loop_conditions_value: Optional[ConditionsBase] = v.get("loop_conditions")
        if loop_conditions_value:
            try:
                if isinstance(loop_conditions_value, dict):
                    v["loop_conditions"] = loop_conditions_value
                elif isinstance(loop_conditions_value, dict):
                    v["loop_conditions"] = loop_conditions_value.model_dump()
            except Exception as e:
                v["loop_conditions"] = None
                executive_logger.append(f"参数[loop_conditions]标准化失败, 无法写入, 已置空, 错误描述: {e}")

        branch_items_value = v.get("branch_items")
        if branch_items_value:
            try:
                v["branch_items"] = orjson.loads(orjson.dumps(branch_items_value))
            except Exception as e:
                v["branch_items"] = None
                executive_logger.append(f"参数[branch_items]标准化失败, 无法写入, 已置空, 错误描述: {e}")

        session_variables_value: Optional[List[StepVariablesBase]] = v.get("session_variables")
        if session_variables_value:
            try:
                v["session_variables"] = [
                    item.model_dump() if hasattr(item, "model_dump") else item
                    for item in session_variables_value
                ]
            except Exception as e:
                v["session_variables"] = None
                executive_logger.append(f"参数[session_variables]标准化失败, 无法写入, 已置空, 错误描述: {e}")

        defined_variables_value: Optional[List[StepVariablesBase]] = v.get("defined_variables")
        if defined_variables_value:
            try:
                v["defined_variables"] = [
                    item.model_dump() if hasattr(item, "model_dump") else item
                    for item in defined_variables_value
                ]
            except Exception as e:
                v["defined_variables"] = None
                executive_logger.append(f"参数[defined_variables]标准化失败, 无法写入, 已置空, 错误描述: {e}")

        extract_variables_value: Optional[List[Dict[str, Any]]] = v.get("extract_variables")
        if extract_variables_value:
            try:
                v["extract_variables"] = orjson.loads(orjson.dumps(extract_variables_value))
            except Exception as e:
                v["extract_variables"] = None
                executive_logger.append(f"参数[extract_variables]标准化失败, 无法写入, 已置空, 错误描述: {e}")

        assert_validators_value: Optional[List[Dict[str, Any]]] = v.get("assert_validators")
        if assert_validators_value:
            try:
                v["assert_validators"] = orjson.loads(orjson.dumps(assert_validators_value))
            except Exception as e:
                v["assert_validators"] = None
                executive_logger.append(f"参数[assert_validators]标准化失败, 无法写入, 已置空, 错误描述: {e}")

        database_operates_value: Optional[List[Dict[str, Any]]] = v.get("database_operates")
        if database_operates_value:
            try:
                v["database_operates"] = orjson.loads(orjson.dumps(database_operates_value))
            except Exception as e:
                v["database_operates"] = None
                executive_logger.append(f"参数[database_operates]标准化失败, 无法写入, 已置空, 错误描述: {e}")

        datagram_field_compare_value = v.get("datagram_field_compare")
        if datagram_field_compare_value:
            try:
                v["datagram_field_compare"] = [
                    item.model_dump() if hasattr(item, "model_dump") else item
                    for item in datagram_field_compare_value
                ]
            except Exception as e:
                v["datagram_field_compare"] = None
                executive_logger.append(f"参数[datagram_field_compare]标准化失败, 无法写入, 已置空, 错误描述: {e}")

        if executive_logger:
            base = v.get("step_exec_logger")
            extra = "\n".join(str(x) for x in executive_logger if x is not None and str(x) != "")
            if extra:
                if base is None or base == "":
                    v["step_exec_logger"] = extra
                elif isinstance(base, list):
                    base_list = [str(x) for x in base if x is not None and str(x) != ""]
                    v["step_exec_logger"] = "\n".join(base_list + [str(x) for x in executive_logger])
                else:
                    v["step_exec_logger"] = f"{base}\n{extra}"

        return v


class AutoTestDetailBase(AutoTestDetailReqBase, AutoTestDetailVarBase, AutoTestDetailResBase):
    """步骤执行明细公共字段。"""

    quote_case_id: Optional[int] = Field(default=None, ge=1, description="引用公共脚本/引用公共接口ID")
    step_st_time: Optional[str] = Field(default=None, max_length=255, description="步骤执行开始时间")
    step_ed_time: Optional[str] = Field(default=None, max_length=255, description="步骤执行结束时间")
    step_elapsed: Optional[str] = Field(default=None, max_length=16, description="步骤执行消耗时间")
    loop_cycles: Optional[int] = Field(default=None, le=100, description="循环执行圈数")
    loop_path: Optional[str] = Field(default=None, max_length=255, description="循环路径(外层到内层轮次, 以/分隔)")

    code: Optional[str] = Field(default=None, description="执行代码(Python)")
    wait: Optional[float] = Field(default=None, ge=0, description="等待控制")
    loop_mode: Optional[Any] = Field(default=None, description="循环模式类型")
    loop_maximums: Optional[int] = Field(default=None, ge=1, description="最大循环次数")
    loop_interval: Optional[float] = Field(default=None, ge=0, description="每次循环间隔时间")
    loop_iterable: Optional[str] = Field(default=None, max_length=512, description="循环对象来源")
    loop_on_error: Optional[Any] = Field(default=None, description="循环执行失败时的处理策略")
    loop_timeout: Optional[float] = Field(default=None, ge=0, description="条件循环超时时间")
    loop_index: Optional[str] = Field(default=None, max_length=64, description="循环索引变量名")
    loop_key: Optional[str] = Field(default=None, max_length=64, description="循环键名变量名")
    loop_value: Optional[str] = Field(default=None, max_length=64, description="循环数据变量名")
    database_searched: Optional[bool] = Field(default=None, description="数据库请求查到即止开关")
    redis_searched: Optional[bool] = Field(default=None, description="Redis请求查到即止开关")
    state: Optional[int] = Field(default=0, description="状态")

    # 参数化驱动：本步骤执行使用的数据集名称和该步骤的数据快照，记录在明细中
    dataset_name: Optional[str] = Field(default=None, max_length=255, description="数据源名称")
    dataset_snapshot: Optional[Dict[str, Any]] = Field(default=None, description="数据源快照")


class AutoTestDetailCreate(AutoTestDetailBase):
    """创建步骤执行明细入参。"""

    case_id: int = Field(..., ge=1, description="用例ID")
    case_code: str = Field(..., max_length=64, description="用例标识代码")
    report_code: str = Field(..., max_length=64, description="报告标识代码")
    step_id: int = Field(..., ge=1, description="步骤ID")
    step_no: int = Field(..., ge=1, description="步骤序号")
    step_name: str = Field(..., max_length=255, description="步骤名称")
    step_code: str = Field(..., max_length=64, description="步骤标识代码")
    step_type: AutoTestStepType = Field(..., description="步骤类型")
    step_state: bool = Field(..., description="步骤执行状态")
    parent_step_id: Optional[int] = Field(None, ge=1, description="父级步骤ID")
    created_user: Optional[UpperStr] = Field(None, max_length=16, description="创建人员")


class AutoTestDetailUpdate(AutoTestDetailBase):
    """更新步骤执行明细入参。"""

    case_id: int = Field(..., ge=1, description="用例ID")
    case_code: str = Field(..., max_length=64, description="用例标识代码")
    report_code: str = Field(..., max_length=64, description="报告标识代码")
    detail_id: Optional[int] = Field(None, ge=1, description="明细ID")
    step_code: Optional[str] = Field(None, max_length=64, description="步骤标识代码")
    step_type: Optional[AutoTestStepType] = Field(None, description="步骤类型")
    step_state: Optional[bool] = Field(None, description="步骤执行状态")
    updated_user: Optional[UpperStr] = Field(None, max_length=16, description="更新人员")


class AutoTestDetailSelect(BaseModel):
    """分页查询步骤执行明细入参，返回平铺列表。"""

    page: int = Field(default=1, ge=1, description="页码")
    page_size: int = Field(default=10, ge=10, le=99999, description="每页数量")
    order: List[str] = Field(default_factory=lambda: ["step_st_time", "id"], description="排序字段")

    case_id: Optional[int] = Field(None, ge=1, description="用例ID")
    case_code: Optional[str] = Field(None, max_length=64, description="用例标识代码")
    report_code: Optional[str] = Field(None, description="报告标识代码")

    step_id: Optional[int] = Field(None, ge=1, description="步骤ID")
    step_no: Optional[int] = Field(None, ge=1, description="步骤序号")
    step_code: Optional[str] = Field(None, max_length=64, description="步骤标识代码")
    step_type: Optional[AutoTestStepType] = Field(None, description="步骤类型")
    step_state: Optional[bool] = Field(None, description="步骤执行状态")

    detail_id: Optional[int] = Field(None, ge=1, description="明细ID")
    created_user: Optional[UpperStr] = Field(None, max_length=16, description="创建人员")
    updated_user: Optional[UpperStr] = Field(None, max_length=16, description="更新人员")
    state: Optional[int] = Field(default=0, description="状态")


class AutoTestDetailTreeSelect(BaseModel):
    """报告明细树查询入参：不分页，按执行时间线组装为嵌套children树。"""

    report_code: str = Field(..., description="报告标识代码")
    case_id: Optional[int] = Field(None, ge=1, description="用例ID")
    only_failed: bool = Field(default=False, description="仅保留失败步骤及其祖先链")
    case_code: Optional[str] = Field(None, max_length=64, description="用例标识代码")
    state: Optional[int] = Field(default=0, description="状态")


class AutoTestDetailBatchDelete(BaseModel):
    """批量删除执行明细入参。"""

    detail_ids: List[int] = Field(..., min_length=1, description="明细ID列表")
