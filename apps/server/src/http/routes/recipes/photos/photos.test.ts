import { APICallError } from "ai"
import sharp from "sharp"
import { afterAll, beforeAll, describe, expect, test } from "vitest"
import type { App } from "../../../../app.ts"
import { Job, WebhookEvent } from "../../../../database/entities/index.ts"
import type { Database } from "../../../../database/orm.ts"
import { forHousehold } from "../../../../database/scope.ts"
import type { MediaMakers } from "../../../../services/ai/media.ts"
import { AppError } from "../../../../core/errors.ts"
import type { AiTarget } from "../../../../services/ai/providers.ts"
import type { JobRunner } from "../../../../services/jobs/runner.ts"
import { stopSignal } from "../../../../services/jobs/stop.ts"
import { fakeAiFetcher, GOOD_KEYS, mockAiModels } from "../../../../test/ai.ts"
import { createTestApp, setUpServer, TestClient } from "../../../../test/app.ts"

/** What AI was asked to picture, and with which key and model. */
const asked: { target: AiTarget; prompt: string }[] = []
let picture: Buffer
/** Pictures that never come, until the job asking is stopped. */
let hang = false
/** An error the image maker throws, once, when a test sets one. */
let failWith: unknown = null

const media: MediaMakers = {
  image: async (target, prompt) => {
    asked.push({ target, prompt })
    if (failWith) {
      const err = failWith
      failWith = null
      throw err
    }
    if (hang) {
      // As the real maker does: it ends with the job's reason, at once if
      // the job was stopped before it got here.
      return new Promise((_resolve, reject) => {
        const stop = stopSignal()
        if (stop?.aborted) {
          reject(stop.reason)
          return
        }
        stop?.addEventListener("abort", () => reject(stop.reason))
      })
    }
    return picture
  },
  speech: () => Promise.reject(new Error("Not in these tests.")),
}

/** OpenAI's answer when it won't make a picture, as AI SDK hands it on. */
function openAiError(statusCode: number, message: string, code: string) {
  return new APICallError({
    message,
    url: "https://api.openai.com/v1/images/generations",
    requestBodyValues: {},
    statusCode,
    responseBody: JSON.stringify({ error: { message, code } }),
    isRetryable: false,
  })
}

let app: App
let close: () => Promise<void>
let database: Database
let jobs: JobRunner
let kyle: TestClient
let serverKeyId: string

beforeAll(async () => {
  picture = await sharp({
    create: { width: 1536, height: 1024, channels: 3, background: "#b85" },
  })
    .png()
    .toBuffer()
  const test = await createTestApp({
    fetcher: fakeAiFetcher(),
    ai: mockAiModels(),
    media,
  })
  ;({ app, close, database, jobs } = test)
  kyle = await setUpServer(app, test.setupCode)
  // The server's OpenAI key, which covers the server admin's own household.
  const key = await kyle.post("/api/settings/server/ai/keys", {
    provider: "openai",
    key: GOOD_KEYS.openai,
  })
  expect(key.status, await key.clone().text()).toBe(201)
  serverKeyId = (await key.json()).id
  // Nothing is delivered: the events recorded are what's read.
  const network = await kyle.patch("/api/settings/server", {
    "webhooks.homeNetwork": "all",
  })
  expect(network.status, await network.clone().text()).toBe(200)
  const hook = await kyle.post("/api/households/current/webhooks", {
    name: "All",
    address: "http://127.0.0.1:9/h",
    events: [],
    everything: true,
    headers: [],
  })
  expect(hook.status, await hook.clone().text()).toBe(201)
  // Off until the server admin turns them on.
  const on = await kyle.patch("/api/settings/server", {
    "photos.enabled": true,
  })
  expect(on.status, await on.clone().text()).toBe(200)
})

afterAll(() => close())

const addRecipe = async (name: string) => {
  const res = await kyle.post("/api/recipes", {
    name,
    description: "Bright and quick.",
    ingredients: [
      "4 chicken thighs",
      "2 lemons",
      "1 tsp salt",
      "2 tbsp olive oil",
    ],
    steps: [
      "Roast the chicken.",
      "Squeeze the lemons over and serve with parsley.",
    ],
  })
  expect(res.status, await res.clone().text()).toBe(201)
  return (await res.json()) as { slug: string }
}

