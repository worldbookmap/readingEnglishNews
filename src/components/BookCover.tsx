// A book's cover, or a plain stand-in with its title when none was found.
export function BookCover({ src, title, className = "" }: { src: string | null; title: string; className?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" loading="lazy" className={`shrink-0 rounded-xs bg-line object-cover ${className}`} />;
  }
  return (
    <div
      aria-hidden
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xs bg-strong p-1.5 text-center ${className}`}
    >
      <span className="line-clamp-4 headline text-xs leading-tight">{title}</span>
    </div>
  );
}
