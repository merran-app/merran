import { Add01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { addDays, MEALS, weekDays } from "@merran/shared"
import { useQuery } from "@tanstack/react-query"
import { useCallback, useId, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { PLAN_CARD_FRAME, PlanDayHeading } from "./day-card"
import { formatDay, formatWeek } from "./format"
import { MealThumbnail } from "./meal-tile"
import { planQuery, type Meal, type PlanEntry } from "./queries"
import type { When } from "./when"

export type Destination = When & { meal: Meal }

export const PLAN_PICKER_DIALOG =
  "max-h-[calc(92dvh-1rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-3 overflow-hidden sm:max-w-4xl"

export function PlanDestinationPicker({
  week,
  today,
  firstDay,
  selected,
  onSelect,
  children,
}: {
  week: string
  today: string
  /** Omit to allow selecting past days as well. */
  firstDay?: string
  selected: Destination
  onSelect: (destination: Destination) => void
  children?: ReactNode
}) {
  const { t } = useTranslation()
  const [earlier, setEarlier] = useState(0)
  const [weekCount, setWeekCount] = useState(2)
  const weeks = Array.from({ length: earlier + weekCount }, (_, index) =>
    addDays(week, (index - earlier) * 7)
  )

  const observeEnd = useCallback(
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

  return (
    <div
      role="region"
      aria-label={t("plan.title")}
      tabIndex={0}
      className="grid min-h-0 min-w-0 grid-cols-1 content-start gap-4 overflow-y-auto overscroll-contain p-1"
    >
      {children}
      {!firstDay && (
        <Button
          variant="outline"
          size="sm"
          className="justify-self-center"
          onClick={() => setEarlier((count) => count + 1)}
        >
          {t("plan.agenda.earlier")}
        </Button>
      )}
      {weeks.map((start) => (
        <PlanWeekPicker
          key={start}
          week={start}
          today={today}
          firstDay={firstDay}
          selected={selected}
          onSelect={onSelect}
        />
      ))}
      <div ref={observeEnd} aria-hidden="true" className="h-px" />
    </div>
  )
}

export function PlanDestinationLabel({
  destination,
}: {
  destination: Destination
}) {
  const { t, i18n } = useTranslation()
  const day = destination.anyDay
    ? t("plan.anyDayOf", { week: formatWeek(destination.date, i18n.language) })
    : formatDay(destination.date, i18n.language)
  return (
    <span className="text-sm text-muted-foreground" aria-live="polite">
      {day} · {t(`plan.meals.${destination.meal}`)}
    </span>
  )
}

/**
 * One week of the plan: its any-day pool first, then the selectable days
 * with what's already planned in each slot.
 */
function PlanWeekPicker({
  week,
  today,
  firstDay,
  selected,
  onSelect,
}: {
  week: string
  today: string
  firstDay?: string
  selected: Destination
  onSelect: (destination: Destination) => void
}) {
  const { t, i18n } = useTranslation()
  const heading = useId()
  const preview = useQuery(planQuery(week, addDays(week, 6)))
  const entries = (preview.data?.entries ?? []).filter(
    (entry) => entry.status !== "skipped"
  )

  return (
    <section aria-labelledby={heading} className="grid grid-cols-1 gap-3">
      <h3 id={heading} className="text-sm font-semibold">
        {formatWeek(week, i18n.language)}
      </h3>
      {!preview.data && (
        <p role="status" className="text-xs text-muted-foreground">
          {t(
            preview.isError
              ? "plan.weekPicker.failed"
              : "plan.weekPicker.loading"
          )}
        </p>
      )}
      <MealSlotRow
        today={today}
        when={{ date: week, anyDay: true }}
        entries={entries.filter((entry) => entry.anyDay)}
        selected={selected}
        onSelect={onSelect}
      />
      {weekDays(week)
        .filter((date) => !firstDay || date >= firstDay)
        .map((date) => (
          <MealSlotRow
            key={date}
            today={today}
            when={{ date, anyDay: false }}
            entries={entries.filter(
              (entry) => !entry.anyDay && entry.date === date
            )}
            selected={selected}
            onSelect={onSelect}
          />
        ))}
    </section>
  )
}

/** A day, or the week's pool, as a button per meal showing its dishes. */
function MealSlotRow({
  today,
  when,
  entries,
  selected,
  onSelect,
}: {
  today: string
  when: When
  entries: PlanEntry[]
  selected: Destination
  onSelect: (destination: Destination) => void
}) {
  const { t } = useTranslation()
  const heading = useId()
  return (
    <div
      role="group"
      aria-labelledby={heading}
      className={cn(
        PLAN_CARD_FRAME,
        !when.anyDay &&
          when.date === today &&
          "border-primary ring-1 ring-primary"
      )}
    >
      {when.anyDay ? (
        <h4 id={heading} className="text-xl font-semibold tracking-tight">
          {t("plan.pool")}
        </h4>
      ) : (
        <PlanDayHeading day={when.date} today={today} id={heading} as="h4" />
      )}
      <div className="grid grid-cols-2 gap-2 @xl:grid-cols-4 @2xl:gap-3">
        {MEALS.map((meal) => {
          const pressed =
            selected.date === when.date &&
            selected.anyDay === when.anyDay &&
            selected.meal === meal
          const dishes = entries.filter((entry) => entry.meal === meal)
          return (
            <Button
              key={meal}
              size="sm"
              variant="outline"
              aria-pressed={pressed}
              className={cn(
                "h-auto min-h-14 min-w-0 flex-col gap-0.5 rounded-2xl p-2.5 whitespace-normal",
                dishes.length
                  ? "items-stretch justify-start bg-muted/50"
                  : "border-dashed bg-transparent",
                pressed && "border-primary bg-accent ring-2 ring-primary"
              )}
              onClick={() => onSelect({ ...when, meal })}
            >
              <span className="flex items-center justify-center gap-1.5 text-center text-muted-foreground">
                <HugeiconsIcon icon={Add01Icon} strokeWidth={2} />
                {t(`plan.add.${meal}`)}
              </span>
              {dishes.map((entry) => (
                <span
                  key={entry.id}
                  className="flex min-w-0 items-center gap-2 py-1 text-start text-sm font-medium"
                >
                  <MealThumbnail entry={entry} />
                  <span className="min-w-0 wrap-anywhere">
                    {entry.recipe?.name ?? entry.note}
                    {entry.withRecipe && (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        {t("plan.withName", { name: entry.withRecipe.name })}
                      </span>
                    )}
                  </span>
                </span>
              ))}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
