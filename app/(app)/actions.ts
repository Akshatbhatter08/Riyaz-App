"use server"

import { createAdminClient } from "@/lib/supabase/admin"
import { revalidatePath } from "next/cache"

const TIMEZONE = "Asia/Kolkata"

/** Returns today's date as YYYY-MM-DD in IST */
function getTodayIST(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: TIMEZONE })
}

/** Mark all past pending days as missed (idempotent — safe to call from cron + page load) */
export async function markMissedDays() {
  const supabase = createAdminClient()
  const today = getTodayIST()

  const { data, error } = await supabase
    .from("days")
    .update({ status: "missed" })
    .lt("date", today)
    .eq("status", "pending")
    .select("id")

  if (error) {
    console.error("markMissedDays error:", error.message)
    return { updated: 0 }
  }

  return { updated: data?.length ?? 0 }
}

/** Fetch today's day record, its parent week, and a signed playback URL */
export async function getTodayData() {
  const supabase = createAdminClient()
  const today = getTodayIST()

  // Freshness guarantee: flip any overdue pending days before reading state
  await markMissedDays()

  const { data: dayData } = await supabase
    .from("days")
    .select("*, weeks(*)")
    .eq("date", today)
    .single()

  if (!dayData) {
    return { exists: false as const, today }
  }

  // Generate a short-lived signed URL for audio playback
  let signedUrl: string | null = null
  if (dayData.recording_url) {
    const { data: urlData } = await supabase.storage
      .from("recordings")
      .createSignedUrl(dayData.recording_url, 3600) // 1-hour expiry
    signedUrl = urlData?.signedUrl ?? null
  }

  return {
    exists: true as const,
    today,
    day: {
      id: dayData.id as string,
      date: dayData.date as string,
      status: dayData.status as "pending" | "complete" | "missed",
      recording_url: dayData.recording_url as string | null,
      recording_duration_seconds:
        dayData.recording_duration_seconds as number | null,
      xp_earned: dayData.xp_earned as number,
    },
    week: {
      id: dayData.weeks.id as string,
      pool_amount: Number(dayData.weeks.pool_amount),
      daily_fraction: Number(dayData.daily_fraction),
    },
    signedUrl,
  }
}

/** Generate a one-time signed upload URL for direct client → Supabase Storage upload */
export async function createUploadUrl(fileExt: string) {
  const supabase = createAdminClient()
  const today = getTodayIST()

  const storagePath = `${today}/${crypto.randomUUID()}.${fileExt}`

  const { data, error } = await supabase.storage
    .from("recordings")
    .createSignedUploadUrl(storagePath)

  if (error || !data) {
    return { error: `Failed to create upload URL: ${error?.message}` }
  }

  return { path: storagePath, token: data.token }
}

/** Finalize recording after direct upload: create DB rows and mark day complete */
export async function finalizeRecording(storagePath: string, duration: number) {
  const supabase = createAdminClient()
  const today = getTodayIST()

  if (duration < 60)
    return { error: "Recording must be at least 1 minute long" }

  // Fetch today's day row
  const { data: dayData, error: dayError } = await supabase
    .from("days")
    .select("id, status")
    .eq("date", today)
    .single()

  if (dayError || !dayData) {
    return {
      error:
        "No practice day found for today. Insert a week + days via the Supabase dashboard first.",
    }
  }

  if (dayData.status === "complete") {
    return { error: "Already uploaded for today!" }
  }

  // Create recordings row
  const { error: recError } = await supabase.from("recordings").insert({
    day_id: dayData.id,
    file_url: storagePath,
    duration_seconds: duration,
  })

  if (recError)
    return { error: `Failed to save recording: ${recError.message}` }

  // Mark day as complete
  const { error: updateError } = await supabase
    .from("days")
    .update({
      status: "complete",
      recording_url: storagePath,
      recording_duration_seconds: duration,
    })
    .eq("id", dayData.id)

  if (updateError)
    return { error: `Failed to update day: ${updateError.message}` }

  revalidatePath("/")
  return { success: true }
}

/** Generate a short-lived signed URL for a private storage path */
export async function getSignedUrl(storagePath: string) {
  const supabase = createAdminClient()
  const { data } = await supabase.storage
    .from("recordings")
    .createSignedUrl(storagePath, 3600)
  return data?.signedUrl ?? null
}

/* ═══════════════════════════════════════════════════════
   Phase 2 — Weekly pool, summary, and setup actions
   ═══════════════════════════════════════════════════════ */

/** Data shape returned by getWeekPageData */
export type WeekPageData =
  | { state: "none"; lastWeekAmount: number | null }
  | {
      state: "active" | "ended"
      week: {
        id: string
        start_date: string
        end_date: string
        pool_amount: number
      }
      days: Array<{
        id: string
        date: string
        status: "pending" | "complete" | "missed"
        daily_fraction: number
        recording_duration_seconds: number | null
      }>
      totals: { returned: number; forfeited: number; pending: number }
      lastWeekAmount: number | null
    }

