"use client";

import { useState, useTransition } from "react";
import { importBook } from "@/app/actions";
import type { PublicSource } from "@/lib/books";

// Imports a public book; the server action opens it when done.
export function ImportBookButton({ source, bookId, imported }: { source: PublicSource; bookId: string; imported: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await importBook(source, bookId);
            if (res?.error) setError(res.error);
          })
        }
        className={`btn btn-secondary ${imported ? "text-muted" : ""}`}
      >
        {pending ? "가져오는 중…" : imported ? "열기" : "가져오기"}
      </button>
      {error && <p className="text-right text-xs text-error">{error}</p>}
    </div>
  );
}
