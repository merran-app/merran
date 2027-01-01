import { expect, test } from "vitest"
import { timesMade } from "./times-made.ts"

test.each([
  // Servings planned over the recipe's.
  [{ servings: 6, batches: null }, 4, 1.5],
  [{ servings: null, batches: null }, 4, 1],
  // A recipe that doesn't say how many it serves goes by batches.
  [{ servings: null, batches: 2 }, null, 2],
  [{ servings: null, batches: null }, null, 1],
  // Six servings of who knows how many isn't six times.
  [{ servings: 6, batches: null }, null, 1],
  // It was planned twice, then the recipe said its servings.
  [{ servings: null, batches: 2 }, 4, 2],
  [{ servings: 8, batches: 3 }, 4, 2],
])("%j of a recipe for %s is %s times", (planned, recipeServings, times) => {
  expect(timesMade(planned, recipeServings)).toBe(times)
})