/** Fetch everything the /week page needs: active-or-recent week + days + totals */
export async function getWeekPageData(): Promise<WeekPageData> {
  const supabase = createAdminClient()
  const today = getTodayIST()

  // Ensure freshness first
  await markMissedDays()

  // Find the most recent week that started on or before today
  const { data: weekData } = await supabase
    .from("weeks")
    .select("*")
    .lte("start_date", today)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!weekData) {
    return { state: "none", lastWeekAmount: null }
  }

  // Determine if the week is still active (today within its 7-day range)
  const startDate = new Date(weekData.start_date + "T00:00:00+05:30")
  const endDate = new Date(startDate)
  endDate.setDate(endDate.getDate() + 6)
  const todayDate = new Date(today + "T00:00:00+05:30")
  const isActive = todayDate <= endDate
  const endDateStr = endDate.toLocaleDateString("en-CA", {
    timeZone: TIMEZONE,
  })

  // Fetch this week's days
  const { data: daysData } = await supabase
    .from("days")
    .select("*")
    .eq("week_id", weekData.id)
    .order("date", { ascending: true })

  const days = (daysData ?? []).map((d) => ({
    id: d.id as string,
    date: d.date as string,
    status: d.status as "pending" | "complete" | "missed",
    daily_fraction: Number(d.daily_fraction),
    recording_duration_seconds:
      d.recording_duration_seconds as number | null,
  }))

  // Compute totals from per-day fractions (guarantees exact invariant)
  const sum = (statuses: string[]) =>
    Math.round(
      days
        .filter((d) => statuses.includes(d.status))
        .reduce((s, d) => s + d.daily_fraction, 0) * 100
    ) / 100

  const totals = {
    returned: sum(["complete"]),
    forfeited: sum(["missed"]),
    pending: sum(["pending"]),
  }

  return {
    state: isActive ? "active" : "ended",
    week: {
      id: weekData.id as string,
      start_date: weekData.start_date as string,
      end_date: endDateStr,
      pool_amount: Number(weekData.pool_amount),
    },
    days,
    totals,
    lastWeekAmount: Number(weekData.pool_amount),
  }
}

/** Create a new 7-day week with remainder-absorbing daily fractions */
export async function createWeek(poolAmount: number) {
  const supabase = createAdminClient()
  const today = getTodayIST()

  // Validate
  if (!poolAmount || poolAmount <= 0) {
    return { error: "Pool amount must be greater than ₹0" }
  }

  // Ensure no overlapping active week
  const { data: existing } = await supabase
    .from("weeks")
    .select("id, start_date")
    .lte("start_date", today)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (existing) {
    const existingStart = new Date(existing.start_date + "T00:00:00+05:30")
    const existingEnd = new Date(existingStart)
    existingEnd.setDate(existingEnd.getDate() + 6)
    if (new Date(today + "T00:00:00+05:30") <= existingEnd) {
      return { error: "A week is already active — finish it first" }
    }
  }

  // Insert week
  const { data: weekRow, error: weekError } = await supabase
    .from("weeks")
    .insert({ start_date: today, pool_amount: poolAmount })
    .select("id")
    .single()

  if (weekError || !weekRow) {
    return { error: `Failed to create week: ${weekError?.message}` }
  }

  // Compute per-day fractions: first 6 days get the rounded value,
  // the 7th absorbs the remainder so the sum is exactly pool_amount.
  //
  // Example for ₹100:
  //   normalFraction = round(100/7, 2) = 14.29
  //   lastFraction   = 100 - 6×14.29   = 14.26
  //   Sum: 6×14.29 + 14.26 = 85.74 + 14.26 = 100.00 ✓
  const normalFraction = Math.round((poolAmount / 7) * 100) / 100
  const lastFraction =
    Math.round((poolAmount - 6 * normalFraction) * 100) / 100

  // Generate 7 consecutive dates correctly by working in strict UTC space
  // to avoid any server-local timezone or daylight saving shifts.
  const [year, month, date] = today.split("-").map(Number)
  const startUTC = new Date(Date.UTC(year, month - 1, date))

  const dayRows = []
  for (let i = 0; i < 7; i++) {
    const d = new Date(startUTC)
    d.setUTCDate(d.getUTCDate() + i)
    dayRows.push({
      week_id: weekRow.id,
      date: d.toISOString().split("T")[0], // Exact YYYY-MM-DD
      daily_fraction: i < 6 ? normalFraction : lastFraction,
    })
  }

  const { error: daysError } = await supabase.from("days").insert(dayRows)
  if (daysError) {
    // Best-effort rollback of the orphaned week row
    await supabase.from("weeks").delete().eq("id", weekRow.id)
    return { error: `Failed to create days: ${daysError.message}` }
  }

  revalidatePath("/week")
  revalidatePath("/")
  return { success: true, weekId: weekRow.id as string }
}
