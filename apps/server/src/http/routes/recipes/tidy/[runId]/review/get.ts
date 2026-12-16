import { createRoute } from "@hono/zod-openapi"
import type { AppDeps } from "../../../../../../core/context.ts"
import {
  findTidyRun,
  reviewTidyRun,
} from "../../../../../../services/recipes/review/tidy-run.ts"
import { inHousehold, openToKeys } from "../../../../../middleware/auth.ts"
import type { Router } from "../../../../../router.ts"
import {
  errorResponse,
  jsonResponse,
  SIGNED_IN_ERRORS,
} from "../../../../../schemas/responses.ts"
import {
  TidyRunParam,
  TidyRunReviewSchema,
} from "../../../../../schemas/tidy.ts"

const route = createRoute({
  method: "get",
  path: "/recipes/tidy/{runId}/review",
  operationId: "nextTidyRunProposal",
  tags: ["Review"],
  summary: "Next recipe suggestion from a run",
  description:
    "The oldest pending proposal produced by this run, with its progress and remaining review count.",
  ...openToKeys("recipes", "read"),
  request: { params: TidyRunParam },
  responses: {
    200: jsonResponse(TidyRunReviewSchema, "The next suggestion, if ready."),
    404: errorResponse("No such run in this household."),
    ...SIGNED_IN_ERRORS,
  },
})

export default (router: Router, _deps: AppDeps) => {
  router.openapi(route, async (c) => {
    const { em, householdId } = inHousehold(c)
    const { runId } = c.req.valid("param")
    const run = await findTidyRun(em, runId, householdId)
    return c.json(await reviewTidyRun(em, run), 200)
  })
}
