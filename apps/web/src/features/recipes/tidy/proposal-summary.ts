import { isLocale } from "@merran/shared"
import { useTranslation } from "react-i18next"

import type { Proposal } from "./queries"

export function useProposalSummary() {
  const { t, i18n } = useTranslation()

  return (proposal: Proposal) => {
    if (proposal.kind === "tidy") {
      // Older proposals can carry a summary written before the recipe was translated.
      if (proposal.sections.length === 0) return t("recipes.tidy.suggestion")
      const sections = proposal.sections.map((section) =>
        section === "marks"
          ? t("recipes.tidy.ingredientMarking")
          : t(`recipes.tidy.sections.${section}`)
      )
      return t("recipes.tidy.suggestedSections", {
        sections: new Intl.ListFormat(i18n.language).format(sections),
      })
    }

    const language = proposal.payload?.language
    if (
      proposal.kind === "edit" &&
      proposal.payload?.recipeTranslation === true &&
      isLocale(language)
    ) {
      return t("recipes.translate.suggested", {
        language: new Intl.DisplayNames(i18n.language, { type: "language" }).of(
          language
        ),
      })
    }

    return proposal.summary
  }
}
