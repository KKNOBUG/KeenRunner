<script setup>
import {computed, h, onMounted, ref, resolveDirective, withDirectives} from 'vue'
import {
  NButton,
  NCheckbox,
  NCheckboxGroup,
  NForm,
  NFormItem,
  NInput,
  NLayout,
  NLayoutContent,
  NLayoutSider,
  NPopconfirm,
  NSelect,
  NSpace,
  NSwitch,
  NTree,
  NTreeSelect,
} from 'naive-ui'

import CommonPage from '@/components/page/CommonPage.vue'
import QueryBarItem from '@/components/query-bar/QueryBarItem.vue'
import CrudModal from '@/components/table/CrudModal.vue'
import CrudTable from '@/components/table/CrudTable.vue'

import {renderToneTag} from '@/utils/common/toneTag'
import {apiPermissionKey, formatDateTime, renderIcon} from '@/utils'
import {useApiPermission, useCRUD} from '@/composables'
import api from '@/api'
import {useUserStore} from '@/store'

defineOptions({name: '用户管理'})

const $table = ref(null)
/** 与 CrudTable 分页同步，用于「序号」列跨页连续编号 */
const listPaginationMeta = ref({ page: 1, page_size: 10 })
function onListPaginationMeta(meta) {
  listPaginationMeta.value = meta
}

const checkedRowKeys = ref([])
const queryItems = ref({ username: '', alias: '', dept_id: null, role_id: null })
const vPermission = resolveDirective('permission')
const {hasApiPermission} = useApiPermission()

/** QueryBar：左搜索+右更多（分裂按钮）；无接口权限的入口不下发 */
const queryBarProps = {
  addReset: true,
  addSearch: true,
  addCreate: hasApiPermission('post', '/user/create'),
  addDelete: hasApiPermission('post', '/user/deletes'),
  actionMode: 'split',
}

async function handleBatchDelete() {
  let ids = [...(checkedRowKeys.value || [])]
  const userStore = useUserStore()
  const myId = userStore.userId
  const originalLen = ids.length
  ids = ids.filter((id) => id !== myId)
  if (!ids.length) {
    $message.warning('请先勾选要删除的用户，且不能仅包含当前登录账号')
    return
  }
  if (ids.length < originalLen) {
    $message.info('已自动排除当前登录用户')
  }
  await $dialog.confirm({
    title: '提示',
    type: 'warning',
    content: `确定删除选中的 ${ids.length} 个用户吗？`,
    async confirm() {
      await api.deleteUserBatch({ user_ids: ids })
      $message.success('删除成功')
      checkedRowKeys.value = []
      $table.value?.handleSearch?.()
    },
  })
}

const {
  modalVisible,
  modalTitle,
  modalAction,
  modalLoading,
  handleSave,
  modalForm,
  modalFormRef,
  handleEdit,
  handleDelete,
  handleAdd,
} = useCRUD({
  name: '用户',
  initForm: {},
  doCreate: api.createUser,
  doUpdate: api.updateUser,
  doDelete: api.deleteUser,
  refresh: () => $table.value?.handleSearch(),
})

const roleOption = ref([])
const deptOption = ref([])

onMounted(() => {
  api.getRoleList({page: 1, page_size: 9999}).then((res) => (roleOption.value = res.data))
  api.getDepts().then((res) => (deptOption.value = res.data))
})

/** 所属角色筛选下拉选项 */
const roleSelectOptions = computed(() =>
  (roleOption.value || []).map((r) => ({ label: r.name, value: r.role_id }))
)

/**
 * 用户列表数据源：全量拉取后前端筛选分页。
 * 后端/user/list不支持所属角色筛选，为保证筛选语义与分页正确性，统一在前端完成四个条件的过滤。
 */
