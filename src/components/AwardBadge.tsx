import type { ReactNode } from "react";

// One award label on a book (부커상, 퓰리처상, …).
export function AwardBadge({ award, children }: { award: string; children?: ReactNode }) {
  return (
    <span className="badge">
      <span aria-hidden="true">🏆</span>
      {award}
      {children}
    </span>
  );
}
