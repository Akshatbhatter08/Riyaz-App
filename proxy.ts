import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Allow login page and auth API routes through
  if (pathname === "/login" || pathname.startsWith("/api/auth")) {
    // Redirect authenticated users away from login page
    if (pathname === "/login") {
      const authCookie = request.cookies.get("riyaz_auth")
      if (authCookie?.value) {
        return NextResponse.redirect(new URL("/", request.url))
      }
    }
    return NextResponse.next()
  }

  // All other routes require the auth cookie
  const authCookie = request.cookies.get("riyaz_auth")
  if (!authCookie?.value) {
    return NextResponse.redirect(new URL("/login", request.url))
  }

  return NextResponse.next()
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico).*)"],
}
