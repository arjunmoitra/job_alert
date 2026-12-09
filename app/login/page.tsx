"use client";

import { useActionState } from "react";
import ThemeToggle from "@/components/ThemeToggle";
import { login } from "../actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="relative grid min-h-dvh place-items-center px-6">
      <ThemeToggle className="absolute top-5 right-5" />
      <form action={action} className="w-full max-w-[380px]">
        <svg viewBox="0 0 32 32" className="size-10" aria-hidden>
          <rect width="32" height="32" rx="9" className="fill-ink" />
          <path d="M10 9h5.5a7 7 0 0 1 0 14H10z" fill="none" className="stroke-paper" strokeWidth="2.8" />
          <circle cx="23" cy="10" r="2.8" fill="#f0a92e" />
        </svg>
        <h1 className="condensed mt-8 text-[52px] leading-[0.95] font-[560]">Direct</h1>
        <p className="mt-3 text-[17px] text-slate">New roles from company career sites, every morning. Enter your password to continue.</p>
        <label htmlFor="password" className="mt-9 block text-[14px] font-medium">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoFocus
          required
          autoComplete="current-password"
          className="mt-2 w-full rounded-xl bg-paper px-4 py-3 ring-1 ring-line outline-none focus:ring-2 focus:ring-ink focus-visible:outline-none"
        />
        {state?.error && <p className="mt-2 text-[14px] text-over">{state.error}</p>}
        <button
          disabled={pending}
          className="mt-4 w-full rounded-xl bg-ink px-4 py-3 font-medium text-on-ink transition-colors hover:bg-ink/90 disabled:opacity-70"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
