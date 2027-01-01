// "1 egg" doubled is "2 eggs". Only for foods counted one by one, by name:
// English only, and a word that isn't here stays as the recipe has it.

const PLURALS = new Map<string, string>()
for (const word of (
  "egg yolk white onion shallot scallion carrot parsnip turnip beet " +
  "cucumber eggplant pepper jalapeño jalapeno chili lemon lime orange " +
  "apple pear banana avocado plum fig date clove breast thigh drumstick " +
  "fillet filet steak chop sausage tortilla bun roll bagel stalk rib stem " +
  "sprig rack thumb knob olive pickle mushroom leek"
).split(" ")) {
  PLURALS.set(word, `${word}s`)
}
for (const word of ["potato", "tomato", "mango", "peach", "radish"]) {
  PLURALS.set(word, `${word}es`)
}
PLURALS.set("leaf", "leaves")

const SINGULARS = new Map([...PLURALS].map(([one, many]) => [many, one]))

/** A counted food's word for so many of it: "egg" for 2 is "eggs". */
export function countedWord(word: string, quantity: number) {
  const key = word.toLowerCase()
  const other = quantity > 1 ? PLURALS.get(key) : SINGULARS.get(key)
  return other ? word[0] + other.slice(1) : word
}

/** Said after the food without a comma: "onion chopped". */
const DONE = /^(?:finely|roughly|thinly|coarsely|[a-z]+ed|cut)$/i

/** How something's counted, before what it is: "1 stalk celery". */
const COUNTED_IN =
  /^(?:stalk|rib|leaf|leave|stem|sprig|clove|fillet|filet|rack|thumb|knob)s?$/i

/**
 * The words after a count, for so many: " large egg, beaten" for 2 is
 * " large eggs, beaten". Only the word that's counted changes, so "lemon
 * wedge" stays.
 */
export function countedFood(rest: string, quantity: number) {
  const end = rest.search(/[,;:()+/]|\s(?:and|or|plus|with|of|for|to)\s/i)
  const said = end === -1 ? rest : rest.slice(0, end)
  const words = [...said.matchAll(/[\p{L}-]+/gu)]
  let at = words.length - 1
  while (at > 0 && DONE.test(words[at]![0])) at--
  if (words[0] && COUNTED_IN.test(words[0][0])) at = 0
  const word = words[at]
  if (!word) return rest
  return (
    rest.slice(0, word.index) +
    countedWord(word[0], quantity) +
    rest.slice(word.index + word[0].length)
  )
}
