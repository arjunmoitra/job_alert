"use client";

/**
 * Switches between light and dark and remembers the choice. Until you pick one, the page follows
 * your system setting. The icon is chosen by CSS from the current theme, so it never flickers.
 */
export default function ThemeToggle({ className = "" }: { className?: string }) {
  function flip() {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* private mode: the switch still works for this visit */
    }
  }

  return (
    <button
      type="button"
      onClick={flip}
      aria-label="Switch between light and dark mode"
      title="Switch between light and dark mode"
      className={`grid size-9 place-items-center rounded-xl text-slate transition-colors hover:bg-paper hover:text-ink ${className}`}
    >
      {/* Moon in light mode */}
      <svg viewBox="0 0 20 20" className="size-[18px] dark:hidden" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M16 12.2A6.5 6.5 0 0 1 7.8 4a6.5 6.5 0 1 0 8.2 8.2Z" />
      </svg>
      {/* Sun in dark mode */}
      <svg viewBox="0 0 20 20" className="hidden size-[18px] dark:block" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
        <circle cx="10" cy="10" r="3.3" />
        <path d="M10 2.5v1.6M10 15.9v1.6M2.5 10h1.6M15.9 10h1.6M4.7 4.7l1.1 1.1M14.2 14.2l1.1 1.1M4.7 15.3l1.1-1.1M14.2 5.8l1.1-1.1" />
      </svg>
    </button>
  );
}
