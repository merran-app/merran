import { useQuery } from "@tanstack/react-query"
import * as React from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

import { ProposalReview } from "./proposal-review"
import { tidyRunReviewQuery, type TidyRunReview as RunReview } from "./queries"
import { ReviewOverlay } from "./review-overlay"

/**
 * A run's suggestions one at a time, in the order it made them: apply or
 * dismiss each as usual, or skip it for now and come back to it at the
 * end. While the run goes on, the next turns up when it's ready.
 */
export function TidyRunReview({
  runId,
  onClose,
}: {
  runId: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  // The last one skipped for now: the next is the one after it.
  const [after, setAfter] = React.useState<string>()
  const next = useQuery(tidyRunReviewQuery(runId, after))

  function closeWhenDone(open: boolean) {
    if (!open) onClose()
  }

  return (
    <ReviewOverlay
      open
      onOpenChange={closeWhenDone}
      title={t("recipes.tidy.runs.reviewTitle")}
      description={t("recipes.tidy.runs.reviewDescription")}
    >
      {next.isPending ? (
        <Spinner className="mx-auto" />
      ) : next.isError ? (
        <div className="grid justify-items-start gap-2">
          <p role="alert" className="text-sm text-destructive">
            {next.error.message}
          </p>
          <Button variant="outline" onClick={() => void next.refetch()}>
            {t("status.tryAgain")}
          </Button>
        </div>
      ) : (
        <NextSuggestion
          review={next.data}
          onSkip={setAfter}
          onStartOver={() => setAfter(undefined)}
          onClose={onClose}
        />
      )}
    </ReviewOverlay>
  )
}

/** The suggestion to look at now, or why there isn't one. */
function NextSuggestion({
  review,
  onSkip,
  onStartOver,
  onClose,
}: {
  review: RunReview
  onSkip: (id: string) => void
  onStartOver: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  const { run, proposal, waiting } = review
  const going = run.status === "queued" || run.status === "running"
  const heading = React.useRef<HTMLHeadingElement>(null)

  // Each one starts at its recipe's name, for screen readers too.
  const proposalId = proposal?.id
  React.useEffect(() => {
    if (proposalId) heading.current?.focus({ preventScroll: true })
  }, [proposalId])

  if (proposal) {
    return (
      <div className="grid gap-3">
        <div className="grid gap-1">
          <h3
            ref={heading}
            tabIndex={-1}
            className="font-heading text-lg outline-none"
          >
            {proposal.recipe?.name}
          </h3>
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {t("recipes.tidy.waiting", { count: waiting })}
          </p>
        </div>
        <ProposalReview
          key={proposal.id}
          proposal={proposal}
          beside={
            <Button variant="outline" onClick={() => onSkip(proposal.id)}>
              {t("recipes.tidy.runs.skip")}
            </Button>
          }
        />
      </div>
    )
  }

  if (going) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm">
        <Spinner />
        {t("recipes.tidy.runs.nextComing")}
      </p>
    )
  }

  // Past the last: what's still waiting is what was skipped.
  return (
    <div className="grid justify-items-start gap-3">
      <p role="status" className="text-sm">
        {waiting > 0
          ? t("recipes.tidy.runs.skippedLeft", { count: waiting })
          : t("recipes.tidy.runs.allDone")}
      </p>
      <div className="flex flex-wrap gap-2">
        {waiting > 0 && (
          <Button variant="outline" onClick={onStartOver}>
            {t("recipes.tidy.runs.backToSkipped")}
          </Button>
        )}
        <Button onClick={onClose}>{t("recipes.tidy.done")}</Button>
      </div>
    </div>
  )
}
