import { useRef, useState } from "react"
import type * as React from "react"
import { cn } from "@/lib/utils"
import { useDrag } from "@/components/app/drag"

/**
 * A row that slides left to show what is behind it. `actions` are ordinary
 * buttons, reached by Tab as well. A tap on an open row only closes it.
 */
function Swipe({
  actions,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & { actions: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const behind = useRef<HTMLDivElement>(null)
  const drag = useDrag({
    axis: "x",
    at: open ? 1 : 0,
    stops: () => [0, -(behind.current?.offsetWidth ?? 0)],
    onStop: (stop) => setOpen(stop === 1),
  })
  return (
    <div
      data-slot="swipe"
      data-open={open}
      className={cn("motion-swipe", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false)
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
      {...props}
    >
      <div
        ref={drag}
        data-slot="swipe-face"
        onClickCapture={(e) => {
          if (!open) return
          e.preventDefault()
          e.stopPropagation()
          setOpen(false)
        }}
      >
        {children}
      </div>
      <div
        ref={behind}
        data-slot="swipe-actions"
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(false)}
      >
        {actions}
      </div>
    </div>
  )
}

export { Swipe }