async function fetchUsers(params = {}) {
  const res = await api.getUserList({ page: 1, page_size: 9999, state: 0 })
  let list = res?.data || []
  const username = (params.username || '').trim()
  const alias = (params.alias || '').trim()
  if (username) list = list.filter((u) => (u.username || '').includes(username))
  if (alias) list = list.filter((u) => (u.alias || '').includes(alias))
  if (params.dept_id != null) {
    list = list.filter((u) => Number(u.dept?.dept_id) === Number(params.dept_id))
  }
  if (params.role_id != null) {
    list = list.filter((u) => (u.roles || []).some((r) => Number(r.role_id) === Number(params.role_id)))
  }
  return { data: list, total: list.length }
}

const columns = computed(() => {
  const { page, page_size } = listPaginationMeta.value
  const seqBase = (page - 1) * page_size
  return [
    { type: 'selection', fixed: 'left', width: 48 },
    {
      title: '序号',
      key: '__seq',
      width: 64,
      align: 'center',
      render(_row, rowIndex) {
        return seqBase + rowIndex + 1
      },
    },
    {
      title: '用户账号',
      key: 'username',
      width: 100,
      align: 'center',
      ellipsis: {tooltip: true},
    },
    {
      title: '用户名称',
      key: 'alias',
      width: 100,
      align: 'center',
      ellipsis: {tooltip: true},
    },
    {
      title: '电子邮箱',
      key: 'email',
      width: 200,
      align: 'center',
      ellipsis: {tooltip: true},
    },
    {
      title: '所属角色',
      key: 'role',
      width: 100,
      align: 'center',
      render(row) {
        // 所属角色统一蓝色标签，多角色以统一间距并排
        const roles = row.roles ?? []
        if (!roles.length) return h('span', '-')
        return h('span', roles.map((role) => renderToneTag(h, 'info', role.name)))
      },
    },
    {
      title: '所属部门',
      key: 'dept.name',
      align: 'center',
      width: 100,
      ellipsis: {tooltip: true},
    },
    {
      title: '超级用户',
      key: 'is_superuser',
      align: 'center',
      width: 100,
      render(row) {
        return renderToneTag(h, 'info', row.is_superuser ? '是' : '否')
      },
    },
    {
      title: '用户状态',
      key: 'state',
      align: 'center',
      width: 100,
      render(row) {
        const state = Number(row.state)
        if (state !== 0 && state !== 1) return h('span', '-')
        return renderToneTag(h, state === 0 ? 'success' : 'error', state === 0 ? '启用' : '禁用')
      },
    },
    {
      title: '上次登录时间',
      key: 'last_login',
      align: 'center',
      width: 180,
      ellipsis: {tooltip: true},
      render(row) {
        return h('span', row.last_login ? formatDateTime(row.last_login) : '-')
      },
    },
    {
      title: '操作',
      key: 'actions',
      width: 80,
      align: 'center',
      fixed: 'right',
      render(row) {
        return [
          withDirectives(
              h(
                  NButton,
                  {
                    size: 'tiny',
                    quaternary: true,
                    type: 'info',
                    onClick: () => {
                      handleEdit(row)
                      modalForm.value.dept_id = row.dept?.dept_id
                      modalForm.value.role_ids = row.roles.map((e) => (e = e.role_id))
                      delete modalForm.value.dept
                    },
                  },
                  {
                    default: () => '编辑',
                    icon: renderIcon('material-symbols:edit', {size: 16}),
                  }
              ),
              [[vPermission, apiPermissionKey('post', '/user/update')]]
          ),
          h(
              NPopconfirm,
              {
                onPositiveClick: () => handleDelete({user_id: row.user_id}, false),
                onNegativeClick: () => {
                },
              },
              {
                trigger: () =>
                    withDirectives(
                        h(
                            NButton,
                            {
                              size: 'tiny',
                              quaternary: true,
                              type: 'error',
                            },
                            {
                              default: () => '删除',
                              icon: renderIcon('material-symbols:delete-outline', {size: 16}),
                            }
                        ),
                        [[vPermission, apiPermissionKey('delete', '/user/delete')]]
                    ),
                default: () => h('div', {}, '确定删除该用户吗?'),
              }
          ),
          !row.is_superuser && h(
              NPopconfirm,
              {
                onPositiveClick: async () => {
                  try {
                    await api.resetPassword({user_id: row.user_id});
                    $message.success('重置密码成功');
                    await $table.value?.handleSearch();
                  } catch (error) {
                    $message.error('重置密码失败: ' + error.message);
                  }
                },
                onNegativeClick: () => {
                },
              },
              {
                trigger: () =>
                    withDirectives(
                        h(
                            NButton,
                            {
                              size: 'tiny',
                              quaternary: true,
                              type: 'warning',
                            },
                            {
                              default: () => '重置',
                              icon: renderIcon('material-symbols:lock-reset', {size: 16}),
                            }
                        ),
                        [[vPermission, apiPermissionKey('post', '/user/reset_password')]]
                    ),
                default: () => h('div', {}, '确定重置用户密码吗?'),
              }
          ),
        ]
      },
    },
  ]
})

