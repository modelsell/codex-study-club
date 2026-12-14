---
title: "Pydantic AI 审批恢复实验：同意一次，为什么登记两次？"
description: "Pydantic AI 2.81.0 的八组审批恢复实验。用执行回执判断重启后有没有重复登记，分开看工具进入次数、报表行数和回执数。附可运行脚本与固定依赖。"
level: "进阶"
surface: "Pydantic AI Python SDK · 本地审批恢复"
checkedAt: "2026-12-14"
---

# Pydantic AI 审批恢复实验：同意一次，为什么登记两次？

周报已经入库，服务却在保存新会话前重启。应用读到的还是“待审批”。把原来的批准再交给 Agent，会不会又写一条？

**先按业务请求键查目标记录和执行回执。** 我们用同一份批准重放旧会话，两组实验都让工具执行了两次。直接插入留下两条报表。把报表和回执一起提交，重放就能读回第一条，最终只有一条报表。若写入的是外部服务，本地回执缺失时先暂停重发，向目标系统核实。

这篇给开发报表、资料或支持工单审批流程的人。下载包固定 **pydantic-ai-slim 2.81.0**。八组对照实际运行 Python SDK、子进程、工具函数和本地 SQLite，模型响应与审批决定由脚本合成。没有真人、生产审批接口、真实模型或外部业务调用。

## 一次报表登记，实际上有三份状态

报表只是固定标题 `Synthetic weekly report` 的本地数据库记录，不读取业务数据。合成模型只提出 `register_report(title=...)`。应用事先分配业务请求键 `request-A`，通过 SDK 的 `deps` 交给工具，键不由模型生成。

正常批准时，应用依次完成以下步骤。

```text
FunctionModel 提出工具调用
    → requires_approval=True：返回 DeferredToolRequests，业务表仍为空
    → 应用保存待审 message_history
    → 新进程提交 DeferredToolResults(approvals={"report-call": True})
    → SDK 真正调用 register_report，提交 SQLite 记录
    → SDK 生成工具结果和后续响应
    → 应用保存新的 message_history
```

其中，待审历史说明“模型请求过什么”。批准说明“这次调用可以继续”。业务回执说明“目标记录已经提交”。它们处在不同位置，不能互相替代。

实验的崩溃点就在数据库提交之后、新历史写入之前。`os._exit(73)` 只结束隔离的工具子进程。父进程继续读回数据库，确认已有一条记录，同时确认没有完成历史文件。随后启动另一个进程，读取**字节未变的旧待审历史**和同一批准，再次恢复。

## SDK 为什么会再次进入工具

普通续跑的调用形状是：

```python
result = agent.run_sync(
    message_history=stored_messages,
    deps=trusted_request_context,
    deferred_tool_results=DeferredToolResults(
        approvals={"report-call": True}
    ),
)
```

