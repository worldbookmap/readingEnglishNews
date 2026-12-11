import Link from "next/link";
import { SOURCE_LABELS } from "@/lib/sources";
import { AwardBadge } from "./AwardBadge";
import { BookCover } from "./BookCover";
import type { ArticleSummary } from "@/lib/supabase";

export function formatDate(iso: string | null, withTime = false) {
  if (!iso) return "";
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  }).format(new Date(iso));
}

export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 220));

function lengthLabel(article: ArticleSummary) {
  if (article.source === "book") {
    const progress = article.last_opened_at ? ` · ${article.current_page}/${article.page_count}` : "";
    return `${article.page_count}페이지${progress}`;
  }
  return article.word_count ? `${readingMinutes(article.word_count)}분` : "본문 붙여넣기 필요";
}

export function ArticleCard({
  article,
  showRank = true,
  translation,
}: {
  article: ArticleSummary;
  showRank?: boolean;
  translation?: { done: number; total: number }; // books: paragraphs translated with 번역 노트
}) {
  const isBook = article.source === "book";
  return (
    <Link
      href={isBook ? `/books/${article.id}` : `/articles/${article.id}`}
      className="card group flex gap-4 p-5 sm:p-6"
    >
      {isBook && <BookCover src={article.image_url} title={article.title} className="h-24 w-16" />}
      {showRank && (
        <span className="headline w-6 shrink-0 text-display-sm lining-nums tabular-nums">
          {article.popular_rank}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
          <span className="font-medium uppercase tracking-wide">{SOURCE_LABELS[article.source]}</span>
          <span>·</span>
          <span>{lengthLabel(article)}</span>
          <ReadStatus article={article} />
          {translation && translation.done > 0 && (
            <span className="badge tabular-nums">
              번역 {Math.floor((translation.done / translation.total) * 100)}%
            </span>
          )}
        </div>
        <h3 className="text-title-md wrap-anywhere group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
          {article.title}
        </h3>
        {isBook && article.byline && <p className="mt-0.5 text-sm text-muted">{article.byline}</p>}
        {isBook && article.awards?.length > 0 && (
          <div className="mt-1.5 flex flex-wrap gap-1">
            {article.awards.map((a) => (
              <AwardBadge key={a} award={a} />
            ))}
          </div>
        )}
        {article.excerpt && <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-body">{article.excerpt}</p>}
      </div>
      {!isBook && article.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={article.image_url}
          alt=""
          loading="lazy"
          className="hidden h-20 w-28 shrink-0 rounded-md object-cover sm:block"
        />
      )}
    </Link>
  );
}

export function ReadStatus({ article }: { article: ArticleSummary }) {
  if (article.read_at) {
    return (
      <span className="badge">
        ✓ 읽었음 {formatDate(article.read_at)}
      </span>
    );
  }
  if (article.last_opened_at) {
    return (
      <span>클릭함 {formatDate(article.last_opened_at)}</span>
    );
  }
  return null;
}
