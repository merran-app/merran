import { useQuery } from "@tanstack/react-query"
import { useEffect, useRef } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { api, unwrap } from "@/lib/api/client"

import { ProposalReview } from "./proposal-review"
import { ReviewOverlay } from "./review-overlay"
import { TidyRunCard } from "./tidy-runs"

export function TidyRunReview({
  runId,
  onClose,
}: {
  runId: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const next = useQuery({
    queryKey: ["review", "run", runId],
    queryFn: () =>
      unwrap(
        api.GET("/api/recipes/tidy/{runId}/review", {
          params: { path: { runId } },
        })
      ),
    refetchInterval: (query) => {
      const status = query.state.data?.run.status
      return status === "queued" || status === "running" ? 2000 : false
    },
  })
  const current = next.data?.proposal
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!current?.id) return
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: "nearest" })
  }, [current?.id])
  const running =
    next.data?.run.status === "queued" || next.data?.run.status === "running"

  return (
    <ReviewOverlay
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
      title={t("recipes.tidy.reviewOneByOne")}
      description={t("recipes.tidy.reviewOneHint")}
    >
      {next.isError ? (
        <div className="grid gap-2">
          <p role="alert" className="text-sm text-destructive">
            {next.error.message}
          </p>
          <Button variant="outline" onClick={() => void next.refetch()}>
            {t("recipes.tidy.retryRunReview")}
          </Button>
        </div>
      ) : current ? (
        <>
          <h3 ref={heading} tabIndex={-1} className="font-heading text-lg">
            {current.recipe?.name}
          </h3>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("recipes.tidy.waiting", { count: next.data?.remaining ?? 0 })}
          </p>
          <ProposalReview
            key={current.id}
            proposal={current}
            skipLabel={t("recipes.tidy.skipRecipe")}
          />
        </>
      ) : next.isPending || running ? (
        <p className="flex items-center gap-2 text-sm" role="status">
          <Spinner />
          {t("recipes.tidy.waitingForProposal")}
        </p>
      ) : (
        <>
          <p className="text-sm" role="status">
            {t("recipes.tidy.noMoreRunProposals")}
          </p>
          {next.data && <TidyRunCard run={next.data.run} />}
        </>
      )}
    </ReviewOverlay>
  )
}
