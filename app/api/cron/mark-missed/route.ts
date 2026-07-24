import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"

const TIMEZONE = "Asia/Kolkata"

/**
 * Vercel Cron handler — runs daily at midnight IST.
 * Flips all past-due pending days to "missed".
 *
 * Secured via CRON_SECRET: Vercel sends `Authorization: Bearer <secret>`
 * automatically when the cron fires. Rejects all other callers.
 *
 * For local testing: curl -H "Authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/mark-missed
 */
export async function GET(request: Request) {
  const authHeader = request.headers.get("authorization")
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const supabase = createAdminClient()
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: TIMEZONE,
  })

  const { data, error } = await supabase
    .from("days")
    .update({ status: "missed" })
    .lt("date", today)
    .eq("status", "pending")
    .select("id")

  if (error) {
    console.error("[cron/mark-missed] Error:", error.message)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const count = data?.length ?? 0
  console.log(
    `[cron/mark-missed] Marked ${count} day(s) as missed (today=${today})`
  )

  return NextResponse.json({ ok: true, updated: count, today })
}
