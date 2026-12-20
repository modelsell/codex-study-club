import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { compileFunction } from "node:vm";
import ts from "typescript";

const content = JSON.parse(fs.readFileSync(new URL("../../lib/generated-content.json", import.meta.url), "utf8"));
const editorial = JSON.parse(fs.readFileSync(new URL("../../content/editorial/site.json", import.meta.url), "utf8"));
const source = fs.readFileSync(new URL("../../lib/knowledge-base.ts", import.meta.url), "utf8");
const searchInput = loadSearchModule(fs.readFileSync(new URL("../../lib/search-input.ts", import.meta.url), "utf8"));

// Run production retrieval against the committed content and editorial indexes
// without booting Next.js.
function loadSearchModule(code, snapshot = content) {
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  compileFunction(outputText, ["require", "exports"])((specifier) => {
    if (specifier === "server-only") return {};
    if (specifier === "@/lib/content") return snapshot;
    if (specifier === "@/lib/search-input") return searchInput;
    if (specifier === "@/content/editorial/site.json") return { default: editorial };
    throw new Error(`Unexpected test dependency: ${specifier}`);
  }, exports);
  return exports;
}

const { knowledgeBase, searchKnowledgeBase, sourcesForMatches, knowledgeContext, localKnowledgeAnswer } = loadSearchModule(source);

test("home exercise labels, preview titles and starter questions lead to the right guides", () => {
  for (const { title, label, href } of editorial.practice) {
    for (const question of [title, label]) {
      assert.equal(sourcesForMatches(searchKnowledgeBase(question))[0]?.href, href, question);
    }
  }
  for (const [question, slug] of [
    ["怎样用周报写年终总结？", "agent-year-review"],
    ["出差报销怎么整理票据？", "receipt-check"],
    ["两个 Agent 并行改网页，预览串版怎么查？", "parallel-agent-previews"],
  ]) {
    assert.equal(sourcesForMatches(searchKnowledgeBase(question))[0]?.href, "/cases/" + slug, question);
  }
});

test("reading card titles and copied case links lead back to the published articles", () => {
  for (const { title, href } of editorial.articles) {
    for (const question of [title, title.replace(/[，？]/g, ""), `《${title.replaceAll("，", ",").replaceAll("？", "?")}》`]) {
      assert.equal(sourcesForMatches(searchKnowledgeBase(question))[0]?.href, href, question);
    }
  }
  for (const { slug } of content.cases) {
    const href = `/cases/${slug}`;
    for (const question of [href, `https://codex.modelsp.com${href}?from=share#top`, `“https://codex.modelsp.com${href}/”`]) {
      assert.equal(sourcesForMatches(searchKnowledgeBase(question))[0]?.href, href, question);
    }
  }
});

test("a filename can end a sentence, while a different extension or path is not the same download", () => {
  for (const { files, source } of editorial.toolkits) {
    for (const { href } of files) {
      const name = href.split("/").at(-1);
      for (const question of [`${name}.`, `${href}.`, `https://codex.modelsp.com${href}。`, `https://codex.modelsp.com${href}?from=share`]) {
        assert.ok(sourcesForMatches(searchKnowledgeBase(question)).some((item) => item.href === source), question);
      }
      assert.deepEqual(searchKnowledgeBase(`${name}.bak`).map(({ entry }) => entry.id), [], name);
    }
  }
  for (const link of [
    "/cases/reusable-review-skill.bak", "/templates/SKILL.md", "/templates/pptx-source-evidence-lab.zip.bak",
    "//example.com/templates/agent-instructions-audit.py", "https://example.com/cases/reusable-review-skill",
    "https://codex.modelsp.com.example.com/templates/mail-page-replay.mjs",
    "https://codex.modelsp.com/templates/mail-page-replay.mjs.bak。",
    "“https://example.com/files/mail-page-replay.mjs”",
    "https://example.com/?f=/templates/mail-page-replay.mjs",
    "https://codex.modelsp.com/files/mail-page-replay.mjs",
  ]) {
    assert.deepEqual(searchKnowledgeBase(link).map(({ entry }) => entry.id), [], link);
  }
});