describe("AI photos", () => {
  test("a recipe added without one gets one by itself, in the house style", async () => {
    const { slug } = await addRecipe("Lemon Chicken")
    await jobs.drain()

    const recipe = await (await kyle.get(`/api/recipes/${slug}`)).json()
    expect(recipe.photoByAi).toBe(true)
    expect(recipe.photo).not.toBeNull()
    expect((await kyle.get(recipe.photo.card)).status).toBe(200)

    const [made] = asked
    expect(made!.target).toMatchObject({
      provider: "openai",
      model: "gpt-image-2.6-flare",
    })
    expect(made!.prompt).toContain("A photograph of Lemon Chicken")
    expect(made!.prompt).toContain("Carrara marble")
    expect(made!.prompt).toContain("serve with parsley")
    // Salt and oil don't change how it looks.
    expect(made!.prompt).toMatch(/Made with: chicken thigh(s)?, lemons?\./)
  })

  test("makes another, in the household's style", async () => {
    const saved = await kyle.patch("/api/settings/household", {
      "photos.style": "rustic",
    })
    expect(saved.status, await saved.clone().text()).toBe(200)
    const before = await (await kyle.get("/api/recipes/lemon-chicken")).json()

    const res = await kyle.post("/api/recipes/lemon-chicken/photo/make")
    expect(res.status, await res.clone().text()).toBe(200)
    const after = await res.json()
    expect(after.photoByAi).toBe(true)
    expect(after.photo.card).not.toBe(before.photo.card)
    expect(asked.at(-1)!.prompt).toContain("weathered oak table")
  })

  test("say what went wrong when the provider won't make one", async () => {
    failWith = openAiError(
      400,
      "Your organization must be verified to use the model `gpt-image-2.6-flare`.",
      "invalid_request_error"
    )
    const failed = await kyle.post("/api/recipes/lemon-chicken/photo/make")
    expect(failed.status).toBe(503)
    expect((await failed.json()).error).toMatchObject({
      code: "ai_failed",
      message: "OpenAI answered with an error (400). Try again in a moment.",
    })

    failWith = openAiError(
      429,
      "Rate limit reached for gpt-image-2.6-flare.",
      "rate_limit_exceeded"
    )
    const busy = await kyle.post("/api/recipes/lemon-chicken/photo/make")
    expect(busy.status).toBe(429)
    expect((await busy.json()).error.code).toBe("ai_busy")
  })

  test("never replaces a real photo", async () => {
    const real = await sharp({
      create: { width: 900, height: 900, channels: 3, background: "#4a6" },
    })
      .png()
      .toBuffer()
    await kyle.upload("/api/recipes/lemon-chicken/photo", real, "image/png")
    const res = await kyle.post("/api/recipes/lemon-chicken/photo/make")
    expect(res.status).toBe(409)
    expect((await res.json()).error.code).toBe("has_photo")
  })

  test("a photo made within the wait answers with the recipe", async () => {
    const { slug } = await addRecipe("Quick Soup")
    await jobs.drain()
    const res = await kyle.post(`/api/recipes/${slug}/photo/make`)
    expect(res.status, await res.clone().text()).toBe(200)
    expect(await res.json()).toMatchObject({
      slug,
      photoByAi: true,
      working: [],
    })
  })

  test("a recipe with a real photo still answers 409 at once", async () => {
    const { slug } = await addRecipe("Real Photo Soup")
    await jobs.drain()
    const real = await sharp({
      create: { width: 900, height: 900, channels: 3, background: "#4a6" },
    })
      .png()
      .toBuffer()
    await kyle.upload(`/api/recipes/${slug}/photo`, real, "image/png")
    const before = await database.em.fork().count(Job, {
      kind: "recipes.makePhoto",
    })
    const res = await kyle.post(`/api/recipes/${slug}/photo/make`)
    expect(res.status).toBe(409)
    expect((await res.json()).error.code).toBe("has_photo")
    expect(
      await database.em.fork().count(Job, { kind: "recipes.makePhoto" })
    ).toBe(before)
  })

  test("an error from the image maker reaches the request with its own status", async () => {
    const { slug } = await addRecipe("Out Of Credit Soup")
    await jobs.drain()
    failWith = new AppError(
      "rate_limited",
      "ai_out_of_credit",
      "The AI key is out of credit."
    )
    const res = await kyle.post(`/api/recipes/${slug}/photo/make`)
    expect(res.status).toBe(429)
    expect((await res.json()).error.code).toBe("ai_out_of_credit")
  })

  test("the photo's webhook says who asked for it", async () => {
    const { slug } = await addRecipe("Webhook Soup")
    await jobs.drain()
    const home = (await (await kyle.get("/api/households/current")).json()).id
    const em = () => forHousehold(database.em, home)
    const before = (await em().find(WebhookEvent, {})).length
    const res = await kyle.post(`/api/recipes/${slug}/photo/make`)
    expect(res.status, await res.clone().text()).toBe(200)
    const sent = (
      await em().find(WebhookEvent, {}, { orderBy: { id: "asc" } })
    ).slice(before)
    const photo = sent
      .map((row) => ({ type: row.type, ...row.payload }) as Record<string, any>)
      .find((event) => event.parts?.includes("photo"))
    expect(photo).toMatchObject({
      type: "recipe.updated",
      parts: ["photo"],
      by: { name: "Kyle" },
      via: "app",
    })
  })

  test("makes them for the whole library, when asked", async () => {
    await kyle.patch("/api/settings/server", { "photos.auto": false })
    await addRecipe("Garlic Rice")
    await addRecipe("Tomato Soup")
    await jobs.drain()

    const library = await (await kyle.get("/api/recipes/photos")).json()
    expect(library).toMatchObject({
      missing: 2,
      ready: true,
      why: null,
      style: "rustic",
      run: null,
    })

    const started = await kyle.post("/api/recipes/photos")
    expect(started.status).toBe(202)
    await jobs.drain()
    const done = await (await kyle.get("/api/recipes/photos")).json()
    expect(done.missing).toBe(0)
    expect(done.run).toMatchObject({ status: "done", made: 2, failed: 0 })

    const again = await kyle.post("/api/recipes/photos")
    expect(again.status).toBe(400)
  })

  test("are made only when the server has them on", async () => {
    await kyle.patch("/api/settings/server", { "photos.enabled": false })
    const { slug } = await addRecipe("Pea Soup")
    const res = await kyle.post(`/api/recipes/${slug}/photo/make`)
    expect(res.status).toBe(422)
    expect((await res.json()).error.code).toBe("photos_off")
    const library = await (await kyle.get("/api/recipes/photos")).json()
    expect(library).toMatchObject({ ready: false, why: "off" })
    await kyle.patch("/api/settings/server", { "photos.enabled": true })
  })

  test("say so when the key is out of credit, and pass it over until it's tested", async () => {
    const { slug } = await addRecipe("Lentil Soup")
    await jobs.drain()
    failWith = openAiError(
      429,
      "You exceeded your current quota, please check your plan and billing details.",
      "insufficient_quota"
    )
    const res = await kyle.post(`/api/recipes/${slug}/photo/make`)
    expect(res.status).toBe(503)
    expect((await res.json()).error.code).toBe("ai_out_of_credit")
    const passedOver = await (await kyle.get("/api/recipes/photos")).json()
    expect(passedOver).toMatchObject({ ready: false, why: "noKey" })

    // Topped up and tested in Settings, it's used again.
    const tested = await kyle.post(
      `/api/settings/server/ai/keys/${serverKeyId}/test`
    )
    expect(tested.status, await tested.clone().text()).toBe(200)
    const ready = await (await kyle.get("/api/recipes/photos")).json()
    expect(ready).toMatchObject({ ready: true, why: null })
  })

  // Last: it stops the runner, as Merran does when it shuts down.
  test("a recipe's photo cut off by a restart is made at the next start, not counted as failed", async () => {
    // Made by themselves again, which the library's test turned off.
    await kyle.patch("/api/settings/server", { "photos.auto": true })
    hang = true
    const before = asked.length
    await addRecipe("Bean Salad")
    const photoJob = () =>
      database.em
        .fork()
        .findOneOrFail(
          Job,
          { kind: "recipes.photos" },
          { orderBy: { createdAt: "desc" } }
        )
    jobs.wake()
    // Stopped while it waits for the picture, not on its way there: a job
    // marked running may not have asked yet.
    await expect.poll(() => asked.length, { timeout: 3_000 }).toBe(before + 1)
    await jobs.stop()

    const job = await photoJob()
    expect(job.status).toBe("queued")
    expect(job.result?.failed ?? 0).toBe(0)
  })
})
