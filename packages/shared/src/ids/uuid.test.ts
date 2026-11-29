import { describe, expect, test } from "vitest"
import { randomUuid, type UuidCrypto } from "./uuid.ts"

const version4 =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

// The shared code has no Node or DOM types, so the global is typed here.
const webCrypto = (globalThis as unknown as { crypto: UuidCrypto }).crypto

/** Web Crypto as an insecure (plain http) page has it: no randomUUID. */
const insecurePage: UuidCrypto = {
  getRandomValues: (array) => webCrypto.getRandomValues(array),
}

describe("randomUuid", () => {
  test("uses crypto.randomUUID where the page has it", () => {
    const securePage: UuidCrypto = {
      randomUUID: () => "from-random-uuid",
      getRandomValues: () => {
        throw new Error("not needed")
      },
    }

    expect(randomUuid(securePage)).toBe("from-random-uuid")
  })

  test("builds a version 4 UUID from random bytes without it", () => {
    for (let i = 0; i < 1000; i++) {
      expect(randomUuid(insecurePage)).toMatch(version4)
    }
  })

  test("sets the version and variant bits over whatever bytes come", () => {
    const allOnes: UuidCrypto = {
      getRandomValues: (array) => array.fill(0xff),
    }
    const allZeros: UuidCrypto = {
      getRandomValues: (array) => array.fill(0x00),
    }

    expect(randomUuid(allOnes)).toBe("ffffffff-ffff-4fff-bfff-ffffffffffff")
    expect(randomUuid(allZeros)).toBe("00000000-0000-4000-8000-000000000000")
  })

  test("gives a different id every time", () => {
    const ids = new Set(
      Array.from({ length: 1000 }, () => randomUuid(insecurePage))
    )

    expect(ids.size).toBe(1000)
  })

  test("works with the global crypto by default", () => {
    expect(randomUuid()).toMatch(version4)
  })
})