test("short download requests preserve all linked sources and reject lookalikes", () => {
  const sources = (query) => sourcesForMatches(searchKnowledgeBase(query)).map(({ href }) => href).sort();
  const files = new Set(content.cases.flatMap((item) => item.templateLinks || []));
  assert.ok(files.size);
  for (const file of files) {
    const name = file.split("/").at(-1);
    const url = `https://codex.modelsp.com${file}`;
    const expected = sources(file);
    for (const item of content.cases.filter((entry) => entry.templateLinks?.includes(file))) {
      assert.ok(expected.includes(`/cases/${item.slug}`), file);
    }
    for (const query of [
      `要下载 ${url}`, `我想下载“${url}?from=share#file”。`, `请下载 ${file}`,
      `请问“${name}”怎么下载？`, `${name.toUpperCase()} 下载`,
    ]) assert.deepEqual(sources(query), expected, query);
    for (const query of [
      `要下载 ${name}.bak`, `我要下载 ${url}.bak`, `要下载 /files/${name}`,
      `下载 https://example.com${file}`, `请问https://example.com/?file=${name}怎么下载？`,
    ]) assert.deepEqual(sources(query), [], query);
  }
  assert.deepEqual(sources("请问 /cases/mail-pagination-replay-lab 对应哪篇文章？"), ["/cases/mail-pagination-replay-lab"]);
  for (const query of ["请问 AGENTS.md", "下载失败", "/skills", "怎么比较 a.py 和 b.py", "下载 a.py b.py"]) {
    assert.equal(searchInput.copiedResource(query), undefined, query);
  }
});

test("complete toolkit titles lead to their guides and retain dedicated answers", () => {
  for (const { title, source } of editorial.toolkits) {
    for (const question of [title, `${title}怎么下载`, `请问${title}在哪里`, `工具包里的“${title}”`]) {
      const matches = searchKnowledgeBase(question);
      assert.equal(matches[0]?.entry.href, source, question);
      assert.equal(sourcesForMatches(matches)[0]?.href, source, question);
    }
  }
  for (const [id, assistant] of [
    ["mail-pagination", "assistant:mail-pagination"],
    ["approval-replay", "assistant:pydantic-ai-approval-recovery"],
    ["browser-download-delivery", "assistant:browser-use-download-delivery"],
  ]) {
    const { title } = editorial.toolkits.find((pack) => pack.id === id);
    assert.equal(searchKnowledgeBase(title)[0]?.entry.id, assistant, title);
  }
});

test("mail pagination points to the replay lab and keeps offline audits distinct", () => {
  const lab = "/cases/mail-pagination-replay-lab";
  for (const question of ["Gmail 翻页失败", "邮件503", "邮件 503 重启", "behind_cursor", "mail-page-replay.mjs"]) {
    assert.equal(searchKnowledgeBase(question)[0]?.entry.href, lab, question);
  }
  for (const question of ["Gmail 翻页失败", "Gmail翻页失败", "邮件翻页失败", "Gmail 分页失败", "Gmail分页失败"]) {
    const sources = sourcesForMatches(searchKnowledgeBase(question));
    assert.equal(sources[0]?.href, lab, question);
    assert.ok(sources.every(({ href }) =>
      href === lab || href === "/cases/email-agent-coverage-audit"), question);
  }
  for (const question of ["CI 失败", "构建失败", "测试失败"]) {
    assert.equal(searchKnowledgeBase(question)[0]?.entry.href, "/cases/diagnose-ci-failure", question);
  }
  assert.ok(!searchKnowledgeBase("mail-page-replay.mjs.bak").some(({ entry }) => entry.href === lab));
  assert.equal(searchKnowledgeBase("邮件 Agent 漏了哪些任务")[0]?.entry.href, "/cases/email-agent-coverage-audit");
});

