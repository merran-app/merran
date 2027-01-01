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
import { parseWhen, whenValue, type When } from "./when"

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
  // A recipe that doesn't say its servings is planned by how many times.
  const countsServings = entry.recipe?.servings != null
  const planned = countsServings ? entry.servings : entry.batches
  const [amount, setAmount] = React.useState(
    planned == null ? "" : String(planned)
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
      const wanted = amount.trim() ? Number(amount) : null
      if (wanted !== planned) {
        if (countsServings) changes.servings = wanted
        else changes.batches = wanted
      }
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
                          {t(countsServings ? "plan.servings" : "plan.batches")}
                        </FieldLabel>
                        <Input
                          id="plan-servings"
                          type="number"
                          inputMode="decimal"
                          min={0.25}
                          step="any"
                          placeholder={String(entry.recipe.servings ?? 1)}
                          value={amount}
                          onChange={(event) => setAmount(event.target.value)}
                        />
                        <FieldDescription>
                          {entry.recipe.servings == null
                            ? t("plan.batchesHint")
                            : t("plan.servingsHint", {
                                count: entry.recipe.servings,
                              })}
                        </FieldDescription>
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
}: {
  ids: string[]
  /** The one dish being moved, so it can be swapped. */
  entry?: PlanEntry
  week: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onMoved: () => void
}) {
  const { t } = useTranslation()
  const clock = useHouseholdClock()
  const actions = usePlanActions()
  const queryClient = useQueryClient()
  const [destination, setDestination] = React.useState<
    When & { meal: Meal | "" }
  >(() => ({
    date: entry?.date ?? week,
    anyDay: entry?.anyDay ?? true,
    meal: entry?.meal ?? "",
  }))
  const [busy, setBusy] = React.useState(false)
  const [occupied, setOccupied] = React.useState<{
    date: string
    meal: Meal
    occupants: PlanEntry[]
  } | null>(null)

  const slot =
    entry && destination.meal
      ? { ...destination, meal: destination.meal }
      : null
  const sameSlot =
    entry &&
    entry.date === destination.date &&
    entry.anyDay === destination.anyDay &&
    entry.meal === destination.meal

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
    setBusy(true)
    const saving = actions.bulk(ids, {
      action: "move",
      date: destination.date,
      anyDay: destination.anyDay,
      ...(destination.meal ? { meal: destination.meal } : {}),
    })
    // The cache moves the meals immediately; a failed save restores them.
    finish()
    await saving
    setBusy(false)
  }

  async function move() {
    if (busy || sameSlot) return
    if (entry && slot && !slot.anyDay) {
      setBusy(true)
      const occupants = await occupantsOf(entry, slot.date, slot.meal).catch(
        () => []
      )
      setBusy(false)
      if (occupants.length > 0) {
        setOccupied({ date: slot.date, meal: slot.meal, occupants })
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
      <DialogContent className={slot ? PLAN_PICKER_DIALOG : "sm:max-w-md"}>
        <DialogHeader>
          <DialogTitle>{t("plan.moveTo")}</DialogTitle>
        </DialogHeader>
        {slot ? (
          <PlanDestinationPicker
            week={week}
            today={clock.today}
            selected={slot}
            onSelect={setDestination}
          />
        ) : (
          <FieldGroup>
            <WhenField
              week={week}
              value={whenValue(destination)}
              onChange={(when) => {
                setDestination((current) => ({
                  ...current,
                  ...parseWhen(when),
                }))
              }}
            />
            <MealField
              value={destination.meal}
              onChange={(meal) => {
                setDestination((current) => ({
                  ...current,
                  meal: meal as Meal | "",
                }))
              }}
              keepOwn
            />
          </FieldGroup>
        )}
        <DialogFooter
          className={
            slot ? "flex-col sm:items-center sm:justify-between" : undefined
          }
        >
          {slot && <PlanDestinationLabel destination={slot} />}
          <Button disabled={busy || sameSlot} onClick={() => void move()}>
            {busy && <Spinner data-icon="inline-start" />}
            {t("plan.bulk.move")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
