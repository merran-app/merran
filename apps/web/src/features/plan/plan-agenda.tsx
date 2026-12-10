import {
  addDays,
  DEFAULT_MEAL_TIMES,
  dayOfWeek,
  NO_THEMES,
  weekDays,
} from "@merran/shared"
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import * as React from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { useAssistantPage } from "@/features/assistant/assistant-context"
import { themesQuery } from "@/features/household/queries"
import { useSelection } from "@/features/select/use-selection"

import { AddMealDialog, type Slot } from "./add-meal-dialog"
import {
  calendarSettingsQuery,
  calendarSlotTimesQuery,
} from "./calendar-queries"
import { weekShown } from "./clock"
import { DayCard, PoolCard } from "./day-card"
import { MealDragProvider } from "./drag/meal-drag"
import { formatDay, formatWeek } from "./format"
import { PlanHeader } from "./plan-header"
import { planQuery, useHouseholdClock } from "./queries"

function showDay(scroller: HTMLDivElement, day: string) {
  const row = scroller.querySelector(`[data-agenda-date="${CSS.escape(day)}"]`)
  if (!row) return false
  const heading = row.parentElement?.querySelector("h2")
  scroller.scrollTop +=
    row.getBoundingClientRect().top -
    scroller.getBoundingClientRect().top -
    (heading?.offsetHeight ?? 0)
  return true
}

