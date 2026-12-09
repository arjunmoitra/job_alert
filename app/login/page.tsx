"use client";

import { useActionState } from "react";
import { login } from "../actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="grid min-h-dvh place-items-center px-6">
      <form action={action} className="w-full max-w-sm">
        <h1 className="text-[28px] font-semibold tracking-tight">Direct</h1>
        <p className="mt-1 text-muted">Jobs from the source. Enter your password to continue.</p>
        <label htmlFor="password" className="mt-8 block text-sm font-medium">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoFocus
          required
          autoComplete="current-password"
          className="mt-2 w-full rounded-lg border border-rule bg-paper px-3.5 py-2.5 outline-none focus:border-go"
        />
        {state?.error && <p className="mt-2 text-sm text-stop">{state.error}</p>}
        <button
          disabled={pending}
          className="mt-4 w-full rounded-lg bg-ink px-4 py-2.5 font-medium text-white transition-opacity disabled:opacity-60"
        >
          {pending ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
