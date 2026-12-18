import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { compileFunction } from "node:vm";
import ts from "typescript";

// Exercise POST with an in-memory upstream. Never use the host's key or fetch.
const source = fs.readFileSync(new URL("../../app/api/chat/route.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});
const load = compileFunction(outputText, ["require", "exports", "fetch", "process"]);
const sources = [{ label: "邮件分页", href: "/cases/mail-pagination-replay-lab" }];
const fallback = "本地资料";
const imports = (name) => {
  if (name === "next/server") return { NextResponse: Response };
  assert.equal(name, "@/lib/knowledge-base");
  return {
    searchKnowledgeBase: () => [],
    sourcesForMatches: () => sources,
    knowledgeContext: () => "",
    localKnowledgeAnswer: () => fallback,
  };
};

async function answer(blocks) {
  const route = {};
  const fetch = async () => {
    const data = blocks.map((event) =>
      typeof event === "string" ? event : `data: ${JSON.stringify(event)}`
    ).join("\r\n\r\n");
    // Split UTF-8 characters, JSON and SSE separators across reads.
    return new Response(new ReadableStream({
      start(controller) {
        for (const byte of new TextEncoder().encode(data)) controller.enqueue(Uint8Array.of(byte));
        controller.close();
      },
    }));
  };
  load(imports, route, fetch, { env: blocks ? { OPENAI_API_KEY: "fixture" } : {} });
  const response = await route.POST(new Request("http://localhost/api/chat", {
    method: "POST",
    body: JSON.stringify({ messages: [{ role: "user", content: "邮件翻页失败" }] }),
  }));
  const events = (await response.text()).trim().split("\n").map((line) => JSON.parse(line));
  assert.deepEqual(events.shift(), { type: "sources", sources });
  return events;
}

const partial = { type: "response.output_text.delta", delta: "先核对" };
const text = { type: "delta", delta: "先核对" };
const done = { type: "done" };
const completed = { type: "response.completed", response: { status: "completed", output_text: "先核对" } };

test("only a completed response confirms Responses text, without repeating the final output", async () => {
  assert.deepEqual(await answer([": heartbeat", partial, completed]), [text, done]);
  assert.deepEqual(await answer([completed]), [text, done]);
});

test("partial output stays incomplete on failure, broken data or EOF, even with a text-part end", async () => {
  for (const tail of [
    [], [{ type: "response.output_text.done" }], ["data: [DONE]"],
    [{ type: "response.failed" }], [{ type: "response.incomplete" }],
    [{ type: "error", message: "private upstream detail" }, completed],
    ['data: {"type":', completed],
  ]) {
    assert.deepEqual(await answer([partial, ...tail]), [text, { type: "error", message: "回答未完成，请重试。" }]);
  }
});

test("no text keeps the local answer and sources, including the no-key path", async () => {
  for (const blocks of [undefined, [], [{ type: "response.failed" }]]) {
    assert.deepEqual(await answer(blocks), [{ type: "delta", delta: fallback }, done]);
  }
});

test("Chat Completions compatibility recognizes stop and sentinel but rejects truncation", async () => {
  const chunk = { choices: [{ delta: { content: text.delta } }] };
  const end = (finish_reason) => ({ choices: [{ finish_reason }] });
  assert.deepEqual(await answer([chunk, end("stop")]), [text, done]);
  assert.deepEqual(await answer([chunk, "data: [DONE]"]), [text, done]);
  for (const tail of [[], [end("length"), "data: [DONE]"], [end("content_filter")]]) {
    assert.deepEqual((await answer([chunk, ...tail])).map((event) => event.type), ["delta", "error"]);
  }
});
