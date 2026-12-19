import { delegatedCredential } from "../../../../../services/auth/credentials.ts"
import { createRoute } from "@hono/zod-openapi"
import type { AppDeps } from "../../../../../core/context.ts"
import { applyProposal } from "../../../../../services/proposals/proposals.ts"
import { inHousehold, openToKeys } from "../../../../middleware/auth.ts"
import { getProposal } from "../../../../../services/proposals/proposals.ts"
import { requireProposalPermission } from "../../../../../services/proposals/permissions.ts"
import type { Router } from "../../../../router.ts"
import {
  errorResponse,
  jsonResponse,
  SIGNED_IN_ERRORS,
} from "../../../../schemas/responses.ts"
import {
  ApplyInputSchema,
  ApplyResultSchema,
  ProposalParam,
} from "../../../../schemas/tidy.ts"

const route = createRoute({
  method: "post",
  path: "/proposals/{proposalId}/apply",
  operationId: "applyProposal",
  tags: ["Review"],
  summary: "Apply a suggestion",
  description:
    "Changes to a recipe apply the sections picked, as one change that keeps a version of how it was; the rest are skipped. `edits` gives the person's own text for picked sections, in place of what was suggested. A section changed since it was suggested is refused rather than overwritten, and the error says which. The assistant's other suggestions add what they say: a recipe, meals, things for the list, tastes, or a recipe from the web. API keys additionally need write access to the affected area: plan for meals/tastes, list for shopping items, imports for imports, and recipes otherwise.",
  ...openToKeys("recipes", "write"),
  request: {
    params: ProposalParam,
    body: {
      required: true,
      content: { "application/json": { schema: ApplyInputSchema } },
    },
  },
  responses: {
    200: jsonResponse(
      ApplyResultSchema,
      "Applied: the suggestion and the recipe."
    ),
    400: errorResponse(
      "Nothing picked, or an edit to a section that isn't picked."
    ),
    404: errorResponse("No such suggestion, or its recipe is gone."),
    409: errorResponse("Applied or dismissed already, or the recipe changed."),
    ...SIGNED_IN_ERRORS,
  },
})

export default (router: Router, deps: AppDeps) => {
  router.openapi(route, async (c) => {
    const { em, householdId, userId } = inHousehold(c)
    const proposal = await getProposal(em, c.req.valid("param").proposalId)
    requireProposalPermission(
      delegatedCredential(c.var.credential)?.permissions,
      proposal.kind,
      "write"
    )
    const result = await applyProposal(em, deps, {
      householdId,
      userId,
      proposalId: c.req.valid("param").proposalId,
      sections: c.req.valid("json").sections,
      edits: c.req.valid("json").edits,
    })
    return c.json(result, 200)
  })
}
