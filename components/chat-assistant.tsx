"use client";

import { FormEvent, KeyboardEvent, useRef, useState } from "react";
import { ArrowUp, BookOpen, RotateCcw, Sparkles } from "lucide-react";
import { trackAnalyticsEvent } from "@/components/google-analytics";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  failed?: boolean;
  sources?: { label: string; href: string }[];
};

type StreamEvent =
  | { type: "sources"; sources: { label: string; href: string }[] }
  | { type: "delta"; delta: string }
  | { type: "error"; message?: string }
  | { type: "done" };

const suggestions = [
  "第一次使用 Codex，应该从哪里开始？",
  "怎样用周报写年终总结？",
  "出差报销怎么整理票据？",
  "两个 Agent 并行改网页，预览串版怎么查？",
];

export function ChatAssistant() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const requestRef = useRef<AbortController | null>(null);

  const canSubmit = input.trim().length > 0 && !loading;

  async function ask(question: string, source: "typed" | "suggestion" = "typed") {
    const cleanQuestion = question.trim();
    if (!cleanQuestion || loading) return;

    trackAnalyticsEvent("assistant_question_submitted", {
      question_length: cleanQuestion.length,
      source,
    });

    const requestId = crypto.randomUUID();
    const nextMessages: Message[] = [
      ...messages,
      { id: `user-${requestId}`, role: "user", content: cleanQuestion },
    ];
    const assistantId = `assistant-${requestId}`;
    const controller = new AbortController();
    requestRef.current = controller;
    setMessages([...nextMessages, { id: assistantId, role: "assistant", content: "" }]);
    setInput("");
    setLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages
            .filter((message) => !message.failed)
            .slice(-8)
            .map(({ role, content }) => ({ role, content })),
        }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) throw new Error("request_failed");

      const updateAssistant = (update: (message: Message) => Message) => {
        setMessages((current) =>
          current.map((message) => (message.id === assistantId ? update(message) : message)),
        );
      };

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let receivedText = false;
      let receivedDone = false;

      const consumeLine = (line: string) => {
        if (!line.trim()) return;
        const event = JSON.parse(line) as StreamEvent;
        if (event.type === "error") throw new Error("stream_interrupted");
        if (event.type === "done") {
          receivedDone = true;
        } else if (event.type === "sources") {
          updateAssistant((message) => ({ ...message, sources: event.sources }));
        } else if (event.type === "delta") {
          receivedText = receivedText || Boolean(event.delta);
          updateAssistant((message) => ({ ...message, content: message.content + event.delta }));
        }
      };

      while (!receivedDone) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          consumeLine(line);
          if (receivedDone) break;
        }
      }
      if (!receivedDone) consumeLine(buffer + decoder.decode());
      if (!receivedText) throw new Error("empty_response");
      if (!receivedDone) throw new Error("stream_interrupted");
    } catch (error) {
      if (!controller.signal.aborted) {
        trackAnalyticsEvent("assistant_response_error", {
          reason: error instanceof Error && error.message === "empty_response" ? "empty_response" : "request_failed",
        });
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId ? { ...message, failed: true } : message,
          ),
        );
      }
    } finally {
      // A terminal event can arrive before the connection closes.
      controller.abort();
      if (requestRef.current === controller) {
        requestRef.current = null;
        setLoading(false);
        textareaRef.current?.focus();
      }
    }
  }

  function clearConversation() {
    requestRef.current?.abort();
    requestRef.current = null;
    setLoading(false);
    setMessages([]);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(input);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (canSubmit) void ask(input);
    }
  }

  return (
    <div className={`assistant ${messages.length ? "assistant-active" : ""}`}>
      {messages.length ? (
        <div className="conversation" aria-live="polite">
          <div className="conversation-bar">
            <span>当前对话</span>
            <button
              aria-label="清空对话"
              onClick={clearConversation}
              title="清空对话"
              type="button"
            >
              <RotateCcw size={16} />
            </button>
          </div>
          {messages.map((message) => (
            <div className={`message message-${message.role}`} key={message.id}>
              <div className="message-role">
                {message.role === "assistant" ? <Sparkles size={15} /> : null}
                {message.role === "assistant" ? "Codex Study Club" : "你"}
              </div>
              {message.failed ? (
                <p role="alert">
                  <strong>{message.content ? "回答未完成，以下仅为已收到的片段。请重新提问。" : "未收到回答，请稍后重试。"}</strong>
                </p>
              ) : null}
              {message.content ? <p>{message.content}</p> : null}
              {message.role === "assistant" && !message.failed && !message.content && loading ? (
                <div className="thinking-dots" aria-label="正在整理答案">
                  <span />
                  <span />
                  <span />
                </div>
              ) : null}
              {message.sources?.length ? (
                <div className="message-sources">
                  <BookOpen size={14} />
                  {message.sources.map((source) => (
                    <a href={source.href} key={source.href} rel="noreferrer" target="_blank">
                      {source.label}
                    </a>
                  ))}
                </div>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      <form className="ask-form" onSubmit={handleSubmit}>
        <textarea
          aria-label="向资料助手提问"
          maxLength={4000}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="提问 Codex、Claude Code 或 Agent 使用问题"
          ref={textareaRef}
          rows={1}
          value={input}
        />
        <button aria-label="发送问题" disabled={!canSubmit} title="发送" type="submit">
          <ArrowUp size={19} strokeWidth={2.4} />
        </button>
      </form>

      {!messages.length ? (
        <div className="suggestion-row" aria-label="常见问题">
          {suggestions.map((suggestion) => (
            <button onClick={() => void ask(suggestion, "suggestion")} type="button" key={suggestion}>
              {suggestion}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