export function PlanAgenda({ week: asked }: { week?: string }) {
  const { t, i18n } = useTranslation()
  const clock = useHouseholdClock()
  const { from: week } = weekShown(asked, clock)
  const navigate = useNavigate()
  const client = useQueryClient()
  const scroller = React.useRef<HTMLDivElement>(null)
  const initialDayShown = React.useRef(false)
  const beforePrepend = React.useRef<number | null>(null)
  const loadingMore = React.useRef(false)
  const lastScrollTop = React.useRef(0)
  const [adding, setAdding] = React.useState<Slot | null>(null)
  const [visibleDay, setVisibleDay] = React.useState(asked ?? clock.today)
  const [selectionWeek, setSelectionWeek] = React.useState<string>()
  const selection = useSelection()
  const themes = useQuery(themesQuery).data?.themes ?? NO_THEMES
  const calendarTimes =
    useQuery(calendarSettingsQuery).data?.times ?? DEFAULT_MEAL_TIMES
  useAssistantPage({ week })

  const plan = useInfiniteQuery({
    queryKey: ["plan", "agenda", week],
    initialPageParam: week,
    queryFn: async ({ pageParam: from }) => {
      const to = addDays(from, 13)
      const [plan, calendar] = await Promise.all([
        client.fetchQuery(planQuery(from, to)),
        client
          .fetchQuery(calendarSlotTimesQuery(from, to))
          .catch(() => undefined),
      ])
      return {
        from,
        to,
        weeks: [from, addDays(from, 7)],
        entries: plan.entries,
        slots: calendar?.slots ?? [],
      }
    },
    getPreviousPageParam: (first) => addDays(first.from, -14),
    getNextPageParam: (last) => addDays(last.to, 1),
  })
  const firstWeek = plan.data?.pages[0]?.from
  const actionWeek =
    (selection.selecting ? selectionWeek : undefined) ??
    weekShown(visibleDay, clock).from
  const entries = plan.data?.pages.flatMap((page) => page.entries) ?? []

  function selectWeek(week: string, id?: string) {
    setSelectionWeek(week)
    selection.start(id)
  }

  function selectionFor(week: string) {
    if (selection.selecting && selectionWeek !== week) return undefined
    return { ...selection, start: (id?: string) => selectWeek(week, id) }
  }

  React.useLayoutEffect(() => {
    const root = scroller.current
    if (!root || !firstWeek) return
    if (beforePrepend.current !== null) {
      root.scrollTop += root.scrollHeight - beforePrepend.current
      lastScrollTop.current = root.scrollTop
      beforePrepend.current = null
    } else if (!initialDayShown.current) {
      const day = asked ?? clock.today
      initialDayShown.current = showDay(root, day)
      if (initialDayShown.current) setVisibleDay(day)
    }
  }, [asked, clock.today, firstWeek])

  async function loadMore(earlier: boolean) {
    if (loadingMore.current || plan.isFetching) return
    const root = scroller.current
    if (!root) return
    loadingMore.current = true
    try {
      if (earlier) {
        beforePrepend.current = root.scrollHeight
        const result = await plan.fetchPreviousPage()
        if (result.isFetchPreviousPageError) beforePrepend.current = null
      } else {
        await plan.fetchNextPage()
      }
    } finally {
      loadingMore.current = false
    }
  }

  function loadNearEdge({ currentTarget }: React.UIEvent<HTMLDivElement>) {
    const goingUp = currentTarget.scrollTop < lastScrollTop.current
    lastScrollTop.current = currentTarget.scrollTop
    const top =
      currentTarget.getBoundingClientRect().top +
      (currentTarget.querySelector("h2")?.offsetHeight ?? 0)
    const firstVisible = Array.from(
      currentTarget.querySelectorAll<HTMLElement>("[data-agenda-date]")
    ).find((day) => day.getBoundingClientRect().bottom > top)
    if (firstVisible?.dataset.agendaDate) {
      setVisibleDay(firstVisible.dataset.agendaDate)
    }

    if (
      goingUp &&
      currentTarget.scrollTop < 120 &&
      !plan.isFetchPreviousPageError
    ) {
      void loadMore(true)
    } else if (
      !goingUp &&
      currentTarget.scrollHeight -
        currentTarget.scrollTop -
        currentTarget.clientHeight <
        160 &&
      !plan.isFetchNextPageError
    ) {
      void loadMore(false)
    }
  }

  function goToToday() {
    if (scroller.current && showDay(scroller.current, clock.today)) {
      setVisibleDay(clock.today)
      lastScrollTop.current = scroller.current.scrollTop
      return
    }
    void navigate({
      to: "/plan",
      search: { view: "agenda", week: clock.today },
    })
  }

  return (
    <>
      <PlanHeader
        view="agenda"
        switchDay={visibleDay}
        week={actionWeek}
        today={clock.today}
        weekReady={Boolean(
          plan.data?.pages.some((page) => page.weeks.includes(actionWeek))
        )}
        entries={entries}
        themes={themes}
        selection={selection}
        onToday={goToToday}
        onSelectWeek={selectWeek}
      />
      <div
        ref={scroller}
        role="region"
        aria-label={t("plan.agenda.view")}
        tabIndex={0}
        onScroll={loadNearEdge}
        className="h-[min(72dvh,52rem)] overflow-y-auto overscroll-contain [overflow-anchor:none]"
      >
        {plan.data && (
          <MealDragProvider
            entries={entries}
            disabled={selection.selecting}
            scrollRoot={scroller}
          >
            <div className="grid gap-5 p-1">
              {plan.data.pages.flatMap((page) =>
                page.weeks.map((start) => (
                  <section key={start} className="grid gap-5">
                    <h2 className="sticky top-0 z-10 bg-background py-2 text-sm font-semibold">
                      {formatWeek(start, i18n.language)}
                    </h2>
                    {weekDays(start).map((date) => (
                      <div
                        key={date}
                        data-agenda-date={date}
                        className="grid min-w-0 grid-cols-1 gap-5"
                      >
                        {date ===
                          (start === clock.thisWeek ? clock.today : start) && (
                          <PoolCard
                            week={start}
                            view="agenda"
                            selection={selectionFor(start)}
                            entries={page.entries.filter(
                              (entry) => entry.anyDay && entry.date === start
                            )}
                            onAdd={() =>
                              setAdding({
                                date: start,
                                meal: clock.meals.includes("dinner")
                                  ? "dinner"
                                  : clock.meals[0]!,
                                anyDay: true,
                                label: t("plan.pool"),
                              })
                            }
                          />
                        )}
                        <DayCard
                          day={date}
                          today={clock.today}
                          theme={themes[dayOfWeek(date)] ?? null}
                          entries={page.entries.filter(
                            (entry) => !entry.anyDay && entry.date === date
                          )}
                          calendarTimes={calendarTimes}
                          calendarOverrides={page.slots}
                          view="agenda"
                          selection={selectionFor(start)}
                          onAdd={(meal) =>
                            setAdding({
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
                ))
              )}
              <div className="flex justify-center">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={plan.isFetching}
                  onClick={() => void loadMore(false)}
                >
                  {t("plan.agenda.later")}
                </Button>
              </div>
            </div>
          </MealDragProvider>
        )}
        {plan.isError && <p role="status">{t("plan.agenda.failed")}</p>}
        {plan.isPending && <p role="status">{t("plan.agenda.loading")}</p>}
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
