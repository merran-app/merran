import { MEALS, mealTimes, type Meal } from "@merran/shared"
import type { EntityManager } from "@mikro-orm/sql"
import {
  PlanEntry,
  PlanSlotTime,
  type Household,
} from "../../../database/entities/index.ts"
import { NOT_DELETED_FILTER } from "../../../database/scope.ts"
import { calendarInstant } from "./time.ts"

export function calendarDishName(entry: PlanEntry) {
  const recipe = entry.recipe?.getEntity()
  const variant = entry.variants?.find((value) => value.recipeId === recipe?.id)
  const main = variant?.name ?? recipe?.name ?? entry.note ?? "Meal"
  const side = entry.withRecipe?.getEntity()
  return side && !side.deletedAt ? `${main} + ${side.name}` : main
}

/** The dated slots shared by each calendar destination, ordered by day and meal. */
export async function calendarSlots(
  em: EntityManager,
  household: Household,
  from: string,
  to: string
) {
  const [entries, overrides] = await Promise.all([
    em.find(
      PlanEntry,
      { date: { $gte: from, $lte: to }, anyDay: false },
      {
        populate: ["recipe", "withRecipe"],
        filters: { [NOT_DELETED_FILTER]: false },
      }
    ),
    em.find(PlanSlotTime, { date: { $gte: from, $lte: to } }),
  ])
  const slotTimes = new Map(
    overrides.map((slot) => [`${slot.date}:${slot.meal}`, slot])
  )
  const slots = new Map<string, PlanEntry[]>()
  for (const entry of entries) {
    if (entry.status === "skipped" || entry.recipe?.getEntity().deletedAt) {
      continue
    }
    const key = `${entry.date}:${entry.meal}`
    slots.set(key, [...(slots.get(key) ?? []), entry])
  }

  const defaults = mealTimes(household.settings?.calendar?.times)
  const calendar = []
  for (const [key, dishes] of [...slots].sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    const [day, mealName] = key.split(":") as [string, Meal]
    const meal = MEALS.find((value) => value === mealName)
    if (!meal) continue
    dishes.sort((a, b) => a.position - b.position || a.id.localeCompare(b.id))
    const time = slotTimes.get(key) ?? defaults[meal]
    const start = calendarInstant(day, time.start, household.timeZone)
    const end = new Date(start.getTime() + time.minutes * 60_000)
    calendar.push({ day, meal, start, end, dishes })
  }
  return calendar
}
