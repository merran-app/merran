import { METRIC_UNIT_IDS, UNITS_BY_ID, type Unit } from "../units/units.ts"
import { findUnit, NUMBER, parseNumber } from "./parse.ts"

// The amounts in a line besides its first: "plus 2 tbsp", "(240 ml)",
// "(about 2 lemons)". They scale with it, unless they're the size of each.

/** An amount to write again, with the word after it as it was written. */
export type Written = {
  quantity: number
  quantityMax: number | null
  unit: Unit | null
  /** The space before the unit, or the word, and how it's written. */
  space: string
  word: string
}

/** The amount as it should be, or null to leave it as it was. */
type Write = (amount: Written) => string | null

/** What the line's own amount is: measured, so many, or so many packs. */
export type MainAmount = "measured" | "count" | "pack"

const PACKS = new Set(
  (
    "can jar box bag bottle container carton tub envelope block loaf sleeve " +
    "sheet package"
  ).split(" ")
)

export function mainAmount(unitId: string | null): MainAmount {
  if (!unitId) return "count"
  if (UNITS_BY_ID.get(unitId)?.toBase || unitId === "stick") return "measured"
  return PACKS.has(unitId) ? "pack" : "count"
}

const AMOUNT = String.raw`(?<!\d\/|[\d.])(${NUMBER})(?:\s*(?:-|–|—|to|or)\s*(${NUMBER}))?(?![\d/]|[.,]\d|\s*[-–%°])(?:(\s*)(fl\.?\s*oz\b\.?|\p{L}+\.?))?`

/** What a count isn't of: lengths, times, temperatures, and the like. */
const NOT_COUNTED =
  /^(?:in|inch|inches|cm|mm|centimet(?:er|re)s?|min|mins|minutes?|seconds?|hrs?|hours?|days?|nights?|weeks?|degrees?|f|percent|count|more|parts?|times?|x|each|per|to|of)$/i

const ROUGH = String.raw`about|approx\.?|approximately|roughly|around|from|total(?:\s+of)?`

/** Words that lead to another amount of the whole: "plus 2 tbsp". */
const ADDED = String.raw`(?:\b(?:plus|minus|less|and|or|with)\s+|\+\s*)(?:an?\s+(?:additional|extra)\s+)?`

/** A sentence about the food: "½ onion yields 1 cup". It stays true. */
const SAYS = /\b(?:yields?|makes?|gives?|equals?|weighs?)\b/i

/** The size of each, which stays: "(6 oz each)". */
const EACH = /\b(?:each|per|apiece)\b/i

/** Writes the amount a match of AMOUNT found, or leaves it. */
function rewrite(
  found: string,
  [low, high, space = "", word = ""]: (string | undefined)[],
  write: Write,
  counts: boolean
) {
  const quantity = parseNumber(low!)
  const unit = findUnit(word.replace(/\s+/g, " ")) ?? null
  // "180 C" is an oven, not cups.
  if (word === "C" && quantity >= 30) return found
  if (!unit && (!counts || NOT_COUNTED.test(word))) return found
  return (
    write({
      quantity,
      quantityMax: high ? parseNumber(high) : null,
      unit,
      space,
      word,
    }) ?? found
  )
}

/** Each amount with a unit written again, and each one a word leads to. */
function rewriteAll(text: string, write: Write) {
  const led = new RegExp(
    `(${ADDED}|(?:\\b(?:${ROUGH})|~)\\s*)?${AMOUNT}`,
    "giu"
  )
  return text.replace(led, (found, lead: string | undefined, ...rest) => {
    const amount = found.slice(lead?.length ?? 0)
    return (lead ?? "") + rewrite(amount, rest.slice(0, 4), write, !!lead)
  })
}

const isRough = new RegExp(`\\b(?:${ROUGH})(?![a-z])|~`, "i")
const isAdded = new RegExp(`^\\s*${ADDED}`, "i")

