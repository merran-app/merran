import { createRoute } from "@hono/zod-openapi"
import type { AppDeps } from "../../../../../../../../core/context.ts"
import { testKey } from "../../../../../../../../services/ai/keys.ts"
import { serverAdmin } from "../../../../../../../middleware/auth.ts"
import type { Router } from "../../../../../../../router.ts"
import { AiKeySchema, KeyParam } from "../../../../../../../schemas/ai.ts"
import {
  errorResponse,
  jsonResponse,
  SESSION_SECURITY,
  SIGNED_IN_ERRORS,
} from "../../../../../../../schemas/responses.ts"

const route = createRoute({
  method: "post",
  path: "/settings/server/ai/keys/{keyId}/test",
  operationId: "testServerAiKey",
  tags: ["AI"],
  summary: "Test one of the server's AI keys",
  description:
    "Server admins only. Asks the provider what the key can use, which costs nothing, and notes it.",
  security: SESSION_SECURITY,
  request: { params: KeyParam },
  responses: {
    200: jsonResponse(AiKeySchema, "It works."),
    404: errorResponse("No such key."),
    503: errorResponse(
      "The provider couldn't be reached, or answered with an error."
    ),
    ...SIGNED_IN_ERRORS,
  },
})

export default (router: Router, deps: AppDeps) => {
  router.openapi(route, async (c) => {
    serverAdmin(c)
    return c.json(
      await testKey(deps, c.var.em, null, c.req.valid("param").keyId),
      200
    )
  })
}
