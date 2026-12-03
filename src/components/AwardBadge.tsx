import type { ReactNode } from "react";

// One award label on a book (부커상, 퓰리처상, …).
export function AwardBadge({ award, children }: { award: string; children?: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
      <span aria-hidden="true">🏆</span>
      {award}
      {children}
    </span>
  );
}
