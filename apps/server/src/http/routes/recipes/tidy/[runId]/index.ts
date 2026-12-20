import type { AppDeps } from "../../../../../core/context.ts"
import type { Router } from "../../../../router.ts"
import reviewRoutes from "./review/index.ts"
import stopRoutes from "./stop/index.ts"

export default (router: Router, deps: AppDeps) => {
  reviewRoutes(router, deps)
  stopRoutes(router, deps)
}
