import { DEFAULT_LOCALE, isLocale, LOCALES, type Locale } from "@merran/shared"
import * as React from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { NeedsAi, useAiFor } from "@/features/ai/needs-ai"
import { api, ApiError, unwrap } from "@/lib/api/client"

import { ProposalReview } from "./proposal-review"
import { useRefreshReview, type Proposal } from "./queries"
import { ReviewOverlay } from "./review-overlay"

export function TranslateDialog({
  recipe,
  onClose,
}: {
  recipe: { id: string; name: string }
  onClose: () => void
}) {
  const { t, i18n } = useTranslation()
  const ai = useAiFor("tidy")
  const refresh = useRefreshReview()
  const [language, setLanguage] = React.useState<Locale>(
    isLocale(i18n.resolvedLanguage) ? i18n.resolvedLanguage : DEFAULT_LOCALE
  )
  const [proposal, setProposal] = React.useState<Proposal | null>(null)
  const [already, setAlready] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function translate() {
    setBusy(true)
    setError(null)
    setAlready(false)
    try {
      const result = await unwrap(
        api.POST("/api/recipes/{recipe}/translate", {
          params: { path: { recipe: recipe.id } },
          body: { language },
        })
      )
      setProposal(result.proposal)
      setAlready(result.proposal === null)
      await refresh()
    } catch (err) {
      if (!(err instanceof ApiError)) throw err
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <ReviewOverlay
      open
      onOpenChange={onClose}
      title={t("recipes.translate.title", { name: recipe.name })}
      description={t("recipes.translate.description")}
    >
      {proposal ? (
        <ProposalReview proposal={proposal} onDone={onClose} />
      ) : (
        <>
          {ai.why && <NeedsAi task="tidy" why={ai.why} onNavigate={onClose} />}
          <Field>
            <FieldLabel htmlFor="recipe-translation-language">
              {t("recipes.translate.language")}
            </FieldLabel>
            <select
              id="recipe-translation-language"
              className="h-9 w-full rounded-md border bg-background px-2 text-sm"
              disabled={busy}
              value={language}
              onChange={(event) => {
                if (isLocale(event.target.value))
                  setLanguage(event.target.value)
                setAlready(false)
              }}
            >
              {LOCALES.map(({ code, name }) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </Field>
          {already && <p role="status">{t("recipes.translate.already")}</p>}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button variant="ghost" onClick={onClose}>
              {t("recipes.tidy.cancel")}
            </Button>
            <Button
              disabled={busy || ai.ready === false}
              onClick={() => void translate()}
            >
              {busy && <Spinner data-icon="inline-start" />}
              {t(busy ? "recipes.translate.working" : "recipes.translate.menu")}
            </Button>
          </DialogFooter>
        </>
      )}
    </ReviewOverlay>
  )
}
