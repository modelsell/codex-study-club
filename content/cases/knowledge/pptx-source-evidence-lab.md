---
title: "PPTX 资料摘录：保留图表数值出处与隐藏页标记"
description: "固定 MarkItDown 0.1.9，从合成 PPTX 的原始 Markdown 走到逐点 CSV 和引用记录，比较类别错配、重复标签与隐藏页。附有限来源提取工具及三组可重建材料；未测试 PowerPoint 视觉或 Agent 报告。"
level: "进阶"
surface: "MarkItDown 0.1.9 · Python 3.12"
checkedAt: "2026-11-30"
---

# PPTX 资料摘录：保留图表数值出处与隐藏页标记

准备把一份演示文稿交给 Agent 写摘要时，最容易被忽略的一步，是先保存“这个数来自哪一页、哪张图、哪条系列”。只留一份看起来整齐的 Markdown，之后即使发现数字不对，也可能已经分不清是转换时配错了类别，还是自己整理表格时覆盖了同名记录。

本例用固定的 MarkItDown 0.1.9，把这一步做成一份能检查的资料交付：保留原始 PPTX 和未经改写的转换结果，另存逐点 CSV、页与图表索引、待核对项和引用记录。完整示例包含两张图、7 个来源点，以及一张隐藏页；另用四张故意不确定的图说明何时必须停在“待核对”。

