export const SESSION_COOKIE = "djf_session";

/** The site is just for you: one password (APP_PASSWORD). The cookie holds a hash of it, never the password. */
export async function sessionFor(password: string): Promise<string> {
  const data = new TextEncoder().encode(`direct-job-feed:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function expectedSession(): Promise<string | null> {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return null; // no password set → the site is open (local development)
  return sessionFor(pw);
}

export async function isAuthed(cookieValue: string | undefined): Promise<boolean> {
  const expected = await expectedSession();
  if (expected === null) return true;
  return cookieValue === expected;
}
