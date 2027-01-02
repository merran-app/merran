import { singular, locateFood } from "./vocabulary.ts"

// Whether a name is a food's, or only has one in it (docs/foods.md). Having
// "Rice crispy" at home isn't having rice, and counting it as rice leaves
// the rice off the list, so the pantry and the list need every word after
// the food accounted for. When in doubt it's a food of its own: buying
// something twice is a smaller mistake than not having it.

/** Words after a food that say how it's sold, cut or kept, not another food. */
const STILL_IT = new Set(
  `
  fresh frozen dried dry canned raw cooked uncooked precooked leftover
  ripe organic natural pure plain original regular classic unflavored
  chopped minced diced sliced peeled cubed halved quartered grated shredded
  crushed ground trimmed rinsed drained crumbled torn melted softened seeded
  deseeded pitted cored cut washed cleaned split zested juiced sifted beaten
  toasted roasted smoked cured uncured salted unsalted sweetened unsweetened
  boneless skinless seedless bone skin on off in
  extra large medium small jumbo mini baby big thick thin thinly finely
  roughly coarse coarsely fine whole half long short grain
  red green yellow white black brown purple orange golden dark light
  low reduced no non fat lowfat nonfat sodium sugar free added salt
  hot mild sweet sharp aged
  blend medley bulb clove stalk stick head bunch leaf sprig fillet filet
  breast thigh leg wing tender tenderloin piece slice chunk wedge cube half
  floret spear heart kernel strip
  bag box can tin jar bottle carton container pack packet package pouch tub
  tube case loaf dozen family size value bulk
  tablespoon tbsp teaspoon tsp ounce oz pound lb gram g kilogram kg
  milliliter ml liter litre l gallon quart pint fl ct count
  `
    .trim()
    .split(/\s+/)
    .map(singular)
)

/** Whether a word after a food, at its place, only says more about it. */
function stillIt(word: string, at: number, words: readonly string[]) {
  // "Milk 1 cup" is an amount; "peanut butter cups" are candy.
  if (word === "cup") return /\d/.test(words[at - 1] ?? "")
  return /\d/.test(word) || STILL_IT.has(word)
}

/**
 * Whether a name says more than the food in it: words after the food that
 * Merran can't account for ("rice crispy bites", "honey nut cheerios"), or
 * another thing with it ("mac and cheese", "rice and beans").
 */
export function saysMoreThanFood(name: string): boolean {
  const found = locateFood(name)
  if (!found) return false
  return found.before.includes("and") || !found.after.every(stillIt)
}
