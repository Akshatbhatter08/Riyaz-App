import { Nav } from "@/components/nav"

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <Nav />
      {/* pb-24 on mobile for bottom tab bar clearance, pb-8 on desktop */}
      <main className="mx-auto min-h-[calc(100svh-4rem)] max-w-2xl px-4 pb-24 pt-4 md:pb-8 md:pt-6">
        {children}
      </main>
    </>
  )
}
