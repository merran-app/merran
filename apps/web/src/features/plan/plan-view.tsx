import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import type { Schemas } from "@/lib/api/client"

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
}: {
  view: PlanView
  week?: string
}) {
  const { t } = useTranslation()
  const next = view === "week" ? "agenda" : "week"
  return (
    <Button
      variant="outline"
      className="min-w-32 justify-center"
      render={
        <Link to="/plan" search={{ week, view: next }} resetScroll={false} />
      }
    >
      {t(PLAN_VIEW_LABELS[next])}
    </Button>
  )
}
