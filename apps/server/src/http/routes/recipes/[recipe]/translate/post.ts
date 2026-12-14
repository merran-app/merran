import { createRoute, z } from "@hono/zod-openapi"
import { LOCALE_CODES } from "@merran/shared"
import type { AppDeps } from "../../../../../core/context.ts"
import { proposeTranslation } from "../../../../../services/recipes/review/translate.ts"
import { inHousehold, openToKeys } from "../../../../middleware/auth.ts"
import type { Router } from "../../../../router.ts"
import { RecipeParam } from "../../../../schemas/recipes.ts"
import {
  errorResponse,
  jsonResponse,
  SIGNED_IN_ERRORS,
} from "../../../../schemas/responses.ts"
import { RecipeProposalSchema } from "../../../../schemas/tidy.ts"

const route = createRoute({
  method: "post",
  path: "/recipes/{recipe}/translate",
  operationId: "translateRecipe",
  tags: ["Review"],
  summary: "Propose a recipe translation",
  description:
    "Translate the recipe's text into the chosen language using the household's model for tidying. The translation is a proposal and the recipe changes only when the person applies it.",
  ...openToKeys("recipes", "write"),
  request: {
    params: RecipeParam,
    body: {
      required: true,
      content: {
        "application/json": {
          schema: z
            .object({ language: z.enum(LOCALE_CODES) })
            .openapi({ example: { language: "de" } }),
        },
      },
    },
  },
  responses: {
    200: jsonResponse(
      RecipeProposalSchema,
      "The translation, or null if nothing changed."
    ),
    404: errorResponse("No such recipe."),
    422: errorResponse("The model can't translate it."),
    429: errorResponse("This month's AI limit is reached, or the AI is busy."),
    503: errorResponse(
      "The AI provider failed or returned an incomplete translation."
    ),
    ...SIGNED_IN_ERRORS,
  },
})

export default (router: Router, deps: AppDeps) => {
  router.openapi(route, async (c) => {
    const { em, householdId, userId } = inHousehold(c)
    const proposal = await proposeTranslation(deps, em, {
      householdId,
      userId,
      recipe: c.req.valid("param").recipe,
      language: c.req.valid("json").language,
    })
    return c.json({ proposal }, 200)
  })
}
