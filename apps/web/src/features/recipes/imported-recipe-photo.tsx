import { useMutation } from "@tanstack/react-query"
import * as React from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"

import { RECIPE_PHOTO_ACCEPT, uploadRecipePhoto } from "./photo-upload"
import { useRefreshRecipes } from "./queries"
import { ReviewOverlay } from "./tidy/review-overlay"

export function ImportedRecipePhoto({
  recipeId,
  onUploaded,
  onClose,
}: {
  recipeId: string
  onUploaded?: () => Promise<unknown>
  onClose: () => void
}) {
  const { t } = useTranslation()
  const refresh = useRefreshRecipes()
  const fileInput = React.useRef<HTMLInputElement>(null)
  const saved = useMutation({
    mutationFn: (photo: File) => uploadRecipePhoto(recipeId, photo),
    onSuccess: async () => {
      await Promise.all([refresh(), onUploaded?.()])
      onClose()
    },
  })

  return (
    <ReviewOverlay
      open
      onOpenChange={() => {
        if (!saved.isPending) onClose()
      }}
      title={t("recipes.photo.complete")}
      description={t("recipes.photo.completeHint")}
    >
      <input
        ref={fileInput}
        type="file"
        accept={RECIPE_PHOTO_ACCEPT}
        className="hidden"
        aria-hidden
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) saved.mutate(file)
        }}
      />
      {saved.isError && (
        <p role="alert" className="text-sm text-destructive">
          {saved.error.message}
        </p>
      )}
      <DialogFooter>
        <Button variant="ghost" disabled={saved.isPending} onClick={onClose}>
          {t("recipes.photo.skip")}
        </Button>
        <Button
          disabled={saved.isPending}
          onClick={() => fileInput.current?.click()}
        >
          {saved.isPending && <Spinner data-icon="inline-start" />}
          {t("recipes.photo.uploadOwn")}
        </Button>
      </DialogFooter>
    </ReviewOverlay>
  )
}
