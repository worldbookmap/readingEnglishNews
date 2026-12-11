"use client";

import { useState } from "react";
import { EyeIcon, EyeOffIcon } from "./icons";
import { STUDY_SOURCE_LABELS, type StudySource } from "@/lib/studySources";

export interface MemoEntry {
  key: string;
  word: string;
  meaning: string | null;
  source: "article" | StudySource;
  createdAt: string;
}

type Filter = "all" | MemoEntry["source"];

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "전체" },
  { id: "article", label: "기사에서 저장" },
  ...(Object.entries(STUDY_SOURCE_LABELS) as [StudySource, string][]).map(([id, label]) => ({ id, label })),
];

export function MemorizeList({ entries }: { entries: MemoEntry[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);

  const visible = filter === "all" ? entries : entries.filter((e) => e.source === filter);

  const toggle = (key: string) =>
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  if (!entries.length) {
    return (
      <p className="empty">
        아직 단어가 없어요. 기사에서 단어를 저장하거나 &ldquo;새로 불러오기&rdquo;를 눌러보세요.
      </p>
    );
  }

  return (
    <>
      <div className="mb-5 flex items-center gap-2">
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              aria-pressed={filter === f.id}
              className="tab"
            >
              {f.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAll((v) => !v);
            setRevealed(new Set());
          }}
          aria-label={showAll ? "뜻 모두 가리기" : "뜻 모두 보기"}
          title={showAll ? "뜻 모두 가리기" : "뜻 모두 보기"}
          className="btn-icon"
        >
          {showAll ? <EyeOffIcon /> : <EyeIcon />}
        </button>
      </div>

      <ul className="tile divide-y divide-line">
        {visible.map((e) => {
          const shown = showAll !== revealed.has(e.key);
          return (
            <li key={e.key}>
              <button
                type="button"
                onClick={() => toggle(e.key)}
                aria-expanded={shown}
                className="flex w-full flex-col gap-0.5 px-5 py-3.5 text-left sm:flex-row sm:items-baseline sm:gap-3"
              >
                <span className="font-serif text-lg font-medium break-words sm:w-2/5 sm:shrink-0">
                  {e.word}
                  <span className="hidden sm:inline">:</span>
                </span>
                {/* Hidden meanings stay faintly visible so a glance can confirm a guess. */}
                <span
                  className={`whitespace-pre-line text-sm transition-[opacity,filter] duration-200 ${
                    shown ? "text-body" : "select-none text-ink opacity-20 blur-[3px]"
                  }`}
                >
                  {e.meaning ?? "(뜻 없음)"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
