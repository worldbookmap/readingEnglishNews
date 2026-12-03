"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, authToken } from "@/lib/auth";
import { formatDefinition, lookup, normalizePhrase } from "@/lib/dictionary";
import { importArchiveBook, importPublicBook, importStandardEbook, saveBook, type PublicSource } from "@/lib/books";
import { analyze, GRAMMAR_MODEL, MAX_GRAMMAR_CHARS, type Grammar } from "@/lib/grammar";
import { ingestPopular, ingestUrl } from "@/lib/ingest";
import { importStudyWords } from "@/lib/studylang";
import { bookImagePrefix, deleteBookImages, isBookKey, uploadBookImage } from "@/lib/bookImages";
import type { Block } from "@/lib/extract";
import { z } from "zod";
import { saveAppTranslation } from "@/lib/translations";
import { db, type SavedSentenceRow, type SavedWordRow } from "@/lib/supabase";

export async function login(formData: FormData) {
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/");
  if (!process.env.APP_PASSWORD || password !== process.env.APP_PASSWORD) {
    redirect(`/login?error=1&next=${encodeURIComponent(next)}`);
  }
  (await cookies()).set(AUTH_COOKIE, await authToken(password), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function markOpened(articleId: string) {
  const { error } = await db().rpc("mark_article_opened", { p_id: articleId });
  if (error) throw error;
  revalidatePath("/");
  revalidatePath("/history");
}

export async function setRead(articleId: string, read: boolean) {
  const { error } = await db()
    .from("articles")
    .update({ read_at: read ? new Date().toISOString() : null })
    .eq("id", articleId);
  if (error) throw error;
  revalidatePath("/");
  revalidatePath("/history");
  revalidatePath("/books", "layout");
  revalidatePath(`/articles/${articleId}`);
}

export async function setReread(articleId: string, reread: boolean) {
  const { error } = await db()
    .from("articles")
    .update({ reread_at: reread ? new Date().toISOString() : null })
    .eq("id", articleId);
  if (error) throw error;
  revalidatePath("/history");
  revalidatePath("/books", "layout");
  revalidatePath(`/articles/${articleId}`);
}

// Award labels on a book (부커상, 퓰리처상, …): trimmed, deduplicated, kept short.
export async function setBookAwards(articleId: string, awards: string[]) {
  const clean = [...new Set(awards.map((a) => a.trim().replace(/\s+/g, " ").slice(0, 40)).filter(Boolean))].slice(0, 20);
  const { error } = await db().from("articles").update({ awards: clean }).eq("id", articleId).eq("source", "book");
  if (error) throw error;
  revalidatePath("/books", "layout");
}

// Removes the article; its saved words and sentences go with it (on delete cascade).
export async function deleteArticle(articleId: string) {
  const { data, error } = await db().from("articles").delete().eq("id", articleId).select("source, url");
  if (error) throw error;
  const url = String(data?.[0]?.url ?? "");
  if (url.startsWith("book:")) await deleteBookImages(url.slice(5));
  revalidatePath("/");
  revalidatePath("/books");
  revalidatePath("/history");
  revalidatePath("/words");
  revalidatePath("/memorize");
  redirect(data?.[0]?.source === "book" ? "/books" : "/");
}

// "기사 추가" on the home page: save one article by URL and open it.
export async function addArticle(formData: FormData) {
  let url: URL;
  try {
    url = new URL(String(formData.get("url") ?? "").trim());
  } catch {
    redirect("/?addError=1");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") redirect("/?addError=1");
  url.hash = "";
  const id = await ingestUrl(url.toString());
  revalidatePath("/");
  redirect(`/articles/${id}`);
}

// For sources whose body can't be fetched (NYT Modern Love): the reader copies the
// article text from the original page and pastes it here. Each line becomes a paragraph;
// short lines without closing punctuation are treated as section headings.
export async function setArticleBody(articleId: string, text: string) {
  const blocks: Block[] = text
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .map((line) => ({ type: line.length < 70 && !/[.!?"”’:)]$/.test(line) ? "h" : "p", text: line }));
  const wordCount = blocks.reduce((n, b) => (b.type === "img" ? n : n + b.text.split(" ").length), 0);
  if (wordCount < 30) throw new Error("본문이 너무 짧아요");
  const { error } = await db().from("articles").update({ blocks, word_count: wordCount }).eq("id", articleId);
  if (error) throw error;
  revalidatePath("/");
  revalidatePath(`/articles/${articleId}`);
}

// One image of an EPUB being saved (sent one at a time: a request body is limited to a
// few MB). Returns its public URL.
export async function addBookImage(formData: FormData): Promise<string> {
  const file = formData.get("file");
  if (!(file instanceof Blob)) throw new Error("no image");
  return uploadBookImage(String(formData.get("key") ?? ""), String(formData.get("name") ?? ""), file);
}

const markSchema = z.object({
  start: z.number().int().min(0),
  end: z.number().int().min(1),
  bold: z.literal(true).optional(),
  italic: z.literal(true).optional(),
});
const blocksSchema = z.array(
  z.union([
    z.object({ type: z.enum(["p", "h", "quote", "li"]), text: z.string().min(1).max(50_000), marks: z.array(markSchema).max(5000).optional() }),
    z.object({
      type: z.literal("img"),
      src: z.string().max(1000),
      caption: z.string().max(1000).optional(),
      width: z.number().int().positive().max(20_000).optional(),
      height: z.number().int().positive().max(20_000).optional(),
    }),
  ]),
);

// An EPUB's blocks (with bold/italic and its uploaded images), checked: images must be
// this book's own uploads and marks must lie inside their text.
function parseBookBlocks(json: string, key: string): Block[] | null {
  let parsed;
  try {
    parsed = blocksSchema.safeParse(JSON.parse(json));
  } catch {
    return null;
  }
  if (!parsed.success) return null;
  const prefix = bookImagePrefix(key);
  return parsed.data.flatMap((b): Block[] => {
    if (b.type === "img") return b.src.startsWith(prefix) ? [b] : [];
    const marks = b.marks?.filter((m) => m.start < m.end && m.end <= b.text.length);
    return [{ type: b.type, text: b.text, ...(marks?.length ? { marks } : {}) }];
  });
}

// "직접 입력" on 책: the reader types or pastes a whole book, or loads a file. An EPUB is
// sent as blocks (`blocks` + the `key` its images were uploaded under), anything else as text.
export async function addBook(_prev: { error: string | null }, formData: FormData): Promise<{ error: string | null }> {
  const title = String(formData.get("title") ?? "").replace(/\s+/g, " ").trim();
  const author = String(formData.get("author") ?? "").replace(/\s+/g, " ").trim();
  const text = String(formData.get("text") ?? "");
  const blocksJson = formData.get("blocks");
  const key = String(formData.get("key") ?? "");
  if (!title) return { error: "제목을 입력해주세요" };
  const blocks = typeof blocksJson === "string" && isBookKey(key) ? parseBookBlocks(blocksJson, key) : undefined;
  if (blocks === null) return { error: "저장하지 못했어요. 다시 시도해주세요" };
  let id: string;
  try {
    id = await saveBook({
      url: `book:${blocks ? key : crypto.randomUUID()}`,
      title,
      author: author || null,
      summary: null,
      imageUrl: null,
      ...(blocks ? { blocks } : { text }),
    });
  } catch (e) {
    if (blocks) await deleteBookImages(key);
    return { error: e instanceof Error && e.message === "본문이 너무 짧아요" ? e.message : "저장하지 못했어요. 다시 시도해주세요" };
  }
  revalidatePath("/");
  revalidatePath("/books");
  redirect(`/books/${id}`);
}

// "가져오기" on a Project Gutenberg / Standard Ebooks / Internet Archive search result.
export async function importBook(source: PublicSource, bookId: string): Promise<{ error: string }> {
  let id: string;
  try {
    if (source === "archive") id = await importArchiveBook(bookId);
    else if (source === "standard") id = await importStandardEbook(bookId);
    else {
      const n = Number(bookId);
      if (!Number.isInteger(n) || n <= 0) return { error: "잘못된 항목이에요" };
      id = await importPublicBook(n);
    }
  } catch (e) {
    // Messages written for the reader are in Korean; anything else is a network/API error.
    const message = e instanceof Error && /[가-힣]/.test(e.message) ? e.message : "가져오지 못했어요. 잠시 후 다시 시도해주세요";
    return { error: message };
  }
  revalidatePath("/");
  revalidatePath("/books");
  redirect(`/books/${id}`);
}

// Opening a book page counts as 클릭함 and remembers the page to resume from.
export async function openBookPage(articleId: string, page: number, remember = true) {
  const [opened, updated] = await Promise.all([
    db().rpc("mark_article_opened", { p_id: articleId }),
    // Moving to another page starts it from the top.
    remember
      ? db().from("articles").update({ current_page: page, current_block: 0 }).eq("id", articleId).neq("current_page", page)
      : { error: null },
  ]);
  if (opened.error) throw opened.error;
  if (updated.error) throw updated.error;
  revalidatePath("/");
  revalidatePath("/books");
  revalidatePath("/history");
}

// Saved while scrolling a book page. No revalidation: it would re-render the page
// being read, and the book lists only show the page number (kept fresh by openBookPage).
// 번역하기 in the reader: one paragraph's translation ("" clears it). It's stored under the
// book page's address, which is how the 번역 노트 extension names the book's document.
export async function saveParagraphTranslation(articleId: string, source: string, translation: string) {
  if (!/^[0-9a-f-]{36}$/i.test(articleId) || !source.trim() || source.length > 50_000 || translation.length > 50_000) {
    throw new Error("invalid translation");
  }
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  await saveAppTranslation(`${proto}://${host}/books/${articleId}`, source, translation);
}

export async function saveBookPosition(articleId: string, page: number, block: number) {
  if (!Number.isInteger(page) || !Number.isInteger(block) || page < 1 || block < 0) return;
  const { error } = await db().from("articles").update({ current_page: page, current_block: block }).eq("id", articleId);
  if (error) throw error;
}

export async function saveWord(input: {
  articleId: string;
  word: string;
  context: string;
  definition?: string | null;
  phonetic?: string | null;
  note?: string | null;
}): Promise<SavedWordRow> {
  const word = normalizePhrase(input.word);
  if (!word) throw new Error("empty word");
  let { definition = null, phonetic = null } = input;
  if (definition == null) {
    const d = await lookup(word);
    definition = formatDefinition(d);
    phonetic = d?.phonetic ?? null;
  }
  const { data, error } = await db()
    .from("saved_words")
    .upsert(
      {
        word,
        context: input.context.slice(0, 1000),
        definition,
        phonetic,
        note: input.note?.trim() || null,
        article_id: input.articleId,
      },
      { onConflict: "word,article_id" },
    )
    .select()
    .single();
  if (error) throw error;
  revalidatePath("/words");
  revalidatePath("/memorize");
  return data as SavedWordRow;
}

export async function removeWord(id: string) {
  const { error } = await db().from("saved_words").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/words");
  revalidatePath("/memorize");
}

export async function updateWordNote(id: string, note: string): Promise<SavedWordRow> {
  const { data, error } = await db()
    .from("saved_words")
    .update({ note: note.trim() || null })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  revalidatePath("/words");
  return data as SavedWordRow;
}

export async function saveSentence(input: { articleId: string; text: string }): Promise<SavedSentenceRow> {
  const text = input.text.replace(/\s+/g, " ").trim().slice(0, 2000);
  if (!text) throw new Error("empty sentence");
  // Keep the sentence's grammar analysis with it, if it was analysed.
  const analysis = await db().from("grammar_analyses").select("result").eq("sentence", text).maybeSingle();
  if (analysis.error) throw analysis.error;
  const { data, error } = await db()
    .from("saved_sentences")
    .upsert(
      { text, article_id: input.articleId, ...(analysis.data ? { grammar: analysis.data.result } : {}) },
      { onConflict: "text,article_id" },
    )
    .select()
    .single();
  if (error) throw error;
  revalidatePath("/words");
  return data as SavedSentenceRow;
}

export async function removeSentence(id: string) {
  const { error } = await db().from("saved_sentences").delete().eq("id", id);
  if (error) throw error;
  revalidatePath("/words");
}

export async function updateSentenceNote(id: string, note: string) {
  const { error } = await db().from("saved_sentences").update({ note: note.trim() || null }).eq("id", id);
  if (error) throw error;
  revalidatePath("/words");
}

// "문법 분석" on a dragged sentence. Each sentence is sent to Claude once; later requests
// come from grammar_analyses.
export async function analyzeGrammar(text: string): Promise<{ grammar: Grammar } | { error: string }> {
  const sentence = text.replace(/\s+/g, " ").trim();
  if (!sentence) return { error: "분석할 문장이 없어요" };
  if (sentence.length > MAX_GRAMMAR_CHARS) return { error: "너무 길어요. 한두 문장만 선택해주세요" };
  const cached = await db().from("grammar_analyses").select("result").eq("sentence", sentence).maybeSingle();
  if (cached.error) throw cached.error;
  if (cached.data) return { grammar: cached.data.result as Grammar };
  const grammar = await analyze(sentence);
  const { error } = await db().from("grammar_analyses").upsert({ sentence, result: grammar, model: GRAMMAR_MODEL });
  if (error) throw error;
  // The sentence may already be saved (or saved while the analysis ran): attach it there too.
  const attached = await db()
    .from("saved_sentences")
    .update({ grammar })
    .eq("text", sentence)
    .is("grammar", null)
    .select("id");
  if (attached.error) throw attached.error;
  if (attached.data.length) revalidatePath("/words");
  return { grammar };
}

// Manual "fetch now" button on the home page (the daily cron does the same thing).
export async function fetchNow() {
  const result = await ingestPopular();
  revalidatePath("/");
  return { saved: result.saved.length, skipped: result.skipped.filter((s) => s.reason !== "already saved").length };
}

// Manual "새로 불러오기" on the 암기장 page: re-import every studylang profile.
export async function refreshStudyWords() {
  const result = await importStudyWords();
  revalidatePath("/memorize");
  return result;
}
