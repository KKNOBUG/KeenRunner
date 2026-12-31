# -*- coding: utf-8 -*-
"""
@Author  : yangkai
@Email   : 807440781@qq.com
@Project : KeenRunner
@Module  : data_initialization.py
@DateTime: 2025/2/19 22:12
"""
from typing import List

from fastapi import FastAPI

from backend.applications.base.models.menu_model import Menu
from backend.applications.base.models.role_model import Role
from backend.applications.base.schemas.menu_schema import MenuCreate
from backend.applications.base.schemas.role_schema import RoleCreate
from backend.applications.base.services.menu_crud import MenuCrud
from backend.applications.base.services.permission_rule import PermissionRule
from backend.applications.base.services.role_crud import RoleCrud
from backend.applications.base.services.router_crud import RouterCrud
from backend.applications.department.models.dept_model import Department
from backend.applications.department.schemas.department_schema import DepartmentCreate
from backend.applications.department.services.department_crud import DepartmentCrud
from backend.applications.user.schemas.user_schema import UserCreate
from backend.applications.user.services.user_crud import UserCrud
from backend.configure import LOGGER
from backend.enums import DataScopeEnum, MenuType

# 初始化种子数据的创建人
ADMIN = "ADMIN"
TESTER = "TESTER"


async def init_database_role():
    role_crud = RoleCrud()
    if await role_crud.model.exists():
        await Role.filter(code=PermissionRule.ROLE_CODE_ADMIN).update(
            select_scope=DataScopeEnum.ALL,
            update_scope=DataScopeEnum.ALL,
            delete_scope=DataScopeEnum.ALL
        )
        LOGGER.info("[角色]已有数据，校正管理员数据范围后跳过初始化")
        return

    from backend.applications.base.models.router_model import Router

    admin_role = await role_crud.create_role(
        RoleCreate(
            code=PermissionRule.ROLE_CODE_ADMIN,
            name="管理员",
            description="平台超管，拥有全部菜单与接口权限",
            select_scope=DataScopeEnum.ALL,
            update_scope=DataScopeEnum.ALL,
            delete_scope=DataScopeEnum.ALL,
            created_user=ADMIN,
        ),
    )
    user_role = await role_crud.create_role(
        RoleCreate(
            code=PermissionRule.ROLE_CODE_USER,
            name="普通用户",
            description="系统域只读，业务域增删改查全开；不可操作系统写操作与角色权限变更",
            select_scope=DataScopeEnum.DEPT_AND_CHILD,
            update_scope=DataScopeEnum.SELF,
            delete_scope=DataScopeEnum.SELF,
            created_user=ADMIN,
        ),
    )
    guest_role = await role_crud.create_role(
        RoleCreate(
            code=PermissionRule.ROLE_CODE_GUEST,
            name="访客用户",
            description="系统域只读，业务域增删改查全开；删除仅限本人数据",
            select_scope=DataScopeEnum.DEPT_AND_CHILD,
            update_scope=DataScopeEnum.SELF,
            delete_scope=DataScopeEnum.SELF,
            created_user=ADMIN,
        ),
    )
    LOGGER.info(f"创建角色成功: {admin_role.name} (id: {admin_role.id}, code: {admin_role.code})")
    LOGGER.info(f"创建角色成功: {user_role.name} (id: {user_role.id}, code: {user_role.code})")
    LOGGER.info(f"创建角色成功: {guest_role.name} (id: {guest_role.id}, code: {guest_role.code})")

    all_menus = await Menu.all()
    if all_menus:
        await admin_role.menus.add(*all_menus)
        await user_role.menus.add(*all_menus)
        await guest_role.menus.add(*all_menus)
        LOGGER.info(f"三角色绑定菜单成功, 共计{len(all_menus)}个")

    all_routers = await Router.all()
    PermissionRule.warn_unclassified_routers(all_routers)
    admin_routers = PermissionRule.filter_routers_for_role(PermissionRule.ROLE_CODE_ADMIN, all_routers)
    user_routers = PermissionRule.filter_routers_for_role(PermissionRule.ROLE_CODE_USER, all_routers)
    guest_routers = PermissionRule.filter_routers_for_role(PermissionRule.ROLE_CODE_GUEST, all_routers)
    if admin_routers:
        await admin_role.routers.add(*admin_routers)
    if user_routers:
        await user_role.routers.add(*user_routers)
    if guest_routers:
        await guest_role.routers.add(*guest_routers)
    LOGGER.info(f"角色[{admin_role.name}]绑定路由成功, 共计{len(admin_routers)}个")
    LOGGER.info(f"角色[{user_role.name}]绑定路由成功, 共计{len(user_routers)}个")
    LOGGER.info(f"角色[{guest_role.name}]绑定路由成功, 共计{len(guest_routers)}个")