2026-12-07 合并的[官方文档修订 #16029](https://github.com/pydantic/pydantic-ai/pull/16029)明确了[恢复时的「至少一次」语义](https://pydantic.dev/docs/ai/tools-toolsets/deferred-tools/)。恢复时要能从传入的消息历史或会话中找到调用结果，才知道它已完成。进程崩溃后读到旧历史，或者两个进程同时拿到同一份待审历史和批准，都可能再次进入工具。原问题关闭后，应用仍需处理重复提交。

沿 [2.81.0 的固定文档](https://github.com/pydantic/pydantic-ai/blob/11efbf606e9767bda88e12c261997327b75e80f5/docs/deferred-tools.md#L124-L129)看这次手动续跑，关键有三步。

1. [恢复节点](https://github.com/pydantic/pydantic-ai/blob/11efbf606e9767bda88e12c261997327b75e80f5/pydantic_ai_slim/pydantic_ai/_agent_graph.py#L1970-L2014)定位最后一份模型响应。
2. [批准转换](https://github.com/pydantic/pydantic-ai/blob/11efbf606e9767bda88e12c261997327b75e80f5/pydantic_ai_slim/pydantic_ai/_deferred.py#L274-L291)把布尔值换成 `ToolApproved` 或 `ToolDenied`。随后，恢复节点逐一检查模型响应之后的请求。已有结果的调用会跳过，若再次为同一 ID 提交结果则报错。本例待审历史中没有调用结果，批准决定里也没有报表行号。
3. [执行分支](https://github.com/pydantic/pydantic-ai/blob/11efbf606e9767bda88e12c261997327b75e80f5/pydantic_ai_slim/pydantic_ai/_tool_execution.py#L1162-L1183)让已验证的获准调用进入工具，拒绝时不执行。另一个数据库里的提交只有应用能查到。

三份源码与安装包内文件逐字节相同。脚本只测 `message_history` 和 `deferred_tool_results`，没有执行 conversation 接口、带 token 的 handler 或持久化工作流引擎。

因此，只保存批准布尔值并不能填补这个空隙。模型回复也不足以验收。本例固定回复为 `Synthetic continuation; inspect the receipt.`，判断依据始终是实际记录、回执和历史文件。

## 为什么两组都开了事务，只有一组挡住了重复登记？

**两组都用了 `BEGIN IMMEDIATE`。** 普通组每次取得写事务后都插入报表。即使两个写入严格排队，后一个照样会写第二条。回执组在同一事务里先按业务键查 `receipts`，把有效参数摘要和第一次的结果存下来。

```text
BEGIN IMMEDIATE
    查业务请求键
    ├─ 已有回执 + 参数摘要相同 → 返回原回执，不再插入
    ├─ 已有回执 + 参数摘要不同 → 拒绝，保留原记录
    └─ 没有回执 → 插入报表 + 插入回执
COMMIT
```

`BEGIN IMMEDIATE` 让两个已到达执行入口的进程先争取写事务，再读取和修改状态。唯一约束只是其中一环。本例把**检查、报表插入、回执插入**放在同一事务，避免“先查没有，两个进程各写一次”，也避免报表和去重标记分别提交。

回执包含 `row_id`、`business_key` 和 `title`。重放返回第一次的真实回执，调用方能沿 `row_id` 回读记录。返回一句“重复了”会留下“到底是哪条成功”的疑问。

业务键的含义也要固定。本例一个键只对应一次 `register_report` 操作，摘要覆盖工具名、示例 schema 版本和标题。两个独立业务请求即使标题一样，也使用 `request-A`、`request-B` 两个键，允许各登记一次。不能直接用“参数一样”判断它们是重复请求，也不能把裸 `tool_call_id` 当整个应用的全局业务键。

脚本刻意让两个独立请求复用同一个合成调用 ID。这不说明真实模型供应商会重复分配 ID。

实验由本地可信脚本选择 `deps`、批准结果和历史。真实服务还需把它们绑定到服务端保存的请求、实际用户、目标、有效参数、政策和过期条件，不能信任客户端随意提交的批准或业务键。本例没有实现或验收这些服务能力。

## 八组结果分别证明什么

2026-12-14 在 **macOS arm64、Python 3.12.16、pydantic-ai-slim 2.81.0、SQLite 3.53.1** 重跑。每组新建临时数据库，使用 `FunctionModel`。下表三列数字依次对应 `invocations`（进入工具）、`effects`（最终报表行数）和 `receipts`（最终回执数）。窄屏可横向滑动表格。

| 对照 | 进入 | 报表 | 回执 | 关键读回 |
| --- | ---: | ---: | ---: | --- |
| 暂停后拒绝 | 0 | 0 | 0 | 工具未进入 |
| 正常批准 | 1 | 1 | 1 | 工具结果与已存回执一致 |
| 直接插入，提交后崩溃再恢复 | 2 | **2** | 0 | 同一业务键，新增第二行 |
| 保存回执，同一崩溃点再恢复 | 2 | **1** | 1 | 返回第一次的行号和回执 |
| 保存回执，提交前崩溃再恢复 | 2 | 1 | 1 | 崩溃后两表均空，恢复后一起提交 |
| 两进程重放相同批准 | 2 | 1 | 1 | 均到达同步点，读回同一回执 |
| 同键，第二次批准改了标题 | 2 | 1 | 1 | 拒绝冲突，原标题保留 |
| 不同键，同标题和合成调用 ID | 2 | 2 | 2 | 两个独立请求各登记一次 |

### 拿到 JSON，怎样判断这两行该不该合并？

先看第三、四组。`after_crash` 是父进程在子进程退出后、启动重放前查到的数据库状态。`replay_result` 来自重放后工具实际返回的结果。`saved_receipts` 来自数据库。即使三者长得一样，也要分别核对。

- 第三组 **2/2/0**。在 `naive_crash_after_commit_replay` 中，崩溃后已有第 1 行，回执为空。恢复返回第 2 行。`rows` 的两条记录都属于 `request-A`，这是**同一请求重复登记**。
- 第四组 **2/1/1**。在 `guarded_crash_after_commit_replay` 中，崩溃后已经有第 1 行及其回执。恢复返回的 `row_id` 仍是 1，键和标题也与原回执一致。最终只查到第 1 行。工具确实又进了一次，事务外的邮件或日志仍可能重复。
- 第八组 **2/2/2**。这组也有两行，但键分别是 `request-A`、`request-B`，每个键有自己的执行回执。按标题合并会漏掉一个合法请求。核对时按业务键和行号关联，别按数组位置配对。

八组均满足预期，第三组特意保留重复写入。实验禁止真实模型请求，子进程拦截的 `socket.connect` 和 `connect_ex` 连接尝试为 0。临时数据库随后清理，可保留 JSON 复核上述读数。

## 为什么这不能直接拿去包住发邮件或外部 API

本地报表与回执能放在一个 SQLite 事务中。换成外部服务，仍有这样一个空隙。

```text
外部服务已经接受动作
    → 本进程退出
    → 本地还没保存外部回执
```

此时，单独查本地“没有回执”不能推出外部“没执行”。再发送可能重复，把状态直接标为完成又可能漏做。应先保留“结果未知”，通过外部可信回读或服务真正支持的幂等契约核对。查询暂时没找到，可能只是结果还不可见。即使先查再写，两个进程也可能同时查空、各发一次。这部分没有在本实验执行。

可以按任务条件选择：

| 条件 | 合适的下一步 | 代价与边界 |
| --- | --- | --- |
| 只读、重复读取可接受 | 保存历史，按需重读 | 仍要区分费用、时效与读取结果 |
| 业务数据和回执可在同一数据库提交 | 参考本文事务、业务键和参数冲突对照 | 工具入口可重复。须验证自己的 schema、故障点及保留期 |
| 外部服务明确支持幂等键与结果查询 | 固定业务键，按该服务契约发送和核对 | 范围、参数冲突、有效期由服务决定。本站未测该服务 |
| 外部写入结果未知且没有可信去重/查询 | 暂停自动重放，交给核对流程 | 需要处理未知状态，不能用批准记录代替执行证据 |

不要把正常“拒绝一次调用”扩为永远禁止所有修改，也不要让修改后的调用自动继承旧批准。审批记录与执行去重解决的是不同问题。

## 运行自己的八组对照

下载[实验脚本](/templates/pydantic-approval-replay-lab.py)和[固定依赖](/templates/pydantic-approval-replay-requirements.txt)，放在同一新目录。以下命令适用于本次验证的 macOS 环境。

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r pydantic-approval-replay-requirements.txt
python pydantic-approval-replay-lab.py > approval-replay-results.json
```

安装时需要访问包仓库。两份文件请一起更新，只改 SDK 和 graph 的版本会与旧锁的 `genai-prices==0.2.3` 冲突。本次固定为 `0.3.0`。请使用普通解释器，去掉 `-O`、`-OO` 并取消 `PYTHONOPTIMIZE`，否则脚本会停止，避免跳过校验。子进程退出 73、74 分别模拟提交后、提交前崩溃，父进程会核对退出点和实际数据。

输出应有 `cases: 8` 和 `network_attempts: 0`。再用下面的命令列出八组数字，与上表逐行对照。

```bash
python - <<'PYTHON'
import json
from pathlib import Path

data = json.loads(Path("approval-replay-results.json").read_text())
for row in data["results"]:
    print(row["case"], row["invocations"], row["effects"], row["receipts"])
PYTHON
```

## 版本与来源

**2026-12-14 核对。** [v2.81.0 发布记录](https://github.com/pydantic/pydantic-ai/releases/tag/v2.81.0)和 [PyPI 安装包](https://pypi.org/project/pydantic-ai-slim/2.81.0/)于 2026-12-11 发布（UTC）。11-17 首发的八组使用 [2.68.0](https://github.com/pydantic/pydantic-ai/releases/tag/v2.68.0)（11-12 发布）。11-18 另做的 [2.69.0 六组 handler 研究](https://github.com/modelsell/codex-study-club/blob/main/docs/operations/reviews/2026-11-18.md)检查进程等待与 token，和这里的八组手动恢复分开看。

为什么换依赖后还要查回执？12-09 发布的[安全公告](https://github.com/pydantic/pydantic-ai/security/advisories/GHSA-985j-fggj-xw7r)列出 `pydantic-ai-slim` 2.68.0 至 2.79.0，[2.80.0](https://github.com/pydantic/pydantic-ai/releases/tag/v2.80.0) 修复了特定外部答复的序列化问题。公告明确，本文在下一轮直接传 `deferred_tool_results` 的方式不经过该序列化路径。新版第三组仍会重复登记。这里验证的是业务重放，未测试安全漏洞。

- [#10926](https://github.com/pydantic/pydantic-ai/issues/10926)：原作者于 **10-21** 提出崩溃后重复副作用的问题，后来报告 2.68.0 回测。作者披露维护相关库。原帖于 12-07 关闭，相关变更见上文的文档修订。
- [#11847](https://github.com/pydantic/pydantic-ai/issues/11847)：另一位作者于 **10-29** 提出持久审批收件箱，并发布独立原型。它与上一帖共同支持重启审批的工作流需求，不是同一故障或官方承诺。本站未执行其原型，不采用其测试数量作为本站验证。
- [Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)，Malcolm Featonby（原页未列明首次发布日期，本次未确认）：借鉴“明确业务意图、同键不同参数、重试返回原结果”的分析方法。该历史文章不作为当前 SDK 事实或本站执行证据。

如果你要核对恢复后工具用了哪份运行参数，可继续读 [Agent Framework 报表恢复实验](/cases/agentframework-checkpoint-arguments-lab)。如果关心任务有没有漏掉，读[邮件处理只读对账](/cases/email-agent-coverage-audit)。它们分别检查参数、覆盖和执行去重，不能用其中一份报告代替其余两种验收。
