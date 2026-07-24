import { getTodayData } from "./actions"
import { AudioUpload } from "@/components/audio-upload"
import { Music2, Play } from "lucide-react"
import Link from "next/link"

export const dynamic = "force-dynamic"

export default async function TodayPage() {
  const data = await getTodayData()

  // Format today's date nicely in IST
  const dateObj = new Date(data.today + "T00:00:00+05:30")
  const formattedDate = dateObj.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-sm font-medium text-muted-foreground">Today</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">
          {formattedDate}
        </h1>
      </div>

      {/* Status + Pool Info */}
      {data.exists ? (
        <div className="rounded-2xl border border-border/50 bg-card p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <StatusDot status={data.day.status} />
              <div>
                <StatusBadge status={data.day.status} />
                {data.day.status === "complete" &&
                  data.day.recording_duration_seconds && (
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {Math.floor(data.day.recording_duration_seconds / 60)}m{" "}
                      {data.day.recording_duration_seconds % 60}s recorded
                    </p>
                  )}
              </div>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold tabular-nums">
                ₹
                {data.week.daily_fraction.toLocaleString("en-IN", {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
                })}
              </p>
              <p className="text-xs text-muted-foreground">
                {data.day.status === "complete"
                  ? "saved today"
                  : data.day.status === "missed"
                    ? "forfeited"
                    : "at stake"}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-6 text-center">
          <Music2 className="mx-auto h-8 w-8 text-muted-foreground/50" />
          <p className="mt-3 text-sm text-muted-foreground">
            No active week found for today.
          </p>
          <Link
            href="/week"
            className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition-all hover:opacity-90 active:scale-[0.98]"
          >
            <Play className="h-4 w-4" fill="currentColor" />
            Start a new week
          </Link>
        </div>
      )}

      {/* Audio Upload / Playback */}
      {data.exists && (
        <AudioUpload
          status={data.day.status}
          signedUrl={data.signedUrl ?? null}
        />
      )}
    </div>
  )
}

/* ── Inline helper components ── */

function StatusDot({ status }: { status: string }) {
  const base = "flex h-10 w-10 items-center justify-center rounded-xl"
  switch (status) {
    case "complete":
      return (
        <div className={`${base} bg-emerald-500/10`}>
          <div className="h-3 w-3 rounded-full bg-emerald-500" />
        </div>
      )
    case "missed":
      return (
        <div className={`${base} bg-red-500/10`}>
          <div className="h-3 w-3 rounded-full bg-red-500" />
        </div>
      )
    default:
      return (
        <div className={`${base} bg-amber-500/10`}>
          <div className="h-3 w-3 animate-pulse rounded-full bg-amber-500" />
        </div>
      )
  }
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    complete: "border-emerald-500/30 text-emerald-500",
    missed: "border-red-500/30 text-red-500",
    pending: "border-amber-500/30 text-amber-500",
  }
  const labels: Record<string, string> = {
    complete: "Complete",
    missed: "Missed",
    pending: "Pending",
  }
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status] ?? styles.pending}`}
    >
      {labels[status] ?? "Pending"}
    </span>
  )
}