async def init_database_dept():
    dept_crud = DepartmentCrud()
    if await dept_crud.model.exists():
        LOGGER.info("[部门]已有数据，跳过初始化")
        return

    dept_data: List[DepartmentCreate] = [
        DepartmentCreate(
            code="SYSTEM_DEPT",
            name="ToolBox工具箱",
            description="无具体业务归属，仅作初始部门使用",
            order=0,
            parent_id=0,
            created_user=ADMIN,
        ),
        DepartmentCreate(
            code="AUTOTEST_DEPT",
            name="技术测试团队",
            description="ToolBox工具箱开发与测试相关人员所属部门",
            order=1,
            parent_id=0,
            created_user=TESTER,
        ),
    ]

    for dept_in in dept_data:
        try:
            dept = await dept_crud.create_department(department_in=dept_in)
            LOGGER.info(f"创建部门成功: {dept.name} (id: {dept.id}, code: {dept.code})")
        except Exception as e:
            LOGGER.error(f"创建部门失败: {dept_in.name}, code: {dept_in.code}: {e}")


async def init_database_user():
    user_crud = UserCrud()
    if await user_crud.model.exists():
        LOGGER.info("[用户]已有数据，跳过初始化")
        return

    default_dept = await Department.get_or_none(code="SYSTEM_DEPT")
    test_dept = await Department.get_or_none(code="AUTOTEST_DEPT")
    admin_role = await Role.get_or_none(code=PermissionRule.ROLE_CODE_ADMIN)
    user_role = await Role.get_or_none(code=PermissionRule.ROLE_CODE_USER)
    guest_role = await Role.get_or_none(code=PermissionRule.ROLE_CODE_GUEST)

    if not all([default_dept, test_dept, admin_role, user_role, guest_role]):
        LOGGER.error("[用户]初始化失败: 部门或角色尚未就绪，请检查初始化顺序")
        return

    user_data: List[UserCreate] = [
        UserCreate(
            username="admin",
            password="KFuser01@!",
            alias="系统管理员",
            email="admin@test.com",
            phone="18888888888",
            avatar="/static/avatar/default/20250101010101.png",
            dept_id=default_dept.id,
            is_superuser=True,
            role_ids=[admin_role.id],
            created_user=ADMIN,
        ),
        UserCreate(
            username="tester",
            password="KFuser01@!",
            alias="普通用户",
            email="tester@test.com",
            phone="18888888888",
            avatar="/static/avatar/default/20250101010101.png",
            dept_id=test_dept.id,
            is_superuser=False,
            role_ids=[user_role.id],
            created_user=ADMIN,
        ),
        UserCreate(
            username="guest",
            password="KFuser01@!",
            alias="访客用户",
            email="guest@test.com",
            phone="18888888888",
            avatar="/static/avatar/default/20250101010101.png",
            dept_id=test_dept.id,
            is_superuser=False,
            role_ids=[guest_role.id],
            created_user=ADMIN,
        ),
    ]
    for user_in in user_data:
        try:
            user = await user_crud.create_user(user_in=user_in)
            LOGGER.info(f"创建用户成功: {user.alias} (id: {user.id}, username: {user.username})")
        except Exception as e:
            LOGGER.error(f"创建用户失败: {user_in.alias}, username: {user_in.username}: {e}")