test("downloadable template filenames find their guide without accepting extensions or arbitrary code files", () => {
  const href = "/cases/email-agent-coverage-audit";
  for (const question of ["mail-coverage-audit.py", "MAIL-COVERAGE-EXAMPLE.JSON", "mail-coverage-audit-tests.py 下载"]) {
    assert.equal(searchKnowledgeBase(question)[0]?.entry.href, href, question);
  }
  for (const question of ["mail-coverage-audit.py.bak", "mail-coverage-audit-extra.py"]) {
    assert.ok(!searchKnowledgeBase(question).some((match) => match.entry.href === href), question);
  }
  const fixture = {
    ...content,
    cases: [{ ...content.cases[0], slug: "artifact-link-fixture", title: "文件说明", summary: "下载指南",
      markdown: '[说明](/templates/linked-checker.py) <a href="/templates/linked-input.json">输入</a>\n```sh\npython3 private-code.py\n[示意](/templates/fenced-checker.py)\n```\n`[示意](/templates/inline-checker.py)`\n[外部](https://example.com/templates/external-checker.py)' }],
  };
  const isolated = loadSearchModule(source, fixture);
  for (const name of ["linked-checker.py", "linked-input.json"]) {
    assert.equal(isolated.searchKnowledgeBase(name)[0]?.entry.href, "/cases/artifact-link-fixture");
  }
  for (const name of ["private-code.py", "fenced-checker.py", "inline-checker.py", "external-checker.py"]) {
    assert.ok(!isolated.searchKnowledgeBase(name).some((match) => match.entry.href === "/cases/artifact-link-fixture"));
  }
});

test("documented snake_case names outrank generic comparison intent without prefix matching", () => {
  const href = "/cases/openhands-metrics-recovery-lab";
  for (const question of ["use_snapshot 完整历史有什么区别", "`use_snapshot` 会保留逐次记录吗", "ConversationStats use_snapshot"]) {
    const matches = searchKnowledgeBase(question);
    assert.equal(matches[0]?.entry.href, href, question);
    assert.ok(localKnowledgeAnswer(matches).includes("OpenHands SDK 统计实验"));
  }
  assert.ok(!searchKnowledgeBase("use_snapshot_extra").some((match) => match.entry.href === href));
  assert.equal(searchKnowledgeBase("AGENTS.md 和 Skill 的区别")[0]?.entry.id, "assistant:agents-and-skills");
});

test("Pydantic AI handler questions distinguish the 2.69 research from the current download", () => {
  const href = "/cases/pydantic-ai-approval-replay-lab";
  for (const question of [
    "Pydantic AI 2.69.0 HandleDeferredToolCalls resume token",
    "RequestInput resume token Pydantic AI",
  ]) {
    const matches = searchKnowledgeBase(question);
    assert.equal(matches[0]?.entry.id, "assistant:pydantic-ai-approval-recovery", question);
    assert.ok(sourcesForMatches(matches).some((source) => source.href === href), question);
    assert.ok(localKnowledgeAnswer(matches).includes("2.81.0"), question);
    assert.ok(localKnowledgeAnswer(matches).includes("2.69.0"), question);
    assert.ok(localKnowledgeAnswer(matches).includes("2.68.0"), question);
    assert.ok(localKnowledgeAnswer(matches).includes("保存 token 不会恢复原进程等待"), question);
    assert.ok(sourcesForMatches(matches).some((source) => source.href.endsWith("reviews/2026-11-18.md")), question);
  }
});

