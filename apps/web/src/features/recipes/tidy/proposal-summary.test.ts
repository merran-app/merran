import assert from "node:assert/strict"
import { test } from "node:test"
import type { TFunction } from "i18next"
import { summaryOf } from "./proposal-summary.ts"

// Stands in for i18next: the key, and what was put into it.
const t = ((key: string, options?: Record<string, unknown>) =>
  options?.sections
    ? `${key}: ${String(options.sections)}`
    : key) as unknown as TFunction

const tidy = {
  kind: "tidy" as const,
  summary: "Split a long step and added tags.",
  sections: ["steps" as const, "tags" as const],
}

test("shows tidy up's own words to people reading its language", () => {
  const german = {
    ...tidy,
    summary: "Einen langen Schritt geteilt.",
    payload: { language: "de" },
  }
  assert.equal(summaryOf(german, "de", t), "Einen langen Schritt geteilt.")
  assert.equal(
    summaryOf({ ...tidy, payload: { language: "en" } }, "en", t),
    "Split a long step and added tags."
  )
})

test("names the sections for anyone reading another language", () => {
  assert.equal(
    summaryOf({ ...tidy, payload: { language: "en" } }, "de", t),
    "recipes.tidy.changes: recipes.tidy.sections.steps und recipes.tidy.sections.tags"
  )
})

test("takes an older suggestion's summary as English", () => {
  assert.equal(summaryOf({ ...tidy, payload: null }, "en", t), tidy.summary)
  assert.match(summaryOf({ ...tidy, payload: null }, "de", t), /^recipes/)
})

test("leaves other suggestions' summaries as they are", () => {
  const note = { ...tidy, kind: "note" as const, payload: null }
  assert.equal(summaryOf(note, "de", t), tidy.summary)
})
