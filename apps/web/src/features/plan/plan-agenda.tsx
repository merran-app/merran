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
import { useIsMobile } from "@/hooks/use-mobile"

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

function scrollRoot(content: HTMLDivElement, mobile: boolean) {
  return mobile ? document.scrollingElement : content
}

function showDay(
  content: HTMLDivElement,
  root: Element,
  day: string,
  toolbarHeight?: number
) {
  const row = content.querySelector(`[data-agenda-date="${CSS.escape(day)}"]`)
  if (!row) return false
  const heading = row.parentElement?.querySelector("h2")
  const top =
    toolbarHeight ??
    content.getBoundingClientRect().top + (heading?.offsetHeight ?? 0)
  root.scrollTop += row.getBoundingClientRect().top - top
  return true
}

export function PlanAgenda({ week: asked }: { week?: string }) {
  const { t, i18n } = useTranslation()
  const clock = useHouseholdClock()
  const { from: week } = weekShown(asked, clock)
  const navigate = useNavigate()
  const client = useQueryClient()
  const mobile = useIsMobile()
  const contentRef = React.useRef<HTMLDivElement>(null)
  const actionsRef = React.useRef<HTMLDivElement>(null)
  const positionedRoot = React.useRef<Element | null>(null)
  const beforePrepend = React.useRef<{ root: Element; height: number } | null>(
    null
  )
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
    const content = contentRef.current
    if (!content) return
    const root = scrollRoot(content, mobile)
    if (!root || !firstWeek) return
    const previous = beforePrepend.current
    if (previous?.root === root) {
      root.scrollTop += root.scrollHeight - previous.height
      lastScrollTop.current = root.scrollTop
    }
    beforePrepend.current = null
    if (positionedRoot.current !== root) {
      const day = asked ?? clock.today
      const toolbarHeight = mobile
        ? (actionsRef.current?.offsetHeight ?? 0)
        : undefined
      if (showDay(content, root, day, toolbarHeight)) {
        positionedRoot.current = root
        lastScrollTop.current = root.scrollTop
        setVisibleDay(day)
      }
    }
  }, [asked, clock.today, firstWeek, mobile])

  async function loadMore(earlier: boolean) {
    if (loadingMore.current || plan.isFetching) return
    const content = contentRef.current
    if (!content) return
    const root = scrollRoot(content, mobile)
    if (!root) return
    loadingMore.current = true
    try {
      if (earlier) {
        beforePrepend.current = { root, height: root.scrollHeight }
        const result = await plan.fetchPreviousPage()
        if (result.isFetchPreviousPageError) beforePrepend.current = null
      } else {
        await plan.fetchNextPage()
      }
    } finally {
      loadingMore.current = false
    }
  }

  function loadNearEdge() {
    const content = contentRef.current
    if (!content) return
    const root = scrollRoot(content, mobile)
    if (!root) return
    const goingUp = root.scrollTop < lastScrollTop.current
    lastScrollTop.current = root.scrollTop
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

    if (goingUp && root.scrollTop < 120 && !plan.isFetchPreviousPageError) {
      void loadMore(true)
    } else if (
      !goingUp &&
      root.scrollHeight - root.scrollTop - root.clientHeight < 160 &&
      !plan.isFetchNextPageError
    ) {
      void loadMore(false)
    }
  }

  const onPageScroll = React.useEffectEvent(loadNearEdge)
  React.useEffect(() => {
    if (!mobile) return
    const onScroll = () => onPageScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [mobile])

  function goToToday() {
    const content = contentRef.current
    const root = content && scrollRoot(content, mobile)
    const toolbarHeight = mobile
      ? (actionsRef.current?.offsetHeight ?? 0)
      : undefined
    if (content && root && showDay(content, root, clock.today, toolbarHeight)) {
      setVisibleDay(clock.today)
      lastScrollTop.current = root.scrollTop
      return
    }
    void navigate({
      to: "/plan",
      search: { view: "agenda", week: clock.today },
      resetScroll: false,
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
        actionsRef={actionsRef}
      />
      <div
        ref={contentRef}
        data-plan-view="agenda"
        role="region"
        aria-label={t("plan.agenda.view")}
        tabIndex={mobile ? undefined : 0}
        onScroll={mobile ? undefined : loadNearEdge}
        // Contain the absolutely positioned meal drag announcements.
        className="[overflow-anchor:none] md:relative md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain"
      >
        {plan.data && (
          <MealDragProvider
            entries={entries}
            disabled={selection.selecting}
            scrollRoot={mobile ? undefined : contentRef}
          >
            <div className="grid gap-5 p-1">
              {plan.data.pages.flatMap((page) =>
                page.weeks.map((start) => (
                  <section key={start} className="grid gap-5">
                    <h2 className="bg-background py-2 text-sm font-semibold md:sticky md:top-0 md:z-10">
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
