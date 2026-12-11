import type { Metadata } from "next";
import { Cormorant_Garamond, Inter, Noto_Serif_KR, Source_Serif_4 } from "next/font/google";
import { cookies } from "next/headers";
import { Footer } from "@/components/Footer";
import { Nav } from "@/components/Nav";
import { THEME_COOKIE } from "@/lib/theme";
import "./globals.css";

const ui = Inter({ variable: "--font-ui", subsets: ["latin"] });
const reading = Source_Serif_4({ variable: "--font-reading", subsets: ["latin"] });
// Open stand-ins for the licensed headline face in DESIGN.md. The Korean one is split into
// many small files that load only for the characters on the page, so it isn't preloaded.
const headline = Cormorant_Garamond({ variable: "--font-headline", subsets: ["latin"], adjustFontFallback: false });
const headlineKo = Noto_Serif_KR({ variable: "--font-headline-ko", preload: false, adjustFontFallback: false });

export const metadata: Metadata = {
  title: "Reading English News",
  description: "어제 인기 있었던 영어 기사를 읽고 단어와 문장을 모아요.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const theme = (await cookies()).get(THEME_COOKIE)?.value;
  return (
    <html lang="ko" data-theme={theme} className={`${ui.variable} ${reading.variable} ${headline.variable} ${headlineKo.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <Nav />
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-24 pt-8 sm:px-6 md:pt-12">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
