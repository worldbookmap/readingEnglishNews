"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CloseIcon, MenuIcon } from "./icons";
import { LINKS } from "./links";
import { ThemePicker } from "./ThemePicker";

export function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // The phone menu covers the page, so the page behind it doesn't scroll.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    // Widening past the breakpoint hides the menu, so it has to let go of the page too.
    const wide = window.matchMedia("(min-width: 768px)");
    const onWide = () => wide.matches && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  if (pathname === "/login") return null;
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper">
      <div className="relative mx-auto flex h-16 max-w-[1200px] items-center gap-2 px-4 sm:px-6">
        <Link href="/" onClick={() => setOpen(false)} className="headline mr-auto text-display-sm md:mr-6">
          Reading<span className="text-accent">.</span>
        </Link>
        <nav className="mr-auto hidden gap-1 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={isActive(l.href) ? "page" : undefined} className="tab">
              {l.label}
            </Link>
          ))}
        </nav>
        <ThemePicker />
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
          className="btn-icon md:hidden"
        >
          {open ? <CloseIcon /> : <MenuIcon />}
        </button>
      </div>
      {open && (
        <nav className="absolute inset-x-0 top-full h-[calc(100dvh-4rem)] overflow-y-auto bg-paper px-4 py-6 md:hidden">
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              aria-current={isActive(l.href) ? "page" : undefined}
              className="headline block rounded-md px-3 py-3 text-display-sm aria-[current]:bg-card"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
