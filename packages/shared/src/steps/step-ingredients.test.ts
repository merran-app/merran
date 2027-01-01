import { describe, expect, test } from "vitest"
import { parseIngredient } from "../ingredients/parse.ts"
import { ingredientsInStep } from "./step-ingredients.ts"

/** Each step with the ingredient lines it uses, as written. */
function usedInSteps(lines: string[], texts: string[]) {
  const ingredients = lines.map((text) => {
    const { food, quantity, unitId } = parseIngredient(text)
    return { id: text, food, quantity, unit: unitId }
  })
  const steps = texts.map((text) => ({ text }))
  return steps.map((step) => [...ingredientsInStep(step, ingredients, steps)])
}

/** The lines one step uses, in a recipe of only that step. */
const usedIn = (text: string, lines: string[]) =>
  usedInSteps(lines, [text])[0]!.sort()

describe("words that aren't an ingredient being used", () => {
  test("are cookware and tools named with a food's word", () => {
    const lines = ["1 tsp baking soda", "1 tsp baking powder", "1 cup rice"]
    expect(usedIn("Line a baking sheet with parchment.", lines)).toEqual([])
    expect(usedIn("Turn on the rice cooker.", lines)).toEqual([])
    expect(usedIn("Use a heavy pan.", ["1 cup heavy cream"])).toEqual([])
    expect(usedIn("Use a garlic press.", ["3 garlic cloves"])).toEqual([])
    // Greasing the pan does use it.
    expect(usedIn("Butter and flour pan.", ["2 tbsp butter"])).toEqual([
      "2 tbsp butter",
    ])
  })

  test("are what the cook does, or the shape it's cut to", () => {
    const lines = [
      "4 pork chops",
      "1 chuck roast",
      "2 bay leaves",
      "4 lemon wedges",
      "1 cup half and half",
      "1 tbsp lemon juice",
    ]
    for (const text of [
      "Chop the herbs.",
      "Roast for 20 minutes.",
      "Leave to rest.",
      "Cut the potatoes into wedges.",
      "Cut in half.",
      "Juice the limes.",
    ]) {
      expect(usedIn(text, lines), text).toEqual([])
    }
    expect(usedIn("Fry the chops.", lines)).toEqual(["4 pork chops"])
    expect(usedIn("Stir in the half-and-half.", lines)).toEqual([
      "1 cup half and half",
    ])
    expect(usedIn("Add the bay leaf.", lines)).toEqual(["2 bay leaves"])
    expect(usedIn("Add the juice.", lines)).toEqual(["1 tbsp lemon juice"])
  })

  test("are something made, rather than an ingredient named like it", () => {
    const lines = [
      "2 tbsp soy sauce",
      "1 tbsp fish sauce",
      "1 tbsp tomato paste",
    ]
    expect(usedIn("Simmer until the sauce is thick.", lines)).toEqual([])
    expect(usedIn("Grind to a smooth paste.", lines)).toEqual([])
    expect(usedIn("Pour over the sauce.", ["1 jar marinara sauce"])).toEqual([
      "1 jar marinara sauce",
    ])
  })
})

describe("a food whose word is in several ingredients", () => {
  test("isn't the stock, flour or oil made from it", () => {
    const lines = ["1 lb chicken thighs", "1 cup chicken stock"]
    expect(usedIn("Brown the chicken.", lines)).toEqual(["1 lb chicken thighs"])
    expect(usedIn("Pour in the stock.", lines)).toEqual(["1 cup chicken stock"])
    expect(usedIn("Shred the beef.", ["2 cups beef broth"])).toEqual([])
    expect(usedIn("Toss the vegetables.", ["2 tbsp vegetable oil"])).toEqual([])
  })

  test("is the one called only that, before one with more to its name", () => {
    expect(
      usedIn("Melt the butter.", ["2 tbsp butter", "1 tbsp peanut butter"])
    ).toEqual(["2 tbsp butter"])
    expect(usedIn("Add the onion.", ["1 onion", "2 green onions"])).toEqual([
      "1 onion",
    ])
  })

  test("is the one of the color or kind the step says", () => {
    const lines = ["1 cup brown sugar", "1 cup white sugar"]
    expect(usedIn("Add the brown sugar.", lines)).toEqual(["1 cup brown sugar"])
    expect(usedIn("Beat in both sugars.", lines)).toEqual(lines)
  })

  test("is the seasoning, for pepper a step seasons with", () => {
    const lines = ["1 red bell pepper", "1 tsp black pepper", "1 tsp salt"]
    expect(usedIn("Season with salt and pepper.", lines)).toEqual([
      "1 tsp black pepper",
      "1 tsp salt",
    ])
    expect(usedIn("Slice the bell pepper.", lines)).toEqual([
      "1 red bell pepper",
    ])
  })

  test("is the one the other steps don't name in full", () => {
    expect(
      usedInSteps(
        ["2 tbsp olive oil", "1 tsp sesame oil"],
        ["Heat the oil.", "Drizzle with sesame oil."]
      )
    ).toEqual([["2 tbsp olive oil"], ["1 tsp sesame oil"]])
  })

  test("isn't two foods in a list read as one", () => {
    expect(
      usedIn("Stir in the cream, cheese and chives.", [
        "8 oz cream cheese",
        "1 cup heavy cream",
        "1 cup cheddar cheese",
      ])
    ).not.toContain("8 oz cream cheese")
  })
})

describe("an ingredient a step mentions without using it", () => {
  const onion = "1 onion"
  const chicken = "1 lb chicken thighs"

  test("is one already in, that it cooks, moves or waits for", () => {
    expect(
      usedInSteps(
        [onion, chicken, "1 cup rice"],
        [
          "Fry the onion and chicken.",
          "Cook the rice until the onion is soft.",
          "Transfer the chicken to a plate.",
          "While the rice cooks, warm the bowls.",
          "Return the chicken to the pan.",
        ]
      )
    ).toEqual([[onion, chicken], ["1 cup rice"], [], [], []])
  })

  test("is one it says to add later, or not to add", () => {
    const lines = [onion, "1 cup cheddar cheese"]
    expect(
      usedInSteps(lines, [
        "Fry the onion for 5 minutes before adding the cheese.",
        "Stir in the cheese.",
      ])
    ).toEqual([[onion], ["1 cup cheddar cheese"]])
    expect(usedIn("Fry the onion. Don't add the cheese yet.", lines)).toEqual([
      onion,
    ])
  })

  test("is still shown where nothing else says it's used", () => {
    expect(usedIn("Simmer until the chicken is cooked.", [chicken])).toEqual([
      chicken,
    ])
    expect(
      usedIn("Rest for 5 minutes before adding the onion.", [onion])
    ).toEqual([onion])
    expect(usedIn("Drain the chicken.", [chicken])).toEqual([chicken])
  })

  test("is used again when the step adds more of it", () => {
    const butter = "4 tbsp butter"
    expect(
      usedInSteps(
        [onion, butter],
        [
          "Melt half the butter and fry the onion.",
          "When the onion is soft, add the remaining butter.",
          "Remove the onion and add the rest of the butter.",
          "Take the remaining butter and dot it over.",
        ]
      )
    ).toEqual([[butter, onion], [butter], [butter], [butter]])
  })
})
