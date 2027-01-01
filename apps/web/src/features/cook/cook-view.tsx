import {
  ArrowLeft02Icon,
  ArrowRight02Icon,
  Cancel01Icon,
  Mic01Icon,
  MinusSignCircleIcon,
  MinusSignIcon,
  PlusSignIcon,
  TextFontIcon,
  Timer02Icon,
  VolumeHighIcon,
} from "@hugeicons/core-free-icons"
import { useDirection } from "@base-ui/react/direction-provider"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  convertTemperatures,
  displayIngredient,
  firstDuration,
  goodVoices,
  ingredientsInStep,
  notesInStep,
  pairRecipes,
  splitDurations,
  voiceLabel,
  type CookCommand,
  type UnitSystem,
} from "@merran/shared"
import { useQueryClient } from "@tanstack/react-query"
import { useCanGoBack, useNavigate, useRouter } from "@tanstack/react-router"
import * as React from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { LastCookNote } from "@/features/recipes/cook-notes"
import { formatServings } from "@/features/recipes/format"
import {
  canMakeLess,
  fewerServings,
  moreServings,
} from "@/features/recipes/servings-steps"
import {
  convertible,
  IngredientList,
  UnitToggle,
  useTicks,
} from "@/features/recipes/ingredient-list"
import { useRefreshRecipes, type Recipe } from "@/features/recipes/queries"
import { withMarks } from "@/features/recipes/swaps/marks"
import { StepSwapNote } from "@/features/recipes/swaps/step-swap-note"
import { SwapDialog } from "@/features/recipes/swaps/swap-dialog"
import { useCapability } from "@/features/capabilities/queries"
import {
  clearSwaps,
  useSwapsThisTime,
  withSwaps,
} from "@/features/recipes/swaps/this-time"
import { mergeLeftOut, useRecipeTastes } from "@/features/recipes/use-tastes"
import { useUnitSystem } from "@/features/recipes/use-unit-system"
import { planEntryQuery } from "@/features/plan/meal-recipe"
import { api, ApiError, unwrap } from "@/lib/api/client"
import { cn } from "@/lib/utils"
import { celebrate } from "@/lib/celebrations/celebrate"

import {
  loadProgress,
  saveProgress,
  TEXT_SIZES,
  useTextSize,
  type TextSize,
} from "./progress"
import { AfterCookingDialog, type AfterCooking } from "./after-cooking"
import { NewTimerButton, startTimer, TimerChips, type Cooking } from "./timers"
import { useCookingSession } from "./reports/use-cooking-session"
import { formatDuration, stepWords } from "./durations"
import { handsFreeSupported, useHandsFree } from "./hands-free"
import { useWakeLock } from "./use-wake-lock"
import { readingLanguage, testVoice, useVoiceChoice, useVoices } from "./voices"

type Line = Recipe["ingredients"][number]

const STEP_TEXT: Record<TextSize, string> = {
  standard: "text-2xl md:text-3xl lg:text-4xl",
  large: "text-3xl md:text-4xl lg:text-5xl",
  huge: "text-4xl md:text-5xl lg:text-6xl",
}

const DETAIL_TEXT: Record<TextSize, string> = {
  standard: "text-base",
  large: "text-lg",
  huge: "text-xl",
}

/**
 * Cooking a recipe: getting everything out first, then one step at a time in
 * big text, with timers, the step's ingredients, and the screen kept on.
 *
 * A guest cooks a shared recipe without signing in. They get the steps,
 * timers and the device's own voice, and nothing of the household's: no
 * tastes, stand-ins, cook notes or server voice, and finishing saves
 * nothing, so it asks the server for nothing at all.
 */