let lastClickedNodeId = null

// 部门树点击：写入筛选条件后走统一查询；再次点击同一节点取消筛选
const nodeProps = ({option}) => {
  return {
    onClick() {
      if (lastClickedNodeId === option.dept_id) {
        queryItems.value.dept_id = null
        lastClickedNodeId = null
      } else {
        queryItems.value.dept_id = option.dept_id
        lastClickedNodeId = option.dept_id
      }
      $table.value?.handleSearch()
    },
  }
}

const validateAddUser = {
  username: [
    {
      required: true,
      message: '请输入名称',
      trigger: ['input', 'blur'],
    },
  ],
  email: [
    {
      trigger: ['blur'],
      // 邮箱非必填：留空放行，填写时才校验格式
      validator: (rule, value, callback) => {
        const email = (value || '').trim()
        if (!email) {
          callback()
          return
        }
        const re = /^[a-zA-Z0-9_-]+@[a-zA-Z0-9_-]+(\.[a-zA-Z0-9_-]+)+$/
        if (!re.test(email)) {
          callback('邮箱格式错误')
          return
        }
        callback()
      },
    },
  ],
  password: [
    {
      required: true,
      message: '请输入密码',
      trigger: ['input', 'blur', 'change'],
    },
    {
      trigger: ['input', 'blur', 'change'],
      // 与后端 32 位明文上限对齐：超长不静默截断，直接提示
      validator: (rule, value, callback) => {
        if ((value || '').length > 32) {
          callback('密码长度不能超过32位')
          return
        }
        callback()
      },
    },
  ],
  confirmPassword: [
    {
      required: true,
      message: '请再次输入密码',
      trigger: ['input'],
    },
    {
      trigger: ['blur'],
      validator: (rule, value, callback) => {
        if (value !== modalForm.value.password) {
          callback('两次密码输入不一致')
          return
        }
        callback()
      },
    },
  ],
  roles: [
    {
      type: 'array',
      required: true,
      message: '请至少选择一个角色',
      trigger: ['blur', 'change'],
    },
  ],
}
</script>

