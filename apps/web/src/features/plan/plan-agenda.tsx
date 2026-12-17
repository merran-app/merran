import {
  addDays,
  daysBetween,
  DEFAULT_MEAL_TIMES,
  dayOfWeek,
  NO_THEMES,
  weekDays,
  type WeekThemes,
} from "@merran/shared"
import {
  useQueries,
  useQuery,
  useQueryClient,
  type UseQueryResult,
} from "@tanstack/react-query"
import * as React from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { useAssistantPage } from "@/features/assistant/assistant-context"
import { themesQuery } from "@/features/household/queries"
import { useSelection, type Selection } from "@/features/select/use-selection"
import { useIsMobile } from "@/hooks/use-mobile"

import { AddMealDialog, type Slot } from "./add-meal-dialog"
import {
  calendarSettingsQuery,
  calendarSlotTimesQuery,
} from "./calendar-queries"
import { DayCard, PastDays, PoolCard } from "./day-card"
import { MealDragProvider } from "./drag/meal-drag"
import { formatDay, formatWeek } from "./format"
import { PlanHeader } from "./plan-header"
import { planQuery, useHouseholdClock, type PlanEntry } from "./queries"

/** The Agenda loads the plan two weeks at a time. */
const SPAN = 14

type Plan = { entries: PlanEntry[] }
type DayCardProps = React.ComponentProps<typeof DayCard>
type CalendarOverrides = DayCardProps["calendarOverrides"]
type CalendarTimes = DayCardProps["calendarTimes"]

/** A loaded fortnight: its first day, its meals and its calendar times. */
type Span = {
  from: string
  entries: PlanEntry[]
  slots: CalendarOverrides
}

/** Fortnights from this week on, enough to reach `day`. */
function spansTo(start: string, day: string) {
  return Math.max(Math.floor(daysBetween(start, day) / SPAN) + 1, 1)
}

/** Fortnights before this week, enough to reach `day`. */
function spansBefore(start: string, day: string) {
  return Math.max(Math.ceil(daysBetween(day, start) / SPAN), 0)
}

/**
 * Each fortnight's data, in order, up to the first one still loading, so a
 * later fortnight never shows above a gap. Kept the same between renders
 * while nothing changes (useQueries' combine), so the cards needn't render
 * again as the page scrolls.
 */
function combinePlans(results: UseQueryResult<Plan>[]) {
  const loaded: Plan[] = []
  for (const result of results) {
    if (!result.data) break
    loaded.push(result.data)
  }
  return {
    loaded,
    pending: results.some((result) => result.isPending),
    failed: results.some((result) => result.isError),
  }
}

/** Each fortnight's calendar times, the same between renders too. */
function combineSlots(results: UseQueryResult<{ slots: CalendarOverrides }>[]) {
  return results.map((result) => result.data?.slots)
}

function scrollRoot(content: HTMLDivElement, mobile: boolean) {
  return mobile ? document.scrollingElement : content
}

/** Scrolls a day's card to the top, under the sticky week heading or toolbar. */
function showDay(
  content: HTMLDivElement,
  root: Element,
  day: string,
  toolbarHeight?: number,
  behavior: ScrollBehavior = "instant"
) {
  const row = content.querySelector(`[data-agenda-date="${CSS.escape(day)}"]`)
  if (!row) return false
  const heading = row.parentElement?.querySelector("h2")
  const top =
    toolbarHeight ??
    content.getBoundingClientRect().top + (heading?.offsetHeight ?? 0)
  root.scrollBy({ top: row.getBoundingClientRect().top - top, behavior })
  return true
}

/**
 * The plan as one scroll. It starts with this week, since planning is for
 * what's ahead, and loads earlier weeks only when asked. Meals come from the
 * same cached ranges as Week view's, so a move shows at once in both.
 */
