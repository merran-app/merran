import { UNITS_BY_ID } from "./units.ts"

// A scaled amount in the unit it's easiest to measure in: an eighth of a
// cup is 2 tablespoons, and 8 tablespoons are half a cup.

/** What a set of measures has, as parts of one. */
const CUP_PARTS = [0, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4]
const TABLESPOON_PARTS = [0, 1 / 2]
const TEASPOON_PARTS = [0, 1 / 8, 1 / 4, 1 / 2, 3 / 4]

/** Whether an amount is so many wholes and one of the parts, near enough. */
function measures(value: number, parts: readonly number[]) {
  const remainder = value - Math.floor(value)
  return [...parts, 1].some((part) => Math.abs(part - remainder) < 0.01)
}

/** Whether an amount in a unit can be measured as it is. */
const MEASURABLE: Record<string, (value: number) => boolean> = {
  cup: (value) => value > 0.24 && measures(value, CUP_PARTS),
  tablespoon: (value) => value > 0.99 && measures(value, TABLESPOON_PARTS),
  teaspoon: (value) =>
    value < 2.99
      ? value > 0.12 && measures(value, TEASPOON_PARTS)
      : value < 5.99 && measures(value, TABLESPOON_PARTS),
}

/** Where a bigger spoon or a cup takes over, even when it'd measure. */
const ENOUGH: Record<string, number> = { teaspoon: 2.99, tablespoon: 3.99 }

const SPOONS_AND_CUPS = ["cup", "tablespoon", "teaspoon"]

const perUnit = (unitId: string) => UNITS_BY_ID.get(unitId)!.toBase!

function spoonsAndCups(unitId: string, quantity: number) {
  const inUnit = (id: string) => (quantity * perUnit(unitId)) / perUnit(id)
  if (quantity < (ENOUGH[unitId] ?? Infinity) && MEASURABLE[unitId]!(quantity))
    return unitId
  return (
    SPOONS_AND_CUPS.find((id) => MEASURABLE[id]!(inUnit(id))) ??
    // Nothing measures it exactly: the biggest there's a whole one of.
    SPOONS_AND_CUPS.find((id) => inUnit(id) >= 1) ??
    "teaspoon"
  )
}

function ouncesAndPounds(unitId: string, quantity: number) {
  const pounds = unitId === "pound" ? quantity : quantity / 16
  if (unitId === "ounce") {
    return pounds > 0.99 && measures(pounds, CUP_PARTS) ? "pound" : "ounce"
  }
  return pounds > 0.24 && (pounds >= 1 || measures(pounds, CUP_PARTS))
    ? "pound"
    : "ounce"
}

/**
 * The unit to measure a scaled amount in, and how much of it that is. Only
 * spoons, cups, ounces and pounds change; anything else stays as it is.
 */
export function kitchenAmount(unitId: string, quantity: number) {
  let best = unitId
  if (SPOONS_AND_CUPS.includes(unitId)) best = spoonsAndCups(unitId, quantity)
  else if (unitId === "ounce" || unitId === "pound") {
    best = ouncesAndPounds(unitId, quantity)
  }
  const ratio = best === unitId ? 1 : perUnit(unitId) / perUnit(best)
  return {
    unitId: best,
    /** What the amount in the first unit is multiplied by. */
    ratio,
    quantity: quantity * ratio,
    /** Whether spoons and cups measure it exactly. */
    exact: MEASURABLE[best]?.(quantity * ratio) ?? false,
  }
}
