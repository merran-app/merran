import {
  ArrowMoveUpRightIcon,
  Cancel01Icon,
  Delete02Icon,
  MagicWand01Icon,
  MoreHorizontalIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { addDays, weekDays, type WeekThemes } from "@merran/shared"
import * as React from "react"
import { useTranslation } from "react-i18next"

import { PageHeader } from "@/components/layout/page-header"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { AddFromPlanDialog } from "@/features/list/add-from-plan-dialog"
import { SelectionBar, SelectionHeader } from "@/features/select/selection-bar"
import {
  useSelectionKeepOnly,
  type Selection,
} from "@/features/select/use-selection"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"

import { MoveMealsDialog } from "./change-meal-dialog"
import { FillWeekDialog } from "./fill-week-dialog"
import { formatWeek } from "./format"
import { PlanViewSwitch, type PlanView } from "./plan-view"
import type { PlanEntry } from "./queries"
import { usePlanActions } from "./use-plan-actions"

type WeekDialog = { kind: "fill" | "list" | "move"; week: string }

export function PlanHeader({
  view,
  switchDay,
  week,
  today,
  weekReady,
  entries,
  themes,
  selection,
  onToday,
  onSelectWeek,
  actionsRef,
}: {
  view: PlanView
  switchDay?: string
  week: string
  today: string
  weekReady: boolean
  entries: PlanEntry[]
  themes: WeekThemes
  selection: Selection
  onToday: () => void
  onSelectWeek?: (week: string) => void
  actionsRef?: React.Ref<HTMLDivElement>
}) {
  const { t, i18n } = useTranslation()
  const mobile = useIsMobile()
  const actions = usePlanActions()
  const [dialog, setDialog] = React.useState<WeekDialog | null>(null)
  const [menu, setMenu] = React.useState<{
    week: string
    ready: boolean
  } | null>(null)
  const ids = entriesIn(week).map((entry) => entry.id)
  const picked = [...selection.picked]
  const fillable = weekReady && addDays(week, 6) >= today
  const target = menu ?? { week, ready: weekReady }
  const targetEnd = addDays(target.week, 6)
  useSelectionKeepOnly(selection, ids)

  function entriesIn(start: string) {
    const end = addDays(start, 6)
    return entries.filter((entry) => entry.date >= start && entry.date <= end)
  }

  async function bulk(action: Parameters<typeof actions.bulk>[1]) {
    if (await actions.bulk(picked, action)) selection.done()
  }

  function closeOnDismiss(open: boolean) {
    if (!open) setDialog(null)
  }

  return (
    <>
      <PageHeader
        title={t("plan.title")}
        description={t("plan.agenda.actionWeek", {
          range: formatWeek(week, i18n.language),
        })}
        className={cn(
          "max-md:contents",
          !selection.selecting && "md:flex-wrap"
        )}
        actionsRef={actionsRef}
        actionsClassName={cn(
          "max-md:sticky max-md:top-0 max-md:z-20 max-md:-mx-4 max-md:mt-2 max-md:mb-3 max-md:gap-1 max-md:bg-background max-md:px-2 max-md:pt-[calc(env(safe-area-inset-top)+0.5rem)] max-md:pb-2",
          selection.selecting ? "max-md:justify-between" : "flex-nowrap"
        )}
        actions={
          <>
            {selection.selecting ? (
              <SelectionHeader selection={selection} allIds={ids} />
            ) : (
              <>
                <Button
                  className="max-[359px]:text-xs max-md:min-h-11 max-md:min-w-11 max-md:grow max-md:px-1.5"
                  onClick={onToday}
                >
                  {t("plan.today")}
                </Button>
                <Button
                  variant="outline"
                  className="max-[359px]:text-xs max-md:min-h-11 max-md:grow max-md:px-1.5"
                  disabled={!fillable}
                  onClick={() => setDialog({ kind: "fill", week })}
                >
                  {!mobile && (
                    <HugeiconsIcon
                      icon={MagicWand01Icon}
                      strokeWidth={2}
                      data-icon="inline-start"
                    />
                  )}
                  {t(mobile ? "plan.fill.shortButton" : "plan.fill.button")}
                </Button>
                <div className="contents min-w-0 md:flex md:shrink-0 md:items-center md:gap-2">
                  <PlanViewSwitch
                    view={view}
                    week={switchDay}
                    className="max-md:grow"
                  />
                  <DropdownMenu
                    onOpenChange={(open) =>
                      setMenu(open ? { week, ready: weekReady } : null)
                    }
                  >
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="outline"
                          size="icon"
                          className="max-md:size-11"
                          aria-label={t("plan.more")}
                        />
                      }
                    >
                      <HugeiconsIcon
                        icon={MoreHorizontalIcon}
                        strokeWidth={2}
                      />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                      <DropdownMenuGroup>
                        <DropdownMenuLabel>
                          {formatWeek(target.week, i18n.language)}
                        </DropdownMenuLabel>
                        <DropdownMenuItem
                          disabled={entriesIn(target.week).length === 0}
                          onClick={() => {
                            if (onSelectWeek) onSelectWeek(target.week)
                            else selection.start()
                          }}
                        >
                          {t("plan.selectMeals")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          disabled={
                            !target.ready ||
                            (view === "agenda" && targetEnd < today)
                          }
                          onClick={() => void actions.repeat(target.week)}
                        >
                          {t("plan.repeat")}
                        </DropdownMenuItem>
                        {target.ready && targetEnd >= today && (
                          <DropdownMenuItem
                            onClick={() =>
                              setDialog({ kind: "list", week: target.week })
                            }
                          >
                            {t("plan.addToList")}
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          variant="destructive"
                          disabled={!target.ready}
                          onClick={() => void actions.clear(target.week)}
                        >
                          {target.week <= today && targetEnd >= today
                            ? t("plan.clear")
                            : t("plan.clearWeek")}
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </>
            )}
            {selection.selecting && (
              <PlanViewSwitch view={view} week={switchDay} />
            )}
          </>
        }
      />
      {dialog?.kind === "fill" && (
        <FillWeekDialog
          open
          onOpenChange={closeOnDismiss}
          days={weekDays(dialog.week)}
          entries={entriesIn(dialog.week)}
          themes={themes}
        />
      )}
      {dialog?.kind === "list" && (
        <AddFromPlanDialog
          open
          onOpenChange={closeOnDismiss}
          week={dialog.week}
        />
      )}
      {dialog?.kind === "move" && (
        <MoveMealsDialog
          ids={picked}
          week={dialog.week}
          open
          onOpenChange={closeOnDismiss}
          onMoved={selection.done}
        />
      )}
      <SelectionBar
        selection={selection}
        actions={[
          {
            label: t("plan.bulk.move"),
            icon: ArrowMoveUpRightIcon,
            onSelect: () => setDialog({ kind: "move", week }),
          },
          {
            label: t("plan.bulk.cooked"),
            icon: Tick02Icon,
            onSelect: () => void bulk({ action: "status", status: "cooked" }),
          },
          {
            label: t("plan.bulk.skipped"),
            icon: Cancel01Icon,
            onSelect: () => void bulk({ action: "status", status: "skipped" }),
          },
          {
            label: t("plan.bulk.remove"),
            icon: Delete02Icon,
            destructive: true,
            onSelect: () => void bulk({ action: "remove" }),
          },
        ]}
      />
    </>
  )
}