export function PlanAgenda({ week: asked }: { week?: string }) {
  const { t } = useTranslation()
  const clock = useHouseholdClock()
  const start = clock.thisWeek
  // This week's past days are folded away, so one of those opens at today.
  const target =
    asked && (asked < start || asked >= clock.today) ? asked : clock.today
  const usualMeal = clock.meals.includes("dinner") ? "dinner" : clock.meals[0]!
  const mobile = useIsMobile()
  const contentRef = React.useRef<HTMLDivElement>(null)
  const actionsRef = React.useRef<HTMLDivElement>(null)
  const positioned = React.useRef(false)
  const queryClient = useQueryClient()
  const [spanCount, setSpanCount] = React.useState(() => spansTo(start, target))
  const [earlier, setEarlier] = React.useState(() => spansBefore(start, target))
  const [loadingEarlier, setLoadingEarlier] = React.useState(false)
  const keepInPlace = React.useRef<{ day: string; top: number } | null>(null)
  const [adding, setAdding] = React.useState<Slot | null>(null)
  const [visibleDay, setVisibleDay] = React.useState(target)
  const [selectionWeek, setSelectionWeek] = React.useState<string>()
  const selection = useSelection()
  const themes = useQuery(themesQuery).data?.themes ?? NO_THEMES
  const calendarTimes =
    useQuery(calendarSettingsQuery).data?.times ?? DEFAULT_MEAL_TIMES

  const froms = React.useMemo(
    () =>
      Array.from({ length: earlier + spanCount }, (_, index) =>
        addDays(start, (index - earlier) * SPAN)
      ),
    [start, earlier, spanCount]
  )
  const plans = useQueries({
    queries: froms.map((from) => planQuery(from, addDays(from, SPAN - 1))),
    combine: combinePlans,
  })
  const calendars = useQueries({
    queries: froms.map((from) => ({
      ...calendarSlotTimesQuery(from, addDays(from, SPAN - 1)),
      // Without the calendar module there are no times: show the meals.
      retry: false,
    })),
    combine: combineSlots,
  })
  const spans = React.useMemo<Span[]>(
    () =>
      plans.loaded.map((plan, index) => ({
        from: froms[index]!,
        entries: plan.entries,
        slots: calendars[index] ?? [],
      })),
    [plans.loaded, calendars, froms]
  )
  const entries = React.useMemo(
    () => spans.flatMap((span) => span.entries),
    [spans]
  )
  const loadedTo = spans.length
    ? addDays(spans.at(-1)!.from, SPAN - 1)
    : undefined
  const actionWeek =
    (selection.selecting ? selectionWeek : undefined) ??
    weekOf(visibleDay, start)
  useAssistantPage({ week: actionWeek })

  const selectWeek = React.useCallback(
    (week: string, id?: string) => {
      setSelectionWeek(week)
      selection.start(id)
    },
    [selection]
  )

  // Open at the day asked for, once its fortnight is in.
  React.useLayoutEffect(() => {
    const content = contentRef.current
    if (positioned.current || !content || !spans.length) return
    const root = scrollRoot(content, mobile)
    if (!root) return
    const toolbarHeight = mobile
      ? (actionsRef.current?.offsetHeight ?? 0)
      : undefined
    if (showDay(content, root, target, toolbarHeight)) {
      positioned.current = true
      setVisibleDay(target)
    }
  }, [mobile, spans.length, target])

  // Which day is at the top, for the header's week. Measured once a frame at
  // most, and only the header renders again when it changes.
  const frame = React.useRef(0)
  const trackVisibleDay = React.useEffectEvent(() => {
    frame.current = 0
    const content = contentRef.current
    if (!content) return
    const top = mobile
      ? (actionsRef.current?.getBoundingClientRect().bottom ?? 0)
      : content.getBoundingClientRect().top +
        (content.querySelector("h2")?.offsetHeight ?? 0)
    const firstVisible = Array.from(
      content.querySelectorAll<HTMLElement>("[data-agenda-date]")
    ).find((day) => day.getBoundingClientRect().bottom > top)
    if (firstVisible?.dataset.agendaDate) {
      setVisibleDay(firstVisible.dataset.agendaDate)
    }
  })
  const onScroll = React.useCallback(() => {
    if (!frame.current) {
      frame.current = requestAnimationFrame(() => trackVisibleDay())
    }
  }, [])
  React.useEffect(() => {
    if (!mobile) return
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => {
      window.removeEventListener("scroll", onScroll)
      cancelAnimationFrame(frame.current)
      frame.current = 0
    }
  }, [mobile, onScroll])

  // The next fortnight loads as the end comes near.
  const loadMore = React.useCallback(() => {
    if (spans.length === froms.length) setSpanCount((count) => count + 1)
  }, [spans.length, froms.length])

  // The fortnight before loads when asked, and once its meals are in, so the
  // list never empties while it loads. What's on screen stays where it is.
  async function loadEarlier() {
    const from = addDays(froms[0]!, -SPAN)
    const to = addDays(from, SPAN - 1)
    setLoadingEarlier(true)
    try {
      await Promise.all([
        queryClient.ensureQueryData(planQuery(from, to)),
        queryClient
          .ensureQueryData(calendarSlotTimesQuery(from, to))
          .catch(() => undefined),
      ])
    } catch {
      return
    } finally {
      setLoadingEarlier(false)
    }
    const first =
      contentRef.current?.querySelector<HTMLElement>("[data-agenda-date]")
    if (first?.dataset.agendaDate) {
      keepInPlace.current = {
        day: first.dataset.agendaDate,
        top: first.getBoundingClientRect().top,
      }
    }
    setEarlier((count) => count + 1)
  }

  React.useLayoutEffect(() => {
    const kept = keepInPlace.current
    const content = contentRef.current
    if (!kept || !content) return
    keepInPlace.current = null
    const row = content.querySelector(
      `[data-agenda-date="${CSS.escape(kept.day)}"]`
    )
    const root = scrollRoot(content, mobile)
    if (row && root)
      root.scrollTop += row.getBoundingClientRect().top - kept.top
  }, [spans, mobile])
  const observeEnd = React.useCallback(
    (end: HTMLDivElement | null) => {
      if (!end) return
      const content = contentRef.current
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) loadMore()
        },
        {
          root: mobile ? null : content,
          rootMargin: "0px 0px 600px",
        }
      )
      observer.observe(end)
      return () => observer.disconnect()
    },
    [loadMore, mobile]
  )

  function goToToday() {
    const content = contentRef.current
    const root = content && scrollRoot(content, mobile)
    const toolbarHeight = mobile
      ? (actionsRef.current?.offsetHeight ?? 0)
      : undefined
    // Glide back, so it's clear which way today is, unless motion is reduced.
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? "instant"
      : "smooth"
    if (content && root) {
      showDay(content, root, clock.today, toolbarHeight, behavior)
    }
  }

  return (
    <>
      <PlanHeader
        view="agenda"
        switchDay={visibleDay}
        week={actionWeek}
        today={clock.today}
        weekReady={Boolean(loadedTo && addDays(actionWeek, 6) <= loadedTo)}
        entries={entries}
        themes={themes}
        selection={selection}
        onToday={goToToday}
        onSelectWeek={selectWeek}
        actionsRef={actionsRef}
      />
      <div
        ref={contentRef}
        data-plan-view="agenda"
        role="region"
        aria-label={t("plan.agenda.view")}
        tabIndex={mobile ? undefined : 0}
        onScroll={mobile ? undefined : onScroll}
        // Contain the absolutely positioned meal drag announcements.
        className="[overflow-anchor:none] md:relative md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain"
      >
        {spans.length > 0 && (
          <>
            <div className="flex justify-center p-1">
              <Button
                variant="outline"
                size="sm"
                disabled={loadingEarlier}
                onClick={() => void loadEarlier()}
              >
                {t("plan.agenda.earlier")}
              </Button>
            </div>
            <AgendaWeeks
              spans={spans}
              entries={entries}
              today={clock.today}
              thisWeek={start}
              usualMeal={usualMeal}
              themes={themes}
              calendarTimes={calendarTimes}
              selection={selection}
              selectionWeek={selectionWeek}
              onSelectWeek={selectWeek}
              scrollRoot={mobile ? undefined : contentRef}
              onAdd={setAdding}
            />
            <div ref={observeEnd} aria-hidden="true" className="h-px" />
            <div className="flex justify-center p-1 pb-4">
              <Button
                variant="outline"
                size="sm"
                disabled={plans.pending}
                onClick={loadMore}
              >
                {t("plan.agenda.later")}
              </Button>
            </div>
          </>
        )}
        {plans.failed && <p role="status">{t("plan.agenda.failed")}</p>}
        {spans.length === 0 && plans.pending && (
          <p role="status">{t("plan.agenda.loading")}</p>
        )}
      </div>
      <AddMealDialog
        slot={adding}
        onOpenChange={(open) => {
          if (!open) setAdding(null)
        }}
      />
    </>
  )
}

