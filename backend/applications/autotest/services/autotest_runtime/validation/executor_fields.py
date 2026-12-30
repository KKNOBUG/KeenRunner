# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : executor_fields.py
@DateTime: 2025/12/28 16:15
"""
from __future__ import annotations

from typing import Any, Dict, List, Optional

from backend.applications.autotest.schemas.autotest_step_schema import AutoTestStepTreeUpdateItem
from backend.applications.autotest.services.autotest_file_transfer_service import AutoTestFileTransferService
from backend.core.exceptions import ParameterException


class ExecutorFieldsValidation:
    """按步骤类型校验执行器必填字段组合，为步骤树校验的最深层。"""

    # validate_tree第3层深度校验：树结构 → 执行器字段 → 变量引用链；
    # 递归覆盖children、branch_items.branch_children与quote_steps；step_type非法同样记为错误，
    # 保证保存前能一次性给出完整缺失清单

    @classmethod
    def validate_executor_fields(cls, steps: List[AutoTestStepTreeUpdateItem]) -> List[Dict[str, Any]]:
        """
        根据步骤类型校验各执行器的必填字段组合。

        :param steps: 根步骤列表
        :return: 错误项列表，每项含step_code、step_name、step_type、missing（缺失字段名列表）、message
        """
        # 字段口径：HTTP/TCP校验请求目标与报文；DATABASE/REDIS校验每个操作项；
        # LOOP按模式校验迭代源；IF校验分支条件；ASSERT/EXTRACT校验每项规则；非法step_type直接记为错误
        from backend.enums import AutoTestStepType, AutoTestBranchType, AutoTestLoopMode, AutoTestReqArgsType

        errors: List[Dict[str, Any]] = []

        def _norm_step_type(raw: Any) -> Optional[AutoTestStepType]:
            """将原始step_type规范为枚举；非法则返回None。"""
            if raw is None:
                return None
            if isinstance(raw, AutoTestStepType):
                return raw
            try:
                return AutoTestStepType(str(raw).strip())
            except (ValueError, TypeError):
                return None

        def _check_step(step: AutoTestStepTreeUpdateItem) -> None:
            """根据步骤类型校验必填字段，缺失则写入errors；子步骤随后递归校验。"""
            step_type = _norm_step_type(step.step_type)
            step_code = step.step_code
            step_name = step.step_name
            missing: List[str] = []

            if step_type is None:
                errors.append({
                    "step_code": step_code,
                    "step_name": step_name,
                    "step_type": str(step.step_type),
                    "missing": [],
                    "message": f"步骤类型未定义或不合法: {step.step_type!r}",
                })
                return

            # 按步骤类型收集缺失字段；同一类型内多项缺失会一次性全部记录
            if step_type == AutoTestStepType.HTTP:
                if not step.request_url:
                    missing.append("request_url")
                if not step.request_method:
                    missing.append("request_method")
                if not step.request_project_id:
                    missing.append("request_project_id")
                if not step.request_config_mode:
                    missing.append("request_config_mode")

            elif step_type == AutoTestStepType.TCP:
                # 目标主机/端口由执行配置（配置逻辑标识）在执行期解析，步骤不再存地址
                if not step.request_project_id:
                    missing.append("request_project_id")
                if not step.request_config_mode:
                    missing.append("request_config_mode")
                args_type = str(getattr(step.request_args_type, "value", step.request_args_type) or "").strip().lower()
                if args_type == AutoTestReqArgsType.JSON.value:
                    if not step.request_body:
                        missing.append("request_body")
                elif not step.request_text:
                    missing.append("request_text")

            elif step_type == AutoTestStepType.DATABASE:
                if not step.database_operates:
                    missing.append("database_operates")
                else:
                    for idx, op in enumerate(step.database_operates):
                        op_label = f"database_operates[{idx}]"
                        if not getattr(op, "expr", None):
                            missing.append(f"{op_label}.expr")
                        if not getattr(op, "variable_name", None):
                            missing.append(f"{op_label}.variable_name")
                        # 库名由 config_mode 引用的环境配置在执行期解析，步骤不再要求 database_name 快照
                        if not getattr(op, "config_mode", None):
                            missing.append(f"{op_label}.config_mode")
                        if not getattr(op, "project_name", None) and not getattr(op, "project_id", None):
                            missing.append(f"{op_label}.project_name|project_id")

            elif step_type == AutoTestStepType.REDIS:
                if not step.redis_operates:
                    missing.append("redis_operates")
                else:
                    for idx, op in enumerate(step.redis_operates):
                        op_label = f"redis_operates[{idx}]"
                        if not getattr(op, "expr", None):
                            missing.append(f"{op_label}.expr")
                        if not getattr(op, "variable_name", None):
                            missing.append(f"{op_label}.variable_name")
                        if not getattr(op, "config_mode", None):
                            missing.append(f"{op_label}.config_mode")
                        if not getattr(op, "database_name", None):
                            missing.append(f"{op_label}.database_name")
                        if not getattr(op, "project_name", None) and not getattr(op, "project_id", None):
                            missing.append(f"{op_label}.project_name|project_id")

            elif step_type == AutoTestStepType.FILE_TRANSFER:
                if not step.request_project_id:
                    missing.append("request_project_id")
                if not step.request_config_mode:
                    missing.append("request_config_mode")
                try:
                    AutoTestFileTransferService.normalize_payload(step.request_body)
                except ParameterException as exc:
                    missing.append(f"request_body({exc.message})")

            elif step_type == AutoTestStepType.PYTHON:
                if not step.code:
                    missing.append("code")

            elif step_type == AutoTestStepType.LOOP:
                if not step.loop_mode:
                    missing.append("loop_mode")
                if not step.loop_on_error:
                    missing.append("loop_on_error")
                if step.loop_mode:
                    raw_mode = step.loop_mode
                    if isinstance(raw_mode, AutoTestLoopMode):
                        mode = raw_mode
                    else:
                        try:
                            mode = AutoTestLoopMode(str(raw_mode).strip())
                        except (ValueError, TypeError):
                            missing.append(f"loop_mode(无效值: {raw_mode!r})")
                            mode = None
                    if mode is not None:
                        if mode == AutoTestLoopMode.COUNT and not step.loop_maximums:
                            missing.append("loop_maximums")
                        elif mode in (AutoTestLoopMode.LIST, AutoTestLoopMode.DICT) and not step.loop_iterable:
                            missing.append("loop_iterable")
                        elif mode == AutoTestLoopMode.CONDITION and not step.loop_conditions:
                            missing.append("loop_conditions")

            elif step_type == AutoTestStepType.IF:
                if not step.branch_items:
                    missing.append("branch_items")
                else:
                    for bi, branch in enumerate(step.branch_items):
                        bt = branch.branch_type if hasattr(branch, "branch_type") else branch.get("branch_type")
                        if bt in (AutoTestBranchType.IF, AutoTestBranchType.ELIF):
                            cond = branch.branch_conditions if hasattr(branch, "branch_conditions") else branch.get("branch_conditions")
                            if not cond:
                                missing.append(f"branch_items[{bi}].branch_conditions")
                            else:
                                expr = cond.condition_expr if hasattr(cond, "condition_expr") else cond.get("condition_expr")
                                compare = cond.condition_compare if hasattr(cond, "condition_compare") else cond.get("condition_compare")
                                if not expr:
                                    missing.append(f"branch_items[{bi}].branch_conditions.condition_expr")
                                if not compare:
                                    missing.append(f"branch_items[{bi}].branch_conditions.condition_compare")

            elif step_type == AutoTestStepType.WAIT:
                # wait=0是合法等待时长，仅None视为缺失
                if step.wait is None:
                    missing.append("wait")

            elif step_type in (AutoTestStepType.QUOTE_PUBLIC_SCRIPT, AutoTestStepType.QUOTE_PUBLIC_API):
                if not step.quote_case_id:
                    missing.append("quote_case_id")

            elif step_type == AutoTestStepType.USER_VARIABLES:
                if not step.session_variables:
                    missing.append("session_variables")

            elif step_type == AutoTestStepType.ASSERT:
                if not step.assert_validators:
                    missing.append("assert_validators")
                else:
                    for idx, item in enumerate(step.assert_validators):
                        op_label = f"assert_validators[{idx}]"
                        if not getattr(item, "name", None):
                            missing.append(f"{op_label}.name")
                        if not getattr(item, "source", None):
                            missing.append(f"{op_label}.source")
                        if not getattr(item, "expr", None):
                            missing.append(f"{op_label}.expr")
                        if not getattr(item, "operation", None):
                            missing.append(f"{op_label}.operation")

            elif step_type == AutoTestStepType.EXTRACT:
                if not step.extract_variables:
                    missing.append("extract_variables")
                else:
                    for idx, item in enumerate(step.extract_variables):
                        op_label = f"extract_variables[{idx}]"
                        if not getattr(item, "name", None):
                            missing.append(f"{op_label}.name")
                        if not getattr(item, "source", None):
                            missing.append(f"{op_label}.source")
                        # 与提取管线对齐：scope为ALL时返回整段数据可省略表达式，SOME模式下表达式必填
                        scope = str(getattr(item, "scope", None) or "").strip().upper()
                        if scope != "ALL" and not getattr(item, "expr", None):
                            missing.append(f"{op_label}.expr")

            if missing:
                errors.append({
                    "step_code": step_code,
                    "step_name": step_name,
                    "step_type": step_type.value,
                    "missing": missing,
                    "message": f"步骤({step_code or step_name or 'N/A'})缺少必填字段: {', '.join(missing)}",
                })

            # 容器步骤的子步骤同样参与校验：普通子步骤、条件分支子步骤、引用步骤
            for child in (step.children or []):
                _check_step(child)
            if step.branch_items:
                for branch in step.branch_items:
                    branch_children = branch.branch_children if hasattr(branch, "branch_children") else branch.get("branch_children")
                    for child in (branch_children or []):
                        _check_step(child)
            for quote_step in (step.quote_steps or []):
                _check_step(quote_step)

        for root_step in steps:
            _check_step(root_step)
        return errors
