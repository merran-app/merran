import { afterAll, beforeAll, expect, test } from "vitest"
import {
  fakeAiFetcher,
  GOOD_KEYS,
  mockAiModels,
} from "../../../../../test/ai.ts"
import {
  createTestApp,
  setUpServer,
  type TestClient,
} from "../../../../../test/app.ts"

const german = {
  name: "Kartoffelsuppe",
  ingredients: ["# Suppe", "2 Kartoffeln"],
  steps: ["Die Kartoffeln 20 Minuten kochen."],
  notes: "Warm servieren.",
  tags: ["Winter"],
  servings: 2,
}
const english = {
  name: "Potato soup",
  description: null,
  notes: "Serve warm.",
  ingredients: ["# Soup", "2 potatoes"],
  steps: ["Boil the potatoes for 20 minutes."],
  summary: "Translated to English.",
}
let answer = english
let client: TestClient
let close: () => Promise<void>
let prompt = ""

beforeAll(async () => {
  const fixture = await createTestApp({
    fetcher: fakeAiFetcher(),
    ai: mockAiModels(undefined, [], undefined, (call) => {
      prompt = JSON.stringify(call.prompt)
      if (prompt.includes("Keep the original recipe language")) {
        return JSON.stringify({
          summary: "Schritt gekürzt.",
          steps: ["Kartoffeln 20 Minuten kochen."],
          ingredients: null,
          tags: null,
          description: null,
          servings: null,
          prepMinutes: null,
          cookMinutes: null,
          totalMinutes: null,
          marks: null,
          foods: null,
        })
      }
      return JSON.stringify(answer)
    }),
  })
  close = fixture.close
  client = await setUpServer(fixture.app, fixture.setupCode)
  const key = await client.post("/api/settings/server/ai/keys", {
    provider: "anthropic",
    key: GOOD_KEYS.anthropic,
  })
  expect(key.status).toBe(201)
})
afterAll(() => close())

test("translates only on request, and applies selected sections", async () => {
  const made = await client.post("/api/recipes", german)
  expect(made.status).toBe(201)
  const { id } = await made.json()
  const path = `/api/recipes/${id}`
  const tidy = await client.post(`${path}/tidy`, { sections: ["steps"] })
  expect(tidy.status, await tidy.clone().text()).toBe(200)
  expect(prompt).toContain("Never translate recipe content during tidy up")
  expect((await tidy.json()).proposal.after.steps).toEqual([
    "Kartoffeln 20 Minuten kochen.",
  ])
  const res = await client.post(`${path}/translate`, { language: "en" })
  expect(res.status, await res.clone().text()).toBe(200)
  const { proposal } = await res.json()
  expect(prompt).toContain("Translate the recipe to English")
  expect(proposal.sections).toEqual(["name", "ingredients", "steps", "notes"])
  expect((await (await client.get(path)).json()).name).toBe(german.name)
  const applied = await client.post(`/api/proposals/${proposal.id}/apply`, {
    sections: ["name", "ingredients", "steps"],
  })
  expect(applied.status, await applied.clone().text()).toBe(200)
  const { recipe } = await applied.json()
  expect(recipe).toMatchObject({
    name: english.name,
    notes: german.notes,
    servings: 2,
    tags: ["Winter"],
    ingredients: [{ text: "2 potatoes", section: "Soup" }],
    steps: [{ text: english.steps[0] }],
  })
  const versions = await client.get(`${path}/versions`)
  expect(versions.status).toBe(200)
  expect(await versions.json()).not.toHaveLength(0)
})

test("rejects a translation that changes quantities or the section layout", async () => {
  const made = await client.post("/api/recipes", {
    ...german,
    name: "Andere Suppe",
  })
  const { id } = await made.json()
  answer = { ...english, ingredients: ["# Soup", "4 potatoes"] }
  const res = await client.post(`/api/recipes/${id}/translate`, {
    language: "en",
  })
  expect(res.status, await res.clone().text()).toBe(503)
  expect((await res.json()).error.code).toBe("incomplete_recipe_translation")
})
