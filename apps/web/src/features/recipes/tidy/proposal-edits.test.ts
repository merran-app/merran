import assert from "node:assert/strict"
import { test } from "node:test"
import { editErrors, selectedEdits } from "./proposal-edits.ts"

test("sends only the sections picked, one line each", () => {
  const edits = selectedEdits(
    {
      ingredients: "2 cups rice\n\n  1 onion  \r\n",
      steps: "Fry the onion.",
      notes: "Left out",
    },
    new Set(["ingredients", "steps"])
  )
  assert.deepEqual(edits, {
    ingredients: ["2 cups rice", "1 onion"],
    steps: ["Fry the onion."],
  })
})

test("ends a tag at a comma, as the tags field does", () => {
  const edits = selectedEdits(
    { tags: "quick, easy\nweeknight,\n" },
    new Set(["tags"])
  )
  assert.deepEqual(edits.tags, ["quick", "easy", "weeknight"])
})

test("an emptied description or note is no description or note", () => {
  const edits = selectedEdits(
    { description: "   ", notes: "" },
    new Set(["description", "notes"])
  )
  assert.deepEqual(edits, { description: null, notes: null })
})

test("names the line the server refused, by what was sent", () => {
  const long = "x".repeat(80)
  const errors = editErrors(
    {
      "edits.tags.1": "Keep tags under 40 characters.",
      "edits.description": "Keep it under 2,000 characters.",
      sections: "Pick something to apply.",
    },
    { tags: ["quick", long], description: "A long one" }
  )
  assert.deepEqual(errors, {
    tags: {
      message: "Keep tags under 40 characters.",
      line: `${"x".repeat(59)}…`,
    },
    description: {
      message: "Keep it under 2,000 characters.",
      line: undefined,
    },
  })
})
