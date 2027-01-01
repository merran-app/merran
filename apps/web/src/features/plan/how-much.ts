import type { PlannedAmount } from "@merran/shared"
import type { TFunction } from "i18next"

import { formatServings } from "@/features/recipes/format"

/**
 * How much of a recipe a meal makes: "6 servings", or "2×" when the recipe
 * doesn't say how many it serves. Null when there's nothing to say.
 */
export function howMuch(
  t: TFunction,
  meal: PlannedAmount & { recipe: { servings: number | null } | null }
) {
  const own = meal.recipe?.servings ?? null
  // The recipe doesn't count servings, so this is what scales it.
  if (own === null && meal.batches !== null) {
    return t("recipes.times", { factor: formatServings(meal.batches) })
  }
  const servings =
    meal.servings ?? (own === null ? null : own * (meal.batches ?? 1))
  return servings === null ? null : t("plan.servings", { count: servings })
}
