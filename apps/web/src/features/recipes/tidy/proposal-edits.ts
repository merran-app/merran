import type { Schemas } from "@/lib/api/client"

import type { ProposalSection, TidyValues } from "./queries"

export type ProposalEdits = Schemas["ProposalEdits"]
export type EditableSection = keyof ProposalEdits
export type DraftEdits = Partial<Record<EditableSection, string>>

export function isEditableSection(
  section: ProposalSection
): section is EditableSection {
  switch (section) {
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

/** Lines of a box, without the blank ones. */
function lines(text: string, separator: RegExp) {
  return text
    .split(separator)
    .map((line) => line.trim())
    .filter(Boolean)
}

/**
 * What's sent with Apply: the person's text for each section they've
 * edited and still picked, in the shape the recipe editor saves.
 */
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
      case "ingredients":
      case "steps":
        edits[section] = lines(text, /\r?\n/)
        break
      case "tags":
        // A comma ends a tag, as it does in the tags field.
        edits[section] = lines(text, /\r?\n|,/)
        break
      default:
        edits[section] = text.trim() || null
    }
  }
  return edits
}

/** Enough of a long line to find it by. */
function shortened(line: string) {
  return line.length > 60 ? `${line.slice(0, 59)}…` : line
}

export type EditError = {
  message: string
  /** The line it's about, as sent, for a list. */
  line?: string
}

/**
 * The server's complaints about the edits, by section. "edits.tags.2" is
 * the third tag sent, which isn't always the box's third line once blank
 * lines and commas are counted, so the line itself is named.
 */
export function editErrors(
  fields: Record<string, string>,
  sent: ProposalEdits
) {
  const errors: Partial<Record<EditableSection, EditError>> = {}
  for (const [field, message] of Object.entries(fields)) {
    const [root, section, index] = field.split(".")
    if (root !== "edits" || !section) continue
    if (!isEditableSection(section as ProposalSection)) continue

    const editable = section as EditableSection
    const value = sent[editable]
    const line =
      Array.isArray(value) && index !== undefined
        ? value[Number(index)]
        : undefined
    errors[editable] ??= { message, line: line && shortened(line) }
  }
  return errors
}
