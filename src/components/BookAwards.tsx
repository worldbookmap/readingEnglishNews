"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setBookAwards } from "@/app/actions";
import { AwardBadge } from "./AwardBadge";

// Offered as one-tap picks; anything else can be typed in (e.g. "부커상 2019").
const SUGGESTIONS = [
  "부커상",
  "인터내셔널 부커상",
  "퓰리처상",
  "노벨문학상",
  "전미도서상",
  "전미도서비평가협회상",
  "여성문학상",
  "코스타상",
  "휴고상",
  "네뷸러상",
  "에드거상",
  "뉴베리상",
];

// Award labels on the book page: shown as badges, edited in place.
export function BookAwards({ articleId, awards }: { articleId: string; awards: string[] }) {
  const [list, setOptimisticList] = useOptimistic(awards);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, start] = useTransition();

  const save = (next: string[]) =>
    start(async () => {
      setOptimisticList(next);
      await setBookAwards(articleId, next);
    });
  const add = (award: string) => {
    const a = award.trim().replace(/\s+/g, " ");
    if (a && !list.includes(a)) save([...list, a]);
  };

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {list.map((a) => (
          <AwardBadge key={a} award={a} />
        ))}
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="rounded-full border border-dashed border-line px-2 py-0.5 text-[11px] text-muted hover:border-ink/40 hover:text-ink"
        >
          {list.length ? "수상 편집" : "+ 수상 내역"}
        </button>
      </div>
    );
  }

  const unused = SUGGESTIONS.filter((s) => !list.includes(s));
  return (
    <div className={`rounded-xl border border-line bg-card p-3 ${pending ? "opacity-80" : ""}`}>
      {list.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {list.map((a) => (
            <AwardBadge key={a} award={a}>
              <button
                type="button"
                onClick={() => save(list.filter((x) => x !== a))}
                aria-label={`${a} 빼기`}
                className="-mr-0.5 ml-0.5 rounded-full px-1 leading-none hover:bg-accent hover:text-white"
              >
                ×
              </button>
            </AwardBadge>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          add(draft);
          setDraft("");
        }}
        className="flex gap-2"
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={40}
          placeholder="상 이름 (예: 부커상 2019)"
          className="min-w-0 flex-1 rounded-full border border-line bg-paper px-3 py-1.5 text-sm outline-none focus:border-ink/40"
        />
        <button type="submit" className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-sm font-medium text-paper hover:opacity-90">
          추가
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="shrink-0 rounded-full border border-line px-3 py-1.5 text-sm text-muted hover:text-ink"
        >
          완료
        </button>
      </form>
      {unused.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {unused.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => add(s)}
              className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted hover:border-ink/40 hover:text-ink"
            >
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
