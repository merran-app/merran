import { clockIn } from "@merran/shared"
import type { EntityManager } from "@mikro-orm/sql"
import { Household, ShoppingItem } from "../../database/entities/index.ts"
import { ACROSS_HOUSEHOLDS, forHousehold } from "../../database/scope.ts"
import { inHouseholdTransaction } from "../../database/transactions.ts"
import { putsAwayWhenChecked } from "../households/households.ts"
import type { JobHandler } from "../jobs/runner.ts"
import { clearItems } from "./list.ts"

// The list clears itself: the app takes bought things off when the shopping
// is done, and this takes off whatever is left the night after, such as a
// trip nobody finished, or things checked off from the browser extension.
// Only where checking off puts food away. Otherwise what's checked is still
// waiting for Put away, and clearing it would lose what was bought.

/** When a household's night is over: late shopping stays until then. */
const CLEAR_HOUR = 4

/** Whether something checked off then was bought before today, by the household's clock. */
export function boughtBeforeToday(
  checkedAt: Date | null,
  timeZone: string,
  now = new Date()
) {
  const clock = clockIn(timeZone, now)
  if (clock.hour < CLEAR_HOUR) return false
  return !checkedAt || clockIn(timeZone, checkedAt).today < clock.today
}

/** Takes what a household bought before today off its lists. Says how many. */
async function clearBought(
  em: EntityManager,
  household: Household,
  now: Date
): Promise<number> {
  return inHouseholdTransaction(em, household.id, async (tx) => {
    const checked = await tx.find(ShoppingItem, { checked: true })
    const old = checked.filter((item) =>
      boughtBeforeToday(item.checkedAt ?? null, household.timeZone, now)
    )
    if (old.length === 0) return 0
    await clearItems(tx, household.id, old)
    return old.length
  })
}

/** Every half hour: each household whose night is over has its lists cleared. */
export const clearBoughtJob: JobHandler = {
  kind: "list.clearBought",
  lane: "quick",
  async run({ em, deps }) {
    const now = new Date()
    const checked = await em.find(
      ShoppingItem,
      { checked: true },
      { ...ACROSS_HOUSEHOLDS, fields: ["household", "checkedAt"] }
    )
    const households = await em.find(Household, {
      id: { $in: [...new Set(checked.map((item) => item.household.id))] },
    })
    let cleared = 0
    for (const household of households) {
      if (!putsAwayWhenChecked(household.settings)) continue
      const scoped = forHousehold(deps.database.em, household.id)
      const count = await clearBought(scoped, household, now)
      if (count === 0) continue
      cleared += count
      for (const area of ["list", "pantry"] as const) {
        deps.events.changed(household.id, { area, by: null, client: null })
      }
    }
    return { cleared }
  },
}
