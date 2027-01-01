import * as React from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Spinner } from "@/components/ui/spinner"
import { useHouseholdClock } from "@/features/plan/queries"
import { RecipePicker } from "@/features/recipes/recipe-picker"
import type { RecipeSummary } from "@/features/recipes/queries"

import { useAddRecipeToList } from "./use-add-recipe"

/**
 * One recipe onto the list from the List, without planning a day for it:
 * picked, then its servings, since a holiday often means making more.
 * A drawer on phones, as the app's dialogs are.
 */
export function AddRecipeDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const clock = useHouseholdClock()
  const listing = useAddRecipeToList()
  const [picked, setPicked] = React.useState<RecipeSummary | null>(null)
  // Empty means the recipe's own, as when changing a planned meal.
  const [amount, setAmount] = React.useState("")

  function reset() {
    setPicked(null)
    setAmount("")
  }

  function changeOpen(next: boolean) {
    if (!next) reset()
    onOpenChange(next)
  }

  /**
   * Onto the list. On the week's last day the buttons say whether it's for
   * tonight, so it doesn't ask again in a second drawer over this one.
   */
  async function add(tonight?: boolean) {
    if (!picked) return
    const wanted = amount.trim() ? Number(amount) : null
    // A recipe that doesn't say its servings goes by how many times.
    const countsServings = picked.servings != null
    const added = await listing.add({
      recipe: picked,
      servings: countsServings && wanted !== picked.servings ? wanted : null,
      batches: countsServings ? null : wanted,
      tonight: listing.lastDay ? tonight : undefined,
    })
    if (added) changeOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t("list.recipe.title")}</DialogTitle>
          <DialogDescription>{t("list.recipe.description")}</DialogDescription>
        </DialogHeader>
        {picked ? (
          <form
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault()
              // On the week's last day, it waits for tonight or later.
              if (!listing.lastDay) void add()
            }}
          >
            <FieldGroup>
              <Field>
                <FieldLabel>{t("list.recipe.picked")}</FieldLabel>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {picked.name}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={reset}
                  >
                    {t("list.recipe.change")}
                  </Button>
                </div>
              </Field>
              <Field>
                <FieldLabel htmlFor="list-recipe-servings">
                  {t(
                    picked.servings == null ? "plan.batches" : "plan.servings"
                  )}
                </FieldLabel>
                <Input
                  id="list-recipe-servings"
                  type="number"
                  inputMode="decimal"
                  min={0.25}
                  step="any"
                  placeholder={String(picked.servings ?? 1)}
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
                <FieldDescription>
                  {picked.servings == null
                    ? t("plan.batchesHint")
                    : t("plan.servingsHint", { count: picked.servings })}
                </FieldDescription>
              </Field>
            </FieldGroup>
            {listing.lastDay ? (
              <Field>
                <FieldLabel>{t("list.recipe.tonight.question")}</FieldLabel>
                <FieldDescription>
                  {t("list.recipe.tonight.description")}
                </FieldDescription>
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={listing.busy}
                    onClick={() => void add(false)}
                  >
                    {t("list.recipe.tonight.no")}
                  </Button>
                  <Button
                    type="button"
                    disabled={listing.busy}
                    onClick={() => void add(true)}
                  >
                    {listing.busy && <Spinner data-icon="inline-start" />}
                    {t("list.recipe.tonight.yes")}
                  </Button>
                </DialogFooter>
              </Field>
            ) : (
              <DialogFooter>
                <Button type="submit" disabled={listing.busy}>
                  {listing.busy && <Spinner data-icon="inline-start" />}
                  {t("recipes.addToList")}
                </Button>
              </DialogFooter>
            )}
          </form>
        ) : (
          <RecipePicker
            planDate={clock.today}
            label={t("list.recipe.search")}
            onPick={setPicked}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
