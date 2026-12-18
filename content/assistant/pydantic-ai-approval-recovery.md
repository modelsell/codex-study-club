---
title: "Pydantic AI 审批恢复与执行回执"
terms:
  - "Pydantic AI"
  - "PydanticAI"
  - "Pydantic AI 重复写入"
  - "PydanticAI 重复写入"
  - "pydantic-ai-slim"
  - "DeferredToolResults"
  - "DeferredToolRequests"
  - "Pydantic AI 2.81.0"
  - "同意一次为什么登记两次"
  - "Pydantic AI 2.69.0"
  - "HandleDeferredToolCalls"
  - "RequestInput"
  - "resume token"
sources:
  - label: "Pydantic AI 审批恢复：八组 SDK 与 SQLite 对照"
    href: "/cases/pydantic-ai-approval-replay-lab"
  - label: "2026-11-18 Pydantic AI handler 进程边界研究记录"
    href: "https://github.com/modelsell/codex-study-club/blob/main/docs/operations/reviews/2026-11-18.md"
---

批准只表示允许调用。重启后先按业务键核对目标记录和执行回执。外部服务结果未知时，暂停自动重发，先做可信回读或按该服务的幂等契约处理。本地没有回执也可能已经写入。

公开脚本与依赖请一起下载。本站用 `pydantic-ai-slim 2.81.0` 跑了八组，真实 SDK、子进程和本地 SQLite，合成模型与审批。`DeferredToolRequests` 表示仍在等待。拿旧历史和同一份 `DeferredToolResults` 再次恢复，工具可能重入。

按工具进入次数、报表行数、回执数读结果。直接插入组是 2/2/0，同一事务按业务键保存回执的组是 2/1/1。对照 `after_crash`、`replay_result` 和 `saved_receipts` 核实第一次的行号。不同业务键即使同标题也可以是 2/2/2。未测外部业务、真人审批或持久化引擎。

首发八组用 2.68.0。另有六组 2.69.0 的 `HandleDeferredToolCalls` 研究，保存 token 不会恢复原进程等待。用旧历史发起新运行是另一条路径。公开下载未测试该 handler。
