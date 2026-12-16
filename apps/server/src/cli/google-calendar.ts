import { randomUUID } from "node:crypto"
import { constants } from "node:fs"
import { open, rename, rm } from "node:fs/promises"
import { resolve } from "node:path"
import { addDays, clockIn } from "@merran/shared"
import { z } from "zod"
import { loadConfig } from "../core/config.ts"
import { Household } from "../database/entities/index.ts"
import { openDatabase } from "../database/orm.ts"
import { forHousehold } from "../database/scope.ts"
import {
  connectGoogleCalendar,
  credentialsSchema,
  googleCalendarId,
} from "../services/plan/calendar/google/client.ts"
import {
  googleCalendarDescription,
  googleEvents,
  googleSource,
  syncGoogleCalendar,
} from "../services/plan/calendar/google/sync.ts"
import { calendarSlots } from "../services/plan/calendar/slots.ts"

const settingsSchema = z.strictObject({
  household: z.string().regex(/^[A-Za-z0-9_-]{1,120}$/),
  calendarName: z.string().trim().min(1).max(100),
  calendarId: googleCalendarId.optional(),
  createPending: z.literal(true).optional(),
  google: credentialsSchema,
})

type Settings = z.infer<typeof settingsSchema>

async function readSettings(path: string) {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const stat = await file.stat()
    if (
      !stat.isFile() ||
      stat.uid !== process.getuid?.() ||
      stat.mode & 0o077 ||
      stat.size > 16_384
    ) {
      throw new Error(
        "The Google Calendar settings file must be owned by this user and private."
      )
    }
    try {
      return settingsSchema.parse(JSON.parse(await file.readFile("utf8")))
    } catch {
      throw new Error("The Google Calendar settings file is invalid.")
    }
  } finally {
    await file.close()
  }
}

async function saveSettings(path: string, settings: Settings) {
  const temporary = `${path}.${randomUUID()}.pending`
  const file = await open(temporary, "wx", 0o600)
  try {
    try {
      await file.writeFile(JSON.stringify(settings, null, 2) + "\n")
      await file.sync()
    } finally {
      await file.close()
    }
    await rename(temporary, path)
  } finally {
    await rm(temporary, { force: true })
  }
}

async function withGoogleCalendarSettings(
  path: string,
  work: (settings: Settings) => Promise<void>
) {
  const lockPath = `${path}.lock`
  let lock
  try {
    lock = await open(lockPath, "wx", 0o600)
  } catch {
    throw new Error(
      "Google Calendar is already in use or its settings directory is unavailable."
    )
  }
  try {
    await work(await readSettings(path))
  } finally {
    await lock.close()
    await rm(lockPath)
  }
}

const USAGE =
  "Usage: merran google-calendar create <settings.json> | sync <settings.json> [--dry-run]"

export async function googleCalendar(args: string[]) {
  const [command, filename, flag, extra] = args
  if (
    !filename ||
    filename.startsWith("-") ||
    extra ||
    (command !== "create" && command !== "sync") ||
    (flag !== undefined && (command !== "sync" || flag !== "--dry-run"))
  ) {
    console.error(USAGE)
    return 1
  }
  const path = resolve(filename)
  await withGoogleCalendarSettings(path, async (settings) => {
    const config = loadConfig()
    if (config.devSetup)
      throw new Error("Select the running server's database for this command.")
    const database = await openDatabase(config.database)
    try {
      const household = await database.em
        .fork()
        .findOne(Household, { slug: settings.household })
      if (!household)
        throw new Error("The selected Merran household does not exist.")
      const source = googleSource(household.id)
      if (command === "create") {
        if (settings.calendarId) {
          throw new Error("The settings file already has a Google calendar.")
        }
        if (settings.createPending) {
          throw new Error(
            "Check Google Calendar for the earlier creation before trying again."
          )
        }
        const google = await connectGoogleCalendar(settings.google)
        await saveSettings(path, { ...settings, createPending: true })
        const result = await google.create(
          settings.calendarName,
          googleCalendarDescription(source),
          household.timeZone
        )
        const target = await google.forCalendar(result.id).get()
        if (
          target.id !== result.id ||
          target.description !== googleCalendarDescription(source) ||
          target.summary !== settings.calendarName
        ) {
          throw new Error(
            "The created Google calendar did not match the selected household."
          )
        }
        await saveSettings(path, { ...settings, calendarId: target.id })
        console.log("Created and verified the dedicated Google calendar.")
        return
      }
      if (!settings.calendarId || settings.createPending) {
        throw new Error(
          "Create and verify the dedicated Google calendar first."
        )
      }
      const { today } = clockIn(household.timeZone)
      const through = addDays(today, 59)
      const em = forHousehold(database.em, household.id)
      const slots = await em.transactional((snapshot) =>
        calendarSlots(snapshot, household, today, through)
      )
      const google = await connectGoogleCalendar(settings.google)
      const counts = await syncGoogleCalendar(
        google.forCalendar(settings.calendarId),
        source,
        googleEvents(slots, source),
        today,
        through,
        flag === "--dry-run"
      )
      console.log(
        `${flag === "--dry-run" ? "Preview" : "Synchronized"}: ` +
          `${counts.added} added, ${counts.updated} updated, ${counts.removed} removed.`
      )
    } finally {
      await database.close()
    }
  })
  return 0
}
