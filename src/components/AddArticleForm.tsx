"use client";

import { useFormStatus } from "react-dom";
import { addArticle } from "@/app/actions";

// Save one article by URL; the server action opens it right away.
export function AddArticleForm({ error }: { error: boolean }) {
  return (
    <form action={addArticle} className="mb-10">
      <div className="flex gap-2">
        <input
          name="url"
          type="url"
          required
          placeholder="읽고 싶은 기사 URL을 붙여넣으세요"
          className="field flex-1"
        />
        <SubmitButton />
      </div>
      {error && <p className="mt-2 text-sm text-error">올바른 URL이 아니에요.</p>}
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="btn btn-primary"
    >
      {pending ? "불러오는 중…" : "기사 추가"}
    </button>
  );
}