export function CookView({
  recipe,
  paired,
  scale,
  mealId,
  guest,
}: {
  recipe: Recipe
  /** A recipe it goes with, cooked with it: its lines first. */
  paired?: Recipe
  scale: number
  mealId?: string
  /** Cooking from a shared link, by someone outside the household. */
  guest?: { token: string }
}) {
  const { t } = useTranslation()
  const router = useRouter()
  const canGoBack = useCanGoBack()
  const navigate = useNavigate()
  const refresh = useRefreshRecipes()
  const queryClient = useQueryClient()
  const baseServings = recipe.servings
  const [amount, setAmount] = React.useState(
    // What the scale leaves over: 3 servings, not 2.9999.
    baseServings ? Math.round(baseServings * scale * 100) / 100 : scale
  )
  const [savedAmount, setSavedAmount] = React.useState(amount)
  const [savingServings, setSavingServings] = React.useState(false)
  const currentScale = baseServings ? amount / baseServings : amount
  const servingsChanged = amount !== savedAmount
  const household = !guest
  // Where cooking got to is kept per shared link, per meal, or per recipe.
  let progressId: string
  if (guest) {
    progressId = `shared:${guest.token}`
  } else if (mealId) {
    progressId = `${recipe.id}:${mealId}`
  } else {
    progressId = recipe.id
  }
  // Stand-ins used this time, from the recipe page or picked while cooking.
  const thisTime = useSwapsThisTime(recipe.id)
  const { swaps } = thisTime
  const aiOn = useCapability("ai", household)
  const [swapping, setSwapping] = React.useState<Line | null>(null)
  const swapped = React.useMemo(() => withSwaps(recipe, swaps), [recipe, swaps])
  const both = paired ? pairRecipes(swapped.recipe, paired, currentScale) : null
  const ingredients = both?.ingredients ?? swapped.recipe.ingredients
  const steps = both?.steps ?? swapped.recipe.steps
  /** How much each line is scaled: a pairing has its own amount. */
  const factorOf = (lineId: string) => both?.factors.get(lineId) ?? currentScale
  /** Lines left out for someone who doesn't like them. */
  const leftOut = mergeLeftOut(
    useRecipeTastes(swapped.recipe, household),
    useRecipeTastes(paired, household)
  )
  const name = paired
    ? t("recipes.pairing.name", { base: recipe.name, paired: paired.name })
    : recipe.name

  // A "get ready" page first, to gather everything, then the steps.
  const hasPrep = ingredients.length > 0
  const pages = steps.length + (hasPrep ? 1 : 0)
  const [resumed] = React.useState(() =>
    loadProgress(progressId, currentScale, paired?.id ?? null)
  )
  const [page, setPage] = React.useState(() =>
    Math.min(resumed?.page ?? 0, Math.max(0, pages - 1))
  )
  const [heldIds, setHeldIds] = React.useState(
    () =>
      new Set(
        resumed?.held.filter((id) => steps.some((step) => step.id === id))
      )
  )
  const [reviewHolds, setReviewHolds] = React.useState(false)
  const ticks = useTicks(resumed?.ticked)
  const [system, setSystem] = useUnitSystem()
  const [textSize, setTextSize] = useTextSize()
  useWakeLock()
  const [finishing, setFinishing] = React.useState(false)
  const [asking, setAsking] = React.useState<AfterCooking | null>(null)
  const swipe = React.useRef<{ x: number; y: number } | null>(null)
  // The next step is the way the line runs: right in English, left in a
  // right-to-left language.
  const direction = useDirection()
  const forward = direction === "rtl" ? -1 : 1

  const onPrep = hasPrep && page === 0
  const stepIndex = page - (hasPrep ? 1 : 0)
  const step = onPrep ? undefined : steps[stepIndex]
  const next = onPrep ? undefined : steps[stepIndex + 1]
  const isLast = page >= pages - 1
  const heldSteps = steps.flatMap((step, index) =>
    heldIds.has(step.id) ? [{ step, page: index + (hasPrep ? 1 : 0) }] : []
  )
  const highlighted = React.useMemo(() => {
    if (!step) return new Set<string>()
    // Cooked with a pairing, a step only uses its own recipe's ingredients.
    const from = "from" in step ? step.from : undefined
    const sameRecipe = (item: object) => !("from" in item) || item.from === from
    return ingredientsInStep(
      step,
      ingredients.filter(sameRecipe),
      steps.filter(sameRecipe)
    )
  }, [step, ingredients, steps])
  // The recipe's notes this step points to: "(Note 3)".
  const stepNotes = React.useMemo(() => {
    if (!step) return []
    const from = "from" in step ? step.from : undefined
    const notes = paired && from === paired.id ? paired.notes : recipe.notes
    return notesInStep(step.text, notes)
  }, [step, paired, recipe.notes])
  const stepLines = ingredients.filter((line) => highlighted.has(line.id))
  const stepIngredients = stepLines.filter((line) => !leftOut.has(line.id))
  const stepLeftOut = stepLines.filter((line) => leftOut.has(line.id))
  // Tells the server when cooking starts and ends, for webhooks like the
  // kitchen's hood fan. A guest's cooking is theirs alone.
  const session = useCookingSession({
    enabled: household,
    started: !onPrep,
    progressId,
    cooking: {
      recipe: recipe.id,
      with: paired?.id ?? null,
      meal: mealId ?? null,
    },
    servings: baseServings ? amount : null,
  })
  // Where a timer leads back to, and the session it's reported in. A
  // guest's lead nowhere: the app's own cooking pages are for the household.
  const cooking: Cooking | null = household
    ? {
        slug: recipe.slug,
        scale: currentScale,
        ...(paired ? { with: paired.slug } : {}),
        ...(mealId ? { meal: mealId } : {}),
        ...(session.sessionId ? { session: session.sessionId } : {}),
      }
    : null
  const showUnits = convertible(ingredients)

  const go = React.useCallback(
    (to: number) => setPage(Math.min(Math.max(0, to), Math.max(0, pages - 1))),
    [pages]
  )

  function holdStep() {
    if (!step) return
    setHeldIds((current) => new Set(current).add(step.id))
    if (!isLast) go(page + 1)
  }

  function clearHold(stepId: string) {
    setHeldIds((current) => {
      const next = new Set(current)
      next.delete(stepId)
      return next
    })
  }

  // Picked up where it was left: say so, with a way back to the start.
  const { clear } = ticks
  React.useEffect(() => {
    if (
      !resumed ||
      (resumed.page === 0 &&
        resumed.ticked.length === 0 &&
        resumed.held.length === 0)
    ) {
      return
    }
    toast(t("cook.resumed"), {
      id: "cook-resumed",
      position: "top-center",
      action: {
        label: t("cook.startOver"),
        onClick: () => {
          setPage(0)
          clear()
          setHeldIds(new Set())
        },
      },
    })
  }, [resumed, t, clear])

  React.useEffect(() => {
    saveProgress(
      progressId,
      page === 0 && ticks.ticked.size === 0 && heldIds.size === 0
        ? null
        : {
            page,
            ticked: [...ticks.ticked],
            held: [...heldIds],
            scale: currentScale,
            with: paired?.id ?? null,
            savedAt: Date.now(),
          }
    )
  }, [progressId, page, ticks.ticked, heldIds, currentScale, paired?.id])

  React.useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, [role=menu], [role=dialog]")
      ) {
        return
      }
      if (event.key === "ArrowRight") go(page + forward)
      if (event.key === "ArrowLeft") go(page - forward)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [forward, go, page])

  /** Back where cooking started from: the recipe, or wherever it was. */
  async function leave() {
    if (mealId && servingsChanged && !(await saveServings())) return
    if (canGoBack) router.history.back()
    else goToRecipe()
  }

  /** The recipe's page: the household's, or the shared link's for a guest. */
  function goToRecipe() {
    if (guest) {
      void navigate({ to: "/r/$token", params: { token: guest.token } })
    } else {
      void navigate({ to: "/recipes/$slug", params: { slug: recipe.slug } })
    }
  }

  async function saveServings() {
    if (!mealId || !baseServings || !servingsChanged) return true
    setSavingServings(true)
    try {
      const changed = await unwrap(
        api.PATCH("/api/plan/entries/{entryId}", {
          params: { path: { entryId: mealId } },
          body: { servings: amount },
        })
      )
      queryClient.setQueryData(planEntryQuery(mealId).queryKey, changed)
      setSavedAmount(amount)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["plan"] }),
        queryClient.invalidateQueries({ queryKey: ["list"] }),
        queryClient.invalidateQueries({ queryKey: ["pantry"] }),
      ])
      return true
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      toast.error(error.message)
      return false
    } finally {
      setSavingServings(false)
    }
  }

  /**
   * A guest's cooking is theirs alone: nothing's marked made or saved, and
   * it ends back on the shared recipe.
   */
  function finishAsGuest(token: string) {
    saveProgress(progressId, null)
    celebrate()
    void navigate({ to: "/r/$token", params: { token }, replace: true })
  }

  async function finish() {
    if (guest) {
      finishAsGuest(guest.token)
      return
    }
    if (finishing || savingServings) return
    setFinishing(true)
    try {
      let cooked = mealId ?? null
      if (mealId) {
        const changed = await unwrap(
          api.PATCH("/api/plan/entries/{entryId}", {
            params: { path: { entryId: mealId } },
            body: {
              status: "cooked",
              ...(servingsChanged && baseServings ? { servings: amount } : {}),
              ...(session.sessionId ? { session: session.sessionId } : {}),
            },
          })
        )
        queryClient.setQueryData(planEntryQuery(mealId).queryKey, changed)
        setSavedAmount(amount)
      } else {
        // Off the plan: today's meal of it, or one added, with the servings
        // cooked. Sent even at the recipe's own, since a meal planned for
        // other servings would otherwise keep those.
        const made = await unwrap(
          api.POST("/api/recipes/{recipe}/made", {
            params: { path: { recipe: recipe.id } },
            body: {
              ...(baseServings ? { servings: amount } : {}),
              ...(session.sessionId ? { session: session.sessionId } : {}),
            },
          })
        )
        cooked = made.meal
      }
      // Made it ended the cooking session, so leaving says nothing more.
      session.made()
      saveProgress(progressId, null)
      // Swaps are for this time: next time starts as written.
      clearSwaps(recipe.id)
      await refresh()
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["list"] }),
        queryClient.invalidateQueries({ queryKey: ["pantry"] }),
      ])
      celebrate()
      // Then "Ran out of anything?" and "How did it go?", and back where
      // cooking started. They say it's done, so no message covers them.
      setAsking({ meal: cooked, recipe })
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      toast.error(error.message)
    } finally {
      setFinishing(false)
    }
  }

  function requestFinish() {
    if (heldSteps.length > 0) {
      setReviewHolds(true)
      return
    }
    void finish()
  }

  // Hands-free: commands by voice, and each page read aloud.
  const [handsFree, setHandsFree] = React.useState(false)
  const lastRead = React.useRef<number | null>(null)
  /** An ingredient as it's said: "1 and a third tablespoons olive oil". */
  const says = (line: Line) => {
    const { amount, rest } = displayIngredient(line.text, {
      factor: factorOf(line.id),
      system,
    })
    return `${amount}${rest}`.trim()
  }
  const textForPage = (at: number) => {
    if (hasPrep && at === 0) {
      return t("cook.voice.getReady", { count: ingredients.length })
    }
    const number = at - (hasPrep ? 1 : 0)
    const pageStep = steps[number]
    return pageStep
      ? t("cook.voice.step", {
          number: number + 1,
          text: stepWords(t, convertTemperatures(pageStep.text, system)),
        })
      : t("cook.voice.noSteps")
  }
  function timerFor(seconds: number, upTo: number | null = null) {
    const label = formatDuration(t, seconds, upTo)
    startTimer(label, seconds, cooking)
    voice.speak(t("cook.voice.timerSet", { duration: label }))
  }
  const voice = useHandsFree({
    enabled: handsFree,
    serverVoice: household,
    onDenied: () => {
      setHandsFree(false)
      toast.error(t("cook.handsFree.denied"))
    },
    onCommand: (command: CookCommand) => {
      switch (command.kind) {
        case "next":
          if (isLast) voice.speak(t("cook.voice.lastStep"))
          else go(page + 1)
          break
        case "back":
          if (page === 0) voice.speak(t("cook.voice.atStart"))
          else go(page - 1)
          break
        case "repeat":
          voice.speak(textForPage(page))
          break
        case "ingredients": {
          const lines = onPrep
            ? ingredients.filter((line) => !leftOut.has(line.id))
            : stepIngredients
          const list = lines.map(says).join(". ")
          voice.speak(
            lines.length === 0
              ? t("cook.voice.noneInStep")
              : onPrep
                ? t("cook.voice.youNeed", { list })
                : t("cook.voice.forThisStep", { list })
          )
          break
        }
        case "timer":
          timerFor(command.seconds)
          break
        case "stepTimer": {
          const time = step
            ? firstDuration(convertTemperatures(step.text, system))
            : undefined
          if (time) timerFor(time.seconds, time.upTo)
          else voice.speak(t("cook.voice.noTimeInStep"))
          break
        }
        case "howMuch": {
          const line = findIngredient(command.food, ingredients)
          voice.speak(
            line ? says(line) : t("cook.voice.cantFind", { food: command.food })
          )
          break
        }
        case "stop":
          voice.stopSpeaking()
          break
        case "done":
          if (!isLast) {
            go(page + 1)
            break
          }
          setHandsFree(false)
          requestFinish()
          break
      }
    },
  })

  // Each new page is read aloud while hands-free is on, with the next
  // one made ready in the server's voice.
  React.useEffect(() => {
    if (!handsFree) return
    if (!isLast) voice.prepare(textForPage(page + 1))
    if (lastRead.current === page) return
    lastRead.current = page
    voice.speak(textForPage(page))
    // Only turning hands-free on or a new page reads aloud, not each render.
  }, [handsFree, page])

  function toggleHandsFree() {
    if (handsFree) {
      setHandsFree(false)
      lastRead.current = null
      voice.stopSpeaking()
      return
    }
    // Speaking straight from the tap lets phones play it.
    lastRead.current = page
    voice.speak(textForPage(page))
    setHandsFree(true)
  }

  const list = (size: "default" | "lg") => (
    <IngredientList
      lines={ingredients}
      factor={currentScale}
      factorOf={factorOf}
      system={system}
      ticks={ticks}
      highlighted={highlighted}
      leftOut={leftOut}
      swapped={swapped.lines}
      // A pairing's lines are another recipe's: swap those from its page.
      // Stand-ins are the household's, never a guest's.
      onSwap={household && aiOn && !paired ? setSwapping : undefined}
      onUnswap={thisTime.undo}
      size={size}
    />
  )
  const servings = baseServings ? amount : null

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3 md:px-8 lg:grid-cols-[auto_minmax(0,1fr)_auto]">
        <Button
          variant="outline"
          onClick={() => void leave()}
          disabled={savingServings || finishing}
        >
          <HugeiconsIcon
            icon={Cancel01Icon}
            strokeWidth={2}
            data-icon="inline-start"
          />
          {t("cook.exit")}
        </Button>
        <p className="min-w-0 truncate font-heading text-lg font-semibold">
          {name}
        </p>
        <div className="col-span-2 flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-2 lg:col-span-1 lg:justify-end lg:gap-x-3">
          {baseServings != null && baseServings > 0 && (
            <div className="flex shrink-0 items-center gap-1">
              <span className="sr-only">{t("cook.servings")}</span>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t("recipes.fewerServings")}
                disabled={savingServings || finishing || !canMakeLess(amount)}
                onClick={() => setAmount((value) => fewerServings(value, true))}
              >
                <HugeiconsIcon icon={MinusSignIcon} strokeWidth={2} />
              </Button>
              <span
                className="min-w-18 text-center text-sm font-medium tabular-nums"
                aria-live="polite"
              >
                {t("recipes.servings", {
                  count: amount,
                  servings: formatServings(amount),
                })}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label={t("recipes.moreServings")}
                disabled={savingServings || finishing || amount >= 1000}
                onClick={() =>
                  setAmount((value) =>
                    Math.min(1000, moreServings(value, true))
                  )
                }
              >
                <HugeiconsIcon icon={PlusSignIcon} strokeWidth={2} />
              </Button>
            </div>
          )}
          {baseServings != null &&
            baseServings > 0 &&
            mealId &&
            (servingsChanged || savingServings) && (
              <div className="order-last w-full lg:order-none lg:w-auto">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={savingServings || finishing}
                  onClick={() => void saveServings()}
                >
                  {savingServings
                    ? t("cook.savingServings")
                    : t("cook.saveServings")}
                </Button>
              </div>
            )}
          <div className="ms-auto flex items-center gap-1.5">
            {handsFreeSupported() && (
              <Button
                variant={handsFree ? "default" : "outline"}
                size="icon"
                aria-pressed={handsFree}
                aria-label={t("cook.handsFree.label")}
                title={t("cook.handsFree.title")}
                onClick={toggleHandsFree}
              >
                <HugeiconsIcon icon={Mic01Icon} strokeWidth={2} />
              </Button>
            )}
            <NewTimerButton cooking={cooking} />
            <TextSizeMenu value={textSize} onChange={setTextSize} />
          </div>
        </div>
        {/* Countdowns take their own row so starting one does not shift the controls. */}
        <TimerChips className="col-span-2 justify-center lg:col-span-3 lg:justify-end" />
        {handsFree && (
          <div
            role="status"
            className="col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-secondary px-3 py-2 text-sm lg:col-span-3"
          >
            <span className="flex items-center gap-2 font-medium">
              <span
                className={cn(
                  "size-2 rounded-full",
                  voice.listening
                    ? "animate-pulse bg-primary"
                    : "bg-muted-foreground/40"
                )}
              />
              {voice.listening
                ? t("cook.handsFree.listening")
                : t("cook.handsFree.label")}
            </span>
            {voice.heard && (
              <span className="text-muted-foreground">
                {t("cook.handsFree.heard", { said: voice.heard })}
              </span>
            )}
            <span className="text-muted-foreground">
              {t("cook.handsFree.hint")}
            </span>
          </div>
        )}
      </header>

      {pages > 1 && (
        <nav aria-label={t("cook.steps")} className="flex gap-1.5 px-4 md:px-8">
          {Array.from({ length: pages }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={
                hasPrep && i === 0
                  ? t("cook.goToReady")
                  : t(
                      heldIds.has(steps[i - (hasPrep ? 1 : 0)]?.id ?? "")
                        ? "cook.goToHeldStep"
                        : "cook.goToStep",
                      { step: i + (hasPrep ? 0 : 1) }
                    )
              }
              aria-current={i === page ? "step" : undefined}
              onClick={() => go(i)}
              className={cn(
                "group py-2",
                hasPrep && i === 0 ? "w-8" : "flex-1"
              )}
            >
              <span
                className={cn(
                  "block h-1.5 rounded-full transition-colors",
                  heldIds.has(steps[i - (hasPrep ? 1 : 0)]?.id ?? "")
                    ? "bg-highlight"
                    : i <= page
                      ? "bg-primary"
                      : "bg-border group-hover:bg-muted-foreground/40"
                )}
              />
            </button>
          ))}
        </nav>
      )}

      {heldSteps.length > 0 && (
        <aside className="mx-4 mt-2 grid gap-2 rounded-2xl bg-secondary p-3 md:mx-8">
          <p className="text-sm font-semibold">
            {t("cook.heldCount", { count: heldSteps.length })}
          </p>
          <ul className="grid gap-1">
            {heldSteps.map(({ step: heldStep, page: heldPage }) => (
              <li key={heldStep.id} className="min-w-0">
                <Button
                  variant="ghost"
                  size="sm"
                  className="max-w-full justify-start"
                  onClick={() => go(heldPage)}
                >
                  <span className="shrink-0 font-semibold">
                    {t("cook.stepNumber", {
                      step: heldPage + (hasPrep ? 0 : 1),
                    })}
                  </span>
                  <span className="truncate text-start font-normal">
                    {stepWords(t, convertTemperatures(heldStep.text, system))}
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </aside>
      )}

      <main
        className={cn(
          "grid flex-1 content-start gap-6 px-4 py-6 md:gap-10 md:px-8",
          !onPrep && hasPrep && "md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]"
        )}
      >
        {!onPrep && hasPrep && (
          <Card className="hidden h-fit md:flex">
            <CardHeader className="grid gap-3">
              <CardTitle className="text-lg font-semibold">
                {t("recipes.fields.ingredients")}
              </CardTitle>
              {showUnits && <UnitToggle system={system} onChange={setSystem} />}
            </CardHeader>
            <CardContent>{list("default")}</CardContent>
          </Card>
        )}

        <section
          aria-live="polite"
          className="grid content-start gap-6 select-none md:pt-4"
          onPointerDown={(event) => {
            if (event.pointerType === "touch") {
              swipe.current = { x: event.clientX, y: event.clientY }
            }
          }}
          onPointerUp={(event) => {
            const from = swipe.current
            swipe.current = null
            if (!from) return
            const dx = (event.clientX - from.x) * forward
            const dy = event.clientY - from.y
            if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
              go(dx < 0 ? page + 1 : page - 1)
            }
          }}
        >
          {onPrep ? (
            <div className="mx-auto grid w-full max-w-3xl gap-6">
              <div className="grid gap-2">
                <p className="text-sm font-semibold tracking-wide text-primary uppercase">
                  {t("cook.getReady")}
                </p>
                <h1 className="font-heading text-3xl leading-tight font-semibold md:text-4xl">
                  {t("cook.gather")}
                </h1>
                <p
                  className={cn("text-muted-foreground", DETAIL_TEXT[textSize])}
                >
                  {t("cook.gatherHint")}
                  {servings !== null &&
                    ` ${t("cook.makes", {
                      count: servings,
                      servings: formatServings(servings),
                    })}`}
                </p>
              </div>
              {household && <LastCookNote recipeId={recipe.id} />}
              {showUnits && (
                <UnitToggle
                  system={system}
                  onChange={setSystem}
                  className="w-fit"
                />
              )}
              <div className="select-text">{list("lg")}</div>
            </div>
          ) : step ? (
            <>
              {step.section && (
                <p className="text-sm font-semibold tracking-wide text-muted-foreground uppercase">
                  {step.section}
                </p>
              )}
              <p
                className={cn(
                  "leading-snug tracking-tight select-text",
                  STEP_TEXT[textSize]
                )}
              >
                <StepText
                  text={step.text}
                  system={system}
                  cooking={cooking}
                  marks={swapped.steps.get(step.id)?.names}
                />
              </p>
              <StepSwapNote
                key={step.id}
                swap={swapped.steps.get(step.id)}
                system={system}
              />

              {stepIngredients.length > 0 && (
                <div className="grid gap-2">
                  <p className="text-sm font-medium text-muted-foreground">
                    {t("cook.forThisStep")}
                  </p>
                  <ul className="flex flex-wrap gap-2">
                    {stepIngredients.map((line) => {
                      const done = ticks.ticked.has(line.id)
                      const { amount, rest } = displayIngredient(line.text, {
                        factor: factorOf(line.id),
                        system,
                      })
                      return (
                        <li key={line.id}>
                          <button
                            type="button"
                            aria-pressed={done}
                            onClick={() => ticks.toggle(line.id)}
                            className={cn(
                              "rounded-2xl border px-3 py-1.5 text-start transition-colors",
                              DETAIL_TEXT[textSize],
                              done
                                ? "border-transparent bg-muted text-muted-foreground line-through"
                                : "bg-accent text-accent-foreground hover:bg-accent/80"
                            )}
                          >
                            {amount && (
                              <span className="font-semibold">{amount}</span>
                            )}
                            {rest}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}

              {stepLeftOut.length > 0 && (
                <p
                  className={cn(
                    "flex items-start gap-2 text-muted-foreground",
                    DETAIL_TEXT[textSize]
                  )}
                >
                  <HugeiconsIcon
                    icon={MinusSignCircleIcon}
                    strokeWidth={2}
                    className="mt-1 size-4 shrink-0"
                  />
                  <span>
                    {t("cook.leaveOut", {
                      lines: stepLeftOut
                        .map((line) => {
                          const { amount, rest } = displayIngredient(
                            line.text,
                            { factor: factorOf(line.id), system }
                          )
                          return `${amount}${rest}`.trim()
                        })
                        .join(", "),
                    })}
                  </span>
                </p>
              )}

              {stepNotes.length > 0 && (
                <div className="grid max-w-prose gap-2">
                  <p className="text-sm font-medium text-muted-foreground">
                    {t("cook.fromNotes")}
                  </p>
                  {stepNotes.map((note) => (
                    <p
                      key={note}
                      className={cn(
                        "rounded-2xl border p-4 select-text",
                        DETAIL_TEXT[textSize]
                      )}
                    >
                      {note}
                    </p>
                  ))}
                </div>
              )}

              {next && (
                <p
                  className={cn(
                    "max-w-prose rounded-2xl bg-muted p-4 text-muted-foreground",
                    DETAIL_TEXT[textSize]
                  )}
                >
                  <span className="font-semibold text-foreground">
                    {t("cook.upNext")}
                  </span>{" "}
                  {stepWords(t, convertTemperatures(next.text, system))}
                </p>
              )}
            </>
          ) : (
            <p className="text-lg text-muted-foreground">
              {t("cook.noStepsYet")}
            </p>
          )}
        </section>
      </main>

      <footer className="sticky bottom-0 grid grid-cols-2 items-center gap-2 border-t bg-background/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur sm:flex sm:justify-between md:px-8">
        <Button
          size="lg"
          variant="outline"
          className={cn("w-full sm:w-auto", step && !hasPrep && "col-span-2")}
          onClick={() => go(page - 1)}
          disabled={page === 0}
        >
          <HugeiconsIcon
            icon={ArrowLeft02Icon}
            strokeWidth={2}
            data-icon="inline-start"
            className="rtl:-scale-x-100"
          />
          {t("cook.back")}
        </Button>
        {!onPrep && hasPrep && (
          <Sheet>
            <SheetTrigger
              render={
                <Button
                  size="lg"
                  variant="secondary"
                  className="w-full sm:w-auto md:hidden"
                />
              }
            >
              {t("recipes.fields.ingredients")}
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[80svh]">
              <SheetHeader className="grid gap-3 pe-14">
                <SheetTitle>{t("recipes.fields.ingredients")}</SheetTitle>
                {showUnits && (
                  <UnitToggle system={system} onChange={setSystem} />
                )}
              </SheetHeader>
              <div className="overflow-y-auto px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]">
                {list("default")}
              </div>
            </SheetContent>
          </Sheet>
        )}
        <div
          className={cn(
            "gap-2 sm:ms-auto sm:flex sm:items-center",
            step
              ? "col-span-2 grid grid-cols-2"
              : "col-start-2 flex justify-end"
          )}
        >
          {step && (
            <Button
              variant="outline"
              size="lg"
              className="w-full sm:w-auto"
              onClick={() =>
                heldIds.has(step.id) ? clearHold(step.id) : holdStep()
              }
            >
              {heldIds.has(step.id)
                ? t("cook.doneWithStep")
                : t("cook.holdStep")}
            </Button>
          )}
          {isLast ? (
            <Button
              size="lg"
              className="w-full sm:w-auto"
              onClick={requestFinish}
              disabled={finishing || savingServings}
            >
              {t("cook.done")}
            </Button>
          ) : (
            <Button
              size="lg"
              className="w-full sm:w-auto"
              onClick={() => go(page + 1)}
            >
              {onPrep ? t("cook.start") : t("cook.next")}
              <HugeiconsIcon
                icon={ArrowRight02Icon}
                strokeWidth={2}
                data-icon="inline-end"
                className="rtl:-scale-x-100"
              />
            </Button>
          )}
        </div>
      </footer>

      <AlertDialog open={reviewHolds} onOpenChange={setReviewHolds}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t("cook.heldCount", { count: heldSteps.length })}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t("cook.heldBeforeFinish", { count: heldSteps.length })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                const first = heldSteps[0]
                if (first) go(first.page)
              }}
            >
              {t("cook.returnToHeldStep")}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="secondary"
              onClick={() => {
                setReviewHolds(false)
                void finish()
              }}
            >
              {t("cook.finishAnyway")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {household && (
        <>
          <SwapDialog
            mealId={mealId}
            recipe={recipe}
            line={swapping}
            factor={currentScale}
            system={system}
            onUse={thisTime.use}
            onUndo={thisTime.undo}
            onOpenChange={(open) => {
              if (!open) setSwapping(null)
            }}
          />
          <AfterCookingDialog
            asking={asking}
            onDone={() => {
              setAsking(null)
              void leave()
            }}
          />
        </>
      )}
    </div>
  )
}

/**
 * A step's words, with each time in it a button that starts a timer. Times
 * read the same way whatever the recipe wrote: "a minute" is "1 minute".
 */
function StepText({
  text,
  system,
  cooking,
  marks = [],
}: {
  text: string
  system: UnitSystem
  /** Where its timers lead back to, if anywhere. */
  cooking: Cooking | null
  /** Names to mark: a stand-in used this time. */
  marks?: readonly string[]
}) {
  const { t } = useTranslation()
  return splitDurations(convertTemperatures(text, system)).map((piece, i) => {
    if (piece.type === "text") {
      return (
        <React.Fragment key={i}>{withMarks(piece.text, marks)}</React.Fragment>
      )
    }
    const label = formatDuration(t, piece.seconds, piece.upTo)
    return (
      <button
        key={i}
        type="button"
        onClick={() => startTimer(label, piece.seconds, cooking)}
        aria-label={t("cook.timers.startFor", { label })}
        className="mx-0.5 inline-flex items-center gap-1.5 rounded-full bg-highlight px-3 py-0.5 align-baseline font-semibold text-highlight-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        <HugeiconsIcon
          icon={Timer02Icon}
          strokeWidth={2}
          className="size-[0.8em]"
        />
        {label}
      </button>
    )
  })
}

/** The ingredient asked about by name: "how much garlic". */
function findIngredient(food: string, lines: Line[]) {
  const words = food
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 2)
  if (words.length === 0) return undefined
  const text = (line: Line) => line.text.toLowerCase()
  return (
    lines.find((line) => words.every((word) => text(line).includes(word))) ??
    lines.find((line) =>
      words.some((word) => text(line).includes(word.replace(/e?s$/, "")))
    )
  )
}

/**
 * Standard, large or extra large steps, and the voice that reads them,
 * kept on this device.
 */
function TextSizeMenu({
  value,
  onChange,
}: {
  value: TextSize
  onChange: (size: TextSize) => void
}) {
  const { t } = useTranslation()
  const voices = handsFreeSupported()
  const label = voices ? t("cook.textSize.withVoice") : t("cook.textSize.label")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size="icon"
            aria-label={label}
            title={label}
          />
        }
      >
        <HugeiconsIcon icon={TextFontIcon} strokeWidth={2} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("cook.textSize.label")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={value}
            onValueChange={(next) => onChange(next as TextSize)}
          >
            {TEXT_SIZES.map((size) => (
              <DropdownMenuRadioItem key={size} value={size}>
                {t(`cook.textSize.${size}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        {voices && <VoiceChoices />}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Which of the device's voices reads steps aloud, with a sentence to try it. */
function VoiceChoices() {
  const { t } = useTranslation()
  const voices = useVoices()
  const [choice, setChoice] = useVoiceChoice()
  const options = goodVoices(voices, readingLanguage())
  const best = options[0]
  // A voice chosen before that's no longer offered shows as the best one.
  const value =
    choice === "auto" || options.some((voice) => voice.voiceURI === choice)
      ? choice
      : "auto"
  return (
    <>
      <DropdownMenuSeparator />
      <DropdownMenuGroup>
        <DropdownMenuLabel>{t("cook.voice.label")}</DropdownMenuLabel>
        {options.length === 0 ? (
          <p className="px-3 pb-2 text-sm text-muted-foreground">
            {t("cook.voice.none")}
          </p>
        ) : (
          <>
            <DropdownMenuRadioGroup
              value={value}
              onValueChange={(next) => setChoice(String(next))}
            >
              <DropdownMenuRadioItem value="auto">
                <span className="grid">
                  {t("cook.voice.best")}
                  {best && (
                    <span className="text-xs text-muted-foreground">
                      {voiceLabel(best)}
                    </span>
                  )}
                </span>
              </DropdownMenuRadioItem>
              {options.map((voice) => (
                <DropdownMenuRadioItem
                  key={voice.voiceURI}
                  value={voice.voiceURI}
                >
                  {voiceLabel(voice)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
            {/* Stays open, to try another. */}
            <DropdownMenuItem
              closeOnClick={false}
              onClick={() => testVoice(value)}
            >
              <HugeiconsIcon icon={VolumeHighIcon} strokeWidth={2} />
              {t("cook.voice.test")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuGroup>
    </>
  )
}
