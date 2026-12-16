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

test("bulk translation skips matching or unknown languages and defaults to review", async () => {
  let aiCalls = 0
  const fixture = await createTestApp({
    fetcher: fakeAiFetcher(),
    ai: mockAiModels(undefined, [], undefined, (call) => {
      if (
        JSON.stringify(call.prompt).includes("Translate the recipe to English")
      ) {
        aiCalls++
      }
      return JSON.stringify(english)
    }),
  })
  try {
    const owner = await setUpServer(fixture.app, fixture.setupCode)
    const key = await owner.post("/api/settings/server/ai/keys", {
      provider: "anthropic",
      key: GOOD_KEYS.anthropic,
    })
    expect(key.status).toBe(201)
    const candidate = {
      ...german,
      steps: [
        "Die Kartoffeln schälen und in Würfel schneiden. Die Zwiebel in Butter glasig dünsten. Mit der Gemüsebrühe ablöschen und alles 20 Minuten kochen lassen.",
      ],
    }
    const created = await owner.post("/api/recipes", candidate)
    expect(created.status).toBe(201)
    const original = await created.json()
    const second = await owner.post("/api/recipes", {
      ...candidate,
      name: "Kartoffelsuppe mit Zwiebeln",
    })
    expect(second.status).toBe(201)
    const nextRecipe = await second.json()
    expect((await owner.post("/api/recipes", german)).status).toBe(201)
    const already = await owner.post("/api/recipes", {
      name: "Vegetable soup",
      ingredients: ["2 potatoes"],
      steps: [
        "Peel the potatoes and cut them into chunks. Soften the onion in butter, then pour in the stock and bring everything to a simmer. Cook until the potatoes are tender.",
      ],
    })
    expect(already.status).toBe(201)
    const queued = await owner.post("/api/recipes/translate", {
      language: "en",
    })
    expect(queued.status, await queued.clone().text()).toBe(202)
    const run = await queued.json()
    const duplicate = await owner.post("/api/recipes/translate", {
      language: "en",
    })
    expect((await duplicate.json()).id).toBe(run.id)
    const conflicting = await owner.post("/api/recipes/translate", {
      language: "en",
      mode: "apply",
    })
    expect(conflicting.status).toBe(409)
    expect(
      (await owner.post("/api/recipes/tidy", { mode: "apply" })).status
    ).toBe(409)
    await fixture.jobs.drain()
    const { runs } = await (await owner.get("/api/recipes/tidy")).json()
    expect(runs).toContainEqual(
      expect.objectContaining({
        id: run.id,
        language: "en",
        mode: "review",
        done: 4,
        suggested: 2,
        fine: 2,
      })
    )
    const proposals = await (await owner.get("/api/proposals")).json()
    expect(proposals.proposals).toHaveLength(2)
    expect(
      (await (await owner.get(`/api/recipes/${original.id}`)).json()).name
    ).toBe(german.name)
    expect(aiCalls).toBe(2)
    const reviewPath = `/api/recipes/tidy/${run.id}/review`
    const pending = await owner.get(reviewPath)
    expect(pending.status, await pending.clone().text()).toBe(200)
    const first = await pending.json()
    expect(first.remaining).toBe(2)
    expect(first.proposal.recipe.id).toBe(original.id)
    expect(
      (await owner.post(`/api/proposals/${first.proposal.id}/dismiss`)).status
    ).toBe(200)
    const next = await (await owner.get(reviewPath)).json()
    expect(next.remaining).toBe(1)
    expect(next.proposal.recipe.id).toBe(nextRecipe.id)
    const edited = await owner.post(
      `/api/proposals/${next.proposal.id}/apply`,
      {
        sections: ["name", "ingredients", "steps"],
        edits: {
          name: "Potato and onion soup",
          ingredients: ["# Soup", "2 potatoes", "Salt"],
        },
      }
    )
    expect(edited.status, await edited.clone().text()).toBe(200)
    expect((await edited.json()).recipe).toMatchObject({
      name: "Potato and onion soup",
      notes: german.notes,
      ingredients: [{ text: "2 potatoes" }, { text: "Salt" }],
    })
    expect(await (await owner.get(reviewPath)).json()).toMatchObject({
      proposal: null,
      remaining: 0,
    })

    const automated = await owner.post("/api/recipes/translate", {
      language: "en",
      mode: "apply",
    })
    expect(automated.status, await automated.clone().text()).toBe(202)
    const automatic = await automated.json()
    await fixture.jobs.drain()
    const done = await owner.get(`/api/recipes/tidy/${automatic.id}/review`)
    expect(await done.json()).toMatchObject({
      run: { mode: "apply", applied: 1, suggested: 0, fine: 3, failed: 0 },
      remaining: 0,
    })
    expect(
      (await (await owner.get(`/api/recipes/${original.id}`)).json()).name
    ).toBe(english.name)
    const [previous] = await (
      await owner.get(`/api/recipes/${original.id}/versions`)
    ).json()
    expect(previous.name).toBe(german.name)
    const restore = await owner.post(
      `/api/recipes/${original.id}/versions/${previous.id}/restore`
    )
    expect(restore.status).toBe(200)
    expect((await restore.json()).name).toBe(german.name)
    expect(aiCalls).toBe(3)
  } finally {
    await fixture.close()
  }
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