test("approval replay questions and report keys find the lab and its retry boundary", () => {
  const href = "/cases/pydantic-ai-approval-replay-lab";
  for (const question of [
    "同意一次为什么登记两次", "Pydantic AI 执行回执", "guarded_crash_after_commit_replay",
    "PydanticAI 重复写入", "Pydantic AI 重复写入",
    "saved_receipts", "pydantic-approval-replay-lab.py", "pydantic-approval-replay-requirements.txt",
  ]) {
    const matches = searchKnowledgeBase(question);
    assert.ok(sourcesForMatches(matches.slice(0, 1)).some((source) => source.href === href), question);
    if (question.includes("重复写入")) assert.ok(matches.every((match) => match.entry.href === href), question);
    const answer = localKnowledgeAnswer(matches);
    assert.match(answer, /2\.81\.0/, question);
    assert.match(answer, /暂停.*重发/, question);
  }
});

test("local excerpts preserve code identifiers and stop at a sentence boundary", () => {
  const entry = {
    ...knowledgeBase.find((item) => item.kind === "case"),
    content: "请查 `register_report` 的 `row_id`。".repeat(40),
  };
  const excerpt = localKnowledgeAnswer([{ entry, score: 1 }]).split("\n\n").at(-2);
  assert.match(excerpt, /^(请查 register_report 的 row_id。)+$/);
  assert.ok(excerpt.length <= 520);
});

test("Deep Agents storage questions do not receive the AGENTS.md rules answer", () => {
  const href = "/cases/deepagents-storage-recovery";
  for (const question of [
    "Deep Agents 重启资料怎么恢复",
    "Deep Agents StoreBackend namespace thread_id",
    "Deep Agents namespace 怎么共享笔记",
  ]) {
    const matches = searchKnowledgeBase(question);
    assert.equal(matches[0]?.entry.href, href, `Wrong leading result for ${question}`);
    assert.ok(sourcesForMatches(matches).some((source) => source.href === href));
    assert.ok(localKnowledgeAnswer(matches).includes("Deep Agents 存储实验"));
  }
  const rules = searchKnowledgeBase("AGENTS.md 和 Skill 的区别");
  assert.equal(rules[0]?.entry.id, "assistant:agents-and-skills");
  assert.ok(localKnowledgeAnswer(rules).startsWith("AGENTS.md 保存"));
});

test("Claude Code rule questions retrieve the inventory guide with its verification boundary", () => {
  const href = "/cases/claude-code-project-rules-audit";
  for (const question of ["Claude Code AGENTS.md 项目规则怎么检查", "Claude Code 父目录 CLAUDE.local.md"]) {
    const matches = searchKnowledgeBase(question);
    const match = matches.find((candidate) => candidate.entry.href === href);
    assert.ok(match, `Missing Claude rule guide for ${question}`);
    assert.ok(sourcesForMatches(matches).some((source) => source.href === href));
    assert.ok(match.entry.content.includes("client_loading_verified"));
    assert.ok(match.entry.content.includes("没有安装或运行 Claude Code"));
  }
});

test("every published beginner chapter is available with its full text and stable URL", () => {
  assert.ok(content.startArticles.length > 0);
  const entries = knowledgeBase.filter((entry) => entry.kind === "start");
  assert.equal(entries.length, content.startArticles.length);
  for (const article of content.startArticles) {
    const entry = entries.find((candidate) => candidate.href === `/start/${article.slug}`);
    assert.ok(entry, `Missing chapter: ${article.slug}`);
    assert.equal(entry.title, article.title);
    assert.equal(entry.summary, article.description);
    assert.equal(entry.content, article.markdown);
  }
  assert.equal(new Set(knowledgeBase.map((entry) => entry.id)).size, knowledgeBase.length);
});

test("reader questions retrieve Cloud, CLI and VS Code chapters within the normal result limit", () => {
  const questions = [
    ["Codex Cloud 如何准备云端环境并开始新任务？", "/start/14-cloud"],
    ["Codex Cloud 环境保存发布后怎么开始新任务？", "/start/14-cloud"],
    ["CLI 如何精确恢复之前的会话？", "/start/12-cli-options"],
    ["VS Code 中消息发出后怎么检查？", "/start/13-ide-vscode"],
  ];
  for (const [question, href] of questions) {
    const matches = searchKnowledgeBase(question);
    assert.ok(matches.some((match) => match.entry.href === href), `${question}: ${matches.map((match) => match.entry.href).join(", ")}`);
  }
});

