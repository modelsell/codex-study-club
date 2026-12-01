---
title: "Claude Code /memory 与 /context all：检查规则加载"
terms:
  - "Claude Code /memory"
  - "Claude Code /context"
  - "/context all"
  - "Claude Code Project instructions"
  - "Claude Code 规则加载"
sources:
  - label: "项目规则只读检查指南：盘点、加载与行为分别核对"
    href: "/cases/claude-code-project-rules-audit"
  - label: "Claude Code 官方记忆文档"
    href: "https://code.claude.com/docs/en/memory"
---

按 2026-12-01 核对的 Claude Code 官方文档，先记录 `claude --version`，再从目标项目目录进入会话，核对启动提示和 `/config` 中的 Project instructions。

- 用 `/context all` 展开 Memory files，检查会话启动时应加载的 `CLAUDE.md`、`CLAUDE.local.md`。全屏模式下单独输入 `/context` 会折叠这份列表。
- 用 `/memory` 查找原生读入的 `AGENTS.md` 路径。v2.1.280 之前，`/memory` 和 `/context` 不展示这类文件，因此旧版面板未列出它，不能单独判定未加载；证据不足时保留“加载待验证”。
- 原生读取 `AGENTS.md` 的版本前提是 v2.1.277 或更高；v2.1.281 之前的部分会话（例如 Bedrock 或关闭遥测）另有不可用条件。还要检查项目规则、导入和内置插件状态，不能仅凭版本号判断支持。

本站只读工具只盘点文件名，不核验客户端加载。以上是文档核对，Claude Code 客户端步骤仍未实测；文件存在、上下文可见和小任务实际遵守规则需要分别验收。完整步骤及已验证工具见下方指南。
