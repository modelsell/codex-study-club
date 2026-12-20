# Agent 实践室 · Codex Study Club

> 给小团队、独立开发者和运营同事的中文 Agent 工作手册。
> A Chinese workbook for everyday AI tasks, with sample inputs, finished examples and reusable files.

[中文说明](#中文说明) · [English](#english) · [在线访问](https://codex.modelsp.com) · [开源赞助计划](https://codex.modelsp.com/agent-awards)

[参与贡献](CONTRIBUTING.md) · [每日运营规则](docs/operations/README.md) · [公开复盘](docs/operations/reviews/README.md) · [维护待办](docs/operations/BACKLOG.md)

![Agent 实践室的年终总结、票据整理与并行开发练习](public/agent-workbook-cover.png)

**今天，让 Agent 帮你做点什么？** 在[首页](https://codex.modelsp.com)选一个场景，先看交付示例，再把任务和示例材料一起复制给你的助手。对照文章和下载文件，检查结果里最容易漏掉的一步。也可以从[任务路线](https://codex.modelsp.com/paths)、[文章与实验](https://codex.modelsp.com/cases)或[工具包](https://codex.modelsp.com/toolkit)开始。

## 三个可以马上试的任务

| 手里的材料 | 要拿到什么 | 直接下载 |
| --- | --- | --- |
| 三份周报和一次讨论 | [写清自己贡献的年终总结](https://codex.modelsp.com/cases/agent-year-review)，试着删掉唯一能证明个人决策的记录 | [练习](public/templates/year-review.txt) · [空白模板](public/templates/year-review.md) |
| 六张差旅票据 | [保留两次同价车费的费用表](https://codex.modelsp.com/cases/receipt-check)，补回单号再看金额 | [练习](public/templates/receipt-practice.txt) · [Excel 样表](public/templates/receipt-check.xlsx) |
| 标题和按钮两份改动 | [分别检查网页预览再合并](https://codex.modelsp.com/cases/parallel-agent-previews)，找出返回成功却看错的版本 | [练习](public/templates/preview-brief.txt) · [本地脚本](public/templates/parallel-previews.py) |

练习采用合成材料。真实运行的文本任务、表格重算、Git 与 HTTP 实验各有适用范围。每篇文章分别说明验证条件。选题依据见[内容门槛](docs/operations/CONTENT-GATE.md)和[深度标准](docs/operations/EDITORIAL-STANDARD.md)。

## 专项研究与复现实验

- [邮件 Agent 漏了最早的一封，重启能找回吗？](https://codex.modelsp.com/cases/mail-pagination-replay-lab) 在三个固定提交的轮询函数上比较分页、处理上限与错误恢复。附 17 组本地对照和逐封核对表。使用合成邮件和本地预览，未接真实邮箱或模型。

- [PPTX 资料摘录：保留图表数值出处与隐藏页标记](https://codex.modelsp.com/cases/pptx-source-evidence-lab)：固定 MarkItDown 0.1.9，结合两份合成 PPTX 的实际 CLI 输出与三组来源材料，解释类别错配、重复标签和隐藏页；附有限标准库提取工具、CSV/JSON 与引用记录。来源层重建已验证，PowerPoint 视觉与 Agent 报告未测试。

- [n8n 资料校对：旧标签页的批准，交付的是哪一版？](https://codex.modelsp.com/cases/n8n-review-snapshot-delivery-lab)：固定2.49.6的十组实际HTTP工作流与一条原生Chrome双标签任务，比较版本、批准快照、期限和目标回读；附完整ZIP。自建守卫与本地假CRM，资料和审核决定合成，模型/原生Form/Wait未测。

- [Browser Use 文件交付实验：下载好了，交付的是这次的报表吗？](https://codex.modelsp.com/cases/browser-use-download-delivery-lab)：固定 1.0.12，实际运行本地浏览器、REPL 与 HTTP 下载，比较同名旧文件、最终链接及内容回读。复现时请同时更新脚本和依赖表。模型调用、成功声明及修复选择由脚本合成，未测试真实模型、Cloud 或 Windows。

- [Pydantic AI 审批恢复实验：同意一次，为什么登记两次？](https://codex.modelsp.com/cases/pydantic-ai-approval-replay-lab)：固定 2.81.0 SDK，八组跨进程对照分列工具进入次数、报表行数和回执数。用合成模型与审批写入本地 SQLite，未接外部业务或生产审批服务。

- [Agent Framework 恢复实验：报表为什么还用旧模板？](https://codex.modelsp.com/cases/agentframework-checkpoint-arguments-lab)：在固定 Core 1.26.0 中走完跨进程恢复、SDK 函数调用与文件回读，比较新参数与旧模板产物；附八组对照与固定依赖，聊天和审阅响应为合成输入，未调用真实模型或外部业务。

- [邮件 Agent 漏了哪些任务？做一份可追溯的只读对账](https://codex.modelsp.com/cases/email-agent-coverage-audit)：用五条合成消息解释短窗口与完成标记的盲区，附离线审计 CLI、输入示例与失败验收；报告/扫描游标在本地事务中保存，不连接邮箱或自动补做业务。
- [DeepSeek Super-agent 源码拆解：一条请求怎样走到交付](https://codex.modelsp.com/community/updates/deepseek-superagent-prototype)：沿接收、授权、工单、PR 和回传展开完整路径；附三个实际核心模拟分支、可复现脚本与方案选择表。11-08 复现并修正全新克隆后的固定提交获取步骤；属于源码分析，Harness 客户端与团队接入未实测。
- [OpenHands SDK 统计实验：2 + 1 为什么会变成 6](https://codex.modelsp.com/cases/openhands-metrics-recovery-lab)：用固定 SDK 的四组聚合与跨进程统计 JSON 对照，解释恢复、浅复制和完整历史/摘要的取舍；附隔离脚本及固定依赖。合成记账值，未运行完整会话、模型或真实扣费。
- [Gemini CLI 取消验收：退出了，子命令停了吗](https://codex.modelsp.com/cases/gemini-cli-cancellation-lab)：以官方 0.67.0 CLI、真实 shell 与合成 API 做五组对照，分别检查退出码、进程、文件和会话；附复现脚本与实际续接历史探针，不把退出或固定回复当真实模型任务成功。
- [OpenCode v2 模型配置验收：请求真的到了目标服务吗](https://codex.modelsp.com/cases/opencode-provider-request-lab)：五组实际 CLI 与本地模拟端点对照，追踪 provider 拒绝、默认回退和显式选择；附 macOS arm64 复现脚本，验证配置和传输，不评价真实模型或 Desktop。
- [Deep Agents 存储实验：重启后怎么找回资料](https://codex.modelsp.com/cases/deepagents-storage-recovery)：用两份合成资料和来源清单，对照内存、SQLite、文件后端及 Store 的恢复/可见范围，附固定依赖和离线脚本；仅验证 SDK 存储层，未运行真实模型调研或子 Agent 权限流程。
- [Codex 换到 Claude Code：先用只读工具检查项目规则](https://codex.modelsp.com/cases/claude-code-project-rules-audit)：提供经过五组回归的 Python 检查器，盘点共享规则与父目录标记，再独立核对客户端上下文；不把文件存在当作加载成功。

## 最近实践

- [下载成功却拿到网页？让 Codex 核对真实文件](https://codex.modelsp.com/cases/codex-broken-link-workflow)：更新原链接维护案例，复现并修复 HTTP 200 的下载误判；附只读排查提示词、内容比对方法和文件交付检查表。

- [给 Codex 一个能复现的 Bug：修好助手的命令漏检](https://codex.modelsp.com/cases/minimal-bug-fix-with-reproduction)：从三个真实失败输入到最小修复，附可复制任务描述、正反例与回归检查；学习助手支持查找教程中已有的 CLI 命令。

- [CLI 安装排查：脚本 404、找不到命令与登录失败](https://codex.modelsp.com/start/10-cli-installation)：补充 10-26 项目侧路由问题说明与当次 HTTP 检查；根据你当前的 404、无响应或 200 选择下一步，附可复制诊断记录。客户端安装恢复未验证。

- [代码审查 Skill：让每条发现都能核验](https://codex.modelsp.com/cases/reusable-review-skill)：新增真实代码审查样例、可下载 Skill 和文件指纹字段；用固定提交复核测试与“零发现”的范围，原生客户端调用仍未验证。

- [任务中断后，怎样继续而不重复执行](https://codex.modelsp.com/cases/codex-progress-or-loop)：先只读核对现场，区分本地检查与发布状态；附 10-19 真实维护示例和更新后的进展记录表。

- [命令被拦、联网失败：按入口和失败阶段排查](https://codex.modelsp.com/cases/codex-permission-and-network-blocked)：区分本地、当前 Cloud 与 Legacy，附只读提示词和失败阶段记录卡；案例库和本地助手补齐 403 等症状词入口。

- [Cloud 环境保存后，怎样确认任务能跑](https://codex.modelsp.com/start/14-cloud)：区分 Save、Publish、新任务与 PR，附只读就绪检查和发布失败记录；入门章节现已纳入站内助手检索。

- [在 VS Code 中使用 Codex：消息发出后发生了什么](https://codex.modelsp.com/start/13-ide-vscode)：核对官方扩展、发送键和队列模式，区分消息未送达与执行偏离；附[消息送达记录表](https://codex.modelsp.com/templates/codex-message-delivery-report.md)。
- [CLI 选项与命令](https://codex.modelsp.com/start/12-cli-options)：选对目录、只读梳理仓库、精确续接会话，明确 CLI 与 IDE 的按键差异。

- [Codex 说完成了，但结果还不能用](https://codex.modelsp.com/cases/codex-finished-but-not-verified)：新增“空 diff 为什么会漏检”隔离练习、只读验收提示词与工作区基线模板，区分未跟踪、暂存和原有改动。

- [Codex 降智排查专题：Goal + checkpoint 长任务契约](https://codex.modelsp.com/community/updates/codex-quality-regression-playbook)：补充两轮临时目录交接练习；第二轮有提交基线和前后哈希，但仍不等于证明模型质量改善。

- [下载 Goal 契约模板](https://codex.modelsp.com/templates/codex-goal-contract.md)：填写结果、验证面、边界、迭代策略和阻塞停止条件，再开始长任务。

- [CI 红了，先别让 Codex 改代码](https://codex.modelsp.com/cases/diagnose-ci-failure)：按失败步骤诊断，附不会改动工作区的生成快照预检与四项隔离实验。

- [实用案例：让 Codex 修好网站死链](https://codex.modelsp.com/cases/codex-broken-link-workflow)：三段任务描述、可运行检查与真实维护证据。
- [Codex 降智排查专题](https://codex.modelsp.com/community/updates/codex-quality-regression-playbook)：从服务、模型、上下文、权限和验收五层定位质量回归。
- [第一个可验收任务](https://codex.modelsp.com/start/06-first-task)：从明确范围到检查结果，建立正确的使用习惯。
- [Codex CLI 0.160.0 更新与练习](https://codex.modelsp.com/community/updates/codex-cli-0160-history-workspace)：旧任务浏览与项目外会话边界。
- [补充练习：灵感扭蛋机](https://codex.modelsp.com/play)：保留已有互动练习，按需动手。

## 开源赞助活动 / Sponsorship

### Modelsell 开源项目赞助计划：每个通过审核的项目可获 $500+ 算力额度

计划长期开放，不限项目领域、编程语言和技术栈。优质开源项目在 README、官网或产品 About 页面展示 [Modelsell](https://modelsell.com/) 并通过质量与合规审核后，即可获得价值 **500 美元以上**的平台算力额度。

- 适用项目：AI 与 Agent、开发者工具、CLI、IDE 工具、自动化、DevOps、框架、SDK、基础设施、桌面/Web/移动应用等。
- 基础要求：公开核心代码、提供清晰的开源协议、展示 Modelsell 链接，并提供可核验的产品演示。
- 赞助形式：Modelsell 平台算力额度，不可提现或转让；更高额度根据项目影响力、成熟度和复用价值确定。
- 审核方式：材料齐全后滚动审核，结果在原申请中同步。

**[查看活动详情](https://codex.modelsp.com/agent-awards) · [提交赞助申请](https://github.com/modelsell/codex-study-club/issues/new?template=open-source-sponsor.yml)**

---

## 中文说明

### 项目内容

网站以“从任务出发、理解机制、带走成果”组织入口：[任务路线](https://codex.modelsp.com/paths)覆盖办公报告、并行开发、首次交付、长任务、切换工具和团队交付；[文章与实验](https://codex.modelsp.com/cases)支持关键词、内容类型和分类组合筛选；[产品研究](https://codex.modelsp.com/community/updates)集中深度研究并保留更新档案；[工具包](https://codex.modelsp.com/toolkit)连接文件、原文与使用范围。原有 [Codex 入门](https://codex.modelsp.com/start)和[资料助手](https://codex.modelsp.com/#ask)继续提供。界面与信息架构约定见 [网站设计说明](docs/operations/SITE-DESIGN.md)。

- **Codex 新手教程**：从安装、账号与套餐，到第一个可验证任务、CLI、IDE、Cloud 和移动端协作。
- **文章与实验**：覆盖开发自动化、CI 修复、代码审查、内容设计、知识协作及问题排查，按实际证据标明方法指南、工具实践与 CLI/SDK 实验；文章数量不代表全部完成客户端实测。
- **Codex Skills 与 MCP**：整理可复用 Skill、MCP 工具、浏览器自动化和团队工作流。
- **中文问答助手**：检索仓库内的 Markdown 内容；配置 API Key 后可通过 OpenAI Responses API 生成带上下文的回答。
- **主题与视觉定制**：收录 Codex Desktop 主题、安装方法和展示图库。
- **行业解读与社区动态**：发布经过来源核对的 AI 行业专题、Codex 产品动态和社区实践。
- **搜索与分享支持**：提供静态页面、Canonical URL、Sitemap、robots、Open Graph 和结构化数据。

### 快速访问

| 内容 | 地址 |
| --- | --- |
| 在线站点 | [codex.modelsp.com](https://codex.modelsp.com) |
| 任务阅读路线 | [办公报告、并行开发与更多任务](https://codex.modelsp.com/paths) |
| 工具包 | [模板、只读检查器与复现实验](https://codex.modelsp.com/toolkit) |
| Codex 入门 | [按四个阶段学习](https://codex.modelsp.com/start) |
| 桌面安装与首次验证 | [官方入口、登录与只读练习](https://codex.modelsp.com/start/02-app-installation) |
| 账号与功能范围 | [先核对可用性，再决定是否升级](https://codex.modelsp.com/start/03-account-plan) |
| 第一个可验收任务 | [本地学习卡片与检查清单](https://codex.modelsp.com/start/06-first-task) |
| Agent 文章与实验 | [按关键词、类型与分类查找](https://codex.modelsp.com/cases) |
| 产品研究与历史更新 | [机制分析与更新档案](https://codex.modelsp.com/community/updates) |
| 问题排查 | [Troubleshooting](https://codex.modelsp.com/cases#troubleshooting) |
| Codex 主题 | [主题与视觉](https://codex.modelsp.com/themes) |
| 行业解读 | [Industry Insights](https://codex.modelsp.com/industry-insights) |
| Modelsell 开源赞助 | [$500+ 算力赞助](https://codex.modelsp.com/agent-awards) |

### 技术架构

```text
content/**/*.md / content/*.html
              |
              v
lib/content.ts --------------------> Next.js 内容页面
              |
              v
lib/knowledge-base.ts ------------> /api/chat
                                      |
                                      +-- 未配置 API Key：返回本地答案与内容链接
                                      +-- 已配置 API Key：检索上下文并调用 Responses API
```

站点使用 Next.js App Router、React 和 TypeScript 构建，通过 OpenNext 部署到 Cloudflare Workers。教程、案例、主题和社区动态以 Markdown 维护，行业解读支持独立 HTML 文档。

```text
content/
├── assistant/             # 问答助手的定向知识
├── cases/
│   ├── getting-started/   # 入门工作流
│   ├── troubleshooting/   # 问题排查
│   ├── development/       # 开发与自动化
│   ├── content-design/    # 内容与设计
│   ├── knowledge/         # 知识与协作
│   └── tools-devices/     # 工具与设备
├── editorial/site.json    # 首页选读、任务路线与工具包索引
├── community-updates/     # 产品研究与更新档案
├── start/                 # 系统化新手教程
├── themes/                # Codex Desktop 主题
├── tutorials/             # 专题教程
└── *.html                 # 行业解读文档
```

详细的 Frontmatter 格式和写作规则请查看 [content/README.md](content/README.md)。

### 本地开发

环境要求：Node.js 22 或更高版本、npm；推荐使用与 CI 相同的 Node.js 24。

```bash
git clone https://github.com/modelsell/codex-study-club.git
cd codex-study-club
npm install
cp .env.example .env.local
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000)。不配置 `OPENAI_API_KEY` 也可以运行，问答助手会返回本地知识库中的答案和相关链接。

### 环境变量

| 变量 | 是否必需 | 说明 |
| --- | --- | --- |
| `OPENAI_API_KEY` | 否 | 启用 OpenAI Responses API 生成式回答；请仅在服务端配置。 |
| `OPENAI_BASE_URL` | 否 | Responses API 地址，默认 `https://api.openai.com/v1`。 |
| `OPENAI_MODEL` | 否 | 问答助手使用的模型，默认值见 `.env.example`。 |
| `NEXT_PUBLIC_SITE_URL` | 生产环境 | 用于 Canonical URL、Sitemap 和社交分享元数据的公开域名。 |
| `NEXT_PUBLIC_COMMUNITY_JOIN_URL` | 否 | 社区加入按钮所使用的支付或引导地址。 |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | 否 | GA4 Measurement ID（`G-...`）；正式域名使用主机限定的公开兜底，其他域名未配置时关闭。事件边界与撤回方式见 [`docs/operations/ANALYTICS.md`](docs/operations/ANALYTICS.md)。 |

不要提交 `.env.local`、API Key、用户数据或其他敏感信息。

### 常用命令

```bash
npm run dev                 # 启动本地开发服务器
npm run lint                # 运行 ESLint
npm run audit:security      # 检查依赖，high / critical 提示使检查失败
npm run check:content       # 只读检查源内容与生成快照是否一致
npm run test:content        # 验证快照检查器的失败与恢复场景
npm run test:links          # 验证链接检查器（Python 3.9+）
npm run check:links         # 检查本地生产服务的站内链接，见 CONTRIBUTING.md
npm run build               # 生成内容并构建生产版本
npm run cf-build            # 构建 Cloudflare Workers 版本
npm run preview             # 本地预览 OpenNext 构建
npm run import:codexguide   # 刷新分类导入的案例内容
```

### 贡献内容

1. 在 `content/` 对应目录新增或修改 Markdown/HTML 文档。
2. 按 [内容写作规范](content/README.md) 填写 Frontmatter、来源、核对日期和图片说明。
3. 图片放在 `public/` 下，并使用以 `/` 开头的站内路径引用。
4. 运行 `npm run lint` 和 `npm run build`。
5. 提交 Pull Request，并说明内容来源、适用版本和验证方式。

新增案例、教程或社区动态通常不需要修改 TypeScript 内容数组，构建时会自动进入页面索引和本地知识库。

### 相关主题与搜索关键词

OpenAI Codex、Codex 中文教程、Codex App、Codex CLI、Codex Cloud、Codex IDE、Codex Skills、Codex MCP、AGENTS.md、AI Agent、代码审查、GitHub Actions、CI 修复、浏览器自动化、开发者工作流、Modelsell 开源赞助。

---

## English

### About

Codex Study Club is a Chinese-language workbook for small teams and independent developers using AI agents. Start with a performance review, an expense worksheet, or a pair of parallel website edits. It publishes searchable tutorials, reproducible case studies, troubleshooting guides, Codex Skills, MCP workflows, theme resources, community updates, and AI industry insights.

The homepage assistant retrieves answers from the same local Markdown repository. It works without an API key by returning matching local content, and can use the OpenAI Responses API for contextual generated answers when a server-side key is configured.

### Current Campaign: $500+ Compute Sponsorship for Open-Source Projects

The Modelsell Open-Source Sponsorship Program is open on a rolling basis to quality projects in any field or technology stack. An eligible project must publish its core source code under a clear open-source license, display and link to [Modelsell](https://modelsell.com/) in its README, website, or About page, and provide a verifiable demo.

Approved projects receive at least **$500 in Modelsell compute credits**. Credits are non-cash and non-transferable; larger grants depend on project impact, maturity, reuse potential, and available budget.

**[Read the campaign details](https://codex.modelsp.com/agent-awards) · [Apply on GitHub](https://github.com/modelsell/codex-study-club/issues/new?template=open-source-sponsor.yml)**

### Highlights

- Step-by-step guides for Codex App, CLI, IDE, Cloud, and task design.
- Reproducible cases for development, automation, CI debugging, review, content creation, and knowledge work.
- Practical Codex Skills, MCP integrations, AGENTS.md guidance, and troubleshooting.
- Markdown-driven content with local retrieval and optional Responses API answers.
- SEO-ready static pages with canonical URLs, sitemap, robots metadata, Open Graph, and structured data.
- Next.js, React, TypeScript, OpenNext, and Cloudflare Workers deployment support.

### Run Locally

Requirements: Node.js 22 or newer and npm; Node.js 24 matches CI and is recommended.

```bash
git clone https://github.com/modelsell/codex-study-club.git
cd codex-study-club
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). See the [Chinese development guide](#本地开发) for environment variables, commands, architecture, and contribution details.

### Contributing

Add content to the matching directory under `content/`, follow the schemas in [content/README.md](content/README.md), and verify changes with:

```bash
npm run lint
npm run build
```

Please include sources, applicable product versions or verification dates, and reproducible validation steps in content pull requests.

## Disclaimer

Codex Study Club is an independent community project and is not an official OpenAI website. Product behavior, availability, pricing, and documentation may change; verify current facts against the [official OpenAI Codex documentation](https://developers.openai.com/codex/).

Third-party content notices are documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