test("a retrieved chapter supplies an openable source, model context and a local answer", () => {
  const match = searchKnowledgeBase("Codex Cloud 如何准备云端环境并开始新任务？")
    .find((candidate) => candidate.entry.href === "/start/14-cloud");
  assert.ok(match);
  assert.ok(sourcesForMatches([match]).some((source) => source.href === match.entry.href));
  assert.ok(knowledgeContext([match]).includes(match.entry.href));
  assert.ok(knowledgeContext([match]).includes(match.entry.content.trim().slice(0, 200)));
  assert.ok(localKnowledgeAnswer([match]).includes(match.entry.title));
});

test("permission and network symptoms return an actionable local answer with the stable case source", () => {
  const href = "/cases/codex-permission-and-network-blocked";
  for (const question of ["permission denied", "403", "network access", "网络受限", "权限审批"]) {
    const matches = searchKnowledgeBase(question);
    assert.ok(matches.some((match) => match.entry.href === href), `Missing diagnosis for ${question}`);
    assert.ok(sourcesForMatches(matches).some((source) => source.href === href), `Missing source for ${question}`);
    assert.ok(localKnowledgeAnswer(matches).includes(href), `Local answer has no openable diagnosis link for ${question}`);
  }
});

test("CLI installation symptoms return the installation chapter and a staged local diagnosis", () => {
  const href = "/start/10-cli-installation";
  for (const question of ["install.sh 404", "安装脚本404", "codex command not found", "codex 安装后版本没变化"]) {
    const matches = searchKnowledgeBase(question);
    assert.ok(matches.some((match) => match.entry.href === href), `Missing installation chapter for ${question}`);
    assert.ok(sourcesForMatches(matches).some((source) => source.href === href), `Missing installation source for ${question}`);
    const answer = localKnowledgeAnswer(matches);
    assert.ok(answer.includes(href), `Local answer has no installation link for ${question}`);
    for (const stage of ["下载阶段", "本机命令阶段", "登录阶段", "实际任务阶段"]) {
      assert.ok(answer.includes(stage), `Local answer misses ${stage} for ${question}`);
    }
  }
});

test("installation recovery questions require current evidence rather than issue closure or HTTP success", () => {
  const href = "/start/10-cli-installation";
  for (const question of ["安装脚本恢复了吗", "install.sh 404 修好了吗", "安装问题关闭了但还是404"]) {
    const matches = searchKnowledgeBase(question);
    assert.ok(sourcesForMatches(matches).some((source) => source.href === href), `Missing recovery diagnosis source for ${question}`);
    const answer = localKnowledgeAnswer(matches);
    assert.ok(answer.includes(href), `Local answer has no installation link for ${question}`);
    assert.match(answer, /Issue 关闭.*不能证明你当前安装成功/, `Issue closure is not qualified for ${question}`);
    assert.match(answer, /HTTP 200.*不证明安装、登录或任务成功/, `HTTP success is not qualified for ${question}`);
    assert.match(answer, /不执行脚本的下载检查.*HTTP 状态和 curl 退出码/, `Missing bounded evidence collection for ${question}`);
    assert.match(answer, /当前仍是 404 或超时.*保留这次结果/, `Missing current-failure guidance for ${question}`);
  }
});

test("existing targeted answers, tutorials, cases, themes and updates remain retrievable", () => {
  const questions = [
    ["AGENTS.md 和 Skill 的区别", "assistant"],
    ["完成你的第一个可验证任务", "tutorial"],
    ["让 Codex 修好网站死链：从复现到回归检查", "case"],
    ["Codex 主题", "theme"],
    ["Codex CLI 0.160.0：把旧任务、终端文本和工作区边界接起来", "community-update"],
  ];
  for (const [question, kind] of questions) {
    assert.ok(searchKnowledgeBase(question).some((match) => match.entry.kind === kind), `${kind}: ${question}`);
  }
});

