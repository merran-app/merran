import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest"
import type { App } from "../../app.ts"
import { ShoppingItem } from "../../database/entities/index.ts"
import type { Database } from "../../database/orm.ts"
import { ACROSS_HOUSEHOLDS } from "../../database/scope.ts"
import { createTestApp, setUpServer, TestClient } from "../../test/app.ts"
import { enqueue } from "../jobs/jobs.ts"
import type { JobRunner } from "../jobs/runner.ts"
import { boughtBeforeToday } from "./clear-bought.ts"

// What was bought before today comes off the list by itself.

let app: App
let close: () => Promise<void>
let database: Database
let jobs: JobRunner
let kyle: TestClient

type Item = { id: string; name: string; checked: boolean }

/** A time zone where it's midday or so now, whatever the time is here. */
function middayZone() {
  const ahead = 12 - new Date().getUTCHours()
  // Etc's signs are the other way round: Etc/GMT-5 is five hours ahead.
  return ahead === 0
    ? "UTC"
    : `Etc/GMT${ahead > 0 ? "-" : "+"}${Math.abs(ahead)}`
}

const names = async () =>
  ((await (await kyle.get("/api/list")).json()).items as Item[])
    .map((item) => item.name)
    .sort()

const atHome = async () =>
  (
    (await (await kyle.get("/api/pantry")).json()).items as { name: string }[]
  ).map((item) => item.name)

async function typed(text: string, checked: boolean) {
  const res = await kyle.post("/api/list/items", { text })
  expect(res.status, await res.clone().text()).toBe(201)
  const item = (await res.json()) as Item
  if (checked) await kyle.patch(`/api/list/items/${item.id}`, { checked })
  return item
}

/** Makes it a day since something was checked off. */
async function aDayAgo(item: Item) {
  await database.em
    .fork()
    .nativeUpdate(
      ShoppingItem,
      { id: item.id },
      { checkedAt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      ACROSS_HOUSEHOLDS
    )
}

async function runJob() {
  await enqueue(database.em.fork(), { kind: "list.clearBought" })
  await jobs.drain()
}

beforeAll(async () => {
  const test = await createTestApp()
  ;({ app, close, database, jobs } = test)
  kyle = await setUpServer(app, test.setupCode)
  await kyle.patch("/api/households/current", { timeZone: middayZone() })
})

afterAll(() => close())

afterEach(async () => {
  await kyle.post("/api/list/clear", { which: "all" })
  await kyle.post("/api/pantry/clear")
})

describe("when something counts as bought before today", () => {
  const at = (time: string) => new Date(`2026-11-10T${time}:00Z`)
  const evening = new Date("2026-11-09T19:00:00Z")

  test("from four in the morning on the household's clock", () => {
    expect(boughtBeforeToday(evening, "UTC", at("03:59"))).toBe(false)
    expect(boughtBeforeToday(evening, "UTC", at("04:00"))).toBe(true)
    // Still the evening it was bought, in Phoenix.
    expect(boughtBeforeToday(evening, "America/Phoenix", at("04:00"))).toBe(
      false
    )
  })

  test("not today's, and always when nobody knows when", () => {
    expect(boughtBeforeToday(at("09:00"), "UTC", at("20:00"))).toBe(false)
    expect(boughtBeforeToday(null, "UTC", at("20:00"))).toBe(true)
  })
})

describe("the job", () => {
  test("clears what was bought before today, and keeps the rest and the food", async () => {
    await aDayAgo(await typed("milk", true))
    await typed("eggs", true)
    await typed("bananas", false)
    await runJob()
    expect(await names()).toEqual(["bananas", "eggs"])
    expect(await atHome()).toContain("milk")
  })

  test("leaves lists alone where checked things wait for Put away", async () => {
    await kyle.patch("/api/households/current", { putAwayWhenChecked: false })
    try {
      await aDayAgo(await typed("milk", true))
      await runJob()
      expect(await names()).toEqual(["milk"])
    } finally {
      await kyle.patch("/api/households/current", { putAwayWhenChecked: true })
    }
  })
})
