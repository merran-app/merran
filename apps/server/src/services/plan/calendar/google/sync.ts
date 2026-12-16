import { createHash } from "node:crypto"
import { isDay, MEALS } from "@merran/shared"
import { calendarDishName, type calendarSlots } from "../slots.ts"
import {
  GoogleCalendarError,
  type GoogleCalendar,
  type GoogleCalendarEvent,
  type GoogleEvent,
} from "./client.ts"

const GENERATIONS = 16
const hash = (value: string) => createHash("sha256").update(value).digest("hex")

/** Bind a destination without publishing a household's database ID. */
export function googleSource(householdId: string) {
  return hash(`merran:google-calendar:${householdId}`)
}

export function googleCalendarDescription(source: string) {
  return `A calendar managed by Merran. Source: ${source}.`
}

const eventId = (source: string, slot: string, generation: number) =>
  `merran${hash(`${source}:${slot}:${generation}`)}`

function escapeNote(note: string) {
  return note
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}

/** Google receives the meal, its time and notes entered on the plan. */
export function googleEvents(
  slots: Awaited<ReturnType<typeof calendarSlots>>,
  source: string
) {
  const events = new Map<string, GoogleCalendarEvent>()
  for (const { day, meal, start, end, dishes } of slots) {
    const slot = `${day}:${meal}`
    const label = meal.charAt(0).toUpperCase() + meal.slice(1)
    const notes = dishes.flatMap((dish) =>
      dish.note ? [escapeNote(dish.note)] : []
    )
    events.set(slot, {
      summary: `${label}: ${dishes.map(calendarDishName).join(" + ")}`,
      description: notes.join("\n"),
      start: { dateTime: start.toISOString() },
      end: { dateTime: end.toISOString() },
      transparency: "transparent",
      extendedProperties: {
        private: { merransource: source, merranslot: slot },
      },
    })
  }
  return events
}

function sameEvent(actual: GoogleEvent, expected: GoogleCalendarEvent) {
  return (
    actual.summary === expected.summary &&
    (actual.description ?? "") === expected.description &&
    actual.start !== undefined &&
    Date.parse(actual.start.dateTime) === Date.parse(expected.start.dateTime) &&
    actual.end !== undefined &&
    Date.parse(actual.end.dateTime) === Date.parse(expected.end.dateTime) &&
    actual.transparency === expected.transparency
  )
}

function ownsEvent(event: GoogleEvent, source: string, slot: string) {
  const properties = event.extendedProperties?.private
  if (properties?.merransource !== source || properties.merranslot !== slot)
    return false
  for (let generation = 0; generation < GENERATIONS; generation++) {
    if (event.id === eventId(source, slot, generation)) return true
  }
  return false
}

async function writeExisting(
  calendar: GoogleCalendar,
  previous: GoogleEvent,
  expected: GoogleCalendarEvent,
  source: string,
  slot: string
) {
  if (sameEvent(previous, expected)) return
  const result = await calendar.update(previous, expected)
  if (
    result.id !== previous.id ||
    !ownsEvent(result, source, slot) ||
    !sameEvent(result, expected)
  ) {
    throw new Error("The updated Google event did not match the meal.")
  }
}

async function addSlot(
  calendar: GoogleCalendar,
  expected: GoogleCalendarEvent,
  source: string,
  slot: string
) {
  for (let generation = 0; generation < GENERATIONS; generation++) {
    const id = eventId(source, slot, generation)
    try {
      const result = await calendar.insert(id, expected)
      if (
        result.id !== id ||
        !ownsEvent(result, source, slot) ||
        !sameEvent(result, expected)
      ) {
        throw new Error("The new Google event did not match the meal.")
      }
      return
    } catch (error) {
      // If the previous write's reply was lost, retry the same ID. Only a
      // confirmed tombstone allows a replacement ID for a restored meal.
      if (!(error instanceof GoogleCalendarError) || error.status !== 409)
        throw error
      let previous: GoogleEvent
      try {
        previous = await calendar.event(id)
      } catch (readError) {
        if (
          readError instanceof GoogleCalendarError &&
          readError.status === 410
        )
          continue
        throw readError
      }
      if (previous.status === "cancelled") continue
      if (!ownsEvent(previous, source, slot)) {
        throw new Error("A Google event ID is occupied by a different event.")
      }
      await writeExisting(calendar, previous, expected, source, slot)
      return
    }
  }
  throw new Error(
    "This meal has too many retired Google event IDs to restore safely."
  )
}

export async function syncGoogleCalendar(
  calendar: GoogleCalendar,
  source: string,
  expected: ReadonlyMap<string, GoogleCalendarEvent>,
  from: string,
  to: string,
  dryRun = false
) {
  const destination = await calendar.get()
  if (destination.description !== googleCalendarDescription(source)) {
    throw new Error(
      "This Google calendar does not belong to the selected Merran household."
    )
  }
  const existing = new Map<string, GoogleEvent>()
  for (const event of await calendar.list(source)) {
    const slot = event.extendedProperties?.private?.merranslot
    if (!slot || !ownsEvent(event, source, slot)) {
      throw new Error("Unexpected ownership for a Google calendar event.")
    }
    const [day, meal] = slot.split(":")
    if (!day || !isDay(day) || !MEALS.some((value) => value === meal)) {
      throw new Error("Unexpected meal date or type in Google Calendar.")
    }
    if (day < from || day > to) continue
    if (existing.has(slot)) {
      throw new Error("Google Calendar contains two events for the same meal.")
    }
    existing.set(slot, event)
  }

  const counts = { added: 0, updated: 0, removed: 0 }
  for (const [slot, values] of expected) {
    const previous = existing.get(slot)
    if (!previous) {
      if (!dryRun) await addSlot(calendar, values, source, slot)
      counts.added++
    } else if (!sameEvent(previous, values)) {
      if (!dryRun) await writeExisting(calendar, previous, values, source, slot)
      counts.updated++
    }
  }
  for (const [slot, event] of existing) {
    if (expected.has(slot)) continue
    if (!dryRun) await calendar.remove(event)
    counts.removed++
  }
  return counts
}
