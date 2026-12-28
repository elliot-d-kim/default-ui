import type * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Opens and closes its children by height, so what is below moves smoothly.
 * To animate something out, keep it rendered with `open={false}`.
 * Pass `appear={false}` for content that is already there on page load.
 */
function Reveal({
  open = true,
  appear = true,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { open?: boolean; appear?: boolean }) {
  return (
    <div
      data-slot="reveal"
      data-open={open}
      data-appear={appear}
      inert={!open}
      className={cn("motion-reveal", className)}
      {...props}
    >
      <div>{children}</div>
    </div>
  )
}

export { Reveal }
