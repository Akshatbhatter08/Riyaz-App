import { History } from "lucide-react"

export default function LogPage() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 ring-1 ring-primary/20">
        <History className="h-8 w-8 text-primary" />
      </div>
      <div className="text-center">
        <h1 className="text-lg font-semibold">Practice Log</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Recording history coming in Phase 2
        </p>
      </div>
    </div>
  )
}
