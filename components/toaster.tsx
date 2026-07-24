"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner } from "sonner"

export function Toaster() {
  const { resolvedTheme } = useTheme()

  return (
    <Sonner
      position="top-center"
      theme={(resolvedTheme as "light" | "dark") ?? "system"}
      richColors
      toastOptions={{
        className: "!rounded-xl",
      }}
    />
  )
}
