---
title: "PPTX 资料摘录：图表数值出处、重复标签与隐藏页"
terms:
  - "PPTX图表出处"
  - "PPTX隐藏页"
  - "MarkItDown 图表"
  - "MarkItDown 组合图"
  - "pptx-source-evidence-lab.zip"
  - "source-points.csv"
  - "unresolved_duplicate_index"
sources:
  - label: "PPTX 资料摘录与来源重建"
    href: "/cases/pptx-source-evidence-lab"
---

本例固定MarkItDown0.1.9、本地合成PPTX；实际执行两次新官方CLI，另用三份历史保存件验证来源提取器。工具逐plot/series/point保存OOXML缓存观察、页的show属性与图表位置，另存CSV、JSON、待核对项和完整引用；原始Markdown不改。没有PowerPoint视觉、真实业务数字或Agent最终报告验证。

异序组合图原源有5点，原MD只有4个数值：Revenue的两个月份错配、March300漏失。机制是固定转换器用第一plot类别给全chart系列按下标配表。自建来源资料保留5点，但不会自动修好MD或裁决业务真值。

新的7点正控包含两个January、两张图和同名Metric系列。保留SHA+页part+shape/chart+plot/series/point位置后，7点均与原MD对应；若自己用(series_name,category)字典合并，按本例顺序仅剩2键，这是消费方式丢身份，不能算上游丢5点。图表源XML顺序与top/left输出序不同，不能直接按第几张表猜配。

缺缓存、重复idx、缓存701与静态工作簿7冲突、范围外scatter均留needs_review；不把缺失填0、不挑冲突赢家。pairing_status=unresolved_duplicate_index表示配对仍未知。scatter即使没有CSV行也保留JSON系列。隐藏页仍保留原文并另标hidden；正常例needs_review=false仍有引用政策提醒，不表示隐藏内容可以直接引用。

[文章与使用说明](/cases/pptx-source-evidence-lab)及[来源重建包](/templates/pptx-source-evidence-lab.zip)提供标准库工具、三组原PPTX/raw/CSV/JSON/citations和重建校验器。只读保存件重建三例的预期退出为0/2/2；须同时核对文件、needs-review与manifest，不能单凭退出码宣布成功。这是来源层重建，不是新的MarkItDown转换、上游修复或完整Agent任务。
