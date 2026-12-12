import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { useIsMobile } from "@/hooks/use-mobile"
import type { Schemas } from "@/lib/api/client"
import { cn } from "@/lib/utils"

export type PlanView = Schemas["PlanView"]

export const PLAN_VIEW_LABELS = {
  week: "plan.agenda.weekView",
  agenda: "plan.agenda.view",
} as const

export function isPlanView(value: unknown): value is PlanView {
  return value === "week" || value === "agenda"
}

export function PlanViewSwitch({
  view,
  week,
  className,
}: {
  view: PlanView
  week?: string
  className?: string
}) {
  const { t } = useTranslation()
  const mobile = useIsMobile()
  const next = view === "week" ? "agenda" : "week"
  return (
    <Button
      variant="outline"
      className={cn(
        "min-w-0 shrink justify-center max-[359px]:text-xs max-md:min-h-11 max-md:px-1.5 md:min-w-32 md:shrink-0",
        className
      )}
      render={
        <Link
          to="/plan"
          search={{ week, view: next }}
          resetScroll={mobile && next === "week"}
        />
      }
    >
      <span className="truncate">{t(PLAN_VIEW_LABELS[next])}</span>
    </Button>
  )
}
