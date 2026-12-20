import { z } from "zod"

const GOOGLE_ORIGIN = "https://www.googleapis.com/calendar/v3"
const TOKEN_URL = "https://oauth2.googleapis.com/token"
export const GOOGLE_CALENDAR_SCOPE =
  "https://www.googleapis.com/auth/calendar.app.created"
export const googleCalendarId = z
  .string()
  .regex(/^[A-Za-z0-9._+-]+@group\.calendar\.google\.com$/)

export const credentialsSchema = z.object({
  clientId: z.string().regex(/^[A-Za-z0-9-]+\.apps\.googleusercontent\.com$/),
  clientSecret: z.string().min(1),
  refreshToken: z.string().min(1),
})

const timeSchema = z.object({ dateTime: z.string() })
const eventSchema = z.object({
  id: z.string().regex(/^[0-9a-v]{5,1024}$/),
  etag: z.string().optional(),
  status: z.string().optional(),
  summary: z.string().optional(),
  description: z.string().optional(),
  start: timeSchema.optional(),
  end: timeSchema.optional(),
  transparency: z.string().optional(),
  extendedProperties: z
    .object({ private: z.record(z.string(), z.string()).optional() })
    .optional(),
})

export type GoogleEvent = z.infer<typeof eventSchema>
export type GoogleCalendarEvent = {
  summary: string
  description: string
  start: { dateTime: string }
  end: { dateTime: string }
  transparency: "transparent"
  extendedProperties: { private: { merransource: string; merranslot: string } }
}

export class GoogleCalendarError extends Error {
  readonly status: number

  constructor(status: number) {
    super(`Google Calendar returned HTTP ${status}.`)
    this.status = status
  }
}

async function googleRequest<T>(
  fetcher: typeof fetch,
  url: string,
  init: RequestInit,
  schema: z.ZodType<T>
) {
  let response: Response
  try {
    response = await fetcher(url, {
      ...init,
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new Error("The Google Calendar request did not complete.")
  }
  if (!response.ok) throw new GoogleCalendarError(response.status)
  try {
    return schema.parse(
      response.status === 204 ? undefined : await response.json()
    )
  } catch {
    throw new Error("Google Calendar returned an unexpected response.")
  }
}

const calendarSchema = z.object({
  id: googleCalendarId,
  summary: z.string(),
  description: z.string().optional(),
  timeZone: z.string().optional(),
})

export async function connectGoogleCalendar(
  credentials: z.infer<typeof credentialsSchema>,
  fetcher = fetch
) {
  const grant = await googleRequest(
    fetcher,
    TOKEN_URL,
    {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "refresh_token",
        client_id: credentials.clientId,
        client_secret: credentials.clientSecret,
        refresh_token: credentials.refreshToken,
      }),
    },
    z.object({ access_token: z.string(), scope: z.string() })
  )
  if (grant.scope.trim() !== GOOGLE_CALENDAR_SCOPE) {
    throw new Error("Grant only the app-created Google Calendar permission.")
  }

  function request<T>(
    path: string,
    schema: z.ZodType<T>,
    options: { method?: string; body?: object; match?: string } = {}
  ) {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${grant.access_token}`,
    }
    if (options.body) headers["Content-Type"] = "application/json"
    if (options.match) headers["If-Match"] = options.match
    return googleRequest(
      fetcher,
      GOOGLE_ORIGIN + path,
      {
        method: options.method,
        headers,
        body: options.body && JSON.stringify(options.body),
      },
      schema
    )
  }

  function forCalendar(id: string) {
    const calendarPath = `/calendars/${encodeURIComponent(googleCalendarId.parse(id))}`
    const eventsPath = `${calendarPath}/events`
    const eventPath = (eventId: string) =>
      `${eventsPath}/${encodeURIComponent(eventId)}`
    const etag = (event: GoogleEvent) => {
      if (!event.etag) throw new Error("The Google event has no revision.")
      return event.etag
    }
    return {
      get: () => request(calendarPath, calendarSchema),
      async list(source: string) {
        const query = new URLSearchParams({
          privateExtendedProperty: `merransource=${source}`,
          maxResults: "500",
          showDeleted: "false",
        })
        const events: GoogleEvent[] = []
        for (let page = 0; page < 20; page++) {
          const result = await request(
            `${eventsPath}?${query}`,
            z.object({
              items: z.array(eventSchema).default([]),
              nextPageToken: z.string().optional(),
            })
          )
          events.push(...result.items)
          if (!result.nextPageToken) return events
          query.set("pageToken", result.nextPageToken)
        }
        throw new Error(
          "Google Calendar has too many pages to synchronize safely."
        )
      },
      event: (eventId: string) => request(eventPath(eventId), eventSchema),
      insert: (eventId: string, values: GoogleCalendarEvent) =>
        request(eventsPath, eventSchema, {
          method: "POST",
          body: { id: eventId, ...values },
        }),
      update: (event: GoogleEvent, values: GoogleCalendarEvent) =>
        request(eventPath(event.id), eventSchema, {
          method: "PATCH",
          body: values,
          match: etag(event),
        }),
      remove: (event: GoogleEvent) =>
        request(eventPath(event.id), z.undefined(), {
          method: "DELETE",
          match: etag(event),
        }),
    }
  }

  return {
    create: (summary: string, description: string, timeZone: string) =>
      request("/calendars", calendarSchema, {
        method: "POST",
        body: { summary, description, timeZone },
      }),
    forCalendar,
  }
}

export type GoogleCalendar = ReturnType<
  Awaited<ReturnType<typeof connectGoogleCalendar>>["forCalendar"]
>
