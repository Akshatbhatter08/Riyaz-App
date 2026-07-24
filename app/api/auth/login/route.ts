import { createHash } from "crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

export async function POST(request: Request) {
  const { password } = await request.json()

  if (!process.env.APP_PASSWORD) {
    return NextResponse.json(
      { error: "APP_PASSWORD not configured on server" },
      { status: 500 }
    )
  }

  if (password !== process.env.APP_PASSWORD) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 })
  }

  // Store a SHA-256 hash as the cookie value (not the raw password)
  const token = createHash("sha256")
    .update(process.env.APP_PASSWORD)
    .digest("hex")

  const cookieStore = await cookies()
  cookieStore.set("riyaz_auth", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  })

  return NextResponse.json({ success: true })
}
