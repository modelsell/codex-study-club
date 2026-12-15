import { ArrowRight, Files } from "lucide-react";
import { toolkitsFor } from "@/lib/editorial";
import styles from "./collection.module.css";

export function ToolkitLinks({ source }: { source: string }) {
  const packs = toolkitsFor(source);
  if (!packs.length) return null;

  return (
    <nav className={styles.packLinks} aria-label="配套文件">
      {packs.map((pack) => (
        <a href={`/toolkit#${pack.id}`} key={pack.id}>
          <Files aria-hidden="true" size={16} />
          <span>配套文件 · {pack.title}（{pack.files.length}&nbsp;份）</span>
          <ArrowRight aria-hidden="true" size={16} />
        </a>
      ))}
    </nav>
  );
}
