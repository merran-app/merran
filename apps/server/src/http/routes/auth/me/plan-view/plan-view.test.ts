import { afterAll, beforeAll, expect, test } from "vitest"
import type { App } from "../../../../../app.ts"
import {
  account,
  createTestApp,
  inviteToken,
  join,
  setUpServer,
  TestClient,
} from "../../../../../test/app.ts"

let app: App
let close: () => Promise<void>
let owner: TestClient
let member: TestClient

beforeAll(async () => {
  const setup = await createTestApp()
  ;({ app, close } = setup)
  owner = await setUpServer(app, setup.setupCode)
  member = await join(app, await inviteToken(owner), account("member"))
})

afterAll(() => close())

test("saves the signed-in person's default plan view and keeps their other settings", async () => {
  expect((await (await owner.get("/api/auth/me")).json()).planView).toBe("week")
  expect(
    (await owner.patch("/api/auth/me/language", { language: "de" })).status
  ).toBe(200)
  const updated = await owner.patch("/api/auth/me/plan-view", {
    planView: "agenda",
  })
  expect(updated.status).toBe(200)
  expect(await updated.json()).toMatchObject({
    planView: "agenda",
    language: "de",
  })
  expect(await (await owner.get("/api/auth/me")).json()).toMatchObject({
    planView: "agenda",
  })
  expect(await (await member.get("/api/auth/me")).json()).toMatchObject({
    planView: "week",
  })
  expect(
    (await owner.patch("/api/auth/me/plan-view", { planView: "calendar" }))
      .status
  ).toBe(400)
  expect(
    (
      await new TestClient(app).patch("/api/auth/me/plan-view", {
        planView: "agenda",
      })
    ).status
  ).toBe(401)
})
