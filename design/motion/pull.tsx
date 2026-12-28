import { useEffect, useRef, useState } from "react"
import type * as React from "react"
import { cn } from "@/lib/utils"
import { useDrag } from "@/components/app/drag"

const WAYS = {
  down: { axis: "y", sign: 1 },
  up: { axis: "y", sign: -1 },
  right: { axis: "x", sign: 1 },
  left: { axis: "x", sign: -1 },
} as const

/**
 * Something over a page that is pulled away to close it (e.g., a page pulled
 * down, a notice pushed aside). A close button and whatever opens it only change
 * `open`: every way in and out is the same movement, along the same path, and
 * can be caught halfway. `behind` is what it covers, or one word for what
 * happens (e.g., "Stop"). It brightens once letting go would act.
 */
function Pull({
  open,
  onOpenChange,
  onClosed,
  way = "down",
  far = 96,
  flick = true,
  behind,
  className,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** It is out of sight. Remove it here if it is not coming back. */
  onClosed?: () => void
  way?: keyof typeof WAYS
  /** How far it has to go. */
  far?: number
  /** False for anything hard to undo: then only the distance counts. */
  flick?: boolean
  behind?: React.ReactNode
}) {
  const box = useRef<HTMLDivElement>(null)
  const face = useRef<HTMLDivElement>(null)
  const from = useRef<Element | null>(null)
  const [away, setAway] = useState(!open)
  if (open && away) setAway(false)
  const { axis, sign } = WAYS[way]
  const drag = useDrag({
    axis,
    far,
    flick,
    at: open ? 0 : 1,
    stops: () => [
      0,
      sign *
        (box.current?.[axis === "y" ? "offsetHeight" : "offsetWidth"] ?? 0),
    ],
    onStop: (stop) => onOpenChange(stop === 0),
    onRest: (stop) => {
      if (stop === 0) return
      setAway(true)
      onClosed?.()
    },
  })

  // The keyboard goes in with it, and back to what opened it
  const was = useRef(open)
  useEffect(() => {
    if (was.current === open) return
    was.current = open
    if (open) {
      from.current = document.activeElement
      face.current?.focus({ preventScroll: true })
    } else if (from.current instanceof HTMLElement)
      from.current.focus({ preventScroll: true })
  }, [open])

  return (
    <div
      ref={box}
      data-slot="pull"
      data-way={way}
      data-open={open}
      className={cn("motion-pull", className)}
      {...props}
    >
      {behind && (
        <div
          data-slot="pull-behind"
          data-word={typeof behind === "string"}
          inert={open}
        >
          {behind}
        </div>
      )}
      <div
        ref={drag}
        data-slot="pull-face"
        data-away={away}
        inert={away}
        onKeyDown={(e) => {
          if (e.key !== "Escape" || e.defaultPrevented) return
          e.stopPropagation()
          onOpenChange(false)
        }}
      >
        <div ref={face} tabIndex={-1}>
          {children}
        </div>
      </div>
    </div>
  )
}

/**
 * A button that acts when it is dragged out of its ring, whichever way, and let
 * go. For what must not happen by accident. `onTap` is for a plain tap, and has
 * to lead to the same thing some other way (e.g., it asks first).
 */
function PullButton({
  far = 64,
  onPull,
  onTap,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"button">, "onClick"> & {
  far?: number
  onPull: () => void
  onTap: () => void
}) {
  const drag = useDrag({ axis: "any", far, onAway: onPull })
  return (
    <span
      data-slot="pull-button"
      className={cn("motion-pull-button", className)}
    >
      <button
        type="button"
        ref={drag}
        // A key press is already on purpose
        onClick={(e) => (e.detail === 0 ? onPull() : onTap())}
        {...props}
      >
        {children}
      </button>
    </span>
  )
}

export { Pull, PullButton }
