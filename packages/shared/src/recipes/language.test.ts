import { expect, test } from "vitest"
import { recipeLanguage } from "./language.ts"

test("detects the recipe prose and leaves a short or mixed sample open", () => {
  expect(
    recipeLanguage({
      steps: [
        "Peel the potatoes and cut them into chunks. Soften the onion in butter, then pour in the stock and bring everything to a simmer. Cook until the potatoes are tender.",
      ],
    })
  ).toBe("en")
  expect(
    recipeLanguage({
      steps: [
        "Die Kartoffeln schälen und in gleich große Würfel schneiden. Die Zwiebel in Butter glasig dünsten. Mit Gemüsebrühe ablöschen und alles zwanzig Minuten köcheln lassen.",
      ],
    })
  ).toBe("de")
  expect(
    recipeLanguage({
      steps: [
        "Coupez les pommes de terre en morceaux et faites revenir les oignons dans le beurre. Versez le bouillon et laissez mijoter doucement pendant vingt minutes.",
      ],
    })
  ).toBe("fr")
  expect(recipeLanguage({ steps: ["Mix. Serve."] })).toBeNull()
})
