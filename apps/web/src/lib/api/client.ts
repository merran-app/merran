import { randomUuid } from "@merran/shared"
import i18n from "i18next"
import createClient from "openapi-fetch"
import type { components, paths } from "./schema"

/**
 * The API, typed from its OpenAPI spec (schema.d.ts, made by `pnpm api`).
 * The web app uses the same API as everyone else.
 */
export const api = createClient<paths>({ baseUrl: "/" })

/**
 * This tab, as the server knows it: sent with every change, so live
 * updates tell the person's other devices and tabs, not this one.
 */
export const CLIENT_ID = randomUuid()

api.use({
  onRequest({ request }) {
    request.headers.set("X-Merran-Client", CLIENT_ID)
    return request
  },
})

export type Schemas = components["schemas"]

/** An error from the API, with its stable code and a message to show. */
export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: Record<string, string>

  constructor(
    status: number,
    code: string,
    message: string,
    fields: Record<string, string> = {}
  ) {
    super(message)
    this.name = "ApiError"
    this.status = status
    this.code = code
    this.fields = fields
  }
}

type ErrorShape = {
  // Merran's own routes
  error?: { code?: string; message?: string; fields?: Record<string, string> }
  // Better Auth's endpoints
  code?: string
  message?: string
}

/**
 * What to say when an error has no message of Merran's, like the page a
 * proxy in front answers with when it can't reach Merran. The status text
 * is no help: it's in English, and HTTP/2 and 3 don't have one.
 */
export function requestFailed(status: number) {
  return i18n.t("common.requestFailed", { status })
}

/**
 * The data from an API call, or an ApiError. Works with both error shapes:
 * Merran's `{ error: { code, message, fields } }` and Better Auth's
 * `{ code, message }`.
 */
export async function unwrap<T>(
  call: Promise<{ data?: T; error?: unknown; response: Response }>
): Promise<T> {
  const { data, error, response } = await call
  if (response.ok) return data as T

  const body = (error ?? {}) as ErrorShape
  throw new ApiError(
    response.status,
    body.error?.code ?? body.code ?? "error",
    body.error?.message ?? body.message ?? requestFailed(response.status),
    body.error?.fields
  )
}
