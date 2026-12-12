import {
  formatAmount,
  foodKey,
  packagesFor,
  type SaleJudged,
  type StoreProduct as Product,
} from "@merran/shared"
import type { EntityManager } from "@mikro-orm/sql"
import {
  ShoppingItem,
  StoreProduct,
  type StoreConnection,
} from "../../../database/entities/index.ts"

/** The food a list item is, as products are kept by. */
export const foodOf = (item: ShoppingItem) => item.foodKey ?? foodKey(item.name)

/** How much of something the list says, as it shows it: "½ cup". */
export function amountOf(item: ShoppingItem) {
  // Doubles can come back as text from some databases.
  const quantity = item.quantity == null ? null : Number(item.quantity)
  return item.amountText ?? formatAmount(quantity, item.unit ?? null)
}

/**
 * What's left to get: just these things (`itemIds`: the ones Send has
 * going to a store), or everything left on every list.
 */
export async function itemsToGet(
  em: EntityManager,
  itemIds?: readonly string[]
) {
  return em.find(
    ShoppingItem,
    { ...(itemIds ? { id: { $in: [...itemIds] } } : {}), checked: false },
    { orderBy: { createdAt: "asc", id: "asc" } }
  )
}

/** Keep sent packs until put-away, including purchases already checked off. */
export async function itemsLeft(em: EntityManager) {
  return em.find(ShoppingItem, {}, { fields: ["id"] })
}

export type BasketLine = {
  itemId: string
  name: string
  amount: string
  product: Product | null
  /** Merran's pick, not one a person chose. */
  suggested: boolean
  packages: number
  /** How many is worked out, not a guess. */
  sure: boolean
  /** Sent last time, so left unticked unless it's ticked again. */
  sent: boolean
  /** How good its sale is, against what it usually costs; null if none. */
  sale: { verdict: SaleJudged["verdict"]; usual: number | null } | null
}

/** A product as a row goes by it, and whether a person picked it. */
export type Kept = Pick<StoreProduct, "product" | "chosen">

/**
 * The product for a row at a store: one picked for the row itself, else
 * the household's for its food.
 */
export function productFor(
  item: ShoppingItem,
  store: string,
  byFood: ReadonlyMap<string, Kept>
): Kept | undefined {
  const own = item.products?.[store]
  return own ? { product: own, chosen: true } : byFood.get(foodOf(item))
}

/** The products picked for rows themselves at a store. */
export function rowProducts(items: readonly ShoppingItem[], store: string) {
  return items.flatMap((item) => {
    const own = item.products?.[store]
    return own ? [own] : []
  })
}

/** Brings rows' own products at a store up to date: today's price. */
export function refreshRowProducts(
  items: readonly ShoppingItem[],
  store: string,
  fresh: ReadonlyMap<string, Product>
) {
  for (const item of items) {
    const own = item.products?.[store]
    const now = own ? fresh.get(own.id) : undefined
    if (now) item.products = { ...item.products, [store]: now }
  }
}

/**
 * A person's pick for one row, kept with the row: it's what that row shows
 * and sends, whatever's picked for others of its food. The others of its
 * food on the list with nothing of their own keep the product a person
 * chose for it (`before`, the household's for the food until now), so
 * picking for one row changes no other. Merran's suggestion isn't kept
 * that way: it isn't anyone's choice, so those rows take this pick, as
 * the household's for the food from now on.
 */
export async function pickForRow(
  em: EntityManager,
  item: ShoppingItem,
  store: string,
  product: Product,
  before: Kept | undefined
) {
  if (before?.chosen && before.product.id !== product.id) {
    const food = foodOf(item)
    const others = await em.find(ShoppingItem, {
      checked: false,
      id: { $ne: item.id },
    })
    for (const other of others) {
      if (foodOf(other) !== food || other.products?.[store]) continue
      other.products = { ...other.products, [store]: before.product }
    }
  }
  item.products = { ...item.products, [store]: product }
}

export function lineFor(
  item: ShoppingItem,
  kept: Kept | undefined,
  connection: StoreConnection,
  sales: Map<string, SaleJudged>
): BasketLine {
  const product = kept?.product ?? null
  // Doubles can come back as text from some databases.
  const quantity = item.quantity == null ? null : Number(item.quantity)
  const { packages, sure } = product
    ? packagesFor(
        { quantity, unit: item.unit ?? null },
        product.size,
        foodOf(item)
      )
    : { packages: 1, sure: false }
  return {
    itemId: item.id,
    name: item.name,
    amount: amountOf(item),
    product,
    suggested: Boolean(kept && !kept.chosen),
    packages: connection.lastSent?.items[item.id] ?? packages,
    sure,
    sent: Boolean(connection.lastSent?.items[item.id]),
    sale: (() => {
      const judged = product ? sales.get(product.id) : undefined
      return judged ? { verdict: judged.verdict, usual: judged.usual } : null
    })(),
  }
}
