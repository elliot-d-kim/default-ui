import * as React from "react"
import { cn } from "@/lib/utils"

/** Digits one by one, everything else in one piece. */
const split = (text: string) => text.match(/\d|\D+/g) ?? []

/**
 * A value that rolls to its next one. Only the digits that change move: up when
 * `order` grows, down when it shrinks (e.g., text="7:15" order={435}).
 */
function Roll({
  text,
  order,
  className,
  ...props
}: Omit<React.ComponentProps<"span">, "children"> & {
  text: string
  order: number
}) {
  const [last, setLast] = React.useState({
    text,
    order,
    was: "",
    way: "up",
    turn: 0,
  })
  if (last.text !== text) {
    setLast({
      text,
      order,
      was: last.text,
      way: order < last.order ? "down" : "up",
      turn: last.turn + 1,
    })
  }
  const now = split(text)
  const was = split(last.was)

  return (
    <span
      data-slot="roll"
      data-way={last.way}
      className={cn("motion-roll", className)}
      {...props}
    >
      <span className="sr-only">{text}</span>
      {now.map((part, i) => {
        // Matched from the end, so 5 min and 15 min share their last digit
        const fromEnd = now.length - i
        const old = was[was.length - fromEnd]
        const moves = last.turn > 0 && old !== part
        return (
          <span key={fromEnd} data-digit aria-hidden>
            <span
              key={moves ? last.turn : "still"}
              data-roll={moves ? "in" : undefined}
            >
              {part}
            </span>
            {moves && old && (
              <span key={`old-${last.turn}`} data-roll="out">
                {old}
              </span>
            )}
          </span>
        )
      })}
    </span>
  )
}

export { Roll }
