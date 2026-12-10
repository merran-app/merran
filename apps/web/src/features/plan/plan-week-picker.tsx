import { Add01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { addDays, MEALS, weekDays } from "@merran/shared"
import { useQuery } from "@tanstack/react-query"
import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { PLAN_CARD_FRAME, PlanDayHeading } from "./day-card"
import { formatWeek } from "./format"
import { MealThumbnail } from "./meal-tile"
import { planQuery, type Meal, type PlanEntry } from "./queries"
import type { When } from "./when"

export type Destination = When & { meal: Meal }

export function PlanWeekPicker({
  week,
  today,
  selected,
  onSelect,
}: {
  week: string
  today: string
  selected: Destination | null
  onSelect: (destination: Destination) => void
}) {
  const { t, i18n } = useTranslation()
  const heading = useId()
  const preview = useQuery(planQuery(week, addDays(week, 6)))
  const entries = (preview.data?.entries ?? []).filter(
    (entry) => entry.status !== "skipped"
  )

  return (
    <section aria-labelledby={heading} className="grid gap-3">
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
        .filter((date) => date >= today)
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
  selected: Destination | null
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
            selected?.date === when.date &&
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
