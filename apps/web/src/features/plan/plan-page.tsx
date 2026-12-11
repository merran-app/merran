import { ArrowLeft01Icon, ArrowRight01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  costFor,
  addDays,
  DEFAULT_MEAL_TIMES,
  dayOfWeek,
  NO_THEMES,
  weekDays,
} from "@merran/shared"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import * as React from "react"
import { Trans, useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { themesQuery } from "@/features/household/queries"
import { useSelection } from "@/features/select/use-selection"

import { weekShown } from "./clock"
import { AddMealDialog, type Slot } from "./add-meal-dialog"
import {
  calendarSettingsQuery,
  calendarSlotTimesQuery,
} from "./calendar-queries"
import { averageCalories } from "./calories"
import { DayCard, PastDays, PoolCard } from "./day-card"
import { MealDragProvider } from "./drag/meal-drag"
import { formatDay, formatWeek } from "./format"
import { NextMealCard } from "./next-meal-card"
import { NotFilledNote, useNotFilled } from "./not-filled"
import { PlanHeader } from "./plan-header"
import {
  planQuery,
  useHouseholdClock,
  type Meal,
  type PlanEntry,
} from "./queries"
import { useAssistantPage } from "@/features/assistant/assistant-context"
import { formatPrice, useCosts } from "@/features/stores/queries"

/**
 * The week plan: the week to show and how full it is, what's next, the
 * week's pool of meals for any day, then each day with its meals side by
 * side.
 */
export function PlanPage({ week: asked }: { week?: string }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const clock = useHouseholdClock()
  const notFilled = useNotFilled()
  const { from: week, to: weekEnd } = weekShown(asked, clock)
  // The assistant knows which week is on screen.
  useAssistantPage({ week })
  const days = weekDays(week)
  const plan = useQuery(planQuery(week, weekEnd))
  const calendarSettings = useQuery(calendarSettingsQuery).data
  const calendarSlots =
    useQuery(calendarSlotTimesQuery(week, weekEnd)).data?.slots ?? []
  const entries = plan.data?.entries ?? []
  const themes = useQuery(themesQuery).data?.themes ?? NO_THEMES
  // What the week's meals cost, where their recipes' costs are known.
  const costs = useCosts()
  const weekCost = entries.some((entry) => entry.variants.length > 0)
    ? null
    : entries.reduce<number | null>((sum, entry) => {
        const cost = entry.recipe
          ? costs.recipes.get(entry.recipe.id)
          : undefined
        if (!cost || entry.status === "skipped") return sum
        return (
          (sum ?? 0) +
          costFor(cost.total, entry.servings, entry.recipe?.servings ?? null)
        )
      }, null)
  const money = (cents: number) =>
    formatPrice(cents, costs.currency, i18n.language)
  const selection = useSelection()
  const [adding, setAdding] = React.useState<Slot | null>(null)
  const [showPast, setShowPast] = React.useState(false)

  const thisWeek = week === clock.thisWeek
  const label = thisWeek
    ? t("plan.thisWeek")
    : week === addDays(clock.thisWeek, 7)
      ? t("plan.nextWeek")
      : week === addDays(clock.thisWeek, -7)
        ? t("plan.lastWeek")
        : null
  const range = formatWeek(week, i18n.language)
  // In this week, days gone by fold away.
  const past = thisWeek ? days.filter((day) => day < clock.today) : []
  const shownDays = showPast ? days : days.filter((day) => !past.includes(day))
  const pool = entries.filter((entry) => entry.anyDay)
  const onDay = (day: string) =>
    entries.filter((entry) => !entry.anyDay && entry.date === day)
  const average = averageCalories(days.map(onDay))
  const description = [
    label ? t("plan.weekLabel", { label, range }) : range,
    average &&
      t("plan.caloriesADay", {
        count: average,
        value: average.toLocaleString(i18n.language),
      }),
    weekCost !== null &&
      (costs.weeklyBudget !== null
        ? t("plan.weekCostOf", {
            cost: money(weekCost),
            budget: money(costs.weeklyBudget),
          })
        : t("plan.weekCost", { cost: money(weekCost) })),
  ]
    .filter(Boolean)
    .join(" · ")

  return (
    <>
      <PlanHeader
        view="week"
        switchDay={asked}
        week={week}
        today={clock.today}
        weekReady={Boolean(plan.data)}
        entries={entries}
        themes={themes}
        selection={selection}
        onToday={() => void navigate({ to: "/plan", search: { view: "week" } })}
      />
      <div data-plan-view="week" className="grid min-w-0 grid-cols-1 gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="icon"
              className="rounded-full"
              aria-label={t("plan.previous")}
              render={
                <Link
                  to="/plan"
                  search={{ week: addDays(week, -7), view: "week" }}
                />
              }
            >
              <HugeiconsIcon
                icon={ArrowLeft01Icon}
                strokeWidth={2}
                className="rtl:-scale-x-100"
              />
            </Button>
            <span className="min-w-28 text-center font-semibold">{range}</span>
            <Button
              variant="outline"
              size="icon"
              className="rounded-full"
              aria-label={t("plan.following")}
              render={
                <Link
                  to="/plan"
                  search={{ week: addDays(week, 7), view: "week" }}
                />
              }
            >
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                strokeWidth={2}
                className="rtl:-scale-x-100"
              />
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-muted-foreground">{description}</p>
            {plan.data && (
              <>
                <NotFilledNote meals={notFilled} />
                <WeekSummary
                  entries={entries}
                  meals={clock.meals}
                  days={days.length}
                />
              </>
            )}
          </div>
        </div>

        {thisWeek && !selection.selecting && <NextMealCard week={week} />}

        {plan.isPending ? (
          <div className="grid gap-4">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-36 rounded-3xl" />
            ))}
          </div>
        ) : (
          <MealDragProvider
            key={week}
            entries={entries}
            disabled={selection.selecting}
          >
            <PoolCard
              week={week}
              entries={pool}
              selection={selection}
              onAdd={() =>
                setAdding({
                  date: week,
                  meal: clock.meals.includes("dinner")
                    ? "dinner"
                    : clock.meals[0]!,
                  anyDay: true,
                  label: t("plan.pool"),
                })
              }
            />
            {past.length > 0 && (
              <PastDays
                days={past}
                entries={entries.filter(
                  (entry) => !entry.anyDay && past.includes(entry.date)
                )}
                open={showPast}
                onToggle={() => setShowPast((open) => !open)}
              />
            )}
            {shownDays.map((day) => (
              <DayCard
                key={day}
                day={day}
                today={clock.today}
                theme={themes[dayOfWeek(day)] ?? null}
                entries={onDay(day)}
                calendarTimes={calendarSettings?.times ?? DEFAULT_MEAL_TIMES}
                calendarOverrides={calendarSlots}
                selection={selection}
                onAdd={(meal) =>
                  setAdding({
                    date: day,
                    meal,
                    anyDay: false,
                    label: `${formatDay(day, i18n.language)} · ${t(`plan.meals.${meal}`)}`,
                  })
                }
              />
            ))}
          </MealDragProvider>
        )}
      </div>

      <AddMealDialog
        slot={adding}
        onOpenChange={(open) => {
          if (!open) setAdding(null)
        }}
      />
    </>
  )
}

/** How full the week is: days' meals planned, of the ones there are to plan. */
function WeekSummary({
  entries,
  meals,
  days,
}: {
  entries: PlanEntry[]
  meals: readonly Meal[]
  days: number
}) {
  const filled = new Set(
    entries
      .filter((entry) => !entry.anyDay && meals.includes(entry.meal))
      .map((entry) => `${entry.date} ${entry.meal}`)
  ).size
  return (
    <span className="rounded-full bg-secondary px-3 py-1 text-sm">
      <Trans
        i18nKey="plan.filled"
        values={{ filled, total: meals.length * days }}
        components={{ b: <strong className="font-semibold" /> }}
      />
    </span>
  )
}
