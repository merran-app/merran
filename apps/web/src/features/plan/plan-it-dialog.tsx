import { addDays } from "@merran/shared"
import * as React from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"

import { formatDay, formatWeek } from "./format"
import { PlanWeekPicker, type Destination } from "./plan-week-picker"
import { useHouseholdClock } from "./queries"
import { usePlanActions } from "./use-plan-actions"

/**
 * Putting the recipe on the plan from its page, as it's shown there: its
 * servings and the side it's shown with.
 */
export function PlanItDialog({
  recipe,
  servings,
  withRecipe,
  open,
  onOpenChange,
}: {
  recipe: { id: string; name: string }
  /** The servings shown, when they aren't the recipe's own. */
  servings: number | null
  withRecipe: { id: string } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t, i18n } = useTranslation()
  const clock = useHouseholdClock()
  const actions = usePlanActions()
  const [destination, setDestination] = React.useState<Destination | null>(null)
  const [busy, setBusy] = React.useState(false)
  const [weekCount, setWeekCount] = React.useState(2)
  const weeks = Array.from({ length: weekCount }, (_, index) =>
    addDays(clock.thisWeek, index * 7)
  )
  const destinationLabel = destination
    ? destination.anyDay
      ? t("plan.anyDayOf", {
          week: formatWeek(destination.date, i18n.language),
        })
      : formatDay(destination.date, i18n.language)
    : null

  const observeEnd = React.useCallback(
    (end: HTMLDivElement | null) => {
      if (!end) return

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) {
            setWeekCount((count) => (count === weekCount ? count + 1 : count))
          }
        },
        { root: end.parentElement, rootMargin: "0px 0px 160px" }
      )
      observer.observe(end)
      return () => observer.disconnect()
    },
    [weekCount]
  )

  async function plan() {
    if (!destination) return
    setBusy(true)
    const added = await actions.add({
      date: destination.date,
      anyDay: destination.anyDay,
      meal: destination.meal,
      recipe: recipe.id,
      withRecipe: withRecipe?.id ?? null,
      servings,
    })
    setBusy(false)
    if (!added) return
    toast.success(t("plan.planned", { name: recipe.name }))
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(92dvh-1rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 overflow-hidden sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {t("plan.planItTitle", { name: recipe.name })}
          </DialogTitle>
        </DialogHeader>
        <div
          role="region"
          aria-label={t("plan.title")}
          tabIndex={0}
          className="grid min-h-0 content-start gap-4 overflow-y-auto overscroll-contain p-1"
        >
          {weeks.map((week) => (
            <PlanWeekPicker
              key={week}
              week={week}
              today={clock.today}
              selected={destination}
              onSelect={setDestination}
            />
          ))}
          <div ref={observeEnd} aria-hidden="true" className="h-px" />
        </div>
        <DialogFooter className="flex-col sm:items-center sm:justify-between">
          <span className="text-sm text-muted-foreground" aria-live="polite">
            {destination &&
              `${destinationLabel} · ${t(`plan.meals.${destination.meal}`)}`}
          </span>
          <Button disabled={busy || !destination} onClick={() => void plan()}>
            {busy && <Spinner data-icon="inline-start" />}
            {t("plan.planIt")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
