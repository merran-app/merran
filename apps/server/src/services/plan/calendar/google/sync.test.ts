import { describe, expect, it, vi } from "vitest"
import {
  connectGoogleCalendar,
  GOOGLE_CALENDAR_SCOPE,
  GoogleCalendarError,
  type GoogleCalendar,
  type GoogleCalendarEvent,
  type GoogleEvent,
} from "./client.ts"
import {
  googleCalendarDescription,
  googleSource,
  syncGoogleCalendar,
} from "./sync.ts"

const source = googleSource("test-household")
const day = "2026-12-09"
const slot = day + ":dinner"

const planned: GoogleCalendarEvent = {
  summary: "Dinner: Soup",
  description: "Use the leftovers",
  start: { dateTime: day + "T18:00:00.000Z" },
  end: { dateTime: day + "T19:00:00.000Z" },
  transparency: "transparent",
  extendedProperties: { private: { merransource: source, merranslot: slot } },
}

function fakeCalendar() {
  const events = new Map<string, GoogleEvent>()
  const owned = new Map<string, GoogleEvent>()
  const calendar: GoogleCalendar = {
    get: async () => ({
      id: "fixture@group.calendar.google.com",
      summary: "Meals",
      description: googleCalendarDescription(source),
    }),
    list: async () =>
      [...owned.values()].filter((row) => row.status !== "cancelled"),
    event: async (id) => {
      const row = events.get(id)
      if (!row) throw new GoogleCalendarError(404)
      return row
    },
    insert: vi.fn(async (id, values) => {
      if (events.has(id)) throw new GoogleCalendarError(409)
      const row = { ...values, id, etag: "first" }
      events.set(id, row)
      owned.set(id, row)
      return row
    }),
    update: vi.fn(async (row, values) => {
      expect(row.etag).toBe(events.get(row.id)?.etag)
      const updated = { ...row, ...values, etag: "next" }
      events.set(row.id, updated)
      owned.set(row.id, updated)
      return updated
    }),
    remove: vi.fn(async (row) => {
      expect(row.etag).toBe(events.get(row.id)?.etag)
      const retired = { id: row.id, status: "cancelled" }
      events.set(row.id, retired)
      owned.set(row.id, retired)
      return undefined
    }),
  }
  return { calendar, events }
}

describe("the Google Calendar mirror", () => {
  it("adds a meal once, updates its time and notes, and leaves other events alone", async () => {
    const { calendar, events } = fakeCalendar()
    events.set("unrelated", {
      id: "unrelated",
      summary: "A personal appointment",
    })
    const expected = new Map([[slot, planned]])
    const run = (preview = false) =>
      syncGoogleCalendar(calendar, source, expected, day, day, preview)
    expect(await run(true)).toEqual({ added: 1, updated: 0, removed: 0 })
    expect(calendar.insert).not.toHaveBeenCalled()
    await run()
    const original = [...events.values()].find((row) => row.id !== "unrelated")!
    expect(await run()).toEqual({ added: 0, updated: 0, removed: 0 })
    expected.set(slot, {
      ...planned,
      description: "Change of plan",
      start: { dateTime: day + "T17:30:00.000Z" },
    })
    expect(await run()).toEqual({ added: 0, updated: 1, removed: 0 })
    expect(calendar.update).toHaveBeenCalledTimes(1)
    expect(events.get(original.id)?.description).toBe("Change of plan")
    expected.clear()
    expect(await run()).toEqual({ added: 0, updated: 0, removed: 1 })
    expect(events.get("unrelated")?.summary).toBe("A personal appointment")
  })

  it("restores a removed meal after a Google tombstone without introducing a duplicate", async () => {
    const { calendar, events } = fakeCalendar()
    const expected = new Map([[slot, planned]])
    await syncGoogleCalendar(calendar, source, expected, day, day)
    await syncGoogleCalendar(calendar, source, new Map(), day, day)
    await syncGoogleCalendar(calendar, source, expected, day, day)
    await syncGoogleCalendar(calendar, source, expected, day, day)
    expect(events.size).toBe(2)
    expect(
      [...events.values()].filter((row) => row.status !== "cancelled")
    ).toHaveLength(1)
  })

  it("refuses to modify another household's calendar", async () => {
    const { calendar } = fakeCalendar()
    calendar.get = async () => ({
      id: "fixture@group.calendar.google.com",
      summary: "Meals",
      description: googleCalendarDescription(googleSource("another-household")),
    })
    await expect(
      syncGoogleCalendar(calendar, source, new Map([[slot, planned]]), day, day)
    ).rejects.toThrow("selected Merran household")
    expect(calendar.insert).not.toHaveBeenCalled()
  })

  it("keeps Google OAuth to the calendar created by the app", async () => {
    const credentials = {
      clientId: "test.apps.googleusercontent.com",
      clientSecret: "example",
      refreshToken: "example",
    }
    const token = (scope: string) =>
      new Response(JSON.stringify({ access_token: "fixture", scope }))
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(token(GOOGLE_CALENDAR_SCOPE))
      .mockResolvedValueOnce(token("https://www.googleapis.com/auth/calendar"))
    await expect(
      connectGoogleCalendar(credentials, fetcher)
    ).resolves.toBeDefined()
    await expect(connectGoogleCalendar(credentials, fetcher)).rejects.toThrow(
      "app-created"
    )
    expect(
      fetcher.mock.calls.every(
        ([url]) => url === "https://oauth2.googleapis.com/token"
      )
    ).toBe(true)
  })
})