test("documented CLI commands retrieve their chapters, including backticks and Chinese questions", () => {
  const questions = [
    ["codex --version", "/start/10-cli-installation"],
    ["codex login status", "/start/10-cli-installation"],
    ["codex resume", "/start/12-cli-options"],
    ["`codex login status`", "/start/10-cli-installation"],
    ["请解释 `Codex resume` 的用途", "/start/12-cli-options"],
    ["怎么使用 codex resume 继续旧会话？", "/start/12-cli-options"],
    ["终端里的 `codex --version` 是做什么的？", "/start/10-cli-installation"],
    ["codex exec --help", "/start/12-cli-options"],
    ["请解释 codex resume --help", "/start/12-cli-options"],
  ];
  for (const [question, href] of questions) {
    const matches = searchKnowledgeBase(question);
    assert.ok(matches.some((match) => match.entry.href === href), `${question}: ${matches.map((match) => match.entry.href).join(", ")}`);
    assert.ok(sourcesForMatches(matches).some((source) => source.href === href), `Missing command source for ${question}`);
    assert.notEqual(localKnowledgeAnswer(matches), localKnowledgeAnswer([]), `Unexpected fallback for ${question}`);
  }
});

test("command lookup keeps complete subcommand and option boundaries", () => {
  for (const question of ["codex resumed", "codex login statusx", "codex --versionx", "codex resume --helpful", "codex --version=false"]) {
    assert.deepEqual(searchKnowledgeBase(question), [], `Undocumented command received a command match: ${question}`);
  }
});

test("command quotations in a case do not displace the teaching chapters", () => {
  const snapshot = {
    ...content,
    cases: [...content.cases, {
      slug: "retrieval-command-quotations",
      title: "修复站内助手的命令漏检",
      summary: "用 codex --version、codex login status 和 codex resume 检查检索结果。",
      category: "工程实践",
      markdown: [
        "案例中的查询样本：`codex --version`、`codex login status`、`codex resume`。这里只讨论搜索结果，不是 CLI 操作教程。",
        '```json\n{"sample": "codex not-a-real-subcommand"}\n```',
        "```text\ncodex another-unpublished-command\n```",
      ].join("\n\n"),
    }],
  };
  const retrieval = loadSearchModule(source, snapshot);
  for (const question of ["codex --version", "codex login status", "codex resume"]) {
    const matches = retrieval.searchKnowledgeBase(question);
    assert.equal(matches[0]?.entry.kind, "start", `A quoted query displaced its chapter: ${question}`);
    assert.ok(matches[0].entry.content.includes(question), `Top chapter does not document ${question}`);
  }
  for (const question of ["codex not-a-real-subcommand", "codex another-unpublished-command"]) {
    assert.deepEqual(retrieval.searchKnowledgeBase(question), [], `Non-shell sample was treated as a command: ${question}`);
  }
});


test("n8n review and download questions retain their version-bound delivery source", () => {
  const href = "/cases/n8n-review-snapshot-delivery-lab";
  for (const question of ["n8n 资料校对旧标签页批准", "n8n revision过期", "n8n 表单成功但CRM版本不对", "n8n重复批准", "n8n-review-snapshot-delivery-lab.zip", "n8n批准快照怎样回读"]) {
    const matches = searchKnowledgeBase(question);
    assert.ok(matches.some((match) => match.entry.href === href), `Missing n8n delivery case: ${question}`);
    assert.ok(sourcesForMatches(matches).some((source) => source.href === href), `Missing n8n delivery source: ${question}`);
    const answer = localKnowledgeAnswer(matches);
    if (matches[0]?.entry.kind === "assistant") {
      assert.ok(answer.includes(href) && answer.includes("2.49.6"), `Missing n8n guide link or version boundary: ${question}`);
    } else {
      assert.ok(answer.includes(matches[0].entry.title), `Missing retrieved guide title: ${question}`);
    }
  }
});
