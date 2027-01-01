import { describe, expect, test } from "vitest"
import {
  displayIngredient,
  formatQuantity,
  scaleIngredient,
} from "./display.ts"

const shown = (
  line: string,
  options: Parameters<typeof displayIngredient>[1]
) => {
  const { amount, rest } = displayIngredient(line, options)
  return amount + rest
}

describe("amounts the kitchen way", () => {
  test.each([
    [1.5, "1 ½"],
    [0.25, "¼"],
    [1 / 3, "⅓"],
    [2, "2"],
    [0.999, "1"],
    [2.4, "2 ⅜"],
    [24.4, "24"],
    [0.05, "0.05"],
  ])("%s is %s", (value, expected) => {
    expect(formatQuantity(value)).toBe(expected)
  })

  test("metric amounts stay decimal", () => {
    expect(formatQuantity(1.5, { metric: true })).toBe("1.5")
    expect(formatQuantity(2.4, { metric: true })).toBe("2.4")
    expect(formatQuantity(312.5, { metric: true })).toBe("313")
  })
})

describe("scaling", () => {
  test("multiplies the amount and keeps the rest of the line", () => {
    expect(scaleIngredient("1 cup flour, sifted", 2)).toBe(
      "2 cups flour, sifted"
    )
    expect(scaleIngredient("2 cups milk", 0.5)).toBe("1 cup milk")
    expect(scaleIngredient("1 1/2 tsp salt", 2)).toBe("1 tbsp salt")
    expect(scaleIngredient("2-3 cloves garlic", 2)).toBe("4–6 cloves garlic")
    expect(scaleIngredient("1 (14.5 oz) can tomatoes", 2)).toBe(
      "2 (14.5 oz) cans tomatoes"
    )
    expect(scaleIngredient("250 g butter", 1.5)).toBe("375 g butter")
    expect(scaleIngredient("a pinch of salt", 2)).toBe("2 pinches of salt")
  })

  test("leaves lines without an amount alone", () => {
    expect(scaleIngredient("Salt to taste", 3)).toBe("Salt to taste")
  })

  test("writes amounts the kitchen way even when not scaled", () => {
    expect(scaleIngredient("1 1/2 lb chicken thighs", 1)).toBe(
      "1 ½ lb chicken thighs"
    )
    expect(scaleIngredient("2-3 cloves garlic", 1)).toBe("2–3 cloves garlic")
    expect(scaleIngredient("1.5 l water", 1)).toBe("1.5 l water")
    expect(scaleIngredient("a pinch of salt", 1)).toBe("a pinch of salt")
  })
})

describe("scaling the other amounts in a line", () => {
  test.each([
    // The same amount another way.
    ["1 cup (240 ml) milk", 2, "2 cups (480 ml) milk"],
    ["1 cup / 240 ml milk", 2, "2 cups / 480 ml milk"],
    ["1/2 cup (1 stick/113g) butter", 2, "1 cup (2 sticks/226g) butter"],
    ["2 cups flour (about 250 grams)", 0.5, "1 cup flour (about 125 grams)"],
    [
      "1/4 cup lemon juice (about 2 lemons)",
      0.5,
      "2 tablespoons lemon juice (about 1 lemon)",
    ],
    // More, or less, of it.
    ["1 cup plus 2 tbsp flour", 2, "2 ¼ cups flour"],
    ["1 cup plus 2 tbsp flour", 0.5, "½ cup plus 1 tbsp flour"],
    [
      "2 cups minus 2 tablespoons cake flour",
      2,
      "4 cups minus ¼ cup cake flour",
    ],
    [
      "1 tbsp oil, plus 1 tsp for the pan",
      2,
      "2 tbsp oil, plus 2 tsp for the pan",
    ],
    // Something else with it.
    [
      "1 tbsp cornstarch mixed with 1 tbsp water",
      2,
      "2 tbsp cornstarch mixed with 2 tbsp water",
    ],
    [
      "1 tsp salt (or 1/2 tsp table salt)",
      2,
      "2 tsp salt (or 1 tsp table salt)",
    ],
    ["2 egg yolks + 1 egg", 2, "4 egg yolks + 2 eggs"],
    // All of what's counted.
    [
      "4 chicken breasts (about 1 1/2 lbs)",
      2,
      "8 chicken breasts (about 3 lbs)",
    ],
    ["1 onion, chopped (1 cup)", 2, "2 onions, chopped (2 cups)"],
    // Amounts that come after words.
    ["Juice of 1 lemon", 2, "Juice of 2 lemons"],
    ["For serving: 2 limes", 0.5, "For serving: 1 lime"],
  ])("%s × %s", (line, factor, expected) => {
    expect(scaleIngredient(line, factor)).toBe(expected)
  })

  test.each([
    ["1 can (14.5 oz) tomatoes", "2 cans (14.5 oz) tomatoes"],
    ["4 salmon fillets (6 oz each)", "8 salmon fillets (6 oz each)"],
    [
      "4 chicken breasts, about 6 oz each",
      "8 chicken breasts, about 6 oz each",
    ],
    ["4 cups tomatoes or 1 (28 oz) can", "8 cups tomatoes or 2 (28 oz) can"],
    ["1 onion, cut into 8 slices", "2 onions, cut into 8 slices"],
    ["1 lb shrimp (16/20 count)", "2 lb shrimp (16/20 count)"],
    ["1 cup water (110 degrees F)", "2 cups water (110 degrees F)"],
    ["1 cup milk, heated to 180 F", "2 cups milk, heated to 180 F"],
    ["1 cup rice (Note 4)", "2 cups rice (Note 4)"],
    ["1 lb beef, cut in 1/2-inch cubes", "2 lb beef, cut in 1/2-inch cubes"],
    [
      "1/2 onion ((1/2 onion yields 1 cup))",
      "1 onion ((1/2 onion yields 1 cup))",
    ],
  ])("sizes, times and notes stay: %s", (line, expected) => {
    expect(scaleIngredient(line, 2)).toBe(expected)
  })

  test("nothing changes when it isn't scaled", () => {
    for (const line of [
      "1 cup (240 ml) milk",
      "1 cup plus 2 tbsp flour",
      "Juice of 1 lemon",
      "a dozen eggs",
    ]) {
      expect(scaleIngredient(line, 1)).toBe(line)
    }
  })
})

