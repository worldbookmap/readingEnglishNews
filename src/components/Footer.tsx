"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LINKS } from "./links";

// The dark band that closes every page. data-mdtr-skip keeps the 번역 노트 extension out.
export function Footer() {
  if (usePathname() === "/login") return null;
  return (
    <footer data-theme="panel" data-mdtr-skip="">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 py-16 sm:px-6 md:flex-row md:items-start md:justify-between">
        <div>
          <p className="headline text-display-sm">Reading.</p>
          <p className="mt-2 text-sm text-muted">영어 기사와 책을 읽고 단어와 문장을 모아요.</p>
        </div>
        <nav aria-label="바닥글" className="grid grid-cols-2 gap-x-12 gap-y-3 text-sm text-muted sm:grid-cols-3">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
