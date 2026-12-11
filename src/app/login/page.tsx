import { login } from "@/app/actions";

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { error, next } = await searchParams;
  return (
    <div className="mx-auto mt-24 max-w-sm">
      <h1 className="mb-6 text-center headline text-display-lg">
        Reading<span className="text-accent">.</span>
      </h1>
      <form action={login} className="card space-y-3 p-8">
        <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
        <input
          type="password"
          name="password"
          autoFocus
          required
          placeholder="비밀번호"
          className="field w-full"
        />
        {error && <p className="text-sm text-error">비밀번호가 맞지 않아요.</p>}
        <button type="submit" className="btn btn-primary w-full">
          들어가기
        </button>
      </form>
    </div>
  );
}