describe("scaled amounts are ones you can measure", () => {
  test.each([
    ["1/4 cup olive oil", 0.5, "2 tablespoons olive oil"],
    ["1/4 cup olive oil", 0.25, "1 tablespoon olive oil"],
    ["3/4 cup milk", 0.5, "6 tablespoons milk"],
    ["1 tbsp oil", 0.5, "1 ½ tsp oil"],
    ["1/8 tsp cayenne", 0.5, "a pinch of cayenne"],
    ["2 tbsp sugar", 4, "½ cup sugar"],
    ["1 tsp salt", 6, "2 tbsp salt"],
    ["1 tsp salt", 4, "4 tsp salt"],
    ["12 oz pasta", 2, "1 ½ lb pasta"],
    ["1 cup flour", 1.25, "1 ¼ cups flour"],
    ["2 heaped tbsp cocoa", 4, "8 heaped tbsp cocoa"],
    ["1 to 1 1/2 cups water", 0.5, "½–¾ cup water"],
    ["1 packet yeast", 2, "2 packets yeast"],
    ["1 large clove garlic", 2, "2 large cloves garlic"],
  ])("%s × %s", (line, factor, expected) => {
    expect(scaleIngredient(line, factor)).toBe(expected)
  })
})

describe("metric", () => {
  test("keeps the food when the recipe's own grams come after it", () => {
    expect(
      shown("1/2 cup packed brown sugar (110g)", { system: "metric" })
    ).toBe("110 g packed brown sugar")
  })

  test("uses the recipe's own metric amount, once", () => {
    expect(shown("1 cup (240 ml) milk", { system: "metric", factor: 2 })).toBe(
      "480 ml milk"
    )
    expect(shown("1 lb/450g beef", { system: "metric" })).toBe("450 g beef")
  })

  test("weighs baking staples", () => {
    expect(shown("1 cup all-purpose flour", { system: "metric" })).toBe(
      "120 g all-purpose flour"
    )
    expect(shown("2 sticks butter, softened", { system: "metric" })).toBe(
      "226 g butter, softened"
    )
  })

  test("measures other liquids in ml or litres", () => {
    expect(shown("1 cup chicken stock", { system: "metric" })).toBe(
      "240 ml chicken stock"
    )
    expect(shown("1 gallon water", { system: "metric" })).toBe("3.79 l water")
    expect(shown("1 quart chicken stock", { system: "metric" })).toBe(
      "950 ml chicken stock"
    )
  })

  test("weighs in grams or kilograms", () => {
    expect(shown("1 lb ground beef", { system: "metric" })).toBe(
      "454 g ground beef"
    )
    expect(shown("3 lb chuck roast", { system: "metric" })).toBe(
      "1.36 kg chuck roast"
    )
  })

  test("uses the recipe's own grams when it gives them", () => {
    expect(
      shown("1½ cups plus 1 Tbsp. (200 g) flour", { system: "metric" })
    ).toBe("200 g flour")
  })

  test("counts 'plus' amounts in", () => {
    expect(shown("1 cup plus 2 tbsp heavy cream", { system: "metric" })).toBe(
      "270 ml heavy cream"
    )
  })

  test("leaves spoons, counts and metric alone", () => {
    for (const line of ["1 tbsp olive oil", "3 eggs", "200 g sugar", "Salt"]) {
      expect(shown(line, { system: "metric" })).toBe(
        shown(line, { system: "written" })
      )
    }
  })

  test("scales first", () => {
    expect(
      shown("1 cup all-purpose flour", { system: "metric", factor: 2 })
    ).toBe("240 g all-purpose flour")
    expect(shown("2-3 lb potatoes", { system: "metric" })).toBe(
      "907–1361 g potatoes"
    )
  })
})

describe("US", () => {
  test("measures liquids in spoons and cups", () => {
    expect(shown("250 ml milk", { system: "us" })).toBe("1 cup milk")
    expect(shown("15 ml lemon juice", { system: "us" })).toBe(
      "1 tbsp lemon juice"
    )
    expect(shown("5 ml vanilla extract", { system: "us" })).toBe(
      "1 tsp vanilla extract"
    )
  })

  test("turns baking staples into cups", () => {
    expect(shown("240 g all-purpose flour", { system: "us" })).toBe(
      "2 cups all-purpose flour"
    )
    // By any of its names: Parmigiano is parmesan.
    expect(shown("100 g parmigiano reggiano", { system: "us" })).toBe(
      "1 cup parmigiano reggiano"
    )
  })

  test("weighs other things in ounces or pounds", () => {
    expect(shown("100 g pancetta", { system: "us" })).toBe("3 ½ oz pancetta")
    expect(shown("1 kg chicken thighs", { system: "us" })).toBe(
      "2 ¼ lb chicken thighs"
    )
  })

  test("leaves US amounts alone", () => {
    expect(shown("2 cups milk", { system: "us" })).toBe("2 cups milk")
  })
})
