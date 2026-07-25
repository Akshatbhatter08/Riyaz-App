interface DayData {
  id: string
  date: string
  status: "pending" | "complete" | "missed"
  daily_fraction: number
  recording_duration_seconds: number | null
}

interface WeekSummaryProps {
  week: {
    id: string
    start_date: string
    end_date: string
    pool_amount: number
  }
  days: DayData[]
  totals: {
    returned: number
    forfeited: number
    pending: number
  }
  isComplete: boolean
}

function formatINR(n: number) {
  return n.toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
}

export function WeekSummary({
  week,
  days,
  totals,
  isComplete,
}: WeekSummaryProps) {
  const startDate = new Date(week.start_date + "T00:00:00+05:30")
  const endDate = new Date(week.end_date + "T00:00:00+05:30")

  const fmtShort = (d: Date) =>
    d.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      timeZone: "Asia/Kolkata",
    })

  const dateRange = `${fmtShort(startDate)} – ${fmtShort(endDate)}`

  return (
    <div className="space-y-5">
      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight">This Week</h1>
            {isComplete && (
              <span className="rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                Complete
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-muted-foreground">{dateRange}</p>
        </div>
        <div className="shrink-0 rounded-xl bg-primary/10 px-3 py-1.5">
          <p className="text-sm font-semibold tabular-nums text-primary">
            ₹{formatINR(week.pool_amount)} pool
          </p>
        </div>
      </div>

      {/* ── 7-day grid ── */}
      <div className="rounded-2xl border border-border/50 bg-card p-3">
        <div className="grid grid-cols-7 gap-1">
          {days.map((day) => {
            const d = new Date(day.date + "T00:00:00+05:30")
            const dayLabel = d.toLocaleDateString("en-IN", {
              weekday: "short",
              timeZone: "Asia/Kolkata",
            })
            // Extract the day directly from YYYY-MM-DD to avoid timezone bugs
            const dayNum = parseInt(day.date.split("-")[2], 10)

            const bgColor =
              day.status === "complete"
                ? "bg-emerald-500/10"
                : day.status === "missed"
                  ? "bg-red-500/10"
                  : "bg-amber-500/5"

            return (
              <div
                key={day.id}
                className={`flex flex-col items-center gap-0.5 rounded-xl px-1 py-2 ${bgColor}`}
              >
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                  {dayLabel}
                </span>
                <span className="text-sm font-semibold leading-tight">
                  {dayNum}
                </span>
                <StatusDot status={day.status} />
                <span className="text-[10px] tabular-nums text-muted-foreground">
                  ₹{formatINR(day.daily_fraction)}
                </span>
              </div>
            )
          })}
        </div>
      </div>

      {/* ── Running totals ── */}
      <div className="grid grid-cols-3 gap-2.5">
        {/* Returned */}
        <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-center">
          <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            Returned
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            ₹{formatINR(totals.returned)}
          </p>
        </div>

        {/* Forfeited — intentionally prominent & uncomfortable */}
        <div className="rounded-xl border-2 border-red-500/30 bg-red-500/10 p-3 text-center shadow-[0_0_15px_-3px] shadow-red-500/20">
          <p className="text-[11px] font-semibold text-red-500">Forfeited</p>
          <p className="mt-1 text-xl font-black tabular-nums text-red-500">
            ₹{formatINR(totals.forfeited)}
          </p>
        </div>

        {/* Pending */}
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-center">
          <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
            Pending
          </p>
          <p className="mt-1 text-lg font-bold tabular-nums text-amber-600 dark:text-amber-400">
            ₹{formatINR(totals.pending)}
          </p>
        </div>
      </div>
    </div>
  )
}

/* ── Inline helpers ── */

function StatusDot({ status }: { status: string }) {
  const base = "h-2 w-2 rounded-full"
  switch (status) {
    case "complete":
      return <div className={`${base} bg-emerald-500`} />
    case "missed":
      return <div className={`${base} bg-red-500`} />
    default:
      return <div className={`${base} animate-pulse bg-amber-500`} />
  }
}
