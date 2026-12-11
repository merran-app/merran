import { createRoute, z } from "@hono/zod-openapi"
import type { AppDeps } from "../../../../../core/context.ts"
import { User } from "../../../../../database/entities/index.ts"
import { signedIn } from "../../../../middleware/auth.ts"
import type { Router } from "../../../../router.ts"
import {
  describeMe,
  MeSchema,
  PlanViewSchema,
} from "../../../../schemas/auth.ts"
import {
  errorResponse,
  jsonResponse,
  SESSION_SECURITY,
  SIGNED_IN_ERRORS,
} from "../../../../schemas/responses.ts"

const route = createRoute({
  method: "patch",
  path: "/auth/me/plan-view",
  operationId: "setPlanView",
  tags: ["Sign-in"],
  summary: "Choose the default meal-plan view",
  security: SESSION_SECURITY,
  request: {
    body: {
      required: true,
      content: {
        "application/json": {
          schema: z.object({ planView: PlanViewSchema }).openapi({
            example: { planView: "agenda" },
          }),
        },
      },
    },
  },
  responses: {
    200: jsonResponse(MeSchema, "Chosen."),
    400: errorResponse("Invalid plan view."),
    ...SIGNED_IN_ERRORS,
  },
})

export default (router: Router, _deps: AppDeps) => {
  router.openapi(route, async (c) => {
    const { user } = signedIn(c)
    const { planView } = c.req.valid("json")
    const { em } = c.var
    const person = await em.findOneOrFail(User, { id: user.id })
    person.preferences = { ...person.preferences, planView }
    await em.flush()
    return c.json(await describeMe(em, user, c.var.household?.id ?? null), 200)
  })
}
