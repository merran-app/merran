import { api, unwrap } from "@/lib/api/client"

/** Photos people can pick: what browsers show and Merran can read. */
export const RECIPE_PHOTO_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,image/avif"

/** Puts a photo on a recipe, in place of any it had. */
export function uploadRecipePhoto(recipe: string, photo: Blob) {
  return unwrap(
    api.PUT("/api/recipes/{recipe}/photo", {
      params: { path: { recipe } },
      // The photo itself is the body, not JSON.
      body: photo as unknown as string,
      bodySerializer: () => photo,
      headers: { "content-type": photo.type || "image/jpeg" },
    })
  )
}
