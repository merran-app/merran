import { addDays, MEALS, weekDays } from "@merran/shared"
import { useQuery } from "@tanstack/react-query"
import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { formatDay, formatWeek } from "./format"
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
    <section aria-labelledby={heading} className="grid gap-2">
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
      {weekDays(week).map((date) => (
        <MealSlotRow
          key={date}
          label={
            date === today
              ? `${t("plan.today")} · ${formatDay(date, i18n.language)}`
              : formatDay(date, i18n.language)
          }
          when={{ date, anyDay: false }}
          entries={entries.filter(
            (entry) => !entry.anyDay && entry.date === date
          )}
          selected={selected}
          onSelect={onSelect}
        />
      ))}
      <MealSlotRow
        label={t("plan.weekPicker.anyDay")}
        when={{ date: week, anyDay: true }}
        entries={entries.filter((entry) => entry.anyDay)}
        selected={selected}
        onSelect={onSelect}
      />
    </section>
  )
}

function MealSlotRow({
  label,
  when,
  entries,
  selected,
  onSelect,
}: {
  label: string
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
      className="grid gap-1.5 rounded-2xl border bg-card p-2.5"
    >
      <h4 id={heading} className="text-xs font-medium">
        {label}
      </h4>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {MEALS.map((meal) => {
          const pressed =
            selected.date === when.date &&
            selected.anyDay === when.anyDay &&
            selected.meal === meal
          return (
            <Button
              key={meal}
              size="sm"
              variant={pressed ? "default" : "outline"}
              aria-pressed={pressed}
              className="h-auto min-h-9 min-w-0 flex-col items-start justify-start gap-0.5 rounded-xl px-2 py-1.5 text-start whitespace-normal"
              onClick={() => onSelect({ ...when, meal })}
            >
              <span>{t(`plan.meals.${meal}`)}</span>
              {entries
                .filter((entry) => entry.meal === meal)
                .map((entry) => (
                  <span
                    key={entry.id}
                    className="text-xs font-normal wrap-anywhere opacity-85"
                  >
                    {entry.recipe?.name ?? entry.note}
                    {entry.withRecipe && (
                      <>
                        {" "}
                        {t("plan.withName", { name: entry.withRecipe.name })}
                      </>
                    )}
                  </span>
                ))}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
