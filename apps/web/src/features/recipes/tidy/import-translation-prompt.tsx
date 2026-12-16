import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { ReviewOverlay } from "./review-overlay"

export function ImportTranslationPrompt({
  from,
  to,
  onClose,
  onTranslate,
}: {
  from: string
  to: string
  onClose: () => void
  onTranslate: () => void
}) {
  const { t } = useTranslation()
  return (
    <ReviewOverlay
      open
      onOpenChange={onClose}
      title={t("recipes.translate.importTitle")}
      description={t("recipes.translate.importHint", { from, to })}
    >
      <DialogFooter>
        <Button variant="ghost" onClick={onClose}>
          {t("recipes.translate.importSkip")}
        </Button>
        <Button onClick={onTranslate}>{t("recipes.translate.menu")}</Button>
      </DialogFooter>
    </ReviewOverlay>
  )
}
