import type * as React from "react"
import { cn } from "@/lib/utils"

/**
 * Cross-fades between named states in one spot (spinner to check, "Save" to
 * "Saved"). Every state holds its space, so nothing around it shifts.
 */
function Swap<State extends string>({
  state,
  states,
  kind = "icon",
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  state: State
  states: Record<State, React.ReactNode>
  kind?: "icon" | "text"
}) {
  return (
    <span
      data-slot="swap"
      data-kind={kind}
      className={cn("motion-swap", className)}
      {...props}
    >
      {(Object.keys(states) as State[]).map((name) => (
        <span key={name} data-active={name === state} inert={name !== state}>
          {states[name]}
        </span>
      ))}
    </span>
  )
}

export { Swap }
