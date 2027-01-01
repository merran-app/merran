import assert from "node:assert/strict"
import test from "node:test"

import { canMakeLess, fewerServings, moreServings } from "./servings-steps.ts"

/** Where a number of taps goes, each from where the last one left it. */
function taps(
  step: (amount: number, countsServings: boolean) => number,
  from: number,
  times: number,
  countsServings = true
) {
  const seen: number[] = []
  let amount = from
  for (let tap = 0; tap < times; tap++) {
    amount = step(amount, countsServings)
    seen.push(amount)
  }
  return seen
}

test("servings go up and down by one", () => {
  assert.deepEqual(taps(moreServings, 1, 5), [2, 3, 4, 5, 6])
  assert.deepEqual(taps(fewerServings, 4, 4), [3, 2, 1, 0.5])
})

test("a half goes back to whole servings", () => {
  assert.deepEqual(taps(moreServings, 0.5, 3), [1, 2, 3])
  assert.deepEqual(taps(moreServings, 2.5, 3), [3, 4, 5])
  assert.deepEqual(taps(fewerServings, 3.5, 3), [3, 2, 1])
})

test("going down and up again comes back to the same servings", () => {
  const down = taps(fewerServings, 4, 3).at(-1)!
  assert.equal(taps(moreServings, down, 3).at(-1), 4)
})

test("a recipe without servings goes by half batches", () => {
  assert.deepEqual(taps(moreServings, 1, 4, false), [1.5, 2, 2.5, 3])
  assert.deepEqual(taps(fewerServings, 2, 3, false), [1.5, 1, 0.5])
})

test("half is the least, and less planned stays as it is", () => {
  assert.equal(fewerServings(0.5, true), 0.5)
  assert.equal(fewerServings(0.25, true), 0.25)
  assert.equal(canMakeLess(0.5), false)
  assert.equal(canMakeLess(1), true)
})

test("what division leaves over doesn't make an extra step", () => {
  assert.equal(moreServings(2.9999999999, true), 4)
  assert.equal(fewerServings(3.0000000001, true), 2)
})