<template>
  <NLayout has-sider wh-full>

    <!--  部门树  -->
    <NLayoutSider
        bordered
        content-style="padding: var(--kc-space-5);"
        :collapsed-width="0"
        :width="240"
        show-trigger="arrow-circle">
      <h1>部门列表</h1>
      <br/>
      <NTree
          block-line
          :data="deptOption"
          key-field="dept_id"
          label-field="name"
          default-expand-all
          :node-props="nodeProps">
      </NTree>
    </NLayoutSider>

    <!--  用户列表  -->
    <NLayoutContent>
      <CommonPage show-footer title="用户列表">

        <!-- 表格 -->
        <CrudTable
            ref="$table"
            v-model:query-items="queryItems"
            v-model:checked-row-keys="checkedRowKeys"
            :query-bar-props="queryBarProps"
            :is-pagination="true"
            :remote="false"
            :columns="columns"
            :get-data="fetchUsers"
            :single-line="true"
            :scroll-x="1500"
            row-key="user_id"
            @query-bar-create="handleAdd"
            @query-bar-delete="handleBatchDelete"
            @pagination-meta="onListPaginationMeta">

          <!--  搜索行  -->
          <template #queryBar>
            <QueryBarItem label="用户账号：">
              <NInput
                  v-model:value="queryItems.username"
                  clearable
                  type="text"
                  placeholder="请输入用户账号"
                  @keypress.enter="$table?.handleSearch()"
              />
            </QueryBarItem>
            <QueryBarItem label="用户名称：">
              <NInput
                  v-model:value="queryItems.alias"
                  clearable
                  type="text"
                  placeholder="请输入用户名称"
                  @keypress.enter="$table?.handleSearch()"
              />
            </QueryBarItem>
            <QueryBarItem label="所属部门：">
              <NTreeSelect
                  v-model:value="queryItems.dept_id"
                  style="width: 180px"
                  :options="deptOption"
                  key-field="dept_id"
                  label-field="name"
                  placeholder="请选择部门"
                  clearable
                  default-expand-all
              />
            </QueryBarItem>
            <QueryBarItem label="所属角色：">
              <NSelect
                  v-model:value="queryItems.role_id"
                  style="width: 180px"
                  :options="roleSelectOptions"
                  clearable
                  placeholder="请选择所属角色"
              />
            </QueryBarItem>
          </template>
        </CrudTable>

        <!-- 新增/编辑 弹窗 -->
        <CrudModal
      width="720px"
            v-model:visible="modalVisible"
            :title="modalTitle"
            :loading="modalLoading"
            @save="handleSave">
          <NForm
            ref="modalFormRef"
            label-placement="top"
            require-mark-placement="right-hanging"
            :model="modalForm"
            :rules="validateAddUser">
            <NFormItem label="用户账号" path="username">
              <NInput v-model:value="modalForm.username" maxlength="16" clearable placeholder="请输入用户名称"/>
            </NFormItem>
            <NFormItem v-if="modalAction === 'add'" label="用户密码" path="password">
              <NInput
                  v-model:value="modalForm.password"
                  show-password-on="mousedown"
                  type="password"
                  clearable
                  placeholder="请输入密码"/>
            </NFormItem>
            <NFormItem v-if="modalAction === 'add'" label="确认密码" path="confirmPassword">
              <NInput
                  v-model:value="modalForm.confirmPassword"
                  show-password-on="mousedown"
                  type="password"
                  clearable
                  placeholder="请确认密码"/>
            </NFormItem>
            <NFormItem label="用户名称" path="alias">
              <NInput v-model:value="modalForm.alias" clearable placeholder="请输入用户名称"/>
            </NFormItem>
            <NGrid :cols="2" :x-gap="16">
              <NGi>
                <NFormItem label="电子邮箱" path="email">
                  <NInput v-model:value="modalForm.email" clearable placeholder="请输入电子邮箱（选填）"/>
                </NFormItem>
              </NGi>
              <NGi>
                <NFormItem label="手机号码" path="phone">
                  <NInput v-model:value="modalForm.phone" clearable placeholder="请输入手机号码"/>
                </NFormItem>
              </NGi>
            </NGrid>
            <NFormItem label="所属角色" path="role_ids">
              <NCheckboxGroup v-model:value="modalForm.role_ids">
                <NSpace item-style="display: flex;">
                  <NCheckbox
                      v-for="item in roleOption"
                      :key="item.role_id"
                      :value="item.role_id"
                      :label="item.name"/>
                </NSpace>
              </NCheckboxGroup>
            </NFormItem>
            <NFormItem label="超级用户" path="is_superuser" label-placement="left"
                      class="form-switch-row" :show-feedback="false">
              <NSwitch
                  v-model:value="modalForm.is_superuser"
                  size="small"
                  :checked-value="true"
                  :unchecked-value="false"/>
            </NFormItem>
            <NFormItem label="所属部门" path="dept_id">
              <NTreeSelect
                  v-model:value="modalForm.dept_id"
                  :options="deptOption"
                  key-field="dept_id"
                  label-field="name"
                  placeholder="请选择部门"
                  clearable
                  default-expand-all/>
            </NFormItem>
          </NForm>
        </CrudModal>
      </CommonPage>
    </NLayoutContent>
  </NLayout>
</template>
