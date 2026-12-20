"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Copy, FileText, GitBranch, ReceiptText } from "lucide-react";
import { trackAnalyticsEvent } from "@/components/google-analytics";
import type { editorial, practice } from "@/lib/editorial";
import styles from "./practice-desk.module.css";

type Task = (typeof practice)[number];
const icons: Record<string, typeof FileText> = { expenses: ReceiptText, preview: GitBranch };

function Sample({ task }: { task: Task }) {
  return (
    <>
      <figure className={styles.sample}>
        <figcaption>{task.caption}</figcaption>
        {task.rows.map(([label, detail, value]) => (
          <div className={styles.line} key={label}>
            <span>{label}</span>
            {task.id === "report" ? (
              <div className={styles.measure}>
                <span style={{ width: value }} />{detail}
              </div>
            ) : <span>{detail}</span>}
            <strong>{value}</strong>
          </div>
        ))}
      </figure>
      <p className={styles.result}>{task.result}</p>
      <p className={styles.note}>{task.note}</p>
    </>
  );
}

function Example({ task }: { task: Task }) {
  const [showTask, setShowTask] = useState(false);
  const [status, setStatus] = useState<"idle" | "copied" | "manual">("idle");
  const text = useRef<HTMLTextAreaElement>(null);

  async function copyTask() {
    try {
      await navigator.clipboard.writeText(task.prompt);
      setStatus("copied");
      trackAnalyticsEvent("practice_copy", { task_id: task.id });
    } catch {
      setStatus("manual");
      setShowTask(true);
      requestAnimationFrame(() => {
        text.current?.focus();
        text.current?.select();
      });
    }
  }

  return (
    <article className={styles.paper} aria-labelledby="sample-title">
      <div className={styles.switcher}>
        <div role="group" aria-label="切换示例内容">
          <button type="button" aria-pressed={!showTask} onClick={() => setShowTask(false)}>成品示例</button>
          <button type="button" aria-pressed={showTask} onClick={() => setShowTask(true)}>任务与材料</button>
        </div>
        <a href={task.task} download>下载原题 <ArrowUpRight size={14} /></a>
      </div>
      <div className={styles.body}>
        <h2 id="sample-title" aria-live="polite">{task.title}</h2>
        {showTask
          ? <textarea className={styles.prompt} aria-label="完整任务与示例材料" readOnly ref={text} value={task.prompt} />
          : <Sample task={task} />}
      </div>
      <div className={styles.actions}>
        <button type="button" onClick={copyTask}>
          {status === "copied" ? <Check size={16} /> : <Copy size={16} />}
          <span aria-live="polite">{status === "copied" ? "已复制，去助手粘贴" : "复制任务与材料"}</span>
        </button>
        <Link href={task.href} onClick={() => trackAnalyticsEvent("practice_read", { task_id: task.id })}>
          {task.action} <ArrowRight size={16} />
        </Link>
      </div>
      {status === "manual" && showTask && <p className={styles.help} role="status">浏览器未允许复制。请手动复制上方文字，或下载原题。</p>}
    </article>
  );
}

export function PracticeDesk({ hero, tasks }: { hero: typeof editorial.hero; tasks: typeof practice }) {
  const [current, setCurrent] = useState(0);
  const task = tasks[current];
  return (
    <section className={styles.hero} aria-labelledby="desk-title">
      <div className={"shell " + styles.grid}>
        <div className={styles.intro}>
          <span className={styles.kicker}><i />{hero.eyebrow}</span>
          <h1 id="desk-title">{hero.title[0]}<br /><em>{hero.title[1]}</em></h1>
          <p>{hero.description}</p>
          <div role="group" aria-label="选择工作任务" className={styles.choices}>
            {tasks.map(({ id, label }, index) => {
              const Icon = icons[id] ?? FileText;
              return <button type="button" key={id} aria-pressed={index === current} onClick={() => setCurrent(index)}>
                <Icon size={18} />{label}
              </button>;
            })}
          </div>
        </div>
        <div className={styles.stack}>
          <Example key={task.id} task={task} />
        </div>
      </div>
    </section>
  );
}
