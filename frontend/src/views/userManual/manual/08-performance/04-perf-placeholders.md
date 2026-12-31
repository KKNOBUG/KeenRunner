---
title: 执行机器与定时压测菜单现状
category: performance
order: 4
summary: 核查执行机器与定时压测菜单的空状态占位、后端接口缺失及 Celery Beat 调度配置现状。
updatedAt: "2026-12-31"
keywords: [执行机器, 定时压测, 占位页面, RedBeat, Celery Beat, 负载预设, 施压节点]
entryPath: /performance/machine
relatedFiles:
  - frontend/src/views/performance/machine/index.vue
  - frontend/src/views/performance/schedule/index.vue
  - backend/core/initializations/data_initialization.py
  - backend/configure/celery_config.py
  - backend/celery_scheduler/tasks/task_performance.py
  - backend/applications/performance/services/perf_execute_service.py
---

「性能测试」下有两个侧边栏菜单目前是**占位页**：「执行机器」和「定时压测」。它们可以直接点开，但里面没有表单、表格，也不发任何接口请求，只有一句「功能建设中」。

## 1. 一句话结论与对照

| 对比项 | 执行机器 | 定时压测 |
| --- | --- | --- |
| 访问路径 | `/performance/machine` | `/performance/schedule` |
| 菜单与组件名 | `执行机器` | `定时压测` |
| 默认排序与图标 | `order=5`，`gravity-ui:display` | `order=6`，`gravity-ui:alarm` |
| 当前状态 | 可见、开启缓存，纯占位页 | 可见、开启缓存，纯占位页 |
| 页面提示 | 功能建设中：施压 worker 机器注册与资源监控（P1 规划） | 功能建设中：负载预设定时调度（P1 规划……） |

「性能测试」父菜单默认跳到 `/performance/scene`（压测场景），不会自动落到这两个页面。若角色没被授予这两个菜单权限，侧边栏不显示，直接输入 URL 会进 404。

## 2. 执行机器：页面长什么样

![执行机器菜单当前页面实景](./images/perf-machine-page.png)

页面只有标题「执行机器」，中间是一个空状态图标，下方写着「功能建设中：施压 worker 机器注册与资源监控（P1 规划）」，底部是公共页脚。网络面板里看不到相关请求，这是正常的，不是接口超时。

> **提示** 别把这个菜单和报告里的「施压机资源」曲线搞混。报告详情页的 CPU、内存、网卡曲线来自压测运行时采集并写入 VictoriaMetrics 的主机指标，只能说明那次压测跑了哪些机器负载，不代表平台能登记或调度机器。

目前它**不能**做这些事：

- 注册施压节点、分组打标签、维护上下线和心跳。
- 给不同机器分配虚拟用户、远程启动或停止 Locust。
- 指定某台机器跑某个预设，或做节点健康检查。

## 3. 定时压测：别被提示里的规划误导

「定时压测」页面结构一样，只是空状态文案变成了「功能建设中：负载预设定时调度（P1 规划，复用 redbeat 到期扫描下发 {port}_perf 队列）」。

文案里的「复用 redbeat」是开发者的规划说明，**不是已经上线的能力**。

- 页面无 cron 输入、执行次数或启停开关；负载预设模型也没有周期字段。
- 负载预设只有 `create`、`delete`、`update`、`get`、`search`、`run`、`stop` 七个端点（`run` 立即执行）。
- `/perf` 路由下没有 `/machine` 或 `/schedule`，请求它们会 404。

> **注意** RedBeat 与 `{port}_perf` 队列都不会定时触发压测。
>
> - 平台装有 RedBeat，定时库只有每 60 秒跑一次的 `scan-autotest-tasks` 任务。
> - 它扫描的是**接口自动化任务**（见[任务列表与定时调度](../09-task/01-task-list.md)），与压测预设无关。
> - `{port}_perf` 只是立即执行的投递通道；「任务管理」的定时功能也不能给压测排程。

## 4. 现在想跑压测，该走哪个入口

施压的 Locust 子进程是由消费 `{port}_perf` 队列的 Celery Worker **在自己所在机器本地**拉起的。所以施压能力取决于那台 Worker 机器，而不是页面上能挑的远程节点池。

| 你的需求 | 现在能不能用 | 正确做法 |
| --- | --- | --- |
| 立即把场景下所有预设跑一遍 | 可用 | 场景列表「更多 → 跑全部」或编辑页第 4 步「一键跑全部」，见[压测场景](02-perf-scene.md) |
| 每天固定时间自动压测 | 页面不可用 | 页面无排程；若外部系统调接口触发，需自行处理令牌鉴权、状态锁定和并发风险 |
| 指定某台施压机执行 | 不可用 | 由部署时消费 `{port}_perf` 的 Worker 所在主机本机执行 |
| 确认打到了哪个环境 | 可用 | 预设选好 `env_name` 与配置，在[报告](03-perf-report.md)看环境快照 |

如果以后这两个菜单开放正式功能，页面会出现真实表单，后端也会补上对应路由。届时请按新功能使用，不必再参考本篇的占位说明。
