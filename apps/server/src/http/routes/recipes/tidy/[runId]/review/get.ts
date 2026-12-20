import { createRoute } from "@hono/zod-openapi"
import type { AppDeps } from "../../../../../../core/context.ts"
import {
  findTidyRun,
  nextFromTidyRun,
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
  TidyRunReviewQuerySchema,
  TidyRunReviewSchema,
} from "../../../../../schemas/tidy.ts"

const route = createRoute({
  method: "get",
  path: "/recipes/tidy/{runId}/review",
  operationId: "nextFromTidyRun",
  tags: ["Review"],
  summary: "A tidy up run's next suggestion",
  description:
    "Its suggestions one at a time, in the order it made them, to apply or dismiss as usual. Pass the one skipped for now as `after` to get the one after it; the skipped one stays in Review. While the run goes on, the next may not be there yet.",
  ...openToKeys("recipes", "read"),
  request: { params: TidyRunParam, query: TidyRunReviewQuerySchema },
  responses: {
    200: jsonResponse(TidyRunReviewSchema, "Its next suggestion, if any."),
    404: errorResponse("No such run in this household."),
    ...SIGNED_IN_ERRORS,
  },
})

export default (router: Router, _deps: AppDeps) => {
  router.openapi(route, async (c) => {
    const { em, householdId } = inHousehold(c)
    const job = await findTidyRun(em, c.req.valid("param").runId, householdId)
    const { after } = c.req.valid("query")
    return c.json(await nextFromTidyRun(em, job, after), 200)
  })
}
