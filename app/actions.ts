"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { expectedSession, isAuthed, sessionFor, SESSION_COOKIE } from "@/lib/auth";
import { runAll } from "@/lib/run";
import { updateState } from "@/lib/store";
import type { JobStatus } from "@/lib/types";

async function requireAuth() {
  const jar = await cookies();
  if (!(await isAuthed(jar.get(SESSION_COOKIE)?.value))) throw new Error("Not signed in");
}

export async function login(_: { error?: string } | undefined, formData: FormData) {
  const expected = await expectedSession();
  const attempt = await sessionFor(String(formData.get("password") ?? ""));
  if (expected !== null && attempt !== expected) return { error: "That password isn't right." };
  const jar = await cookies();
  jar.set(SESSION_COOKIE, expected ?? "", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 90,
  });
  redirect("/");
}

export async function logout() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

const STATUSES: JobStatus[] = ["new", "saved", "applied", "hidden"];

export async function setStatus(id: string, status: JobStatus) {
  await requireAuth();
  if (!STATUSES.includes(status)) throw new Error("Bad status");
  await updateState((s) => {
    if (s.jobs[id]) s.jobs[id].status = status;
  });
}

export async function checkNow() {
  await requireAuth();
  const result = await runAll();
  revalidatePath("/");
  return result;
}