MarkItDown 的[官方说明](https://github.com/microsoft/markitdown/blob/21d9c1d01ecc12538dab19811fd247ef2f96ef60/README.md)把它定位为供 LLM 和文本分析使用的轻量转换工具。本文增加的来源 CSV、索引和核对规则由本站编写，不是官方内建的 Agent 流程。

这里实际执行的是本地资料入口工具和自写的有限来源提取器，没有让 Agent 生成报告，也没有运行 PowerPoint 客户端。下游是否能正确引用，仍需另做真实任务验证。

## 先看一个会影响结论的差异

11 月 29 日保存的一份合成组合图中，柱形图的 Orders 是 January=10、February=20；折线图的 Revenue 则按 February=100、January=200、March=300 排列。固定 0.1.9 的原始 Markdown 包含下面这张表：

```markdown
| Category | Orders | Revenue |
|---|---|---|
| January | 10.0 | 100.0 |
| February | 20.0 | 200.0 |
```

源文件有 5 个点，输出只有 4 个数值；Revenue 的两个月份对应错了，March=300 没有出现在表中。退出码为 0、表头和数值都像正常表格，仍不足以支持“January 的 Revenue 是 100”这句话。

这与两份独立原帖中的问题相接，但不能混为同一个缺陷：shoutoutuoadi325 于 **2026-11-06** 提交的 [#2839](https://github.com/microsoft/markitdown/issues/2839)，给出了不同 plot 的类别顺序和长度不一致时错标、漏点的构造复现；JonRC 于 **2026-11-03** 提交的 [#2817](https://github.com/microsoft/markitdown/issues/2817)，指出隐藏页内容被保留，却没有隐藏属性提示，希望增加标记并保留内容。前者关系到“数值属于哪个类别”，后者关系到“这段内容处于什么页上下文”。它们共同支持在资料入口保留来源的读者任务，不代表客户损失统计或本站读者使用成果。

核对日期为 **2026-11-30**。两帖的原文与全部评论已复核，需求仅按两位独立作者计算；正式 [Release](https://github.com/microsoft/markitdown/releases/tag/v0.1.9) 与 [PyPI](https://pypi.org/project/markitdown/0.1.9/) 仍为 0.1.9。Release 原发布于 2026-10-21，固定源码提交为 `21d9c1d01ecc12538dab19811fd247ef2f96ef60`。本文不把尚未合并的修改或当前 main 的未知实现写成正式版修复。

## 为什么会错标，为什么只改表头还不够

固定版本的 [图表转换代码](https://github.com/microsoft/markitdown/blob/21d9c1d01ecc12538dab19811fd247ef2f96ef60/packages/markitdown/src/markitdown/converters/_pptx_converter.py) 从第一个 plot 读取类别，却从整个 chart 读取系列，再按相同下标拼表。可把其关键关系理解成：

```text
所有输出行的类别与行数 ← 第一个 plot 的类别
所有输出列的数值       ← 整张 chart 的各条系列
一行里怎样配对         ← 相同位置下标
```

两条系列都遵循同一类别序列时，这种组织方式可以得到本例的正确对照。后一个 plot 改成 February、January、March 后，位置 0 的 100 就被放进第一个 plot 的 January 行；第三个数值则超出了输出行数。给现成表格重新命名，无法找回已经没有输出的 March，也无法在一般输入里猜出正确配对。

因此本例从 PPTX 内部的图表结构另存观察结果：沿演示文稿的页关系找到 slide part，再找到图表 part，逐 plot、逐 series、逐 point 读取类别缓存和数值缓存。它与原始 Markdown 并排保存，不覆盖原文，也不自动生成一份号称修好的 Markdown。

还有另一种更容易由使用者自己制造的丢失。把数据保存为 `(系列名, 类别名) → 数值` 的字典，看起来很方便，但同名不等于同一条记录。两张图都叫 Metric，一张图里 January 又出现两次时，后面的值会覆盖前面的值。这个问题即使原始 Markdown 完整，也会发生。

## 一份 7 点资料怎样走完

示例 `identities.pptx` 是两页合成资料。第一页两张柱形图：一张系列名为 Metric，依次包含 January=10、January=20、February=30；另一张有两条都叫 Metric 的系列，各含 January、February 两点。第二页只有标题，原始页属性 `show="false"`。

构造时故意先创建下面的图，再创建上面的图。这让源 XML 的图表顺序与 Markdown 输出顺序相反，用来检查来源关联是否靠错了顺序。固定转换器按图形的 top、left 排序输出，相关实现见 [固定源码](https://github.com/microsoft/markitdown/blob/21d9c1d01ecc12538dab19811fd247ef2f96ef60/packages/markitdown/src/markitdown/converters/_pptx_converter.py)。本例中，Markdown 的第一张表属于源 `chart2`，第二张表才属于源 `chart1`。

| 源图表身份 | 页面位置与 Markdown 次序 | plot / series | point 下标 | 类别 | 缓存值 |
| --- | --- | --- | --- | --- | --- |
| chart1 / shape3 | 下方，第二张表 | 1 / 1 | 0 | January | 10 |
| chart1 / shape3 | 下方，第二张表 | 1 / 1 | 1 | January | 20 |
| chart1 / shape3 | 下方，第二张表 | 1 / 1 | 2 | February | 30 |
| chart2 / shape4 | 上方，第一张表 | 1 / 1 | 0 | January | 1 |
| chart2 / shape4 | 上方，第一张表 | 1 / 1 | 1 | February | 2 |
| chart2 / shape4 | 上方，第一张表 | 1 / 2 | 0 | January | 3 |
| chart2 / shape4 | 上方，第一张表 | 1 / 2 | 1 | February | 4 |

这 7 个数值全部保留在本次官方 CLI 的原始 Markdown 中。来源提取器按每页唯一的 top、left 对应图表块，再按可确定的系列顺序对应列与点，得到 **7 个来源点与 7 个原 Markdown 数值对应**。`chart_ordinal` 仍保存源 XML 的图表顺序，不能改成“Markdown 中第几张表”。坐标缺失、并列，或块数量与页标记有歧义时，工具会记待核对，不顺手拿下一张表来填。

若再对这份来源 CSV 按源顺序建立 `(series_name, category)` 字典，实际只剩两个键：`Metric/January=3`、`Metric/February=4`。这是自建消费方式把 7 份位置记录压成了 2 个标签键，不能算成 MarkItDown 丢了 5 个点；换一种遍历顺序，最后留下的值还会变化。保留位置身份的收益，是能同时保存多个 January，而不是挑一个“最后的 January”。

来源行因此同时保留文件 SHA-256、页号和 slide part、shape 与 chart part、plot/series 的位置、point 下标以及重复下标的出现位置。显示名仍保存给人阅读，但不用作唯一键。例如 January=20 这一行的完整引用是：

```text
source_sha256 = 3c5c43c1ed7a72d7b6e310e13b17b5572fa97ec769aa85183fce6c491144612e
slide_number  = 1
slide_part    = ppt/slides/slide1.xml
shape_id      = 3
chart_ordinal = 1
chart_part    = ppt/charts/chart1.xml
plot_index    = 1
series_index  = 1
point_index   = 1
category_occurrence = 1
value_occurrence    = 1
series_name = Metric; category = January; value = 20
source_status = cache_observed
pairing_status = index_pair_observed
```

这里 plot 和 series 从 1 计数，point 保存源缓存的下标。本例两个 January 分别是 point 0 和 1，`occurrence` 都是 1；这个字段表示同一 point 下标重复出现的位置，不是“January 第几次出现”。若一个 idx 重复、冲突，工具保存各份观察并标记 `unresolved_duplicate_index`，不能把 CSV 同一行里并列展示的类别和值误读成已经确认的配对。

第二页也留下独立记录：`ppt/slides/slide2.xml`、`show=false`、`visibility=hidden`。原 Markdown 的隐藏页标题原样保留，引用记录另加页上下文。隐藏是放映属性，既不自动等于机密，也不代表应该删除；是否允许用于最终报告，需要资料负责人决定。本例数值和结构核对均未发现阻断项，因此 `needs_review=false`，但仍有 `hidden_slide_requires_citation_policy` 上下文提醒。这个布尔值不能替代引用政策。

## 怎样取得、重建和验收这份交付

[下载来源提取工具与三组材料](/templates/pptx-source-evidence-lab.zip)（ZIP，**264,310 字节**，35 个文件项）。包含 `identities`、`unknowns` 和异序组合图三组源文件、原 Markdown 与预期结果。ZIP 的 SHA-256 为：

```text
21a47fa97063b238ea37d303f9b5edfa376449c79ddc2fccb8a612e25894f364
```

解压后进入 `t24-source-delivery`。只读现成 CSV/JSON 不需要安装依赖；要完整重建三例来源资料，可运行：

```bash
python3.12 -m venv --without-pip .venv
.venv/bin/python -X utf8 verify_replay.py --out rebuilt
```

校验器先核包内材料，再调用提取器并读回输出。三例应分别退出 **0 / 2 / 2**，四份来源文件分别与预期件逐字节相同，六个载荷文件与各自清单相符；全部满足时校验器才退出 0。`rebuilt/replay-receipt.json` 记录本地结果，不能当新转换或 Agent 报告成功。

一份输入的资料目录保存七个文件：

| 文件 | 接下来用它做什么 |
| --- | --- |
| `input.pptx` | 原 PPTX 的逐字节副本，用源 hash 确定引用的是哪一版 |
| `raw.md` | 官方 CLI 输出的逐字节副本，保留转换时实际得到的内容 |
| `source-index.json` | 看页属性、图表与系列结构、缓存与有限工作簿核对、Markdown 对应结果 |
| `source-points.csv` | 按位置保留类别与数值观察，方便筛选、对照和交付 |
| `needs-review.json` | 先找未知、冲突与上下文，再决定哪些话可以引用 |
| `citations.md` | 带完整源 hash 和位置的引用记录，避免只交出一个没有出处的数字 |
| `files.json` | 核对上述六个载荷文件的字节数与 SHA-256；清单不包含它自身的自引用 hash |

最短的复查路径不需要重新安装或运行 MarkItDown。在解压目录内使用原 basename 的输入，直接运行仅依赖标准库的提取入口：

```bash
.venv/bin/python -X utf8 scripts/source_bundle.py \
  --source outputs-v2/identities/identities.pptx \
  --markdown outputs-v2/identities/identities-cli.md \
  --out rebuilt-identities
```

输出目录须事先不存在。这里输入的是已经保存的转换结果；这条命令本身不进行 PPTX→Markdown 转换。工具不会调用转换器，也不会覆盖输入或原 Markdown。

先打开 `needs-review.json`，再读 CSV 和引用稿。`identities` 的本例实际结果是退出 0、7 行来源点、7 点对应，隐藏页提醒仍保留；确认的只是本输入支持范围内的来源观察与原 Markdown 对应。随后按上表找 January=10 和 January=20：两行必须同时存在，point 下标不同，不能只看标签相同就合并。再看 chart2 的两条 Metric：系列位置不同，必须各保留两点。最后用 `files.json` 回读保存件，确认输入与 raw Markdown 没被改写。

如果用包内别名 `input.pptx` 重建，输出中的 `source_filename` 会随 basename 改变，内容 hash 与位置数据不变；需要逐字节对比 JSON 时，应使用记录中的原文件名和原 Markdown 文件名。

需要重新转换自己的文件时，才另行准备转换依赖。此次实际环境为 macOS arm64、Python 3.12.14、MarkItDown 0.1.9、python-pptx 1.0.2；包内 `requirements-conversion-record.txt` 记录实际版本，`DELIVERY-README.md` 解释转换与来源重建范围；它不是带 hash 的依赖锁，也不是跨平台转换安装成功证明。

## 四张图告诉我们，什么时候不能交出一个“确定的数”

第二份 `unknowns.pptx` 也由官方 CLI 实际转换，退出 0。它包含四张故意构造的图；来源提取器保存资料后退出 2，表示需要核对，而非没写出文件。

| 构造输入 | 原 Markdown 的实际表现 | 来源资料怎样保留 | 引用判断 |
| --- | --- | --- | --- |
| 类别存在，数值缓存缺失 | January、February 后是 `None` | 保留类别位置、空缺值与 `missing_value_cache` | 不把空缺当 0 |
| 数值缓存中 idx=0 同时出现 7 和 999 | 表里只有 January=7、February=8 | 两份 idx=0 观察都保留，标记重复下标与未解决配对 | 不挑先到或后到的一个值当正确答案 |
| 缓存 January=701，嵌入 XLSX 的对应静态单元格为 7 | 原表输出 701 | 保留两个位置的核对结果，标记 `cache_workbook_value_conflict` | 不自动宣布 7 或 701 是真值 |
| 支持范围外的 scatter 图 | 有系列表头，没有数据行 | 系列与图表位置留在 JSON，并记 `unsupported_plot_type`；没有类别 CSV 点 | 没有 CSV 行不等于不存在图表或可以忽略 |

这个目录实际有 7 行 CSV 观察，**不代表 7 个已知可引用点**。四张图均未作确定的原 Markdown 数值对应，`matched_points=0`、`needs_review=true`。其中没有 CSV 点的散点系列仍在 JSON 中，不能只数 CSV 行就声称覆盖完整。

工具还检查页标记、图表块数量、排序歧义等结构条件。页标记重复或图表孤立时留下差异，不把后续块向前挪来凑齐。对应的八项额外控制覆盖部分 source-only、Markdown-only 或报告变体，帮助约束这套自写提取器；它们没有运行转换器，不能计为八次转换或八个完整资料任务。

## 缓存、工作簿与原 Markdown，各自能证明什么

PPTX 内的图表缓存，是文档当时保存的一份观察，不是业务数据库真值。嵌入工作簿可用于增加一层交叉检查，但也可能陈旧、含公式或指向外部内容。本工具只读取嵌入 XLSX 的简单单列 A1 静态引用，核对所引用的类别、名称或数值单元格；不重算公式，不取外链，不用 PowerPoint 渲染结果裁决。

数值对应仅覆盖简单顶层 bar/line 类别图表和固定 0.1.9 的原始 Markdown 结构。组合图可逐 plot 保存来源，但必须满足可确定的系列列序与结构条件；分组嵌套对象、任意图表、图像/OCR、单位含义和备注完整性不在保证范围内。

在 7 点正常例中，有限静态单元格核对与缓存相符，原 Markdown 的 7 个数值也对应。缓存与工作簿冲突时，则保留冲突等待人工查源，不能把“多读了一份内部文件”写成自动恢复了业务正确数字。多级类别、复杂引用、非升序或重复缓存下标、缺缓存、非有限数字，以及范围外图表，都可能转入待核对。

因此可以按任务选择交付深度：

| 读者要做的事 | 合适的材料 | 代价与边界 |
| --- | --- | --- |
| 快速搜索标题、正文和大致主题 | 原始 Markdown | 阅读方便；图表关联和隐藏页上下文未必足够，不能直接承担数值出处 |
| 报告需要引用图表数值，且可能有重复标签 | 原 Markdown + 来源 CSV/JSON + 引用稿 | 多保留位置字段、清单与待核对项；要维护支持范围，不能只用标签做主键 |
| 缓存缺失、工作簿冲突，或输入超出范围 | 原文件 + 待核对位置，交资料负责人处理 | 暂不输出确定数值；需要另行核业务来源、公式或视觉，不在这里猜补 |

交给后续 Agent 的应是有边界的资料：原文用于阅读，来源行用于定位，未知项单列，并说明隐藏页引用政策。本文没有测试模型是否读取了这些约束、是否遵守引用要求，也没有测量节省工时或提高报告准确率。

## 验证范围与实际使用

两份新合成 PPTX 在 macOS arm64、Python 3.12.14、MarkItDown 0.1.9 / python-pptx 1.0.2 下实际各运行一次官方 CLI，共 **2 次 CLI、0 次 API**。组合图等三份历史源文件和原 Markdown 被新提取器读取，没有重新转换；八项额外控制是来源/Markdown/报告变体，不算八次转换。版本记录、完整计数和输入输出在包内说明中分开保留。

标准 CLI 实际初始化本地 Magika 格式识别模型，因此不能称“零模型”。本例没有调用外部 LLM、Azure 或付费服务，没有运行 PowerPoint 客户端或让 Agent 生成报告；没有测量节省工时或报告准确率。网络观察只限所记录的 Python 层，不代表全机抓包。

最终 ZIP 已实际解压到第二目录，并新建 Python **3.12.14**、无 pip、已安装 distributions 为空的隔离环境。仅用包内材料重建三例，实际退出 **0 / 2 / 2**；每例四份来源文件与预期件逐字节相同，原件与新件各六载荷的清单、源文件和 raw Markdown hash 均核对通过。这证明本机的来源层便携重建，未在该环境重新安装或运行 MarkItDown，不代表跨平台验证。

先检查正常例的 7 行与隐藏页记录，再用四图未知例理解退出 2 的产物。对于 January=20，可以表述为“这份文件的 slide1/chart1/series1/point1 缓存记录为 January=20”，并附源 hash；没有核过业务来源，就不要写成“业务实际值是20”。对自己的资料，只在支持范围内、保留源身份并处理相应未知之后，才把数值及完整出处交给后续整理步骤。

需要把已核资料送进人工校对与业务写回时，可继续读[资料校对与批准版本交付实验](/cases/n8n-review-snapshot-delivery-lab)，分别设计资料出处和批准快照；本文没有把两篇实验连接成一次已执行的完整流程。
