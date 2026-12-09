import { NextResponse, type NextRequest } from "next/server";
import { isAuthed, SESSION_COOKIE } from "./lib/auth";

/** Everything except the login page and the cron endpoint (which checks its own secret) needs the password. */
export async function proxy(request: NextRequest) {
  if (await isAuthed(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!login|api/cron|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
