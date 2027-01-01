import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { api, ApiError, unwrap, type Schemas } from "@/lib/api/client"
import { celebrate } from "@/lib/celebrations/celebrate"

import { listQuery, type ListItem, type ListItemSnapshot } from "./queries"

type Changes = Schemas["ListItemChanges"]
type Bulk = Schemas["ListBulk"]

/** How long Undo stays offered. */
const UNDO_MS = 10_000

/**
 * The message about what was just checked off. Clearing a finished list
 * takes its place, because its own Undo would put things back unbought
 * while their food stays in the pantry.
 */
const CHECKED_TOAST = "list-checked"

/**
 * Changes to the list, each followed by the list loading again, and the
 * pantry: checking and unchecking can put food away or take it back out,
 * and live updates don't tell the device that did it. Taking things off
 * says so with an Undo that really puts them back. When the last row of a
 * list is checked, `onListDone` hears which list, and what several rows
 * checked together were before: the page passes it only while checking puts
 * food away, to show where it all went and clear the list.
 */
export function useListActions(options?: {
  onListDone?: (list: string, before?: ListItemSnapshot[]) => void
}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: listQuery.queryKey }),
      queryClient.invalidateQueries({ queryKey: ["pantry"] }),
      queryClient.invalidateQueries({
        queryKey: ["stores", "kroger", "basket"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["stores", "walmart", "basket"],
      }),
    ])

  /** Only a local successful action earns a celebration, never loading a list. */
  function celebrateEmpty(before: Pick<ListItem, "list">[]) {
    const items = queryClient.getQueryData(listQuery.queryKey)?.items
    if (
      items &&
      before.some((old) => !items.some((item) => item.list === old.list))
    )
      celebrate()
  }

  async function run<T>(work: () => Promise<T>): Promise<T | null> {
    try {
      return await work()
    } catch (err) {
      if (!(err instanceof ApiError)) throw err
      toast.error(err.message)
      return null
    } finally {
      await refresh()
    }
  }

  const restore = (items: ListItemSnapshot[]) =>
    run(() => unwrap(api.POST("/api/list/restore", { body: { items } })))

  /** Says what happened, with Undo putting things back as they were. */
  const undoable = (message: string, before: ListItemSnapshot[], id?: string) =>
    toast.success(message, {
      id,
      duration: UNDO_MS,
      action: { label: t("list.undo"), onClick: () => void restore(before) },
    })

  /**
   * Puts cleared rows back checked first, with what they put away, so that
   * unchecking them next takes their food back out of the pantry.
   */
  async function undoCleared(
    cleared: ListItemSnapshot[],
    before: ListItemSnapshot[]
  ) {
    const back = await restore(cleared)
    if (back && before.length > 0) await restore(before)
  }

  /** Shows a change straight away, before the server has it. */
  function showChange(id: string, change: Partial<ListItem>) {
    queryClient.setQueryData(listQuery.queryKey, (list) =>
      list
        ? {
            ...list,
            items: list.items.map((item) =>
              item.id === id ? { ...item, ...change } : item
            ),
          }
        : list
    )
  }

  return {
    add: (body: Schemas["NewListItem"]) =>
      run(() => unwrap(api.POST("/api/list/items", { body }))),

    change: async (item: ListItem, changes: Changes) => {
      if (changes.checked !== undefined)
        showChange(item.id, { checked: changes.checked })
      const done = await run(() =>
        unwrap(
          api.PATCH("/api/list/items/{itemId}", {
            params: { path: { itemId: item.id } },
            body: changes,
          })
        )
      )
      if (done && changes.checked === true && !item.checked) {
        const items = queryClient.getQueryData(listQuery.queryKey)?.items
        if (
          items?.some((line) => line.id === item.id && line.checked) &&
          !items.some((line) => line.list === item.list && !line.checked)
        ) {
          celebrate()
          options?.onListDone?.(item.list)
        }
      }
      return done
    },

    async remove(item: ListItem) {
      const before = await run(() =>
        unwrap(
          api.DELETE("/api/list/items/{itemId}", {
            params: { path: { itemId: item.id } },
          })
        )
      )
      if (before) undoable(t("list.removed", { name: item.name }), [before])
    },

    /** Several at once; the message says what was done, with Undo. */
    async bulk(
      ids: string[],
      action: Omit<Bulk, "ids">,
      said: (changed: number) => string
    ) {
      const done = await run(() =>
        unwrap(api.POST("/api/list/items/bulk", { body: { ids, ...action } }))
      )
      if (!done) return false
      if (action.action === "every-week") toast.success(said(done.changed))
      else
        undoable(
          said(done.changed),
          done.before,
          action.action === "check" ? CHECKED_TOAST : undefined
        )
      if (action.action === "remove") celebrateEmpty(done.before)
      if (action.action === "check") {
        const items = queryClient.getQueryData(listQuery.queryKey)?.items
        // Each list this finished, once, however many of its rows were picked.
        const finished = new Set(
          items
            ? done.before
                .filter(
                  (old) =>
                    !old.checked &&
                    !items.some(
                      (item) => item.list === old.list && !item.checked
                    )
                )
                .map((old) => old.list)
            : []
        )
        if (finished.size > 0) celebrate()
        for (const list of finished) options?.onListDone?.(list, done.before)
      }
      return true
    },

    /** What's checked off (on a list, or all of them) into the pantry. */
    async putAway(list?: string) {
      const before =
        queryClient
          .getQueryData(listQuery.queryKey)
          ?.items.filter(
            (item) => item.checked && (!list || item.list === list)
          ) ?? []
      const done = await run(() =>
        unwrap(
          api.POST("/api/list/put-away", {
            body: list ? { list } : {},
          })
        )
      )
      if (!done) return
      if (done.stored + done.cleared > 0) celebrateEmpty(before)
      toast.success(
        done.stored > 0
          ? t("list.putAwayDone", { count: done.stored })
          : t("list.putAwayCleared")
      )
      return true
    },

    /** This is the same food as another thing on the list, from now on. */
    async sameAs(item: ListItem, other: ListItem) {
      const done = await run(() =>
        unwrap(
          api.POST("/api/list/items/{itemId}/same-as", {
            params: { path: { itemId: item.id } },
            body: { item: other.id },
          })
        )
      )
      await queryClient.invalidateQueries({ queryKey: ["list", "foods"] })
      if (!done) return false
      toast.success(
        t("list.sameAs.done", { name: item.name, other: other.name })
      )
      return true
    },

    /** Names this line was joined from that are foods of their own. */
    async keepApart(item: ListItem, names: string[]) {
      const done = await run(() =>
        unwrap(
          api.POST("/api/list/items/{itemId}/apart", {
            params: { path: { itemId: item.id } },
            body: { names },
          })
        )
      )
      await queryClient.invalidateQueries({ queryKey: ["list", "foods"] })
      if (!done) return false
      toast.success(t("list.apart.done", { count: done.kept }))
      return true
    },

    /** Forgets one of the household's names for a food. */
    async forget(aliasId: string) {
      await run(() =>
        unwrap(
          api.DELETE("/api/list/foods/{aliasId}", {
            params: { path: { aliasId } },
          })
        )
      )
      await queryClient.invalidateQueries({ queryKey: ["list", "foods"] })
    },

    /**
     * The shopping's done: what was bought comes off the list by itself.
     * Undo puts it back as it was: checked off, or, when `before` says what
     * was checked off together to finish the list, as it was before that.
     */
    async clearBought(list: string, before: ListItemSnapshot[] = []) {
      const done = await run(() =>
        unwrap(
          api.POST("/api/list/clear", { body: { which: "checked", list } })
        )
      )
      if (!done || done.before.length === 0) return
      toast.success(t("list.cleared", { count: done.before.length }), {
        id: CHECKED_TOAST,
        duration: UNDO_MS,
        action: {
          label: t("list.undo"),
          onClick: () => void undoCleared(done.before, before),
        },
      })
    },

    async clear(which: "checked" | "all") {
      const done = await run(() =>
        unwrap(api.POST("/api/list/clear", { body: { which } }))
      )
      if (!done) return
      if (done.before.length === 0) toast(t("list.clearedNone"))
      else {
        undoable(t("list.cleared", { count: done.before.length }), done.before)
        celebrateEmpty(done.before)
      }
    },
  }
}