/** What's in brackets, when it's about the whole amount and not each. */
function rewriteBracket(inside: string, main: MainAmount, write: Write) {
  if (EACH.test(inside) || SAYS.test(inside)) return inside
  const ofAll =
    main === "measured" || isRough.test(inside) || isAdded.test(inside)
  if (ofAll) return rewriteAll(inside, write)
  // "4 chicken breasts (6 oz)" is each; "2 onions (2 cups chopped)" is all.
  return main === "count"
    ? rewriteAll(inside, (amount) =>
        amount.unit?.kind === "volume" ? write(amount) : null
      )
    : inside
}

/** What's outside brackets: only amounts another word or a slash leads to. */
function rewriteOutside(text: string, main: MainAmount, write: Write) {
  const leads = [ADDED, String.raw`(?:\b(?:${ROUGH})|~)\s*`]
  // "4 tbsp butter, 2 tbsp of it melted": only when the line is measured.
  if (main === "measured") leads.push(String.raw`[,;:]\s*`)
  const led = new RegExp(`(^\\s*\\/\\s*|${leads.join("|")})${AMOUNT}`, "giu")
  return text.replace(
    led,
    (found: string, lead: string, ...rest: (string | number)[]) => {
      const at = rest[4] as number
      const added = isAdded.test(lead)
      const clause = text.slice(at + found.length).split(/[,;]/)[0]!
      // "about 6 oz each", but "and 1 tsp each thyme and oregano".
      if (!added && EACH.test(clause)) return found
      const counts = added || isRough.test(lead)
      const groups = rest.slice(0, 4) as (string | undefined)[]
      return lead + rewrite(found.slice(lead.length), groups, write, counts)
    }
  )
}

/**
 * The rest of a line with its other amounts written again by `write`: the
 * ones that are of the whole line, not the size of each ("4 fillets (6 oz
 * each)", "1 can (15 oz)").
 */
export function rewriteOtherAmounts(
  rest: string,
  main: MainAmount,
  write: Write
) {
  return rest
    .split(/(\([^()]*\))/)
    .map((part, index, parts) => {
      if (index % 2 === 0) return rewriteOutside(part, main, write)
      // "or 1 (28 oz) can": the size of that one.
      if (/[\d½⅓⅔¼¾]\s*$/.test(parts[index - 1]!)) return part
      return `(${rewriteBracket(part.slice(1, -1), main, write)})`
    })
    .join("")
}

/** What's left of brackets that only say the amount another way. */
const ONLY_AMOUNTS = new RegExp(
  `^[\\s/,;=~]*(?:(?:${ROUGH}|packed)[\\s/,;=~]*)*$`,
  "i"
)

/**
 * The same amount in metric or US units, when the line gives it: 240 ml in
 * "1 cup (240 ml) milk" or "1 cup / 240 ml milk". With the rest of the
 * line without it.
 */
export function amountAnotherWay(rest: string, system: "metric" | "us") {
  const fits = (unit: Unit | null) =>
    unit?.toBase != null &&
    METRIC_UNIT_IDS.has(unit.id) === (system === "metric")
  const places = [
    ...rest.matchAll(/\s*\(([^()]*)\)/g),
    ...rest.matchAll(new RegExp(`^\\s*\\/\\s*(${AMOUNT})`, "giu")),
  ]
  for (const place of places) {
    const amounts: Written[] = []
    const left = rewriteAll(place[1]!, (amount) => {
      amounts.push(amount)
      return amount.unit ? "" : "?"
    })
    const amount = amounts.find(({ unit }) => fits(unit))
    if (!amount?.unit || !ONLY_AMOUNTS.test(left)) continue
    return {
      quantity: amount.quantity,
      quantityMax: amount.quantityMax,
      unit: amount.unit,
      rest:
        rest.slice(0, place.index) + rest.slice(place.index + place[0].length),
    }
  }
  return null
}
