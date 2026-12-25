# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_case_crud.py
@DateTime: 2025/4/28
"""
import traceback
from typing import Optional, Dict, Any, List, Set, Tuple

from tortoise.exceptions import IntegrityError, FieldError
from tortoise.expressions import Q
from tortoise.transactions import in_transaction

from backend.applications.autotest.models.autotest_case_model import AutoTestCaseModel
from backend.applications.autotest.models.autotest_case_folder_model import AutoTestCaseFolderModel
from backend.applications.autotest.models.autotest_data_source_model import AutoTestDataSourceModel
from backend.applications.autotest.models.autotest_step_model import AutoTestStepModel
from backend.applications.autotest.schemas.autotest_case_schema import AutoTestCaseCreate, AutoTestCaseUpdate
from backend.applications.autotest.services.autotest_data_source_crud import AutoTestDataSourceCrud
from backend.applications.autotest.services.autotest_scope_guard import load_readable_project
from backend.applications.autotest.services.autotest_tag_crud import AutoTestTagCrud
from backend.applications.base.services.scaffold import ScaffoldCrud
from backend.configure import LOGGER
from backend.core.exceptions import (
    NotFoundException,
    ParameterException,
    DataBaseStorageException,
    DataAlreadyExistsException,
    NoPermissionException,
)
from backend.enums import (
    AutoTestCaseType,
    AutoTestStepType,
    PUBLIC_CASE_TYPES,
    NO_TAG_CASE_TYPES,
    AutoTestReqArgsType
)
from backend.services import DataScope, get_current_username, normalize_username


class AutoTestCaseCrud(ScaffoldCrud[AutoTestCaseModel, AutoTestCaseCreate, AutoTestCaseUpdate]):
    """用例CRUD：用例表krun_autotest_case的创建、恢复、更新、删除与批量导入导出归属校验。"""

    # 核心口径：业务唯一键为同应用+同所属人+同名+同类型，命中间名软删行时复用恢复并覆盖表头；
    # 单删为物理删除（连同步骤硬删与数据源清理），批量删除为软删除（连同步骤）；
    # 公共接口/公共脚本仍被引用时拒绝删除；切换公共类型前校验数据源未挂载与公共接口根步骤形态。

    def __init__(self):
        """绑定用例模型，供基类通用CRUD复用。"""
        super().__init__(model=AutoTestCaseModel)
        self._folder_cache: Dict[int, Optional[AutoTestCaseFolderModel]] = {}

    async def _validate_case_folder(self, case_folder_id: Optional[int], case_project: int) -> None:
        """
        校验目录存在且与用例属于同一应用，目录行锁与删除共用同一事务。

        :param case_folder_id: 目标目录ID，None表示应用根目录
        :param case_project: 用例所属应用ID
        :return: None
        """
        if case_folder_id is None:
            return
        folder = self._folder_cache.get(case_folder_id)
        if case_folder_id not in self._folder_cache:
            folder = await AutoTestCaseFolderModel.filter(id=case_folder_id).select_for_update().first()
            self._folder_cache[case_folder_id] = folder
        if not folder or folder.project_id != case_project:
            raise ParameterException(message="目标文件夹不存在或不属于用例当前应用")

    async def get_by_id(self, case_id: int, on_error: bool = False, **kwargs) -> Optional[AutoTestCaseModel]:
        """
        根据主键ID查询用例。

        :param case_id: 用例主键ID
        :param on_error: 未找到时是否抛出异常
        :param kwargs: 额外过滤条件
        :return: 用例实例或None
        :raises ParameterException: case_id 为空
        :raises NotFoundException: on_error=True 且记录不存在
        """
        if not case_id:
            error_message: str = "查询用例信息失败, 参数[case_id]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        instance = await self.get_or_none(id=case_id, **kwargs)
        if not instance and on_error:
            error_message: str = f"查询用例信息失败, 记录[id={case_id}]不存在"
            LOGGER.error(error_message)
            raise NotFoundException(message=error_message)
        return instance

    async def get_by_code(self, case_code: str, on_error: bool = False, **kwargs) -> Optional[AutoTestCaseModel]:
        """
        根据用例标识代码查询用例。

        :param case_code: 用例标识代码
        :param on_error: 未找到时是否抛出异常
        :param kwargs: 额外过滤条件
        :return: 用例实例或None
        :raises ParameterException: case_code 为空
        :raises NotFoundException: on_error=True 且记录不存在
        """
        if not case_code:
            error_message: str = "查询用例信息失败, 参数[case_code]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        instance = await self.model.filter(case_code=case_code, **kwargs).first()
        if not instance and on_error:
            error_message: str = f"查询用例信息失败, 记录[code={case_code}]不存在"
            LOGGER.error(error_message)
            raise NotFoundException(message=error_message)
        return instance

    async def get_by_unique(self, case_id: int, case_code: str, **kwargs) -> Optional[AutoTestCaseModel]:
        """
        按 case_id 优先、否则按 case_code 定位用例。

        :param case_id: 用例主键ID
        :param case_code: 用例标识代码
        :param kwargs: 额外过滤条件
        :return: 用例实例
        :raises ParameterException: case_id 与 case_code 同时为空
        :raises NotFoundException: 记录不存在
        """
        if case_id:
            return await self.get_by_id(case_id=case_id, on_error=True, **kwargs)
        case_code = (case_code or "").strip()
        if case_code:
            return await self.get_by_code(case_code=case_code, on_error=True, **kwargs)
        raise ParameterException(message="查询用例信息失败, 参数[case_id, case_code]不允许同时为空")

    @staticmethod
    async def get_by_step(step_type: Optional[AutoTestStepType] = None, args_type: Optional[AutoTestReqArgsType] = None) -> Optional[List[int]]:
        """
        按请求步骤类型与参数类型筛选关联用例ID，结果去重。

        :param step_type: 请求步骤类型；可选
        :param args_type: 请求参数类型；可选
        :return: 关联用例ID列表；两者均为空时返回None
        """
        if step_type is None and args_type is None:
            return None

        step_q = Q(
            state__not=1,
            step_type__in=[AutoTestStepType.TCP.value, AutoTestStepType.HTTP.value],
        ) & ~Q(case_id__isnull=True)
        if step_type is not None:
            step_q &= Q(step_type=step_type.value)
        if args_type is not None:
            step_q &= Q(request_args_type=args_type.value)

        case_ids: List[int] = await AutoTestStepModel.filter(step_q).distinct().values_list("case_id", flat=True)
        return case_ids

    async def get_by_owner(
            self,
            case_project: int,
            case_name: str,
            case_type: Optional[AutoTestCaseType],
            owner_user: Optional[str],
            exclude_id: Optional[int] = None,
    ) -> Optional[AutoTestCaseModel]:
        """
        按业务唯一键查找用例，含软删。

        :param case_project: 所属应用
        :param case_name: 用例名称
        :param case_type: 用例类型
        :param owner_user: 所属人员
        :param exclude_id: 更新时排除自身
        :return: 命中的用例或None
        :raises ParameterException: owner_user 为空
        """
        if not owner_user:
            error_message: str = "按业务唯一键查找用例失败, 所属人员不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        query = self.model.filter(
            case_project=case_project,
            case_name=case_name,
            case_type=case_type,
            owner_user=owner_user,
        )
        if exclude_id:
            query = query.exclude(id=exclude_id)
        return await query.order_by("state", "-updated_time").first()

    async def _restore_and_overwrite_case(self, existing: AutoTestCaseModel, overwrite: Dict[str, Any]) -> AutoTestCaseModel:
        """
        复活软删用例并按本次创建数据覆盖表头字段。

        :param existing: 软删用例
        :param overwrite: 覆盖字段（就地剔除定位键）
        :return: 恢复后的用例
        """
        overwrite.pop("created_user", None)
        overwrite.pop("case_code", None)
        overwrite.pop("case_id", None)
        overwrite["state"] = 0
        overwrite["case_version"] = (existing.case_version or 1) + 1
        return await self.update(id=existing.id, obj_in=overwrite)

    @classmethod
    def _normalize_case_tags(
            cls,
            case_type: Optional[AutoTestCaseType],
            case_tags: Optional[List[int]],
            context: str = "用例"
    ) -> Optional[List[int]]:
        """
        用例的所属标签准入：公共接口禁止打标签；用户脚本与普通用例必选标签；公共脚本可选。

        :param case_type: 用例类型
        :param case_tags: 标签ID列表
        :param context: 报错文案前缀
        :return: 规范化后的标签列表；无需/未打标签时为None
        :raises ParameterException: 公共接口携带标签，或必选类型未提供标签
        """
        if case_type in NO_TAG_CASE_TYPES:
            if case_tags:
                error_message: str = f"{context}, 用例类型为[公共接口]时不支持打标签"
                LOGGER.error(error_message)
                raise ParameterException(message=error_message)
            return None

        if not case_tags:
            # 公共脚本标签可选：未选择时直接透传空值，其余类型保持必选
            if case_type == AutoTestCaseType.PUBLIC_SCRIPT:
                return None
            error_message: str = f"{context}, 参数[case_tags]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        return case_tags

    async def create_case(self, case_in: AutoTestCaseCreate, scope: DataScope) -> AutoTestCaseModel:
        """
        在事务中创建用例并锁定目标目录，避免目录删除与用例迁入竞争。

        :param case_in: 用例创建入参
        :param scope: 数据权限上下文
        :return: 创建或恢复后的用例实例
        """
        async with in_transaction():
            return await self._create_case(case_in, scope)

    async def _create_case(self, case_in: AutoTestCaseCreate, scope: DataScope) -> AutoTestCaseModel:
        """
        执行用例创建或软删恢复。

        :param case_in: 用例创建schema
        :param scope: 数据权限上下文
        :return: 创建或恢复后的用例实例
        """
        case_name: str = case_in.case_name
        case_project: int = case_in.case_project
        case_type: Optional[AutoTestCaseType] = case_in.case_type
        case_tags = self._normalize_case_tags(case_type, case_in.case_tags, context="新增用例信息失败")
        owner_user = get_current_username()
        if not owner_user and case_in.created_user:
            owner_user = normalize_username(case_in.created_user)
        if not owner_user:
            error_message: str = "新增用例信息失败, 所属人员不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        # B级父资源校验：应用必须存在且对当前用户可读，避免向不可见项目挂载用例
        await load_readable_project(scope, case_project)
        await self._validate_case_folder(case_in.case_folder_id, case_project)

        if case_tags:
            await AutoTestTagCrud().get_by_ids(tag_ids=case_tags, on_error=True, state__not=1)

        existing_case = await self.get_by_owner(
            case_project=case_project,
            case_name=case_name,
            case_type=case_type,
            owner_user=owner_user,
        )
        if existing_case and existing_case.state != 1:
            message_error: str = "相同应用下, 用例名称不允许重复"
            LOGGER.error(
                f"{message_error}, "
                f"查询条件: [case_project={case_project}, case_name={case_name}, case_type={case_type}, owner_user={owner_user}]"
            )
            raise DataAlreadyExistsException(message=message_error)

        try:
            case_dict = case_in.model_dump(exclude_none=True, exclude_unset=True)
            self.explicit_restored_null_fields(
                payload=case_in,
                update_dict=case_dict,
                field_names=("case_folder_id",),
            )
            case_dict.pop("created_user", None)
            case_dict["case_tags"] = case_tags
            if existing_case:
                # 命中软删行时复用原记录（保留 case_code/created_user），避免唯一索引报错
                instance = await self._restore_and_overwrite_case(existing_case, case_dict)
                LOGGER.info(
                    f"新增用例命中软删记录, "
                    f"已恢复覆盖: id={instance.id}, case_project={case_project}, case_name={case_name}, owner_user={owner_user}"
                )
                return instance
            case_dict["case_version"] = 1
            case_dict["owner_user"] = owner_user
            instance = await self.create(case_dict)
            return instance
        except IntegrityError as e:
            error_message: str = "新增用例信息失败, 用例名称重复或关联数据无效"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise DataBaseStorageException(message=error_message) from e

    @staticmethod
    async def _cascade_public_api_step_project(case_instance: AutoTestCaseModel) -> None:
        """
        将公共接口请求步骤所属应用级联对齐为用例所属应用，仅对 PUBLIC_API 用例生效。

        :param case_instance: 更新后的用例实例(非公共接口或无应用时静默跳过)
        :return: None
        """
        if case_instance.case_type != AutoTestCaseType.PUBLIC_API or not case_instance.case_project:
            return
        updated_count: int = await AutoTestStepModel.filter(
            case_id=case_instance.id, state__not=1
        ).exclude(
            request_project_id=case_instance.case_project
        ).update(
            request_project_id=case_instance.case_project
        )
        if updated_count:
            LOGGER.info(f"公共接口[id={case_instance.id}]级联对齐请求步骤所属应用[{case_instance.case_project}]")

    async def update_case(self, case_in: AutoTestCaseUpdate, scope: DataScope) -> AutoTestCaseModel:
        """
        在事务中更新用例并锁定目标目录。

        :param case_in: 用例更新入参
        :param scope: 数据权限上下文
        :return: 更新后的用例实例
        """
        async with in_transaction():
            return await self._update_case(case_in, scope)

    async def _update_case(self, case_in: AutoTestCaseUpdate, scope: DataScope) -> AutoTestCaseModel:
        """
        按 case_id 优先/case_code 兜底定位并更新用例。

        :param case_in: 用例更新schema，需含case_id或case_code
        :param scope: 数据权限上下文
        :return: 更新后的用例实例
        """
        case_id: Optional[int] = case_in.case_id
        case_code: Optional[str] = case_in.case_code
        case_type: Optional[AutoTestCaseType] = case_in.case_type
        if not case_id and not case_code:
            error_message: str = "更新用例信息失败, 参数[case_id]或[case_code]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        if case_id:
            instance = await self.get_by_id(case_id=case_id, on_error=True, state__not=1)
        else:
            instance = await self.get_by_code(case_code=case_code, on_error=True, state__not=1)
            case_id = instance.id
        await scope.load_owners([instance.owner_user])
        if not scope.can_write(instance.owner_user):
            error_message: str = f"更新用例信息失败, 用例[{instance.case_name}]所属人[{instance.owner_user}]不在当前用户可操作范围内"
            LOGGER.error(error_message)
            raise NoPermissionException(message=error_message)

        # 跨应用迁移同样属于挂载子资源，目标应用必须对当前用户可读
        if case_in.case_project is not None and int(case_in.case_project) != int(instance.case_project):
            await load_readable_project(scope, case_in.case_project)

        original_case_type: Optional[AutoTestCaseType] = instance.case_type
        update_dict = case_in.model_dump(
            exclude_none=True,
            exclude_unset=True,
            exclude={"case_id", "case_code"}
        )
        self.explicit_restored_null_fields(
            payload=case_in,
            update_dict=update_dict,
            # case_tags/session_variables/case_folder_id允许前端显式传null清空，不能被 exclude_none 过滤
            field_names=("case_tags", "session_variables", "case_folder_id")
        )
        effective_project = update_dict.get("case_project", instance.case_project)
        if int(effective_project) != int(instance.case_project) and "case_folder_id" not in update_dict:
            update_dict["case_folder_id"] = None
        await self._validate_case_folder(
            update_dict.get("case_folder_id", instance.case_folder_id),
            effective_project,
        )
        effective_type = update_dict.get("case_type", instance.case_type)
        if effective_type in NO_TAG_CASE_TYPES:
            if update_dict.get("case_tags"):
                error_message = "更新用例信息失败, 用例类型为[公共接口]时不支持打标签"
                LOGGER.error(error_message)
                raise ParameterException(message=error_message)
            update_dict["case_tags"] = None
        elif "case_tags" in update_dict or ("case_type" in update_dict and original_case_type in NO_TAG_CASE_TYPES):
            raw_tags = update_dict.get("case_tags", instance.case_tags)
            normalized_tags = self._normalize_case_tags(effective_type, raw_tags, context="更新用例信息失败")
            update_dict["case_tags"] = normalized_tags
            # 公共脚本标签可选：normalized_tags可能为空，get_by_ids不接受空列表
            if normalized_tags:
                await AutoTestTagCrud().get_by_ids(tag_ids=normalized_tags, on_error=True, state__not=1)

        # 名称/应用/类型任一变更需要重做唯一性校验
        if "case_name" in update_dict or "case_project" in update_dict or "case_type" in update_dict:
            case_name = update_dict.get("case_name", instance.case_name)
            case_project = update_dict.get("case_project", instance.case_project)
            unique_case_type = update_dict.get("case_type", instance.case_type)
            existing_case = await self.get_by_owner(
                case_project=case_project,
                case_name=case_name,
                case_type=unique_case_type,
                owner_user=instance.owner_user,
                exclude_id=case_id,
            )
            if existing_case:
                message_error: str = "相同应用下, 用例名称不允许重复"
                LOGGER.error(
                    f"{message_error}, "
                    f"查询条件: [case_project={case_project}, case_name={case_name}, "
                    f"case_type={unique_case_type}, owner_user={instance.owner_user}]"
                )
                raise DataAlreadyExistsException(message=message_error)

        if case_type == AutoTestCaseType.PUBLIC_API and original_case_type != AutoTestCaseType.PUBLIC_API:
            # 仅“首次切为公共类型”才需要校验；已是公共类型的重复保存不再卡存量形态
            await self._validate_switch_to_public_api(instance)
            await self._ensure_no_mounted_data_source(instance, AutoTestCaseType.PUBLIC_API)
        elif case_type == AutoTestCaseType.PUBLIC_SCRIPT and original_case_type != AutoTestCaseType.PUBLIC_SCRIPT:
            await self._ensure_no_mounted_data_source(instance, AutoTestCaseType.PUBLIC_SCRIPT)

        try:
            update_dict["case_version"] = instance.case_version + 1
            instance = await self.update(id=case_id, obj_in=update_dict)
            # 应用变更或首次切为公共接口时，级联对齐公共接口步骤的应用归属
            if "case_project" in update_dict or (
                    case_type == AutoTestCaseType.PUBLIC_API and original_case_type != AutoTestCaseType.PUBLIC_API
            ):
                await self._cascade_public_api_step_project(instance)
            return instance
        except IntegrityError as e:
            error_message: str = "更新用例信息失败, 用例名称重复或关联数据无效"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise DataBaseStorageException(message=error_message) from e

    @staticmethod
    async def _ensure_no_mounted_data_source(case_instance: AutoTestCaseModel, target_type: AutoTestCaseType) -> None:
        """
        校验切换为公共类型前用例下不存在已挂载的数据源，公共接口/公共脚本不允许挂数据源。

        :param case_instance: 待切换的用例实例
        :param target_type: 切换目标用例类型(用于提示语)
        :return: None
        :raises ParameterException: 用例下存在启用中的数据源
        """
        mounted = await AutoTestDataSourceModel.filter(case_id=case_instance.id, state__not=1).exists()
        if mounted:
            error_message: str = (
                f"用例({case_instance.case_name})不允许切换为[{target_type}], "
                f"请先解绑步骤已挂载的数据源"
            )
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

    async def delete_case(
            self,
            scope: DataScope,
            case_id: Optional[int] = None,
            case_code: Optional[str] = None,
    ) -> AutoTestCaseModel:
        """
        物理删除用例及其全部步骤，同步清理步骤关联的数据源记录与上传文件。

        :param scope: 数据权限上下文
        :param case_id: 用例主键ID，与case_code二选一
        :param case_code: 用例标识代码，与case_id二选一
        :return: 删除前的用例实例快照
        :raises ParameterException: case_id 与 case_code 同时为空
        :raises NotFoundException: 用例不存在或已软删
        :raises NoPermissionException: 用例所属人不在当前用户可删除范围
        :raises DataAlreadyExistsException: 公共用例仍被引用步骤引用
        """
        if not case_id and not case_code:
            error_message: str = "删除用例信息失败, 参数[case_id]或[case_code]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        if case_id:
            instance = await self.get_by_id(case_id=case_id, on_error=True, state__not=1)
        else:
            instance = await self.get_by_code(case_code=case_code, on_error=True, state__not=1)
            case_id = instance.id

        await scope.load_owners([instance.owner_user])
        if not scope.can_delete(instance.owner_user):
            error_message: str = f"删除用例信息失败, 用例[{instance.case_name}]所属人[{instance.owner_user}]不在当前用户可删除范围内"
            LOGGER.error(error_message)
            raise NoPermissionException(message=error_message)

        case_type: AutoTestCaseType = instance.case_type
        # 公共用例仍被引用步骤引用时拒绝删除，避免引用方执行期找不到用例
        if case_type in PUBLIC_CASE_TYPES:
            quote_steps_count = await AutoTestStepModel.filter(quote_case_id=case_id, state__not=1).count()
            if quote_steps_count > 0:
                error_message: str = f"删除用例信息失败, 记录[id={case_id}]存在{quote_steps_count}个引用, 无法直接删除"
                LOGGER.error(error_message)
                raise DataAlreadyExistsException(message=error_message)

        # 硬删用例时步骤不再保留任何痕迹：先取步骤标识，再删步骤，最后按 step_code 清数据源及其上传文件
        # 函数内导入：step_crud 顶层依赖本类，提升会形成循环
        from backend.applications.autotest.services.autotest_step_crud import AutoTestStepCrud

        step_crud = AutoTestStepCrud()
        step_codes: List[str] = await step_crud.model.filter(case_id=case_id).values_list("step_code", flat=True)
        await step_crud.model.filter(case_id=case_id).delete()
        if step_codes:
            await AutoTestDataSourceCrud().delete_step_data_sources(case_id=case_id, step_code_list=list(step_codes))
        await instance.delete()
        return instance

    async def delete_cases(
            self,
            scope: DataScope,
            case_ids: Optional[List[int]] = None,
            case_codes: Optional[List[str]] = None,
    ) -> int:
        """
        批量软删除用例及其步骤，与单条硬删除语义区分。

        :param scope: 数据权限上下文，逐条校验用例所属人是否允许当前用户删除
        :param case_ids: 用例主键列表，与case_codes二选一
        :param case_codes: 用例标识代码列表，与case_ids二选一
        :return: 实际软删除的用例数量
        :raises ParameterException: 两个定位参数同时为空
        :raises NotFoundException: 任一目标用例不存在或已软删
        :raises NoPermissionException: 任一所属人不在当前用户可删除范围
        :raises DataAlreadyExistsException: 公共用例仍被引用步骤引用
        """
        if not case_ids and not case_codes:
            error_message: str = "批量删除用例失败, 参数[case_ids]或[case_codes]不允许为空"
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

        targets: List[AutoTestCaseModel] = []
        if case_ids:
            id_map: Dict[int, AutoTestCaseModel] = {
                obj.id: obj for obj in await self.model.filter(id__in=case_ids, state__not=1)
            }
            for cid in case_ids:
                instance = id_map.get(cid)
                if not instance:
                    error_message: str = f"批量删除用例失败, 记录[id={cid}]不存在"
                    LOGGER.error(error_message)
                    raise NotFoundException(message=error_message)
                targets.append(instance)
        else:
            code_map: Dict[str, AutoTestCaseModel] = {
                obj.case_code: obj for obj in await self.model.filter(case_code__in=case_codes, state__not=1)
            }
            for ccode in case_codes:
                instance = code_map.get(ccode)
                if not instance:
                    error_message: str = f"批量删除用例失败, 记录[code={ccode}]不存在"
                    LOGGER.error(error_message)
                    raise NotFoundException(message=error_message)
                targets.append(instance)

        # 函数内导入：step_crud 顶层依赖本类，提升会形成循环
        from backend.applications.autotest.services.autotest_step_crud import AutoTestStepCrud

        step_crud = AutoTestStepCrud()
        target_case_ids: List[int] = [instance.id for instance in targets]
        await scope.load_owners([instance.owner_user for instance in targets])
        for instance in targets:
            if not scope.can_delete(instance.owner_user):
                error_message: str = f"批量删除用例失败, 用例[{instance.case_name}]所属人[{instance.owner_user}]不在当前用户可删除范围内"
                LOGGER.error(error_message)
                raise NoPermissionException(message=error_message)
        # 公共用例仍被引用步骤时不允许下线：与单删一致，避免软删后引用方执行期找不到用例
        public_case_ids: List[int] = [
            instance.id for instance in targets if instance.case_type in PUBLIC_CASE_TYPES
        ]
        if public_case_ids:
            quoted_case_ids = set(await AutoTestStepModel.filter(
                quote_case_id__in=public_case_ids, state__not=1
            ).values_list("quote_case_id", flat=True))
            if quoted_case_ids:
                error_message: str = (
                    f"批量删除用例失败, 公共用例[id={sorted(quoted_case_ids)}]仍被引用, 请先解除引用"
                )
                LOGGER.error(error_message)
                raise DataAlreadyExistsException(message=error_message)
        step_ids: List[int] = await step_crud.model.filter(
            case_id__in=target_case_ids, state__not=1
        ).values_list("id", flat=True)
        await step_crud.soft_delete_batch(ids=list(step_ids))
        return await self.soft_delete_batch(ids=target_case_ids)

    async def select_cases(self, search: Q, page: int, page_size: int, order: List[str]) -> Tuple[int, List[AutoTestCaseModel]]:
        """
        根据条件分页查询用例。

        :param search: Tortoise Q查询条件
        :param page: 页码
        :param page_size: 每页条数
        :param order: 排序字段列表
        :return: (总条数, 当前页记录列表)
        :raises ParameterException: 查询/排序字段不被ORM支持
        """
        try:
            return await self.list(page=page, page_size=page_size, search=search, order=order)
        except FieldError as e:
            error_message: str = "查询用例信息失败, 查询或排序条件包含不支持的字段"
            LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
            raise ParameterException(message=error_message) from e

    @staticmethod
    async def _validate_switch_to_public_api(case_instance: AutoTestCaseModel) -> None:
        """
        校验切换为公共接口前存量步骤树形态是否合规。

        :param case_instance: 待切换的用例实例
        :return: None
        :raises ParameterException: 根步骤数量不为1或根步骤类型非HTTP/TCP
        """
        # 公共接口有且仅需1个根HTTP/TCP请求步骤，被引用时直接作为报文来源
        root_steps: List[AutoTestStepModel] = await AutoTestStepModel.filter(
            case_id=case_instance.id, parent_step_id=None, state__not=1
        )
        if len(root_steps) != 1:
            error_message: str = (
                f"用例({case_instance.case_name})不允许切换为公共接口, "
                f"公共接口有且仅需1个请求步骤, 当前根步骤数为({len(root_steps)})"
            )
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)
        only_step: AutoTestStepModel = root_steps[0]
        if only_step.step_type not in (AutoTestStepType.HTTP, AutoTestStepType.TCP):
            error_message: str = (
                f"用例({case_instance.case_name})不允许切换为公共接口, "
                f"公共接口仅支持HTTP/TCP请求步骤, 当前步骤类型为({only_step.step_type})"
            )
            LOGGER.error(error_message)
            raise ParameterException(message=error_message)

    async def batch_update_or_create_cases(
            self,
            cases_data: List[AutoTestCaseUpdate],
            scope: DataScope,
    ) -> Dict[str, Any]:
        """
        批量新增或更新用例：无case_id/case_code则新增，有则更新。

        :param cases_data: 用例更新schema列表
        :param scope: 数据权限上下文，校验待更新用例所属人是否允许当前用户写入
        :return: 含created_count、updated_count、success_detail的字典
        :raises ParameterException: 新增必填字段缺失、标签准入不通过
        :raises NotFoundException: 新增目标应用不存在或已软删
        :raises NoPermissionException: 所属应用不可读，或待更新用例所属人不可写
        :raises DataAlreadyExistsException: 同唯一键的启用态用例已存在
        :raises DataBaseStorageException: 单条落库失败（异常信息带第N条定位）
        """
        created_count: int = 0
        updated_count: int = 0
        processed_case: Set[Tuple[Optional[int], Optional[str]]] = set()  # 用于去重（仅针对已有id的用例）
        success_detail: List[Dict[str, Any]] = []  # 存储处理成功的用例信息（附带输入映射）

        # 批量预取待更新用例的归属人，避免在循环内逐条反查用户表
        lookup_ids: List[int] = [item.case_id for item in cases_data if item.case_id]
        lookup_codes: List[str] = [item.case_code for item in cases_data if not item.case_id and item.case_code]
        if lookup_ids or lookup_codes:
            owner_lookup: Q = (Q(id__in=lookup_ids) if lookup_ids else Q()) | (
                Q(case_code__in=lookup_codes) if lookup_codes else Q()
            )
            batch_owners = await self.model.filter(owner_lookup, state__not=1).values_list("owner_user", flat=True)
            await scope.load_owners(batch_owners)

        # 同一批次的目录一次预取并加行锁，避免逐条查库及删除目录与迁入竞争
        folder_ids = {item.case_folder_id for item in cases_data if item.case_folder_id is not None}
        if folder_ids:
            folders = await AutoTestCaseFolderModel.filter(id__in=list(folder_ids)).select_for_update()
            self._folder_cache.update({folder.id: folder for folder in folders})

        # 处理非原子：按入参顺序逐条落库，中途抛错不回滚，报错应逐条回显给用户修正而非整批重试
        for cid, case_data in enumerate(cases_data, start=1):
            case_id: Optional[int] = case_data.case_id
            case_code: Optional[str] = case_data.case_code
            case_name: Optional[str] = case_data.case_name
            case_tags: Optional[List[int]] = case_data.case_tags
            case_project: Optional[int] = case_data.case_project
            case_type: Optional[AutoTestCaseType] = case_data.case_type
            if case_id and case_code and (case_id, case_code) in processed_case:
                continue

            if not case_id and not case_code:
                case_instance = None
            else:
                # id 与 code 为二选一定位键：id 优先、code 兜底，避免 OR 命中另一条记录
                case_lookup: Q = Q(id=case_id) if case_id else Q(case_code=case_code)
                case_instance: Optional[AutoTestCaseModel] = await self.model.filter(
                    case_lookup, state__not=1
                ).first()
                if case_instance:
                    # 仅以 case_code 定位时回填真实主键，后续更新与结果回写都依赖它
                    case_id = case_instance.id

            if not case_instance:
                case_tags = self._normalize_case_tags(case_type, case_tags, context=f"第{cid}条用例新增失败")
                if case_tags:
                    await AutoTestTagCrud().get_by_ids(tag_ids=case_tags, on_error=True, state__not=1)
                if not case_name:
                    error_message: str = f"第{cid}条用例新增失败, 参数[case_name]不允许为空"
                    LOGGER.error(error_message)
                    raise ParameterException(message=error_message)
                if not case_project:
                    error_message: str = f"第{cid}条用例新增失败, 参数[case_project]不允许为空"
                    LOGGER.error(error_message)
                    raise ParameterException(message=error_message)
                # 批量保存链路与单条创建一致：应用必须可读，避免向不可见应用挂载用例
                await load_readable_project(scope, case_project)
                await self._validate_case_folder(case_data.case_folder_id, case_project)
                owner_user = get_current_username()
                if not owner_user:
                    error_message: str = f"第{cid}条用例新增失败, 所属人员不允许为空"
                    LOGGER.error(error_message)
                    raise ParameterException(message=error_message)

                existing_case_instance: Optional[AutoTestCaseModel] = await self.get_by_owner(
                    case_project=case_project,
                    case_name=case_name,
                    case_type=case_type,
                    owner_user=owner_user,
                )
                create_case_dict: Dict[str, Any] = case_data.model_dump(
                    exclude_none=True,
                    exclude_unset=True,
                    exclude={"case_id", "case_code", "case_version"}
                )
                self.explicit_restored_null_fields(
                    payload=case_data,
                    update_dict=create_case_dict,
                    field_names=("case_folder_id",),
                )
                create_case_dict["case_tags"] = case_tags
                if existing_case_instance and existing_case_instance.state != 1:
                    message_error: str = f"第{cid}条用例新增失败, 相同应用下用例名称不允许重复"
                    LOGGER.error(
                        f"{message_error}, "
                        f"查询条件: [case_project={case_project}, case_name={case_name}, "
                        f"case_type={case_type}, owner_user={owner_user}]"
                    )
                    raise DataAlreadyExistsException(message=message_error)
                try:
                    if existing_case_instance:
                        new_case_instance = await self._restore_and_overwrite_case(
                            existing_case_instance, create_case_dict
                        )
                        LOGGER.info(f"第{cid}条用例新增命中软删记录, 已恢复覆盖: id={new_case_instance.id}")
                    else:
                        create_case_dict["owner_user"] = owner_user
                        new_case_instance: AutoTestCaseModel = await self.create(obj_in=create_case_dict)
                except Exception as e:
                    error_message: str = f"第{cid}条用例新增失败, 请稍后重试"
                    LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
                    raise DataBaseStorageException(message=error_message) from e

                processed_case.add((new_case_instance.id, new_case_instance.case_code))
                case_dict: Dict[str, Any] = await new_case_instance.to_dict(
                    include_fields=["case_code", "case_name", "case_project"]
                )
                if existing_case_instance:
                    updated_count += 1
                    case_dict["created"] = False
                else:
                    created_count += 1
                    case_dict["created"] = True
                case_dict["case_id"] = new_case_instance.id
                success_detail.append(case_dict)

            else:
                if not scope.can_write(case_instance.owner_user):
                    error_message = f"第{cid}条用例更新失败, 用例所属人[{case_instance.owner_user}]不在当前用户可操作范围内"
                    LOGGER.error(error_message)
                    raise NoPermissionException(message=error_message)
                # 批量更新同样支持跨应用迁移：目标应用必须对当前用户可读
                if case_project is not None and int(case_project) != int(case_instance.case_project):
                    await load_readable_project(scope, case_project)
                if case_type == AutoTestCaseType.PUBLIC_API and case_instance.case_type != AutoTestCaseType.PUBLIC_API:
                    await self._validate_switch_to_public_api(case_instance)
                    await self._ensure_no_mounted_data_source(case_instance, AutoTestCaseType.PUBLIC_API)
                elif case_type == AutoTestCaseType.PUBLIC_SCRIPT and case_instance.case_type != AutoTestCaseType.PUBLIC_SCRIPT:
                    await self._ensure_no_mounted_data_source(case_instance, AutoTestCaseType.PUBLIC_SCRIPT)
                update_case_dict: Dict[str, Any] = case_data.model_dump(
                    exclude_none=True,
                    exclude_unset=True,
                    exclude={"case_id", "case_code"}
                )
                self.explicit_restored_null_fields(
                    payload=case_data,
                    update_dict=update_case_dict,
                    field_names=("case_tags", "session_variables", "case_folder_id")
                )
                effective_project = update_case_dict.get("case_project", case_instance.case_project)
                if int(effective_project) != int(case_instance.case_project) and "case_folder_id" not in update_case_dict:
                    update_case_dict["case_folder_id"] = None
                await self._validate_case_folder(
                    update_case_dict.get("case_folder_id", case_instance.case_folder_id),
                    effective_project,
                )
                if not update_case_dict:
                    processed_case.add((case_id, case_code))
                    case_dict: Dict[str, Any] = await case_instance.to_dict(
                        include_fields=["case_code", "case_name", "case_project"]
                    )
                    case_dict["created"] = False
                    case_dict["case_id"] = case_id
                    success_detail.append(case_dict)
                    continue

                effective_type = update_case_dict.get("case_type", case_instance.case_type)
                if effective_type in NO_TAG_CASE_TYPES:
                    if update_case_dict.get("case_tags"):
                        error_message = f"第{cid}条用例更新失败, 公共接口不支持打标签"
                        LOGGER.error(error_message)
                        raise ParameterException(message=error_message)
                    update_case_dict["case_tags"] = None
                elif "case_tags" in update_case_dict or (
                        "case_type" in update_case_dict and case_instance.case_type in NO_TAG_CASE_TYPES
                ):
                    raw_tags = update_case_dict.get("case_tags", case_instance.case_tags)
                    normalized_tags = self._normalize_case_tags(effective_type, raw_tags, context=f"第{cid}条用例更新失败")
                    update_case_dict["case_tags"] = normalized_tags
                    # 公共脚本标签可选：normalized_tags可能为空，get_by_ids不接受空列表
                    if normalized_tags:
                        await AutoTestTagCrud().get_by_ids(tag_ids=normalized_tags, on_error=True, state__not=1)

                if "case_name" in update_case_dict or "case_project" in update_case_dict or "case_type" in update_case_dict:
                    unique_case_name = update_case_dict.get("case_name", case_instance.case_name)
                    unique_case_type = update_case_dict.get("case_type", case_instance.case_type)
                    unique_project = update_case_dict.get("case_project", case_instance.case_project)
                    existing_case_instance: Optional[AutoTestCaseModel] = await self.get_by_owner(
                        case_project=unique_project,
                        case_name=unique_case_name,
                        case_type=unique_case_type,
                        owner_user=case_instance.owner_user,
                        exclude_id=case_id,
                    )
                    if existing_case_instance:
                        message_error: str = f"第{cid}条用例更新失败, 相同应用下用例名称不允许重复"
                        LOGGER.error(
                            f"{message_error}, "
                            f"查询条件: [case_project={unique_project}, case_name={unique_case_name}, "
                            f"case_type={unique_case_type}, owner_user={case_instance.owner_user}]"
                        )
                        raise DataAlreadyExistsException(message=message_error)

                try:
                    update_case_dict["case_version"] = case_instance.case_version + 1
                    updated_instance: AutoTestCaseModel = await self.update(id=case_id, obj_in=update_case_dict)
                except Exception as e:
                    error_message: str = f"第{cid}条用例更新失败, 请稍后重试"
                    LOGGER.error(f"{error_message}\n{traceback.format_exc()}")
                    raise DataBaseStorageException(message=error_message) from e

                if "case_project" in update_case_dict or (
                        case_type == AutoTestCaseType.PUBLIC_API
                        and case_instance.case_type != AutoTestCaseType.PUBLIC_API
                ):
                    await self._cascade_public_api_step_project(updated_instance)

                processed_case.add((case_id, case_code))
                case_dict: Dict[str, Any] = await updated_instance.to_dict(
                    include_fields=["case_code", "case_name", "case_project"]
                )
                updated_count += 1
                case_dict["created"] = False
                case_dict["case_id"] = case_id
                success_detail.append(case_dict)

        return {
            "created_count": created_count,
            "updated_count": updated_count,
            "success_detail": success_detail
        }
