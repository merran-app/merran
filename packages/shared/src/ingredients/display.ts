import {
  convertAmount,
  type Conversion,
  type UnitSystem,
} from "../units/convert.ts"
import { kitchenAmount } from "../units/kitchen.ts"
import {
  METRIC_UNIT_IDS,
  SPOON_UNIT_IDS,
  UNITS_BY_ID,
  type Unit,
} from "../units/units.ts"
import { countedFood, countedWord } from "./counted.ts"
import {
  amountAnotherWay,
  mainAmount,
  rewriteOtherAmounts,
} from "./other-amounts.ts"
import { parseIngredient, plusAmount, type ParsedIngredient } from "./parse.ts"

const FRACTIONS: [number, string][] = [
  [0, ""],
  [1 / 8, "⅛"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [3 / 8, "⅜"],
  [1 / 2, "½"],
  [5 / 8, "⅝"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
  [7 / 8, "⅞"],
  [1, ""],
]

/**
 * Kitchen-friendly amounts: 1.5 is "1 ½", 0.333 is "⅓", 2.4 is "2 ⅜" (the
 * nearest eighth or third). Metric amounts, big amounts and tiny ones stay
 * decimal.
 */
export function formatQuantity(value: number, { metric = false } = {}) {
  if (!Number.isFinite(value)) return ""
  if (metric || value >= 20 || value < 0.1) {
    const rounded =
      value >= 10 ? Math.round(value) : Math.round(value * 100) / 100
    return String(rounded)
  }
  let whole = Math.floor(value)
  const remainder = value - whole
  let best = FRACTIONS[0]!
  for (const candidate of FRACTIONS) {
    if (Math.abs(candidate[0] - remainder) < Math.abs(best[0] - remainder)) {
      best = candidate
    }
  }
  if (best[0] === 1) {
    whole += 1
    best = FRACTIONS[0]!
  }
  if (!whole) return best[1] || "0"
  return best[1] ? `${whole} ${best[1]}` : String(whole)
}

/** An amount the way it's measured in that unit: whole grams, ml to the nearest 10. */
function formatIn(unitId: string, value: number) {
  if (unitId === "gram") {
    return String(
      value < 10 ? Math.round(value * 2) / 2 || 0.5 : Math.round(value)
    )
  }
  if (unitId === "milliliter") {
    const step = value < 20 ? 1 : value < 100 ? 5 : 10
    return String(Math.round(value / step) * step || 1)
  }
  return formatQuantity(value, { metric: METRIC_UNIT_IDS.has(unitId) })
}

/** "g", "tbsp", "cups": short where there's a short form. */
function unitLabel(unitId: string, plural: boolean) {
  const unit = UNITS_BY_ID.get(unitId)!
  if (unit.id === "cup" || !unit.abbreviation) {
    return plural ? unit.pluralName : unit.name
  }
  return unit.abbreviation
}

/** An ingredient line split for showing: its amount, and the rest of it. */
export type IngredientDisplay = { amount: string; rest: string }

/** A unit as the line writes it, for so many: "cups", "large cloves". */
function unitAsWritten(text: string, known: Unit, plural: boolean) {
  const word = text.match(/[\p{L}.]+$/u)?.[0]
  if (!word) return text
  const before = text.slice(0, -word.length)
  const said = word.toLowerCase()
  const { name, pluralName, aliases } = known
  if (plural) {
    if (said === name) return before + pluralName
    // "packet" is "packets" for more, when that's one of its names.
    return aliases.includes(said) && aliases.includes(`${said}s`)
      ? `${text}s`
      : text
  }
  if (said === pluralName) return before + name
  const one = said.slice(0, -1)
  const spelledOut = said.length > 4 && said.endsWith("s")
  return spelledOut && aliases.includes(one) ? text.slice(0, -1) : text
}

/** An amount and its unit, scaled, in the unit that measures it best. */
function scaledMeasure(
  amount: { quantity: number; quantityMax: number | null; unit: Unit },
  /** The unit as written, with the space before it. */
  text: string,
  factor: number
) {
  const { unit } = amount
  const scaled = amount.quantity * factor
  // "2 heaped tbsp" keeps its spoon: a heaped one isn't a level one.
  const bare = /^\s*(?:fl\.?\s*)?[\p{L}.]+$/u.test(text)
  const best =
    factor === 1 || !bare
      ? { unitId: unit.id, ratio: 1 }
      : kitchenAmount(unit.id, scaled)
  const metric = METRIC_UNIT_IDS.has(unit.id)
  const low = scaled * best.ratio
  const high =
    amount.quantityMax === null
      ? null
      : amount.quantityMax * factor * best.ratio
  const quantity =
    formatQuantity(low, { metric }) +
    (high === null ? "" : `–${formatQuantity(high, { metric })}`)
  const plural = (high ?? low) > 1.001
  if (best.unitId === unit.id) {
    return { quantity, unit: unitAsWritten(text, unit, plural) }
  }
  // Spelled out when the line spells its own out.
  const word = text.trim().toLowerCase()
  const spelledOut = word === unit.name || word === unit.pluralName
  const other = UNITS_BY_ID.get(best.unitId)!
  const label = spelledOut
    ? plural
      ? other.pluralName
      : other.name
    : unitLabel(other.id, plural)
  return { quantity, unit: ` ${label}` }
}

/** Less than ⅛ tsp, near enough, can't be measured: it's a pinch. */
const PINCH_IN_TEASPOONS = 3 / 32

/** The line's other amounts, scaled with it: "(240 ml)" is "(480 ml)". */
function scaledRest(rest: string, unitId: string | null, factor: number) {
  if (factor === 1) return rest
  return rewriteOtherAmounts(rest, mainAmount(unitId), (other) => {
    const { quantity, quantityMax, unit, space, word } = other
    if (unit) {
      if (unit.id === "teaspoon" && quantity * factor < PINCH_IN_TEASPOONS) {
        return "a pinch"
      }
      const shown = scaledMeasure(
        { quantity, quantityMax, unit },
        space + word,
        factor
      )
      return shown.quantity + shown.unit
    }
    const top = (quantityMax ?? quantity) * factor
    const range = quantityMax === null ? "" : `–${formatQuantity(top)}`
    const low = formatQuantity(quantity * factor)
    return low + range + space + countedWord(word, top)
  })
}

/** "1 cup plus 2 tbsp" as one amount in the first unit, when it adds up. */
function withPlus(
  parsed: ParsedIngredient & { quantity: number },
  rest: string
) {
  const plus = plusAmount(rest)
  const unit = parsed.unitId ? UNITS_BY_ID.get(parsed.unitId) : undefined
  const plusUnit = plus ? UNITS_BY_ID.get(plus.unitId) : undefined
  if (!plus || !unit?.toBase || !plusUnit?.toBase) return null
  if (unit.kind !== plusUnit.kind) return null
  return {
    quantity: parsed.quantity + (plus.quantity * plusUnit.toBase) / unit.toBase,
    rest: rest.slice(plus.length),
    /** A smaller unit is added to a bigger one, not "3 tbsp plus 1 cup". */
    smaller: plusUnit.toBase <= unit.toBase,
  }
}

/** Words before an amount that stay when it's scaled: "about 2 cups". */
const ROUGHLY = /^(?:about|approx\.?|approximately|roughly|around|~)\s+/i

/** The amount as written, scaled, the kitchen way ("1 1/2" is "1 ½"). */
function asWritten(
  parsed: ParsedIngredient & { quantity: number },
  parts: NonNullable<ParsedIngredient["parts"]>,
  factor: number
): IngredientDisplay {
  // "a pinch" and "2 dozen" stay as they are unless they're scaled.
  const inWords = !/^\d/.test(parts.quantity) || /dozen/i.test(parts.quantity)
  if (factor === 1 && inWords) {
    return {
      amount: parts.quantity + parts.between + parts.unit,
      rest: parts.rest,
    }
  }

  const roughly = parts.quantity.match(ROUGHLY)?.[0] ?? ""
  const unit = parsed.unitId ? UNITS_BY_ID.get(parsed.unitId) : undefined
  if (!unit) {
    const top = (parsed.quantityMax ?? parsed.quantity) * factor
    const range = parsed.quantityMax === null ? "" : `–${formatQuantity(top)}`
    const rest = scaledRest(parts.rest, null, factor)
    return {
      amount:
        roughly +
        formatQuantity(parsed.quantity * factor) +
        range +
        parts.between,
      rest: factor === 1 ? rest : countedFood(rest, top),
    }
  }

  let { quantity } = parsed
  let rest = parts.rest
  // "1 cup plus 2 tbsp" doubled is 2 ¼ cups, when that can be measured.
  const sum = factor === 1 ? null : withPlus(parsed, rest)
  if (sum?.smaller && parsed.quantityMax === null) {
    const total = kitchenAmount(unit.id, sum.quantity * factor)
    if (total.exact && total.unitId === unit.id) {
      ;({ quantity, rest } = sum)
    }
  }
  rest = scaledRest(rest, unit.id, factor)

  if (factor < 1 && parsed.quantityMax === null && unit.id === "teaspoon") {
    if (quantity * factor < PINCH_IN_TEASPOONS) {
      return {
        amount: "a pinch of",
        rest: rest.replace(/^\.?\s*(?:of\s+)?/, " "),
      }
    }
  }
  const shown = scaledMeasure(
    { quantity, quantityMax: parsed.quantityMax, unit },
    parts.unit,
    factor
  )
  return {
    amount: roughly + shown.quantity + parts.between + shown.unit,
    rest,
  }
}

/** So many grams as grams, or kilograms from 1000; other units as they are. */
function inKilos(conversion: Conversion): Conversion {
  const { quantity, quantityMax, unitId } = conversion
  if (unitId !== "gram" || quantity < 1000) return conversion
  return {
    quantity: quantity / 1000,
    quantityMax: quantityMax === null ? null : quantityMax / 1000,
    unitId: "kilogram",
  }
}

/** The recipe's own amount in the other units: "1 cup (120 g) flour". */
function givenAmount(
  parsed: ParsedIngredient,
  rest: string,
  factor: number,
  system: "metric" | "us"
) {
  const unit = parsed.unitId ? UNITS_BY_ID.get(parsed.unitId) : undefined
  if (!unit || mainAmount(unit.id) !== "measured") return null
  // Already in those units.
  if (METRIC_UNIT_IDS.has(unit.id) === (system === "metric")) return null
  const given = amountAnotherWay(rest, system)
  if (!given) return null
  // A spoon is the same everywhere: only its weight says more.
  if (SPOON_UNIT_IDS.has(unit.id) && given.unit.kind !== "weight") return null
  const plus = plusAmount(given.rest)
  return {
    conversion: inKilos({
      quantity: given.quantity * factor,
      quantityMax:
        given.quantityMax === null ? null : given.quantityMax * factor,
      unitId: given.unit.id,
    }),
    rest: plus ? given.rest.slice(plus.length) : given.rest,
  }
}

/** The amount in metric or US units, or null when it's best as written. */
function converted(
  parsed: ParsedIngredient & { quantity: number },
  parts: NonNullable<ParsedIngredient["parts"]>,
  factor: number,
  system: "metric" | "us"
): IngredientDisplay | null {
  let rest = parts.rest
  let conversion: Conversion | null

  const given = givenAmount(parsed, rest, factor, system)
  if (given) {
    ;({ conversion, rest } = given)
  } else {
    // "1½ cups plus 1 Tbsp. flour": the extra goes in the same amount.
    const sum = withPlus(parsed, rest)
    if (sum) rest = sum.rest
    conversion = convertAmount(
      {
        quantity: (sum?.quantity ?? parsed.quantity) * factor,
        quantityMax:
          parsed.quantityMax === null ? null : parsed.quantityMax * factor,
        unitId: parsed.unitId,
        food: parsed.food,
      },
      system
    )
  }
  if (!conversion) return null

  let amount = formatIn(conversion.unitId, conversion.quantity)
  if (conversion.quantityMax !== null) {
    amount += `–${formatIn(conversion.unitId, conversion.quantityMax)}`
  }
  // Plural by what's shown: 1.06 cups shows as "1 cup".
  const top = conversion.quantityMax ?? conversion.quantity
  const plural = top > 1 && formatIn(conversion.unitId, top) !== "1"
  return {
    amount: `${amount} ${unitLabel(conversion.unitId, plural)}`,
    rest: scaledRest(rest, parsed.unitId, factor),
  }
}

/**
 * Words before an amount that isn't the line's own: "Juice of" in "Juice
 * of 1 lemon", "For serving:" in "For serving: 2 limes".
 */
const BEFORE_AMOUNT =
  /^((?:[\p{L}-]+\s+){0,4}?(?:zest|juice|rind|peel)\s+(?:(?:and|&)\s+(?:zest|juice|rind)\s+)?(?:of|from)\s+|[\p{L}\s-]{2,30}:\s+)(.+)$/iu

/**
 * An ingredient line ready to show: its amount, multiplied by `factor` and
 * in the chosen units, and the rest of the line as written. A line without
 * an amount comes back with an empty `amount`.
 */
export function displayIngredient(
  line: string,
  {
    factor = 1,
    system = "written",
  }: { factor?: number; system?: UnitSystem } = {}
): IngredientDisplay {
  const parsed = parseIngredient(line)
  const { parts, quantity } = parsed
  if (quantity === null || !parts) {
    const led = parsed.text.match(BEFORE_AMOUNT)
    if (!led || (factor === 1 && system === "written")) {
      return { amount: "", rest: parsed.text }
    }
    const { amount, rest } = displayIngredient(led[2]!, { factor, system })
    return { amount: "", rest: led[1]! + amount + rest }
  }
  const withQuantity = { ...parsed, quantity }
  if (system !== "written") {
    const shown = converted(withQuantity, parts, factor, system)
    if (shown) return shown
  }
  return asWritten(withQuantity, parts, factor)
}

/** The line with its amount scaled, as one string. */
export function scaleIngredient(line: string, factor: number) {
  const { amount, rest } = displayIngredient(line, { factor })
  return amount + rest
}
