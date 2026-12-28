import { useRef, useState } from "react"
import type * as React from "react"
import { Radio } from "@base-ui/react/radio"
import { RadioGroup } from "@base-ui/react/radio-group"
import { cn } from "@/lib/utils"
import { useDrag } from "@/components/app/drag"
import { SPEED } from "@/components/app/feel"

/**
 * One of a few choices on a line. Tap one, slide the marker, or use the arrow
 * keys. The marker holds on a little at each choice. For a number, use Slider.
 */
function Slide<Value extends string>({
  options,
  value,
  onValueChange,
  className,
  ...props
}: Omit<
  React.ComponentProps<"div">,
  "defaultValue" | "onChange" | "children"
> & {
  options: { value: Value; label: React.ReactNode }[]
  value: Value
  onValueChange: (value: Value) => void
  /** Names the group for a screen reader. */
  "aria-label": string
}) {
  const track = useRef<HTMLDivElement>(null)
  const marker = useRef<HTMLSpanElement>(null)
  /** The choice under the marker while it slides. */
  const [near, setNear] = useState<number | null>(null)
  const step = () => marker.current?.getBoundingClientRect().width ?? 0
  const drag = useDrag({
    axis: "x",
    grip: 0.8,
    settle: SPEED.press,
    at: Math.max(
      0,
      options.findIndex((o) => o.value === value)
    ),
    stops: () => options.map((_, i) => i * step()),
    onStop: (stop) => onValueChange(options[stop].value),
    onNear: setNear,
    onHold: () => setNear(null),
    moves: () => marker.current,
    // Picked up beside the marker, the marker comes along
    reach: ({ x }) => {
      const box = track.current?.getBoundingClientRect()
      const on = marker.current?.getBoundingClientRect()
      if (!box || !on || (x >= on.left && x <= on.right)) return undefined
      const at = x - box.left - track.current!.clientLeft - step() / 2
      return Math.min(Math.max(0, at), (options.length - 1) * step())
    },
  })
  return (
    <div
      ref={track}
      data-slot="slide"
      className={cn("motion-slide", className)}
      {...props}
    >
      <RadioGroup
        ref={drag}
        aria-label={props["aria-label"]}
        value={value}
        onValueChange={(next) => onValueChange(next as Value)}
      >
        <span ref={marker} data-slot="slide-marker" aria-hidden="true" />
        {options.map((o, i) => (
          <Radio.Root
            key={o.value}
            value={o.value}
            data-slot="slide-option"
            data-near={near === null ? o.value === value : near === i}
          >
            {o.label}
          </Radio.Root>
        ))}
      </RadioGroup>
    </div>
  )
}

export { Slide }
