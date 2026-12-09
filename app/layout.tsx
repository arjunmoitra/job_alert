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
  themeColor: "#f3f5f8",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
