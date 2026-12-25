# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : autotest_case_folder_crud.py
@DateTime: 2026/12/25 16:30:00
"""
from collections import defaultdict
from typing import Any, Dict, List, Optional, Tuple

from tortoise.exceptions import IntegrityError
from tortoise.expressions import Q, Subquery
from tortoise.transactions import in_transaction

from backend.applications.autotest.models.autotest_case_folder_model import (
    AutoTestCaseFolderClosureModel,
    AutoTestCaseFolderModel,
)
from backend.applications.autotest.models.autotest_case_model import AutoTestCaseModel
from backend.applications.autotest.models.autotest_project_model import AutoTestProjectModel
from backend.applications.autotest.schemas.autotest_case_folder_schema import (
    AutoTestCaseFolderCreate,
    AutoTestCaseFolderSearch,
    AutoTestCaseFolderUpdate,
)
from backend.applications.base.services.scaffold import ScaffoldCrud
from backend.core.exceptions import (
    DataAlreadyExistsException,
    NoPermissionException,
    NotFoundException,
    ParameterException,
)
from backend.enums import ResourceTag
from backend.services.data_scope import DataScope

PROJECT_TAG = ResourceTag.PROJECT.value


class AutoTestCaseFolderCrud(ScaffoldCrud):
    """用例目录主表与闭包关系的统一维护入口。"""

    def __init__(self):
        super().__init__(model=AutoTestCaseFolderModel)

    async def _require_folder(self, folder_id: int, for_update: bool = False) -> AutoTestCaseFolderModel:
        """
        查询目录，必要时在事务中加行锁。

        :param folder_id: 文件夹ID
        :param for_update: 是否锁定当前目录
        :return: 目录实例
        """
        query = self.model.filter(id=folder_id)
        if for_update:
            query = query.select_for_update()
        folder = await query.first()
        if not folder:
            raise NotFoundException(message=f"未找到[id={folder_id}]的文件夹记录，请稍后重试")
        return folder

    @staticmethod
    def _project_node(project: AutoTestProjectModel, can_update: bool, can_delete: bool) -> Dict[str, Any]:
        """
        构造应用树节点。

        :param project: 应用实例
        :param can_update: 是否可写应用及目录
        :param can_delete: 是否可删除应用及空目录
        :return: 应用节点字典
        """
        return {
            "key": f"project:{project.id}",
            "label": project.project_name,
            "node_type": "project",
            "project_id": project.id,
            "folder_id": None,
            "parent_id": None,
            "is_leaf": False,
            "can_update": can_update,
            "can_delete": can_delete,
        }

    @staticmethod
    def _folder_node(
        folder: AutoTestCaseFolderModel,
        can_update: bool,
        can_delete: bool,
        has_children: bool,
    ) -> Dict[str, Any]:
        """
        构造文件夹树节点。

        :param folder: 文件夹实例
        :param can_update: 是否可新建或重命名
        :param can_delete: 是否可删除空目录
        :param has_children: 是否存在子目录
        :return: 文件夹节点字典
        """
        return {
            "key": f"folder:{folder.id}",
            "label": folder.folder_name,
            "node_type": "folder",
            "project_id": folder.project_id,
            "folder_id": folder.id,
            "parent_id": folder.parent_id,
            "order": folder.order,
            "is_leaf": not has_children,
            "can_update": can_update,
            "can_delete": can_delete,
        }

    async def _project_permission(
        self,
        scope: DataScope,
        project_id: int,
        action: str = "read",
        lock: bool = False,
    ) -> Tuple[AutoTestProjectModel, bool, bool]:
        """
        加载应用并按应用资源族校验目录读、写、删权限。

        :param scope: 当前请求数据权限上下文
        :param project_id: 应用ID
        :param action: read/write/delete
        :param lock: 是否锁定应用行，串行化目录创建/删除与应用删除
        :return: 应用实例、可写标记、可删标记
        """
        project_query = AutoTestProjectModel.filter(id=project_id, state__not=1)
        if lock:
            project_query = project_query.select_for_update()
        project = await project_query.first()
        if not project:
            raise NotFoundException(message=f"未找到[id={project_id}]的应用记录，请稍后重试")
        project_scope = await scope.for_tag(PROJECT_TAG)
        await project_scope.load_owners([project.created_user])
        can_read = project_scope.can_read(project.created_user)
        can_update = project_scope.can_write(project.created_user)
        can_delete = project_scope.can_delete(project.created_user)
        allowed = {"read": can_read, "write": can_update, "delete": can_delete}[action]
        if not allowed:
            action_label = {"read": "读", "write": "写", "delete": "删除"}[action]
            raise NoPermissionException(message=f"应用[{project.project_name}]不在当前用户可{action_label}范围内")
        return project, can_update, can_delete

    async def search_nodes(self, scope: DataScope, search: AutoTestCaseFolderSearch) -> Tuple[List[Dict], int]:
        """
        查询应用根节点、直接子目录或搜索裁剪树。

        :param scope: 当前请求数据权限上下文
        :param search: 树查询条件
        :return: 节点列表与匹配总数
        """
        if search.keyword:
            return await self._search_tree(scope, search)
        if search.project_id is None:
            return await self._search_projects(scope, search)
        return await self._search_children(scope, search)

    async def _search_projects(self, scope: DataScope, search: AutoTestCaseFolderSearch) -> Tuple[List[Dict], int]:
        """
        分页查询可读应用根节点。

        :param scope: 当前请求数据权限上下文
        :param search: 查询条件
        :return: 应用节点与总数
        """
        project_scope = await scope.for_tag(PROJECT_TAG)
        query = AutoTestProjectModel.filter(state__not=1)
        owner_q = project_scope.read_q("created_user")
        if owner_q is not None:
            query = query.filter(owner_q)
        total = await query.count()
        projects = await query.order_by("project_name", "id").offset(
            (search.page - 1) * search.page_size
        ).limit(search.page_size)
        await project_scope.load_owners([project.created_user for project in projects])
        data = [
            self._project_node(
                project,
                project_scope.can_write(project.created_user),
                project_scope.can_delete(project.created_user),
            )
            for project in projects
        ]
        return data, total

    async def _search_children(self, scope: DataScope, search: AutoTestCaseFolderSearch) -> Tuple[List[Dict], int]:
        """
        按应用和父目录分页查询直接子目录。

        :param scope: 当前请求数据权限上下文
        :param search: 查询条件
        :return: 子目录节点与总数
        """
        _project, can_update, can_delete = await self._project_permission(scope, search.project_id)
        parent_id = search.parent_id or 0
        if parent_id:
            parent = await self.model.get_or_none(id=parent_id)
            if not parent or parent.project_id != search.project_id:
                raise ParameterException(message="父文件夹不存在或不属于当前应用")
        query = self.model.filter(project_id=search.project_id, parent_id=parent_id)
        total = await query.count()
        folders = await query.order_by("order", "id").offset(
            (search.page - 1) * search.page_size
        ).limit(search.page_size)
        parent_rows = await self.model.filter(parent_id__in=[folder.id for folder in folders]).values_list(
            "parent_id", flat=True
        ) if folders else []
        parents_with_children = set(parent_rows)
        return [
            self._folder_node(folder, can_update, can_delete, folder.id in parents_with_children)
            for folder in folders
        ], total

    async def _search_tree(self, scope: DataScope, search: AutoTestCaseFolderSearch) -> Tuple[List[Dict], int]:
        """
        搜索应用和目录，并只返回命中节点及其必要祖先。

        :param scope: 当前请求数据权限上下文
        :param search: 搜索条件
        :return: 裁剪树与匹配总数
        """
        project_scope = await scope.for_tag(PROJECT_TAG)
        visible_projects = AutoTestProjectModel.filter(state__not=1)
        owner_q = project_scope.read_q("created_user")
        if owner_q is not None:
            visible_projects = visible_projects.filter(owner_q)
        if search.project_id:
            await self._project_permission(scope, search.project_id)
            visible_projects = visible_projects.filter(id=search.project_id)

        matched_projects_query = visible_projects.filter(project_name__icontains=search.keyword)
        matched_project_total = await matched_projects_query.count()
        matched_projects = await matched_projects_query.order_by("project_name", "id").limit(search.page_size)
        matched_project_ids = {project.id for project in matched_projects}

        folder_query = self.model.filter(
            project_id__in=Subquery(visible_projects.values("id")),
            folder_name__icontains=search.keyword,
        )
        folder_total = await folder_query.count()
        matched_folders = await folder_query.order_by("project_id", "order", "id").limit(search.page_size)
        matched_folder_ids = [folder.id for folder in matched_folders]
        required_folder_ids = set(matched_folder_ids)
        if matched_folder_ids:
            ancestor_ids = await AutoTestCaseFolderClosureModel.filter(
                descendant_id__in=matched_folder_ids
            ).values_list("ancestor_id", flat=True)
            required_folder_ids.update(ancestor_ids)
        required_folders = await self.model.filter(id__in=list(required_folder_ids)) if required_folder_ids else []
        folder_map = {folder.id: folder for folder in required_folders}
        required_project_ids = matched_project_ids | {folder.project_id for folder in required_folders}
        if not required_project_ids:
            return [], folder_total + matched_project_total
        projects = await visible_projects.filter(id__in=list(required_project_ids)).order_by("project_name", "id")
        await project_scope.load_owners([project.created_user for project in projects])
        project_map = {project.id: project for project in projects}
        permission_map = {
            project.id: (
                project_scope.can_write(project.created_user),
                project_scope.can_delete(project.created_user),
            )
            for project in projects
        }
        nodes: Dict[int, Dict[str, Any]] = {}
        roots_by_project: Dict[int, List[Dict[str, Any]]] = defaultdict(list)
        for folder in required_folders:
            can_update, can_delete = permission_map[folder.project_id]
            node = self._folder_node(folder, can_update, can_delete, False)
            node["children"] = []
            nodes[folder.id] = node
        for folder in required_folders:
            node = nodes[folder.id]
            if folder.parent_id in folder_map:
                nodes[folder.parent_id]["children"].append(node)
            else:
                roots_by_project[folder.project_id].append(node)
        for node in nodes.values():
            node["children"].sort(key=lambda item: (item.get("order", 0), item["folder_id"]))
            node["is_leaf"] = not node["children"]
        result = []
        for project in projects:
            can_update, can_delete = permission_map[project.id]
            node = self._project_node(project, can_update, can_delete)
            node["children"] = sorted(
                roots_by_project.get(project.id, []),
                key=lambda item: (item.get("order", 0), item["folder_id"]),
            )
            node["is_leaf"] = not node["children"]
            result.append(node)
        return result, folder_total + matched_project_total

    async def get_folder(self, scope: DataScope, folder_id: int) -> Dict[str, Any]:
        """
        查询目录详情及从根到当前节点的面包屑。

        :param scope: 当前请求数据权限上下文
        :param folder_id: 文件夹ID
        :return: 目录详情
        """
        folder = await self.model.get_or_none(id=folder_id)
        if not folder:
            raise NotFoundException(message=f"未找到[id={folder_id}]的文件夹记录，请稍后重试")
        _project, can_update, can_delete = await self._project_permission(scope, folder.project_id)
        ancestor_rows = await AutoTestCaseFolderClosureModel.filter(
            descendant_id=folder_id
        ).order_by("-depth")
        ancestor_ids = [row.ancestor_id for row in ancestor_rows]
        ancestors = await self.model.filter(id__in=ancestor_ids)
        ancestor_map = {ancestor.id: ancestor for ancestor in ancestors}
        data = self._folder_node(folder, can_update, can_delete, False)
        data["breadcrumb"] = [
            {"folder_id": ancestor_id, "folder_name": ancestor_map[ancestor_id].folder_name}
            for ancestor_id in ancestor_ids
            if ancestor_id in ancestor_map
        ]
        return data

    async def create_folder(self, folder_in: AutoTestCaseFolderCreate, scope: DataScope) -> AutoTestCaseFolderModel:
        """
        在应用写权限内创建目录，并同事务生成闭包关系。

        :param folder_in: 新建目录入参
        :param scope: 当前请求数据权限上下文
        :return: 新建目录实例
        """
        try:
            async with in_transaction():
                await self._project_permission(scope, folder_in.project_id, action="write", lock=True)
                if folder_in.parent_id:
                    parent = await self._require_folder(folder_in.parent_id, for_update=True)
                    if not parent or parent.project_id != folder_in.project_id:
                        raise ParameterException(message="父文件夹不存在或不属于当前应用")
                folder = await self.create(folder_in)
                relations = []
                if folder.parent_id:
                    parent_relations = await AutoTestCaseFolderClosureModel.filter(
                        descendant_id=folder.parent_id
                    )
                    relations = [
                        AutoTestCaseFolderClosureModel(
                            ancestor_id=relation.ancestor_id,
                            descendant_id=folder.id,
                            depth=relation.depth + 1,
                        )
                        for relation in parent_relations
                    ]
                relations.append(AutoTestCaseFolderClosureModel(
                    ancestor_id=folder.id,
                    descendant_id=folder.id,
                    depth=0,
                ))
                await AutoTestCaseFolderClosureModel.bulk_create(relations)
                return folder
        except IntegrityError as error:
            raise DataAlreadyExistsException(message="同一父目录下文件夹名称已存在") from error

    async def update_folder(self, folder_in: AutoTestCaseFolderUpdate, scope: DataScope) -> AutoTestCaseFolderModel:
        """
        在应用写权限内重命名目录或调整排序，不修改父子关系。

        :param folder_in: 更新目录入参
        :param scope: 当前请求数据权限上下文
        :return: 更新后的目录实例
        """
        async with in_transaction():
            folder = await self._require_folder(folder_in.folder_id, for_update=True)
            await self._project_permission(scope, folder.project_id, action="write")
            update_dict = folder_in.model_dump(exclude_none=True, exclude_unset=True, exclude={"folder_id"})
            if "folder_name" in update_dict:
                duplicate = await self.model.filter(
                    project_id=folder.project_id,
                    parent_id=folder.parent_id,
                    folder_name=update_dict["folder_name"],
                ).exclude(id=folder.id).first()
                if duplicate:
                    raise DataAlreadyExistsException(message="同一父目录下文件夹名称已存在")
            try:
                return await self.update(id=folder.id, obj_in=update_dict)
            except IntegrityError as error:
                raise DataAlreadyExistsException(message="同一父目录下文件夹名称已存在") from error

    async def delete_folder(self, scope: DataScope, folder_id: int) -> AutoTestCaseFolderModel:
        """
        在应用删除权限内物理删除空目录及闭包关系。

        :param scope: 当前请求数据权限上下文
        :param folder_id: 文件夹ID
        :return: 删除前目录实例
        """
        async with in_transaction():
            folder = await self._require_folder(folder_id)
            await self._project_permission(scope, folder.project_id, action="delete", lock=True)
            folder = await self._require_folder(folder_id, for_update=True)
            if await self.model.filter(parent_id=folder_id).exists():
                raise ParameterException(message="当前文件夹存在子文件夹，无法删除")
            if await AutoTestCaseModel.filter(case_folder_id=folder_id).exists():
                raise ParameterException(message="当前文件夹仍有关联用例（含已删除用例），无法删除")
            await AutoTestCaseFolderClosureModel.filter(
                Q(ancestor_id=folder_id) | Q(descendant_id=folder_id)
            ).delete()
            await folder.delete()
            return folder
