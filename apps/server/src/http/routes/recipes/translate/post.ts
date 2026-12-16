import { createRoute, z } from "@hono/zod-openapi"
import { LOCALE_CODES } from "@merran/shared"
import type { AppDeps } from "../../../../core/context.ts"
import { aiUnavailable } from "../../../../services/ai/run.ts"
import { resolveTask } from "../../../../services/ai/status.ts"
import {
  describeTidyRun,
  startTidyRun,
} from "../../../../services/recipes/review/tidy-run.ts"
import { asHouseholdAdmin } from "../../../middleware/auth.ts"
import type { Router } from "../../../router.ts"
import {
  errorResponse,
  jsonResponse,
  SIGNED_IN_ERRORS,
} from "../../../schemas/responses.ts"
import { TidyRunModeSchema, TidyRunSchema } from "../../../schemas/tidy.ts"

const route = createRoute({
  method: "post",
  path: "/recipes/translate",
  operationId: "startRecipeTranslationRun",
  tags: ["Review"],
  summary: "Translate the recipe library",
  description:
    "Starts a background run for one target language. Only recipes confidently identified as using a different language are considered. Pending translations for the same language are kept. By default, proposals wait for review. Household admins may opt into applying them as recipe versions. Follow the run at GET /recipes/tidy.",
  request: {
    body: {
      required: true,
      content: {
        "application/json": {
          schema: z
            .object({
              language: z.enum(LOCALE_CODES),
              mode: TidyRunModeSchema.optional(),
            })
            .openapi({
              example: { language: "de" },
            }),
        },
      },
    },
  },
  responses: {
    202: jsonResponse(
      TidyRunSchema,
      "Started, or the matching run already going."
    ),
    400: errorResponse("There are no recipes to translate."),
    409: errorResponse("A library run with different options is in progress."),
    ...SIGNED_IN_ERRORS,
  },
})

export default (router: Router, deps: AppDeps) => {
  router.openapi(route, async (c) => {
    const { em, householdId, userId } = asHouseholdAdmin(c)
    const ai = await resolveTask(deps, em, householdId, "tidy")
    if (!ai.ok) throw aiUnavailable(ai.why)
    const { language, mode } = c.req.valid("json")
    const job = await startTidyRun(em, { householdId, userId, language, mode })
    return c.json(describeTidyRun(job), 202)
  })
}
