import { francAll } from "franc-min"

export function recipeLanguage(recipe: {
  description?: string | null
  steps: readonly string[]
}) {
  const prose = recipe.steps
    .filter((line) => !line.startsWith("#"))
    .concat(recipe.description ?? "")
    .join(" ")
    .replace(/[^\p{L}\s]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
    .slice(0, 900)
  const [best, second] = francAll(prose, { minLength: 65 })
  if (!best || best[0] === "und" || (second && best[1] - second[1] < 0.06)) {
    return null
  }
  return new Intl.Locale(best[0]).language
}
