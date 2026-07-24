import { getWeekPageData } from "../actions"
import { WeekSummary } from "@/components/week-summary"
import { WeekSetupForm } from "@/components/week-setup-form"

export const dynamic = "force-dynamic"

export default async function WeekPage() {
  const data = await getWeekPageData()

  // State C — no week has ever been created
  if (data.state === "none") {
    return (
      <div className="space-y-6">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            This Week
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">
            Start your first week
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Set an accountability stake and begin your 7-day practice cycle.
            Each day you record, that day&apos;s share is returned. Miss a day,
            and it&apos;s gone.
          </p>
        </div>
        <WeekSetupForm defaultAmount={data.lastWeekAmount} />
      </div>
    )
  }

  const isComplete = data.state === "ended"

  return (
    <div className="space-y-6">
      {/* State A (active) or B (ended) — show summary */}
      <WeekSummary
        week={data.week}
        days={data.days}
        totals={data.totals}
        isComplete={isComplete}
      />

      {/* State B — week ended, prompt to start next cycle */}
      {isComplete && (
        <>
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-border" />
            <span className="text-xs font-medium text-muted-foreground">
              Next cycle
            </span>
            <div className="h-px flex-1 bg-border" />
          </div>
          <WeekSetupForm defaultAmount={data.lastWeekAmount} />
        </>
      )}
    </div>
  )
}
