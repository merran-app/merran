import type { ProposalSection } from "@merran/shared"
import type { TFunction } from "i18next"

type Summarized = {
  kind: string
  summary: string
  sections: readonly ProposalSection[]
  payload?: Record<string, unknown> | null
}

/**
 * What a suggestion says it does, in the language Merran is read in.
 * Tidy up writes its summary in the language of whoever asked, and older
 * suggestions' are in English, so anyone reading Merran in another
 * language sees which sections it changes instead.
 */
export function summaryOf(
  proposal: Summarized,
  language: string,
  t: TFunction
) {
  if (proposal.kind !== "tidy") return proposal.summary

  const written = proposal.payload?.language
  if ((typeof written === "string" ? written : "en") === language) {
    return proposal.summary
  }

  const sections = proposal.sections.map((section) =>
    t(`recipes.tidy.sections.${section}`)
  )
  return t("recipes.tidy.changes", {
    sections: new Intl.ListFormat(language).format(sections),
  })
}
