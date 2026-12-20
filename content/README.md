# Codex Study Club 内容目录

网站的可维护内容统一存放在本目录。页面组件只负责读取和展示，不在 TSX 文件中保存文章正文。

## 目录结构

```text
content/
├── assistant/             # 首页对话助手的本地知识
├── cases/                 # 实战案例
│   ├── getting-started/   # 新手入门
│   ├── troubleshooting/   # 问题排查
│   ├── development/       # 开发与自动化
│   ├── content-design/    # 内容与设计
│   ├── knowledge/         # 知识与协作
│   └── tools-devices/     # 工具与设备
├── editorial/site.json    # 首页选读、任务路线与工具包索引
├── community-updates/     # 产品研究与历史动态
├── start/                 # 按章节编号排列的新手教程
├── themes/                # Codex 桌面主题
└── tutorials/             # 系统教程
```

## 编辑选读与工具包

`editorial/site.json` 维护 Agent 实践室的定位文案、首页任务、精选文章、阅读路线与工具包索引。它只连接已有正文与公开文件，不复制文章正文，不改变稳定 slug。`lib/editorial.ts` 从内容快照取正式标题和文章日期；JSON 的 `checkedAt` 仅表示编辑选读核对日，不能充当产品资料核对日。

- 选读须写明读者问题、可带走的成果、内容类型和实际验证范围。源码、SDK/CLI、工具与方法分别标注，不统一提升为客户端实战。
- 路线按任务步骤连接正文，不能承诺沿路线已经完成真实客户端流程；工具包须连接原文使用说明、环境与真实下载文件。
- `npm run check:content` 同时核对内容快照及编辑索引；构建也校验索引引用、类型、文件存在与原文下载链接。新增工具包仍须实际保存文件、核对字节和适用条件。
- 调整首页推荐不会刷新文章 Frontmatter。新产品或新结论仍先过 CONTENT-GATE 与 EDITORIAL-STANDARD；不能借卡片短文绕开正文门槛。
- 首页 `practice` 的每项任务都有一个独立 ID、问题、成品摘录、三列对照行和全文链接。练习 `task` 必须是对应工具包及正文都链接的 `/templates/*.txt`。生成器将纯文本去首尾空白后写入 `practicePrompts`，首屏与复制操作共用该快照，修改题目也要重新生成。只放可公开的样例，不要加入真实工作资料。
- `picks` 直接指定首页选读顺序。每个首屏任务须进入选读和至少一条路线。换题后核对题目、成品、对照数据、搜索、键盘选择、复制失败分支、手机显示、下载件和分享图。实际运行提示词与仅测试按钮的范围分开写。

## 新手教程格式

`start/` 使用 `01-主题.md` 这样的稳定文件名决定章节顺序。更新已有教程时保留文件名，并在 Frontmatter 中明确标题、摘要和实际核对日期：

```yaml
---
title: "教程标题"
description: "读者完成本章后能做什么"
checkedAt: "2026-09-26"
---
```

`checkedAt` 会进入文章页、结构化数据和 Sitemap；只有完成资料核对后才更新，不能用构建日期充当内容更新时间。正文中的来源说明应与该日期一致。资料整理要说明未实测的系统和操作，不以第三方旧截图代替当前官方流程。

## 案例格式

```yaml
---
title: "案例标题"
description: "用于列表和 SEO 的摘要"
level: "初学者"
surface: "Codex App"
duration: "15 分钟"
cover: "/cases/example.webp"
imageAlt: "封面图片说明"
checkedAt: "2026-07-20"
---
```

文件所在的一级子目录就是案例分类。新增案例时不需要修改 TypeScript 数据表。

## 社群动态格式

```yaml
---
title: "动态标题"
excerpt: "列表摘要"
date: "2026-07-20"
displayDate: "07.20"
topics:
  - "主题一"
  - "主题二"
---
```

## 主题页面格式

`themes/` 中每个文件是一套独立的主题介绍。正文可以使用 Markdown；需要图片网格时使用带 `theme-gallery` 类名的 HTML `div`，图片仍放在 `public/themes/` 下。

```yaml
---
title: "主题名称"
description: "用于页面和 SEO 的摘要"
checkedAt: "2026-07-20"
---
```

## 对话知识格式

`assistant/` 中每个文件代表一个可匹配的知识主题。`terms` 用于本地问题匹配，`sources` 用于回答后的来源链接。

```yaml
---
title: "知识主题"
terms:
  - "关键词"
sources:
  - label: "来源名称"
    href: "/站内路径或外部地址"
---
```

## 首页 Agent 如何使用内容

`lib/knowledge-base.ts` 会把以下 Markdown 自动加入本地资料库：

- `assistant/` 中的定向问答。
- `start/` 中的全部新手教程章节，保留各章的 `/start/文件名` 链接。
- `tutorials/` 中的教程。
- `themes/` 中的主题教程与图库说明。
- `cases/` 下所有分类案例。
- `community-updates/` 中的社群动态。

用户在首页提问后，系统先用标题、摘要、关键词和正文进行本地相关度检索，只把最相关的文档交给回答模型。

- 配置 `OPENAI_API_KEY` 时：模型根据召回的本地 Markdown 正文生成回答；需要使用兼容服务时可通过服务端 `OPENAI_BASE_URL` 修改请求地址。
- 未配置 `OPENAI_API_KEY` 时：系统直接返回最相关文档的本地答案或摘要。
- 两种模式都会返回对应的站内资料链接。

不需要为案例、教程或社群动态额外建立索引记录。新增或修改 Markdown 后运行 `npm run generate:content` 更新快照；`npm run build` 会自动执行此步。

`npm run test:knowledge` 会离线检查新手章节召回、来源链接和原有内容类型，不需要 API Key。内容修改后先运行 `npm run generate:content`，让测试使用最新生成快照。

## 写作规则

发布前按[内容深度标准](../docs/operations/EDITORIAL-STANDARD.md)写提纲并审稿：明确读者问题，讲透关键机制，展开完整示例，解释方案取舍，交付可复用成果。事实/来源、编辑质量、实际验证和站点检查须分别通过；产品流水或发布说明改写不能单独出稿。

- 每篇内容只保留一个一级标题。
- 页面标题和摘要放在 frontmatter，完整正文写在标题之后。
- 图片放在 `public/` 下，Markdown 使用以 `/` 开头的站内路径。
- 外部产品事实需要注明核对日期，并优先引用官方资料。
- 不在公开内容中写入 API Key、密码、真实用户数据或未经脱敏的群聊信息。

## 互动挑战题库

`playground/idea-gacha.json` 维护 `/play` 的标题、说明、题目、提示词与验收清单。页面组件只提供抽题、选择与复制交互；更新题库时保留唯一题目 ID、至少两题，并检查默认题、随机切换、手动选择和复制结果。实际复核内容后才更新 `checkedAt`，它会进入 Sitemap。题库不代表所有作品已经生成实测。`playground/three-doors.json` 维护已实现的三扇门试玩文案、线索与判断规则；修改时枚举三个候选位置，确认唯一解，并验证错误选择、重置、键盘和手机阅读。
