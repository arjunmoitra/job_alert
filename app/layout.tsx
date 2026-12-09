import type { Metadata, Viewport } from "next";
// Self-hosted from npm, with the width axis the condensed numerals use.
import "@fontsource-variable/bricolage-grotesque/standard.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Direct: jobs from the source",
  description: "New postings pulled every morning straight from company career sites.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f5f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0d131a" },
  ],
};

// Runs before first paint so the page never flashes the wrong theme. A saved choice wins;
// otherwise it follows the system setting, including when that changes.
const themeScript = `(function(){try{var m=matchMedia("(prefers-color-scheme: dark)");var s=function(){var t=localStorage.getItem("theme");document.documentElement.dataset.theme=t==="dark"||(t!=="light"&&m.matches)?"dark":"light"};s();m.addEventListener("change",s)}catch(e){}})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
