import { useId } from "react"
import { useTranslation } from "react-i18next"
import { Field, FieldLabel } from "@/components/ui/field"

export type BulkRecipeMode = "review" | "apply"

export function BulkRecipeModeField({
  mode,
  onChange,
  disabled,
}: {
  mode: BulkRecipeMode
  onChange: (mode: BulkRecipeMode) => void
  disabled: boolean
}) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <Field>
      <FieldLabel htmlFor={id}>{t("recipes.tidy.bulkMode")}</FieldLabel>
      <select
        id={id}
        aria-describedby={`${id}-hint`}
        className="h-9 w-full rounded-md border bg-background px-2 text-sm"
        value={mode}
        disabled={disabled}
        onChange={(event) => {
          onChange(event.target.value === "apply" ? "apply" : "review")
        }}
      >
        <option value="review">{t("recipes.tidy.reviewOneByOne")}</option>
        <option value="apply">{t("recipes.tidy.applyAutomatically")}</option>
      </select>
      <p id={`${id}-hint`} className="text-sm text-muted-foreground">
        {t(
          mode === "apply"
            ? "recipes.tidy.autoApplyHint"
            : "recipes.tidy.reviewOneHint"
        )}
      </p>
    </Field>
  )
}
