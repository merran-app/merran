import { weekStartOf } from "@merran/shared"
import { useQueryClient } from "@tanstack/react-query"
import * as React from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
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
import { RecipePicker } from "@/features/recipes/recipe-picker"

import { MealField, WhenField } from "./fields"
import { OccupiedPrompt } from "./drag/occupied-prompt"
import { swapTargets } from "./drag/swap-targets"
import {
  PLAN_PICKER_DIALOG,
  PlanDestinationLabel,
  PlanDestinationPicker,
  type Destination,
} from "./plan-week-picker"
import {
  planQuery,
  useHouseholdClock,
  type Meal,
  type PlanEntry,
} from "./queries"
import { usePlanActions } from "./use-plan-actions"
import { parseWhen } from "./when"

/** Moving a meal, or changing its servings, side or note. */
export function ChangeMealDialog({
  entry,
  open,
  onOpenChange,
}: {
  entry: PlanEntry
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = useTranslation()
  const clock = useHouseholdClock()
  const actions = usePlanActions()
  const formId = React.useId()
  const [destination, setDestination] = React.useState<Destination>({
    date: entry.date,
    anyDay: entry.anyDay,
    meal: entry.meal,
  })
  const [servings, setServings] = React.useState(
    entry.servings == null ? "" : String(entry.servings)
  )
  const [note, setNote] = React.useState(entry.note ?? "")
  const [side, setSide] = React.useState(entry.withRecipe)
  const [pickingSide, setPickingSide] = React.useState(false)
  const [busy, setBusy] = React.useState(false)

  async function save() {
    if (busy) return
    const changes: Parameters<typeof actions.change>[1] = {}
    if (
      destination.date !== entry.date ||
      destination.anyDay !== entry.anyDay
    ) {
      changes.date = destination.date
      changes.anyDay = destination.anyDay
    }
    if (destination.meal !== entry.meal) changes.meal = destination.meal
    if (entry.recipe) {
      const wanted = servings.trim() ? Number(servings) : null
      if (wanted !== entry.servings) changes.servings = wanted
      if ((side?.id ?? null) !== (entry.withRecipe?.id ?? null)) {
        changes.withRecipe = side?.id ?? null
      }
    } else if (note.trim() && note.trim() !== entry.note) {
      changes.note = note.trim()
    }
    if (Object.keys(changes).length === 0) {
      onOpenChange(false)
      return
    }
    setBusy(true)
    const changed = await actions.change(entry, changes)
    setBusy(false)
    if (changed) onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={pickingSide ? "sm:max-w-lg" : PLAN_PICKER_DIALOG}
      >
        <DialogHeader>
          <DialogTitle>{t("plan.change")}</DialogTitle>
        </DialogHeader>
        {pickingSide ? (
          <div className="grid min-w-0 gap-3">
            <RecipePicker
              planDate={destination.date}
              label={t("plan.pickSide")}
              exclude={entry.recipe ? [entry.recipe.id] : []}
              onPick={(recipe) => {
                setSide({
                  id: recipe.id,
                  slug: recipe.slug,
                  name: recipe.name,
                  calories: null,
                })
                setPickingSide(false)
              }}
            />
            <Button
              variant="ghost"
              className="justify-self-start"
              onClick={() => setPickingSide(false)}
            >
              {t("common.cancel")}
            </Button>
          </div>
        ) : (
          <>
            <PlanDestinationPicker
              week={weekStartOf(entry.date, clock.weekStartsOn)}
              today={clock.today}
              selected={destination}
              onSelect={setDestination}
            >
              <form
                id={formId}
                onSubmit={(event) => {
                  event.preventDefault()
                  void save()
                }}
              >
                <FieldGroup>
                  {entry.recipe ? (
                    <>
                      <Field>
                        <FieldLabel htmlFor="plan-servings">
                          {t("plan.servings")}
                        </FieldLabel>
                        <Input
                          id="plan-servings"
                          type="number"
                          inputMode="decimal"
                          min={0.25}
                          step="any"
                          placeholder={
                            entry.recipe.servings == null
                              ? undefined
                              : String(entry.recipe.servings)
                          }
                          value={servings}
                          onChange={(event) => setServings(event.target.value)}
                        />
                        {entry.recipe.servings != null && (
                          <FieldDescription>
                            {t("plan.servingsHint", {
                              count: entry.recipe.servings,
                            })}
                          </FieldDescription>
                        )}
                      </Field>
                      <Field>
                        <FieldLabel>{t("plan.side")}</FieldLabel>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-sm">
                            {side?.name ?? t("plan.noSide")}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setPickingSide(true)}
                          >
                            {t("plan.pickSide")}
                          </Button>
                          {side && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setSide(null)}
                            >
                              {t("plan.noSide")}
                            </Button>
                          )}
                        </div>
                      </Field>
                    </>
                  ) : (
                    <Field>
                      <FieldLabel htmlFor="plan-note">
                        {t("plan.note")}
                      </FieldLabel>
                      <Input
                        id="plan-note"
                        maxLength={200}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                      />
                    </Field>
                  )}
                </FieldGroup>
              </form>
            </PlanDestinationPicker>
            <DialogFooter className="flex-col sm:items-center sm:justify-between">
              <PlanDestinationLabel destination={destination} />
              <Button type="submit" form={formId} disabled={busy}>
                {busy && <Spinner data-icon="inline-start" />}
                {t("plan.save")}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

/**
 * Moving meals to a day or the pool. Moving one dish to a meal that already
 * has dishes asks first: swap it with one of them, or put it alongside.
 */
export function MoveMealsDialog({
  ids,
  entry,
  week,
  open,
  onOpenChange,
  onMoved,
  initialWhen,
  initialMeal,
}: {
  ids: string[]
  /** The one dish being moved, so it can be swapped. */
  entry?: PlanEntry
  week: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onMoved: () => void
  initialWhen?: string
  initialMeal?: Meal
}) {
  const { t } = useTranslation()
  const actions = usePlanActions()
  const queryClient = useQueryClient()
  const [when, setWhen] = React.useState(initialWhen ?? `any:${week}`)
  const [meal, setMeal] = React.useState<string>(initialMeal ?? "")
  const [busy, setBusy] = React.useState(false)
  const [occupied, setOccupied] = React.useState<{
    date: string
    meal: Meal
    occupants: PlanEntry[]
  } | null>(null)

  /** The dishes it could swap with in a dated meal, from the plan as saved. */
  async function occupantsOf(moving: PlanEntry, date: string, slot: Meal) {
    const plan = await queryClient.fetchQuery(planQuery(date, date))
    return swapTargets(plan.entries, moving, { date, meal: slot })
  }

  function finish() {
    setOccupied(null)
    onOpenChange(false)
    onMoved()
  }

  async function moveAlongside() {
    const to = parseWhen(when)
    setBusy(true)
    const saving = actions.bulk(ids, {
      action: "move",
      date: to.date,
      anyDay: to.anyDay,
      ...(meal ? { meal: meal as Meal } : {}),
    })
    // The cache moves the meals immediately; a failed save restores them.
    finish()
    await saving
    setBusy(false)
  }

  async function move() {
    const to = parseWhen(when)
    const slot = (meal || entry?.meal) as Meal | undefined
    if (entry && !to.anyDay && slot) {
      setBusy(true)
      const occupants = await occupantsOf(entry, to.date, slot).catch(() => [])
      setBusy(false)
      if (occupants.length > 0) {
        setOccupied({ date: to.date, meal: slot, occupants })
        return
      }
    }
    await moveAlongside()
  }

  async function swap(other: PlanEntry) {
    if (!entry) return
    setBusy(true)
    const saving = actions.swap(entry, other)
    finish()
    await saving
    setBusy(false)
  }

  if (occupied && entry) {
    return (
      <OccupiedPrompt
        entry={entry}
        occupants={occupied.occupants}
        date={occupied.date}
        meal={occupied.meal}
        busy={busy}
        onSwap={(other) => void swap(other)}
        onAlongside={() => void moveAlongside()}
        onCancel={() => setOccupied(null)}
      />
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("plan.moveTo")}</DialogTitle>
        </DialogHeader>
        <FieldGroup>
          <WhenField week={week} value={when} onChange={setWhen} />
          <MealField value={meal} onChange={setMeal} keepOwn />
        </FieldGroup>
        <DialogFooter>
          <Button disabled={busy} onClick={() => void move()}>
            {busy && <Spinner data-icon="inline-start" />}
            {t("plan.bulk.move")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
