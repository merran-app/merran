import { expect, test } from "vitest"
import { foodKeyIn, NO_ALIASES } from "./household.ts"
import { covers, kindOf } from "./kinds.ts"
import { lineFoods } from "../list/food.ts"

// What stands in for what: a kind for the food it's a kind of, never the
// other way, and only what's shelved with it.

test("a kind is met by what it's a kind of", () => {
  expect(kindOf("green bell pepper")).toEqual(["bell pepper"])
  expect(kindOf("morton kosher salt")).toEqual(["kosher salt", "salt"])
  // A color said before it.
  expect(kindOf("yellow corn")).toEqual(["corn"])
})

test("the pantry's kind covers a recipe's food, not the other way", () => {
  expect(covers("green bell pepper", "bell pepper")).toBe(true)
  expect(covers("red onion", "onion")).toBe(true)
  expect(covers("bell pepper", "green bell pepper")).toBe(false)
  expect(covers("red bell pepper", "green bell pepper")).toBe(false)
  expect(covers("onion", "onion")).toBe(true)
})

test("not what's made another way, or from it", () => {
  // Dried apricots aren't fresh ones; frozen corn isn't fresh corn.
  expect(covers("dried apricot", "apricot")).toBe(false)
  expect(covers("frozen corn", "corn")).toBe(false)
  expect(covers("dried lime", "lime")).toBe(false)
  // Lemon juice is made from lemons, not a kind of one.
  expect(covers("lemon juice", "lemon")).toBe(false)
  // Ro-Tel has chiles in.
  expect(covers("diced tomato and green chile", "diced tomato")).toBe(false)
})

/** Whether having something, by the name it's kept under, covers a line. */
const atHomeCovers = (have: string, line: string) =>
  lineFoods(line).every((food) => covers(foodKeyIn(have, NO_ALIASES), food.key))

test.each([
  ["Rice crispy", "1 cup wild rice"],
  ["Rice crispy", "1 cup rice, wild"],
  ["Rice crispy", "1 cup rice"],
  ["Rice Krispies Treats", "1 cup rice"],
  // A name no list of foods would have.
  ["Rice Crunchers", "1 cup rice"],
  ["Rice", "1 cup wild rice"],
  ["Wild rice", "1 cup rice"],
  ["Brown rice", "1 cup wild rice"],
  ["Honey Nut Cheerios", "2 tbsp honey"],
  ["Cinnamon Toast Crunch", "1 tsp cinnamon"],
  ["Milk Duds", "1 cup milk"],
  ["Peanut butter cups", "2 tbsp peanut butter"],
  ["Mac and cheese", "1 cup cheese"],
  ["Rice and beans", "1 cup rice"],
  ["Onion rings", "1 onion"],
  ["Egg rolls", "2 eggs"],
  ["Grape Nuts", "1 cup grapes"],
  ["Coconut water", "1 cup water"],
])("%s at home isn't %s", (have, line) => {
  expect(atHomeCovers(have, line)).toBe(false)
})

test.each([
  ["Rice", "1 cup rice"],
  ["Rice 5 lb bag", "1 cup uncooked rice"],
  ["Basmati rice", "1 cup rice"],
  ["Lundberg wild rice blend", "1 cup wild rice"],
  ["Milk 2%", "1 cup milk"],
  ["Chicken breasts, boneless skinless", "2 chicken breasts"],
  ["Chicken breast family pack", "2 chicken breasts"],
  ["Butter unsalted", "2 tbsp butter"],
  ["Cheddar cheese shredded", "1 cup cheddar"],
  ["King Arthur all-purpose flour", "2 cups all-purpose flour"],
  ["Tuna in olive oil", "1 can tuna"],
  ["Half and half", "1/2 cup half-and-half"],
  ["Large eggs (dozen)", "2 eggs"],
  ["Green bell pepper", "1 bell pepper"],
])("%s at home is %s", (have, line) => {
  expect(atHomeCovers(have, line)).toBe(true)
})
