---
title: "两个 Agent 并行改网页，预览串版怎么查？"
terms:
  - "工作树预览"
  - "并行改网页"
  - "两个 Agent 同时改网页"
  - "预览串版"
  - "端口冲突"
  - "git worktree"
  - "reuseExistingServer"
  - "日落音乐会"
  - "合并后还是旧按钮"
  - "合并后按钮没变"
  - "预览没更新"
  - "合并后预览"
  - "重启预览"
  - "旧按钮"
  - "X-Preview-Commit"
  - "--diagnose"
sources:
  - label: "并行预览实验与两份 Agent 分工示例"
    href: "/cases/parallel-agent-previews"
---

并行改网页时，先核对两个预览地址的端口。Git 工作树能把文件分开，两个任务仍可能连上同一个服务。本站演出页练习里，B 沿用了 A 的地址，换回自己的地址才看到「预约座位」。合并后应同时看到「日落音乐会」和「预约座位」。

合并后还是旧按钮？用 `python3 -I parallel-previews.py --diagnose` 看两组对照。示例的 X-Preview-Commit 若还指向 A，先从合并提交重开预览。若版本已对上，再用 `git show HEAD:index.html` 检查合并提交里的按钮。文件里还是「查看详情」，要先修正文件。文件里已经是「预约座位」，再查构建产物和缓存。

2026-12-22 验证了临时 Git 仓库与本机 HTTP 预览。响应头由示例提供，直接预览未提交的文件要另查实际改动。未测试客户端或真实预约。
