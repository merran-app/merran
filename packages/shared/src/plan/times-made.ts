/** How much of its recipe a planned meal makes, as it's kept on the plan. */
export type PlannedAmount = {
  /** None means the recipe's own. */
  servings: number | null
  /** How many times the recipe, when it doesn't say how many it serves. */
  batches: number | null
}

/**
 * How many times its recipe a planned meal makes: its servings over the
 * recipe's, or its batches when the recipe doesn't say. Servings planned
 * for a recipe without any say nothing about how much to make, so those
 * are once.
 */
export function timesMade(
  { servings, batches }: PlannedAmount,
  recipeServings: number | null
) {
  if (servings && recipeServings) return servings / recipeServings
  return batches || 1
}
