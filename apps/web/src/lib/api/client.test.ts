import assert from "node:assert/strict"
import { test } from "node:test"

import i18n from "i18next"

import en from "../../locales/en.json" with { type: "json" }
import { I18N_OPTIONS } from "../i18n-options.ts"
import { ApiError, unwrap } from "./client.ts"

await i18n.init({
  ...I18N_OPTIONS,
  lng: "en",
  resources: { en: { translation: en } },
})

/** What openapi-fetch hands back for a response that isn't ok. */
function failed(response: Response, error: unknown) {
  return Promise.resolve({ error, response })
}

test("an error page from a proxy in front is said plainly, not left blank", async () => {
  // Cloudflare's page when it can't reach Merran. HTTP/2 and 3 have no
  // status text, so there's nothing of Merran's to show.
  const page = "<!DOCTYPE html><html><title>502 Bad gateway</title></html>"
  const response = new Response(page, {
    status: 502,
    headers: { "content-type": "text/html" },
  })

  await assert.rejects(unwrap(failed(response, page)), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.status, 502)
    assert.equal(error.code, "error")
    assert.equal(
      error.message,
      "That didn't work (error 502). Try again in a moment."
    )
    return true
  })
})

test("Merran's own message is the one shown", async () => {
  const body = {
    error: {
      code: "photo_failed",
      message: "The photo couldn't be made. Try again in a moment.",
    },
  }
  const response = Response.json(body, { status: 502 })

  await assert.rejects(unwrap(failed(response, body)), (error) => {
    assert.ok(error instanceof ApiError)
    assert.equal(error.code, "photo_failed")
    assert.equal(error.message, body.error.message)
    return true
  })
})
