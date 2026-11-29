/** What randomUuid needs from Web Crypto, so tests can hand it their own. */
export type UuidCrypto = {
  randomUUID?: () => string
  getRandomValues<T extends Uint8Array>(array: T): T
}

/**
 * A random (version 4) UUID, for ids made in the browser.
 *
 * crypto.randomUUID only exists on secure pages, https or localhost, and
 * many Merrans are plain http on the home network, where calling it throws.
 * crypto.getRandomValues works on every page, so without randomUUID the id
 * is built from its bytes: just as random, never Math.random.
 */
export function randomUuid(
  crypto: UuidCrypto = (globalThis as unknown as { crypto: UuidCrypto }).crypto
): string {
  if (typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }

  const bytes = crypto.getRandomValues(new Uint8Array(16))

  // RFC 9562: the version (4) in the high half of byte 6, and the variant
  // (binary 10) in the two high bits of byte 8.
  bytes[6] = (bytes[6]! & 0x0f) | 0x40
  bytes[8] = (bytes[8]! & 0x3f) | 0x80

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-")
}
