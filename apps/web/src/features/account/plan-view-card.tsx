import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { meQuery } from "@/features/auth/queries"
import { useMe } from "@/features/auth/use-me"
import {
  isPlanView,
  PLAN_VIEW_LABELS,
  type PlanView,
} from "@/features/plan/plan-view"
import { api, unwrap } from "@/lib/api/client"

export function PlanViewCard() {
  const { t } = useTranslation()
  const me = useMe()
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: (planView: PlanView) =>
      unwrap(api.PATCH("/api/auth/me/plan-view", { body: { planView } })),
    onSuccess: (updated) => client.setQueryData(meQuery.queryKey, updated),
    onError: (error) => toast.error(error.message),
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("plan.agenda.defaultTitle")}</CardTitle>
        <CardDescription>{t("plan.agenda.defaultDescription")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ToggleGroup
          aria-label={t("plan.agenda.defaultTitle")}
          variant="outline"
          value={[me.planView ?? "week"]}
          onValueChange={([next]) => {
            if (isPlanView(next) && next !== me.planView && !save.isPending) {
              save.mutate(next)
            }
          }}
        >
          {(["week", "agenda"] as const).map((view) => (
            <ToggleGroupItem key={view} value={view} disabled={save.isPending}>
              {t(PLAN_VIEW_LABELS[view])}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </CardContent>
    </Card>
  )
}