async def init_database_menu():
    menu_crud = MenuCrud()
    if await menu_crud.model.exists():
        LOGGER.info("[菜单]已有数据，跳过初始化")
        return

    # 平台使用手册
    await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.MENU,
            name="使用手册",
            path="/user-manual",
            order=1,
            parent_id=0,
            icon="gravity-ui:book-open",
            is_hidden=False,
            component="/userManual",
            keepalive=True,
            redirect="",
            created_user=ADMIN,
        ),
    )

    # 接口管理
    interface_parent_menu = await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.CATALOG,
            name="接口管理",
            path="/interface",
            order=2,
            parent_id=0,
            icon="gravity-ui:abbr-api",
            is_hidden=False,
            component="Layout",
            keepalive=False,
            redirect="/interface/swagger",
            created_user=ADMIN,
        ),
    )
    interface_children_menu = [
        Menu(
            menu_type=MenuType.MENU,
            name="Swagger文档",
            path="swagger",
            order=1,
            parent_id=interface_parent_menu.id,
            icon="devicon:swagger",
            is_hidden=False,
            component="/interface/swagger",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="ReDoc文档",
            path="redoc",
            order=2,
            parent_id=interface_parent_menu.id,
            icon="devicon:swagger",
            is_hidden=False,
            component="/interface/redoc",
            keepalive=False,
            created_user=ADMIN
        ),
    ]
    await Menu.bulk_create(interface_children_menu)
    LOGGER.info(f"创建[接口管理]目录及子菜单成功")

    # 系统设置菜单配置
    system_parent_menu = await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.CATALOG,
            name="系统管理",
            path="/system",
            order=3,
            parent_id=0,
            icon="gravity-ui:gear",
            is_hidden=False,
            component="Layout",
            keepalive=False,
            redirect="/system/user",
            created_user=ADMIN,
        ),
    )
    system_children_menu = [
        Menu(
            menu_type=MenuType.MENU,
            name="用户管理",
            path="user",
            order=1,
            parent_id=system_parent_menu.id,
            icon="gravity-ui:persons",
            is_hidden=False,
            component="/system/user",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="角色管理",
            path="role",
            order=2,
            parent_id=system_parent_menu.id,
            icon="gravity-ui:person-gear",
            is_hidden=False,
            component="/system/role",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="菜单管理",
            path="menu",
            order=3,
            parent_id=system_parent_menu.id,
            icon="fluent:text-grammar-settings-24-filled",
            is_hidden=False,
            component="/system/menu",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="路由管理",
            path="router",
            order=4,
            parent_id=system_parent_menu.id,
            icon="gravity-ui:molecule",
            is_hidden=False,
            component="/system/router",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="部门管理",
            path="dept",
            order=5,
            parent_id=system_parent_menu.id,
            icon="gravity-ui:timestamps",
            is_hidden=False,
            component="/system/dept",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="缓存数据库管理",
            path="redis",
            order=6,
            parent_id=system_parent_menu.id,
            icon="gravity-ui:layout-header-cells-large-thunderbolt",
            is_hidden=False,
            component="/system/redis",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="外部数据库管理",
            path="database",
            order=7,
            parent_id=system_parent_menu.id,
            icon="gravity-ui:layout-header-cells-large-letter-d",
            is_hidden=False,
            component="/system/database",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="审计日志",
            path="auditlog",
            order=8,
            parent_id=system_parent_menu.id,
            icon="gravity-ui:square-bars",
            is_hidden=False,
            component="/system/auditlog",
            keepalive=False,
            created_user=ADMIN
        ),
    ]
    await Menu.bulk_create(system_children_menu)
    LOGGER.info(f"创建[系统管理]目录及子菜单成功")

    # 应用管理菜单配置
    program_parent_menu = await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.CATALOG,
            name="应用管理",
            path="/program",
            order=4,
            parent_id=0,
            icon="gravity-ui:box",
            is_hidden=False,
            component="Layout",
            keepalive=False,
            redirect="/program/project",
            created_user=ADMIN,
        ),
    )
    program_children_menu = [
        Menu(
            menu_type=MenuType.MENU,
            name="项目管理",
            path="project",
            order=1,
            parent_id=program_parent_menu.id,
            icon="gravity-ui:cube",
            is_hidden=False,
            component="/program/project",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="环境管理",
            path="environment",
            order=2,
            parent_id=program_parent_menu.id,
            icon="gravity-ui:gear-branches",
            is_hidden=False,
            component="/program/environment",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="标签管理",
            path="tags",
            order=3,
            parent_id=program_parent_menu.id,
            icon="gravity-ui:tags",
            is_hidden=False,
            component="/program/tags",
            keepalive=False,
            created_user=ADMIN
        ),
    ]
    await Menu.bulk_create(program_children_menu)
    LOGGER.info(f"创建[应用管理]目录及子菜单成功")

    # API 自动化菜单配置
    api_parent_menu = await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.CATALOG,
            name="API 自动化",
            path="/autotest",
            order=5,
            parent_id=0,
            icon="gravity-ui:rocket",
            is_hidden=False,
            component="Layout",
            keepalive=False,
            redirect="/autotest/testcase",
            created_user=ADMIN,
        ),
    )
    api_children_menu = [
        Menu(
            menu_type=MenuType.MENU,
            name="测试用例",
            path="testcase",
            order=1,
            parent_id=api_parent_menu.id,
            icon="mdi:vector-link",
            is_hidden=False,
            component="/api_automation/testcase",
            keepalive=True,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="测试报告",
            path="report",
            order=2,
            parent_id=api_parent_menu.id,
            icon="garden:document-search-stroke-12",
            is_hidden=False,
            component="/api_automation/report",
            keepalive=True,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="用例编辑",
            path="steps",
            order=3,
            parent_id=api_parent_menu.id,
            icon="mdi:vector-difference",
            is_hidden=True,
            component="/api_automation/steps",
            keepalive=True,
            created_user=ADMIN
        ),
    ]
    await Menu.bulk_create(api_children_menu)
    LOGGER.info("创建[API 自动化]目录及子菜单成功")

    # WEB 自动化菜单配置
    web_parent_menu = await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.CATALOG,
            name="WEB 自动化",
            path="/web-autotest",
            order=6,
            parent_id=0,
            icon="gravity-ui:display",
            is_hidden=False,
            component="Layout",
            keepalive=False,
            redirect="/web-autotest/ui",
            created_user=ADMIN,
        ),
    )
    await Menu.bulk_create([
        Menu(
            menu_type=MenuType.MENU,
            name="Web 测试",
            path="ui",
            order=1,
            parent_id=web_parent_menu.id,
            icon="gravity-ui:display",
            is_hidden=False,
            component="/web_automation",
            keepalive=True,
            created_user=ADMIN
        ),
    ])
    LOGGER.info("创建[WEB 自动化]目录及子菜单成功")

    # APP 自动化菜单配置
    app_parent_menu = await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.CATALOG,
            name="APP 自动化",
            path="/app-autotest",
            order=7,
            parent_id=0,
            icon="gravity-ui:smartphone",
            is_hidden=False,
            component="Layout",
            keepalive=False,
            redirect="/app-autotest/app",
            created_user=ADMIN,
        ),
    )
    await Menu.bulk_create([
        Menu(
            menu_type=MenuType.MENU,
            name="App 测试",
            path="app",
            order=1,
            parent_id=app_parent_menu.id,
            icon="gravity-ui:smartphone",
            is_hidden=False,
            component="/app_automation",
            keepalive=True,
            created_user=ADMIN
        ),
    ])
    LOGGER.info("创建[APP 自动化]目录及子菜单成功")

    # 性能测试菜单配置
    perf_parent_menu = await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.CATALOG,
            name="性能测试",
            path="/performance",
            order=8,
            parent_id=0,
            icon="gravity-ui:tachometer",
            is_hidden=False,
            component="Layout",
            keepalive=False,
            redirect="/performance/scene",
            created_user=ADMIN,
        ),
    )
    perf_children_menu = [
        Menu(
            menu_type=MenuType.MENU,
            name="压测接口",
            path="api",
            order=1,
            parent_id=perf_parent_menu.id,
            icon="gravity-ui:abbr-api",
            is_hidden=False,
            component="/performance/api",
            keepalive=True,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="接口编辑",
            path="api/edit",
            order=2,
            parent_id=perf_parent_menu.id,
            icon="gravity-ui:abbr-api",
            is_hidden=True,
            component="/performance/api/edit",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="压测场景",
            path="scene",
            order=3,
            parent_id=perf_parent_menu.id,
            icon="gravity-ui:speedometer",
            is_hidden=False,
            component="/performance/scene",
            keepalive=True,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="场景编辑",
            path="scene/edit",
            order=4,
            parent_id=perf_parent_menu.id,
            icon="gravity-ui:speedometer",
            is_hidden=True,
            component="/performance/scene/edit",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="执行机器",
            path="machine",
            order=5,
            parent_id=perf_parent_menu.id,
            icon="gravity-ui:display",
            is_hidden=False,
            component="/performance/machine",
            keepalive=True,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="定时压测",
            path="schedule",
            order=6,
            parent_id=perf_parent_menu.id,
            icon="gravity-ui:alarm",
            is_hidden=False,
            component="/performance/schedule",
            keepalive=True,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="压测报告",
            path="report",
            order=7,
            parent_id=perf_parent_menu.id,
            icon="garden:document-search-stroke-12",
            is_hidden=False,
            component="/performance/report",
            keepalive=True,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="压测报告详情",
            path="report/detail",
            order=8,
            parent_id=perf_parent_menu.id,
            icon="garden:document-search-stroke-12",
            is_hidden=True,
            component="/performance/report/detail",
            keepalive=False,
            created_user=ADMIN
        ),
    ]
    await Menu.bulk_create(perf_children_menu)
    LOGGER.info(f"创建[性能测试]目录及子菜单成功")

    # 任务管理菜单配置
    task_parent_menu = await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.CATALOG,
            name="任务管理",
            path="/task",
            order=9,
            parent_id=0,
            icon="gravity-ui:alarm",
            is_hidden=False,
            component="Layout",
            keepalive=False,
            redirect="/task/async_center",
            created_user=ADMIN,
        ),
    )
    task_children_menu = [
        Menu(
            menu_type=MenuType.MENU,
            name="任务列表",
            path="list",
            order=1,
            parent_id=task_parent_menu.id,
            icon="gravity-ui:list-timeline",
            is_hidden=False,
            component="/task/list",
            keepalive=True
            ,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="执行记录",
            path="record",
            order=2,
            parent_id=task_parent_menu.id,
            icon="gravity-ui:clock-arrow-rotate-left",
            is_hidden=False,
            component="/task/record",
            keepalive=True
            ,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="异步中心",
            path="async_center",
            order=3,
            parent_id=task_parent_menu.id,
            icon="gravity-ui:layers",
            is_hidden=False,
            component="/task/async_center",
            keepalive=True
            ,
            created_user=ADMIN
        ),
    ]
    await Menu.bulk_create(task_children_menu)
    LOGGER.info(f"创建[任务管理]目录及子菜单成功")

    # 便捷工具菜单配置
    toolbox_parent_menu = await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.CATALOG,
            name="便捷工具",
            path="/toolbox",
            order=10,
            parent_id=0,
            icon="gravity-ui:hammer",
            is_hidden=False,
            component="Layout",
            keepalive=False,
            redirect="/toolbox/pythonHelpDoc",
            created_user=ADMIN,
        ),
    )
    toolbox_children_menu = [
        Menu(
            menu_type=MenuType.MENU,
            name="知识速查表",
            path="knowledge",
            order=1,
            parent_id=toolbox_parent_menu.id,
            icon="gravity-ui:book-open",
            is_hidden=False,
            component="/toolbox/knowledge",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="Python帮助文档",
            path="pythonHelpDoc",
            order=2,
            parent_id=toolbox_parent_menu.id,
            icon="gravity-ui:logo-python",
            is_hidden=False,
            component="/toolbox/pythonHelpDoc",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="数据生成",
            path="generate",
            order=3,
            parent_id=toolbox_parent_menu.id,
            icon="tabler:image-generation",
            is_hidden=False,
            component="/toolbox/generate",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="数据处理",
            path="textAnalysis",
            order=4,
            parent_id=toolbox_parent_menu.id,
            icon="gravity-ui:font-case",
            is_hidden=False,
            component="/toolbox/textAnalysis",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="进制转换",
            path="baseConversion",
            order=5,
            parent_id=toolbox_parent_menu.id,
            icon="tabler:math",
            is_hidden=False,
            component="/toolbox/baseConversion",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="加密解密",
            path="encryption",
            order=6,
            parent_id=toolbox_parent_menu.id,
            icon="gravity-ui:lock",
            is_hidden=False,
            component="/toolbox/encryption",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="Regex 解析",
            path="regexTester",
            order=7,
            parent_id=toolbox_parent_menu.id,
            icon="tabler:regex",
            is_hidden=False,
            component="/toolbox/regexTester",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="XPath 解析",
            path="xpathTester",
            order=8,
            parent_id=toolbox_parent_menu.id,
            icon="tabler:file-type-xml",
            is_hidden=False,
            component="/toolbox/xpathTester",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="JSONPath 解析",
            path="jsonPathTester",
            order=9,
            parent_id=toolbox_parent_menu.id,
            icon="tabler:json",
            is_hidden=False,
            component="/toolbox/jsonPathTester",
            keepalive=False,
            created_user=ADMIN
        ),
        Menu(
            menu_type=MenuType.MENU,
            name="数据查询",
            path="databaseSearch",
            order=10,
            parent_id=toolbox_parent_menu.id,
            icon="gravity-ui:layout-header-cells-large-letter-d",
            is_hidden=False,
            component="/toolbox/databaseSearch",
            keepalive=False,
            created_user=ADMIN
        ),
    ]
    await Menu.bulk_create(toolbox_children_menu)
    LOGGER.info(f"创建[便捷工具]目录及子菜单成功")

    # 一级菜单配置
    await menu_crud.create_menu(
        MenuCreate(
            menu_type=MenuType.MENU,
            name="一级菜单",
            path="/top-menu",
            order=11,
            parent_id=0,
            icon="material-symbols:featured-play-list-outline",
            is_hidden=False,
            component="/top-menu",
            keepalive=False,
            redirect="",
            created_user=ADMIN,
        ),
    )


async def init_database_router(app: FastAPI):
    router_crud = RouterCrud()
    if await router_crud.model.exists():
        LOGGER.info("[路由]已有数据，跳过初始化")
        return

    # 初始化无 HTTP 登录上下文：仅在路由刷新期间写入 CTX，退出时恢复进入前的身份
    from backend.services.ctx import CTX_USERNAME
    username_token = CTX_USERNAME.set(ADMIN)
    try:
        # 首次灌路由时角色可能尚未创建，关闭自动补绑；角色初始化阶段再完整绑定
        await router_crud.refresh_router(app, sync_role_bindings=False)
    finally:
        # 同一初始化任务还会继续创建其他数据，临时身份不能泄漏到后续链路
        CTX_USERNAME.reset(username_token)


async def init_database_table(app: FastAPI):
    # 菜单/路由须先于角色，角色/部门须先于用户
    await init_database_menu()
    await init_database_router(app)
    await init_database_role()
    await init_database_dept()
    await init_database_user()
