import {
  amountOf,
  foodOf,
  itemsLeft,
  itemsToGet,
  lineFor,
  pickForRow,
  productFor,
  refreshRowProducts,
  rowProducts,
} from "../basket/items.ts"
import {
  shoppingName,
  WALMART,
  WALMART_CART_URL,
  type StoreProduct as Product,
} from "@merran/shared"
import type { EntityManager } from "@mikro-orm/sql"
import { AppError } from "../../../core/errors.ts"
import { ShoppingItem, StoreProduct } from "../../../database/entities/index.ts"
import { STORE_SETTINGS } from "../../../modules/stores/settings.ts"
import { householdToday } from "../../households/clock.ts"
import { choose } from "../basket/products.ts"
import { recordPrices } from "../basket/prices.ts"
import type { BasketDeps } from "../basket/types.ts"
import { connectionOf, type StoreDeps } from "../store-connections.ts"
import { record } from "../../webhooks/record.ts"
import { judgeSales } from "../history.ts"
import { sentDetails } from "../sent.ts"

// Walmart, through Merran's browser extension (docs/platform.md, Stores):
// the extension searches Walmart and fills the cart in the person's own
// Walmart tab, and hands back what it found. Merran never talks to Walmart
// itself. Here: what to look for, Merran's pick from what was found, a
// person's own pick, and what went in the cart. Experimental, and off
// until the server admin turns it on.

type Who = { householdId: string; userId: string | null }

/** Walmart on this server, or why not. */
export async function needWalmart(deps: StoreDeps) {
  if (!(await deps.settings.server(STORE_SETTINGS.walmart))) {
    throw new AppError(
      "unprocessable",
      "walmart_off",
      "Walmart isn't turned on on this server. The server admin turns it on in Settings, Shopping and stores, Whole server."
    )
  }
}

/** The products kept at Walmart for some foods, by food. */
async function keptFor(em: EntityManager, foods: readonly string[]) {
  return new Map(
    (
      await em.find(StoreProduct, { store: WALMART, food: { $in: [...foods] } })
    ).map((row) => [row.food, row])
  )
}

/**
 * The cart to look over: each thing on the list for Walmart with its
 * product, the one the household picked or Merran's pick, how many and
 * what it cost when last seen; and what's still to find at Walmart, with
 * the words to look for.
 */
export async function walmartBasket(
  deps: StoreDeps,
  em: EntityManager,
  householdId: string,
  itemIds?: readonly string[]
) {
  await needWalmart(deps)
  const connection = await connectionOf(em, householdId, WALMART)
  const items = await itemsToGet(em, itemIds)
  const kept = await keptFor(em, [...new Set(items.map(foodOf))])
  await em.flush()
  const sales = await judgeSales(
    em,
    [
      ...[...kept.values()].map((row) => row.product),
      ...rowProducts(items, WALMART),
    ],
    await householdToday(em, householdId),
    WALMART
  )
  // Each food once: two lines of milk are one search. A row with its own
  // pick needs none.
  const toFind = new Map<string, { itemId: string; words: string }>()
  for (const item of items) {
    const food = foodOf(item)
    if (item.products?.[WALMART] || kept.has(food) || toFind.has(food)) continue
    // The food as it's bought: "Pinch of salt" is salt.
    toFind.set(food, { itemId: item.id, words: shoppingName(item.name) })
  }
  return {
    store: "Walmart",
    cartUrl: WALMART_CART_URL,
    sentAt: connection.lastSent?.at ?? null,
    lines: items.map((item) =>
      lineFor(item, productFor(item, WALMART, kept), connection, sales)
    ),
    toFind: [...toFind.values()],
  }
}

/**
 * What the extension found at Walmart for things on the list: every price
 * kept, and Merran's pick for each thing without a product of the
 * household's own (the small model's, else the first in stock), kept for
 * its food. A product someone picked is never replaced, only brought up
 * to date when it's found again.
 */
export async function walmartFound(
  deps: BasketDeps,
  em: EntityManager,
  who: Who,
  found: readonly { itemId: string; products: Product[] }[]
) {
  await needWalmart(deps)
  const items = new Map(
    (
      await em.find(ShoppingItem, {
        id: { $in: found.map((one) => one.itemId) },
      })
    ).map((item) => [item.id, item])
  )
  await recordPrices(
    em,
    who.householdId,
    found.flatMap((one) => one.products),
    WALMART
  )
  // Rows' own picks, as Walmart has them today.
  refreshRowProducts(
    [...items.values()],
    WALMART,
    new Map(
      found
        .flatMap((one) => one.products)
        .map((product) => [product.id, product])
    )
  )
  const kept = await keptFor(em, [...items.values()].map(foodOf))
  const asks: { food: string; text: string; products: Product[] }[] = []
  for (const { itemId, products } of found) {
    const item = items.get(itemId)
    if (!item || products.length === 0 || item.products?.[WALMART]) continue
    const food = foodOf(item)
    const row = kept.get(food)
    if (row?.chosen) {
      // The household's own pick, as it is today.
      const now = products.find((product) => product.id === row.product.id)
      if (now) row.product = now
      continue
    }
    if (asks.some((ask) => ask.food === food)) continue
    asks.push({
      food,
      text: [amountOf(item), shoppingName(item.name)].filter(Boolean).join(" "),
      products,
    })
  }
  const picks = await choose(deps, em, who, asks)
  asks.forEach((ask, i) => {
    const product = picks[i]
    if (!product) return
    const row = kept.get(ask.food)
    if (row) row.product = product
    else
      kept.set(
        ask.food,
        em.create(StoreProduct, {
          household: who.householdId,
          store: WALMART,
          food: ask.food,
          product,
          chosen: false,
        })
      )
  })
  // What Walmart had, kept with each food to pick another from later.
  for (const { itemId, products } of found) {
    const item = items.get(itemId)
    const row = item ? kept.get(foodOf(item)) : undefined
    if (row && products.length > 0) row.options = products
  }
  await em.flush()
  return walmartBasket(deps, em, who.householdId)
}

