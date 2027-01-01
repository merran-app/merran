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

import { howMuch } from "./how-much"
import {
  PLAN_PICKER_DIALOG,
  PlanDestinationLabel,
  PlanDestinationPicker,
  type Destination,
} from "./plan-week-picker"
import { useHouseholdClock, type Meal } from "./queries"
import { usePlanActions } from "./use-plan-actions"

/** Where a recipe usually goes: today's dinner, or the household's first meal. */
function usualDestination(today: string, meal: Meal): Destination {
  return { date: today, anyDay: false, meal }
}

/**
 * Putting the recipe on the plan from its page, as it's shown there: its
 * servings and the side it's shown with.
 */
export function PlanItDialog({
  recipe,
  servings,
  batches,
  withRecipe,
  open,
  onOpenChange,
}: {
  recipe: { id: string; name: string; servings: number | null }
  /** The servings shown, when they aren't the recipe's own. */
  servings: number | null
  /** How many times it's made, when the recipe doesn't say its servings. */
  batches: number | null
  withRecipe: { id: string } | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const clock = useHouseholdClock()
  const actions = usePlanActions()
  const usualMeal = clock.meals.includes("dinner") ? "dinner" : clock.meals[0]!
  const [destination, setDestination] = React.useState(() =>
    usualDestination(clock.today, usualMeal)
  )
  const [busy, setBusy] = React.useState(false)
  // How much it's planned for, said before and after: it's what the list buys.
  const howMany = howMuch(t, { servings, batches, recipe })

  // Each time it opens, start again from the usual slot, so the one picked
  // last time isn't planned again by mistake, and Plan it stays one click
  // for tonight's dinner.
  React.useEffect(() => {
    if (!open) return
    setDestination(usualDestination(clock.today, usualMeal))
  }, [open, clock.today, usualMeal])

  async function plan() {
    setBusy(true)
    const added = await actions.add({
      date: destination.date,
      anyDay: destination.anyDay,
      meal: destination.meal,
      recipe: recipe.id,
      withRecipe: withRecipe?.id ?? null,
      servings,
      batches,
    })
    setBusy(false)
    if (!added) return
    toast.success(t("plan.planned", { name: recipe.name }), {
      description: howMany,
    })
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={PLAN_PICKER_DIALOG}>
        <DialogHeader>
          <DialogTitle>
            {t("plan.planItTitle", { name: recipe.name })}
          </DialogTitle>
        </DialogHeader>
        <PlanDestinationPicker
          week={clock.thisWeek}
          today={clock.today}
          firstDay={clock.today}
          selected={destination}
          onSelect={setDestination}
        />
        <DialogFooter className="flex-col sm:items-center sm:justify-between">
          <div>
            <PlanDestinationLabel destination={destination} />
            {howMany && (
              <p className="text-sm text-muted-foreground">{howMany}</p>
            )}
          </div>
          <Button disabled={busy} onClick={() => void plan()}>
            {busy && <Spinner data-icon="inline-start" />}
            {t("plan.planIt")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
