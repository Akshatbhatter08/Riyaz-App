"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { createWeek } from "@/app/(app)/actions"
import { Loader2, Play } from "lucide-react"

interface WeekSetupFormProps {
  defaultAmount: number | null
}

export function WeekSetupForm({ defaultAmount }: WeekSetupFormProps) {
  const router = useRouter()
  const [amount, setAmount] = useState(defaultAmount?.toString() ?? "")
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const parsed = parseFloat(amount)
    if (isNaN(parsed) || parsed <= 0) {
      toast.error("Enter a valid amount greater than ₹0")
      return
    }

    setLoading(true)
    try {
      const result = await createWeek(parsed)
      if ("error" in result && result.error) {
        toast.error(result.error)
        setLoading(false)
      } else {
        toast.success("New week started! 🎯")
        router.refresh()
      }
    } catch {
      toast.error("Something went wrong. Please try again.")
      setLoading(false)
    }
  }

  return (
    <div className="rounded-2xl border border-border/50 bg-card p-6">
      <h2 className="text-lg font-semibold">Start this week</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Set your accountability stake for the next 7 days. Each day you
        practice, that day&apos;s share is returned. Miss a day, and it&apos;s
        forfeited.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label htmlFor="pool-amount-input" className="text-sm font-medium">
            Pool amount
          </label>
          <div className="relative mt-1.5">
            <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-lg text-muted-foreground">
              ₹
            </span>
            <input
              id="pool-amount-input"
              type="number"
              inputMode="decimal"
              step="any"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 700"
              className="h-12 w-full rounded-xl border border-input bg-background pl-9 pr-4 text-lg tabular-nums outline-none transition-colors focus:border-ring focus:ring-2 focus:ring-ring/30"
              required
              autoFocus
            />
          </div>
          {defaultAmount != null && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Last week: ₹
              {defaultAmount.toLocaleString("en-IN", {
                minimumFractionDigits: 0,
                maximumFractionDigits: 2,
              })}
            </p>
          )}
        </div>

        <button
          id="start-week-button"
          type="submit"
          disabled={loading}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground transition-all hover:opacity-90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating…
            </>
          ) : (
            <>
              <Play className="h-4 w-4" fill="currentColor" />
              Start 7-day cycle
            </>
          )}
        </button>
      </form>
    </div>
  )
}