/**
 * What Walmart had for a thing on the list when the extension last looked,
 * to pick another from without looking again: empty if it hasn't looked.
 */
export async function walmartOptions(
  deps: StoreDeps,
  em: EntityManager,
  itemId: string
) {
  await needWalmart(deps)
  const item = await em.findOne(ShoppingItem, { id: itemId })
  if (!item) {
    throw new AppError("not_found", "item_not_found", "That isn't on the list.")
  }
  const row = await em.findOne(StoreProduct, {
    store: WALMART,
    food: foodOf(item),
  })
  return { products: row?.options ?? [] }
}

/**
 * A product a person picked at Walmart for a thing on the list: that row's,
 * so it's what the row sends, and kept for its food from now on, never
 * replaced by Merran's picks. Other rows of the food keep what they showed.
 */
export async function pickWalmartProduct(
  deps: StoreDeps,
  em: EntityManager,
  options: { householdId: string; itemId: string; product: Product }
) {
  const item = await em.findOne(ShoppingItem, { id: options.itemId })
  if (!item) {
    throw new AppError("not_found", "item_not_found", "That isn't on the list.")
  }
  // As it was before this pick, which may change the same row.
  const was = await em.findOne(StoreProduct, {
    store: WALMART,
    food: foodOf(item),
  })
  const before = was ? { product: was.product, chosen: was.chosen } : undefined
  const row = await saveWalmartProduct(deps, em, {
    householdId: options.householdId,
    food: foodOf(item),
    product: options.product,
  })
  await pickForRow(em, item, WALMART, row.product, before)
  await em.flush()
  const connection = await connectionOf(em, options.householdId, WALMART)
  const sales = await judgeSales(
    em,
    [options.product],
    await householdToday(em, options.householdId),
    WALMART
  )
  return lineFor(item, row, connection, sales)
}

/** Save a person's Walmart product for a food, with or without a list item. */
export async function saveWalmartProduct(
  deps: StoreDeps,
  em: EntityManager,
  options: { householdId: string; food: string; product: Product }
) {
  await needWalmart(deps)
  const row =
    (await em.findOne(StoreProduct, { store: WALMART, food: options.food })) ??
    em.create(StoreProduct, {
      household: options.householdId,
      store: WALMART,
      food: options.food,
      product: options.product,
    })
  row.product = options.product
  row.chosen = true
  await em.flush()
  await recordPrices(em, options.householdId, [options.product], WALMART)
  return row
}

/**
 * What the extension put in the Walmart cart: remembered as sent while
 * it's still on the list, so it's left unticked next time, and its
 * product kept as the household's, as its page showed it.
 */
export async function walmartSent(
  deps: StoreDeps,
  em: EntityManager,
  householdId: string,
  lines: readonly {
    itemId: string
    packages: number
    product?: Product | null
  }[]
) {
  await needWalmart(deps)
  const items = new Map(
    (
      await em.find(ShoppingItem, {
        id: { $in: lines.map((line) => line.itemId) },
      })
    ).map((item) => [item.id, item])
  )
  const kept = await keptFor(em, [...items.values()].map(foodOf))
  const connection = await connectionOf(em, householdId, WALMART)
  const details = { ...connection.lastSent?.details }
  const sent: Record<string, number> = {}
  const seen: Product[] = []
  for (const line of lines) {
    const item = items.get(line.itemId)
    const own = item?.products?.[WALMART]
    const row = item ? kept.get(foodOf(item)) : undefined
    if (item && own) {
      // The row's own pick, as its page showed it.
      const product =
        line.product && line.product.id === own.id ? line.product : own
      if (product !== own) {
        item.products = { ...item.products, [WALMART]: product }
        seen.push(product)
      }
      sent[line.itemId] = line.packages
      details[item.id] = sentDetails(item, product, amountOf(item))
      continue
    }
    if (!item || !row) continue
    // Only the product it was for: the page read is today's price.
    if (line.product && line.product.id === row.product.id) {
      row.product = line.product
      seen.push(line.product)
    }
    row.chosen = true
    sent[line.itemId] = line.packages
    details[item.id] = sentDetails(item, row.product, amountOf(item))
  }
  const stillOn = new Set((await itemsLeft(em)).map((item) => item.id))
  connection.lastSent = {
    at: new Date().toISOString(),
    details: Object.fromEntries(
      Object.entries(details).filter(([id]) => stillOn.has(id))
    ),
    items: {
      ...Object.fromEntries(
        Object.entries(connection.lastSent?.items ?? {}).filter(([id]) =>
          stillOn.has(id)
        )
      ),
      ...sent,
    },
  }
  await em.flush()
  await recordPrices(em, householdId, seen, WALMART)
  return {
    sent: Object.keys(sent).length,
    store: "Walmart",
    cartUrl: WALMART_CART_URL,
  }
}

/**
 * The extension says its fill of the Walmart cart is done, with its totals,
 * which webhooks are told. The server only hears of each product as it goes
 * in, so this is the only place that knows how it ended.
 */
export async function walmartFilled(
  deps: StoreDeps,
  em: EntityManager,
  householdId: string,
  totals: { sent: number; notFound: number }
) {
  await needWalmart(deps)
  await record(em, householdId, {
    type: "list.sent",
    data: {
      store: { id: "walmart", name: "Walmart" },
      sent: totals.sent,
      notFound: totals.notFound,
    },
  })
}
