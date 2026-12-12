import type * as React from "react"

import { cn } from "@/lib/utils"

export function PageHeader({
  title,
  description,
  actions,
  className,
  actionsClassName,
  actionsRef,
}: {
  title: string
  description?: string
  actions?: React.ReactNode
  className?: string
  actionsClassName?: string
  actionsRef?: React.Ref<HTMLDivElement>
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 pt-2 pb-6 sm:flex-row sm:items-end sm:justify-between md:pt-4",
        className
      )}
    >
      <div className="min-w-0 space-y-1">
        {/* A title can be a long link, like an import's: it wraps. */}
        <h1 className="text-3xl font-semibold tracking-tight break-words md:text-4xl">
          {title}
        </h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {actions && (
        <div
          ref={actionsRef}
          data-tour="page-actions"
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-2",
            actionsClassName
          )}
        >
          {actions}
        </div>
      )}
    </div>
  )
}
