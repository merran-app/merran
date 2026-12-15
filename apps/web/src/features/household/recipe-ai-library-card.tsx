import { DEFAULT_LOCALE, isLocale, LOCALES, type Locale } from "@merran/shared"
import { useMutation, useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import * as React from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DialogFooter } from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { useAiFor } from "@/features/ai/needs-ai"
import { useCapability } from "@/features/capabilities/queries"
import {
  BulkRecipeModeField,
  type BulkRecipeMode,
} from "@/features/recipes/tidy/bulk-recipe-mode"
import {
  tidyRunsQuery,
  useRefreshReview,
} from "@/features/recipes/tidy/queries"
import { ReviewOverlay } from "@/features/recipes/tidy/review-overlay"
import { TidyRunReview } from "@/features/recipes/tidy/tidy-run-review"
import {
  TidyLibraryButton,
  TidyRunCard,
} from "@/features/recipes/tidy/tidy-runs"
import { api, unwrap } from "@/lib/api/client"

export function RecipeAiLibraryCard() {
  const { t, i18n } = useTranslation()
  const aiOn = useCapability("ai")
  const ai = useAiFor("tidy")
  const { data } = useQuery({ ...tidyRunsQuery, enabled: aiOn })
  const refresh = useRefreshReview()
  const [open, setOpen] = React.useState(false)
  const [mode, setMode] = React.useState<BulkRecipeMode>("review")
  const [reviewRun, setReviewRun] = React.useState<string | null>(null)
  const [language, setLanguage] = React.useState<Locale>(
    isLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE
  )

  const translate = useMutation({
    mutationFn: () =>
      unwrap(api.POST("/api/recipes/translate", { body: { language, mode } })),
    onSuccess: async (run) => {
      await refresh()
      setOpen(false)
      if (run.mode === "review") setReviewRun(run.id)
      toast.success(t("recipes.translate.bulkStarted"))
    },
  })

  if (!aiOn) return null
  const optimization = data?.runs.find((run) => run.library && !run.language)
  const translation = data?.runs.find((run) => run.language)
  const libraryRunning = data?.runs.some(
    (run) =>
      run.library && (run.status === "queued" || run.status === "running")
  )
  const untidied = data?.untidied ?? 0

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("recipes.tidy.bulkTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap gap-2">
          {untidied > 0 && !libraryRunning && ai.ready !== false ? (
            <TidyLibraryButton
              untidied={untidied}
              label={t("recipes.tidy.bulk")}
              onReview={setReviewRun}
            />
          ) : (
            <Button variant="outline" disabled>
              {t("recipes.tidy.bulk")}
            </Button>
          )}
          <Button
            variant="outline"
            disabled={libraryRunning || ai.ready === false}
            onClick={() => {
              translate.reset()
              setMode("review")
              setLanguage(
                isLocale(i18n.resolvedLanguage)
                  ? i18n.resolvedLanguage
                  : DEFAULT_LOCALE
              )
              setOpen(true)
            }}
          >
            {t("recipes.translate.bulk")}
          </Button>
          <Button variant="ghost" render={<Link to="/recipes/review" />}>
            {t("recipes.tidy.reviewTitle")}
          </Button>
        </div>
        {optimization && (
          <TidyRunCard run={optimization} onReview={setReviewRun} />
        )}
        {translation && (
          <TidyRunCard run={translation} onReview={setReviewRun} />
        )}
      </CardContent>
      <ReviewOverlay
        open={open}
        onOpenChange={(next) => {
          if (!translate.isPending) setOpen(next)
        }}
        title={t("recipes.translate.bulk")}
        description={t("recipes.translate.bulkHint")}
      >
        <Field>
          <FieldLabel htmlFor="bulk-recipe-language">
            {t("recipes.translate.language")}
          </FieldLabel>
          <select
            id="bulk-recipe-language"
            className="h-9 w-full rounded-md border bg-background px-2 text-sm"
            value={language}
            disabled={translate.isPending}
            onChange={(event) => {
              if (isLocale(event.target.value)) setLanguage(event.target.value)
            }}
          >
            {LOCALES.map(({ code, name }) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </Field>
        <BulkRecipeModeField
          mode={mode}
          onChange={setMode}
          disabled={translate.isPending}
        />
        {translate.isError && (
          <p role="alert" className="text-sm text-destructive">
            {translate.error.message}
          </p>
        )}
        <DialogFooter>
          <Button
            variant="ghost"
            onClick={() => setOpen(false)}
            disabled={translate.isPending}
          >
            {t("common.cancel")}
          </Button>
          <Button
            onClick={() => translate.mutate()}
            disabled={translate.isPending}
          >
            {translate.isPending && <Spinner data-icon="inline-start" />}
            {t(
              mode === "apply"
                ? "recipes.tidy.startAutoApply"
                : "recipes.translate.bulk"
            )}
          </Button>
        </DialogFooter>
      </ReviewOverlay>
      {reviewRun && (
        <TidyRunReview runId={reviewRun} onClose={() => setReviewRun(null)} />
      )}
    </Card>
  )
}
