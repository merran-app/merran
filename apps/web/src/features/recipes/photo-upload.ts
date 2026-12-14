import { api, unwrap } from "@/lib/api/client"

export const RECIPE_PHOTO_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,image/avif"

export function uploadRecipePhoto(recipe: string, photo: Blob) {
  return unwrap(
    api.PUT("/api/recipes/{recipe}/photo", {
      params: { path: { recipe } },
      body: photo as unknown as string,
      bodySerializer: () => photo,
      headers: { "content-type": photo.type || "image/jpeg" },
    })
  )
}
