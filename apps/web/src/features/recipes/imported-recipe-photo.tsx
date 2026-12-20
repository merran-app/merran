import { useMutation } from "@tanstack/react-query"
import * as React from "react"
import { useTranslation } from "react-i18next"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Spinner } from "@/components/ui/spinner"

import { RECIPE_PHOTO_ACCEPT, uploadRecipePhoto } from "./photo-upload"
import { useRefreshRecipes } from "./queries"

/**
 * Whether a recipe that came in is offered the step: it has no photo, and
 * AI isn't making one, which turns up by itself a moment later.
 */
export function wantsPhoto(recipe: {
  photo: unknown
  working: readonly string[]
}) {
  return !recipe.photo && !recipe.working.includes("photo")
}

/**
 * A recipe that came in without a photo: one of the person's own to add
 * now, or not. Either way the recipe is saved already.
 */
export function ImportedRecipePhoto({
  recipe,
  onUploaded,
  onClose,
}: {
  recipe: { id: string; name: string }
  onUploaded?: () => Promise<unknown>
  onClose: () => void
}) {
  const { t } = useTranslation()
  const refresh = useRefreshRecipes()
  const fileInput = React.useRef<HTMLInputElement>(null)
  const saved = useMutation({
    mutationFn: (photo: File) => uploadRecipePhoto(recipe.id, photo),
    onSuccess: async () => {
      toast.success(t("recipes.photo.added"))
      await Promise.all([refresh(), onUploaded?.()])
    },
  })

  function upload(photo: File) {
    // Closing belongs to the step: if the person has left the page while
    // it uploads, this doesn't run, though the refresh above still does.
    saved.mutate(photo, { onSuccess: onClose })
  }

  function openChange(open: boolean) {
    if (!open && !saved.isPending) onClose()
  }

  return (
    <Dialog open onOpenChange={openChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("recipes.photo.complete")}</DialogTitle>
          <DialogDescription>
            {t("recipes.photo.completeFor", { name: recipe.name })}
          </DialogDescription>
        </DialogHeader>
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
            if (file) upload(file)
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
      </DialogContent>
    </Dialog>
  )
}