/** The first day of the week a day is in, counted from this week's. */
function weekOf(day: string, start: string) {
  return addDays(start, Math.floor(daysBetween(start, day) / 7) * 7)
}

/**
 * Every loaded week's cards. Memoized: scrolling changes the header's week,
 * and re-rendering dozens of day cards for it is what made scrolling lag.
 */
const AgendaWeeks = React.memo(function AgendaWeeks({
  spans,
  entries,
  today,
  thisWeek,
  usualMeal,
  themes,
  calendarTimes,
  selection,
  selectionWeek,
  onSelectWeek,
  scrollRoot,
  onAdd,
}: {
  spans: Span[]
  entries: PlanEntry[]
  today: string
  thisWeek: string
  usualMeal: Slot["meal"]
  themes: WeekThemes
  calendarTimes: CalendarTimes
  selection: Selection
  selectionWeek: string | undefined
  onSelectWeek: (week: string, id?: string) => void
  scrollRoot: React.RefObject<HTMLDivElement | null> | undefined
  onAdd: (slot: Slot) => void
}) {
  const { t, i18n } = useTranslation()
  const [showPast, setShowPast] = React.useState(false)

  // Each day's meals and each week's pool, worked out once per change.
  const { byDay, pools } = React.useMemo(() => {
    const byDay = new Map<string, PlanEntry[]>()
    const pools = new Map<string, PlanEntry[]>()
    for (const entry of entries) {
      const into = entry.anyDay ? pools : byDay
      into.set(entry.date, [...(into.get(entry.date) ?? []), entry])
    }
    return { byDay, pools }
  }, [entries])

  // Selecting works within one week at a time, as in Week view.
  function selectionFor(week: string) {
    if (selection.selecting && selectionWeek !== week) return undefined
    return { ...selection, start: (id?: string) => onSelectWeek(week, id) }
  }

  const weeks = spans.flatMap((span) => [
    { start: span.from, slots: span.slots },
    { start: addDays(span.from, 7), slots: span.slots },
  ])

  return (
    <MealDragProvider
      entries={entries}
      disabled={selection.selecting}
      scrollRoot={scrollRoot}
    >
      <div className="grid grid-cols-1 gap-5 p-1">
        {weeks.map(({ start, slots }) => {
          const current = start === thisWeek
          const past = current
            ? weekDays(start).filter((day) => day < today)
            : []
          const days = weekDays(start).filter(
            (day) => showPast || !past.includes(day)
          )
          const weekSelection = selectionFor(start)
          return (
            <section key={start} className="grid grid-cols-1 gap-5">
              <h2 className="-mx-1 bg-background px-1 py-2 text-sm font-semibold md:sticky md:top-0 md:z-10">
                {formatWeek(start, i18n.language)}
              </h2>
              {past.length > 0 && (
                <PastDays
                  days={past}
                  entries={past.flatMap((day) => byDay.get(day) ?? [])}
                  open={showPast}
                  onToggle={() => setShowPast((open) => !open)}
                />
              )}
              {days.map((date) => (
                <div
                  key={date}
                  data-agenda-date={date}
                  className="grid min-w-0 grid-cols-1 gap-5"
                >
                  {date === (current ? today : start) && (
                    <PoolCard
                      week={start}
                      view="agenda"
                      selection={weekSelection}
                      entries={pools.get(start) ?? []}
                      onAdd={() =>
                        onAdd({
                          date: start,
                          meal: usualMeal,
                          anyDay: true,
                          label: t("plan.pool"),
                        })
                      }
                    />
                  )}
                  <DayCard
                    day={date}
                    today={today}
                    theme={themes[dayOfWeek(date)] ?? null}
                    entries={byDay.get(date) ?? []}
                    calendarTimes={calendarTimes}
                    calendarOverrides={slots}
                    view="agenda"
                    selection={weekSelection}
                    onAdd={(meal) =>
                      onAdd({
                        date,
                        meal,
                        anyDay: false,
                        label: `${formatDay(date, i18n.language)} · ${t(`plan.meals.${meal}`)}`,
                      })
                    }
                  />
                </div>
              ))}
            </section>
          )
        })}
      </div>
    </MealDragProvider>
  )
})
