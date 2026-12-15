import type { Schemas } from "@/lib/api/client"

import type { ProposalSection, TidyValues } from "./queries"

export type ProposalEdits = Schemas["ProposalEdits"]
export type EditableSection = keyof ProposalEdits
export type DraftEdits = Partial<Record<EditableSection, string>>

export function isEditableSection(
  section: ProposalSection
): section is EditableSection {
  switch (section) {
    case "name":
    case "description":
    case "ingredients":
    case "steps":
    case "tags":
    case "notes":
      return true
    default:
      return false
  }
}

export function editableText(values: TidyValues, section: EditableSection) {
  const value = values[section]
  return Array.isArray(value) ? value.join("\n") : (value ?? "")
}

export function selectedEdits(
  draft: DraftEdits,
  picked: ReadonlySet<ProposalSection>
) {
  const edits: ProposalEdits = {}
  for (const [section, text] of Object.entries(draft) as [
    EditableSection,
    string,
  ][]) {
    if (!picked.has(section)) continue
    switch (section) {
      case "name":
        edits.name = text.trim()
        break
      case "ingredients":
      case "steps":
      case "tags":
        edits[section] = text
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
        break
      default:
        edits[section] = text.trim() || null
    }
  }
  return edits
}
