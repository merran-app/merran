// What − and + do to a recipe's servings. Servings go by whole numbers, so
// from 2½ the next is 3, not 3½, and only below one do they go to a half. A
// recipe that doesn't say how many it serves goes by half batches: 1½×.

/** The fewest the buttons go to. */
const FEWEST = 0.5

/** Rounds off what division leaves, before counting to the next step. */
const tidy = (amount: number) => Math.round(amount * 1000) / 1000

/** The next amount up: from a part of a serving, to the next whole one. */
export function moreServings(amount: number, countsServings: boolean) {
  const now = tidy(amount)
  if (countsServings && now >= 1) return Math.floor(now) + 1
  return Math.floor(now * 2) / 2 + 0.5
}

/** The next amount down, to half a serving or half a batch. */
export function fewerServings(amount: number, countsServings: boolean) {
  const now = tidy(amount)
  // Less than the buttons go to was planned that way: it stays.
  if (now <= FEWEST) return amount
  if (countsServings && now > 1) return Math.ceil(now) - 1
  return Math.ceil(now * 2) / 2 - 0.5
}

/** Whether there's a step down from here. */
export const canMakeLess = (amount: number) => tidy(amount) > FEWEST
