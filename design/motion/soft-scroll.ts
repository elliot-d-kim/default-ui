import {
  FEEL,
  calm,
  createSpring,
  overshoot,
  stretch,
} from "@/components/app/feel"

/**
 * Soft ends for a scrolling element. The browser still does the scrolling. This
 * only adds what happens past an end: it gives under the finger and comes back,
 * and a scroll that runs into the end goes a little past it. Nothing gives when
 * everything fits. Returns a function that takes it off.
 *
 *   useEffect(() => softScroll(ref.current!), [])
 *
 * `onLeave` is for an end with something beyond it (e.g., pull a list down to
 * close it). It only runs when the finger began at that end and pulled far
 * enough, so a scroll never carries on into the next thing.
 */
export function softScroll(
  el: HTMLElement,
  {
    axis = "y",
    onLeave,
  }: { axis?: "x" | "y"; onLeave?: (end: "start" | "end") => void } = {}
) {
  // An iPhone does this itself
  if (CSS.supports("-webkit-touch-callout", "none")) {
    el.style.overscrollBehavior = "contain"
    return () => {
      el.style.overscrollBehavior = ""
    }
  }
  el.style.overscrollBehavior = "none"

  const y = axis === "y"
  const at = () => (y ? el.scrollTop : el.scrollLeft)
  const most = () =>
    y ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
  const size = () => Math.max(120, y ? el.clientHeight : el.clientWidth)
  const finger = (e: TouchEvent, id: number) => {
    const t = [...e.touches, ...e.changedTouches].find(
      (t) => t.identifier === id
    )
    return t && { x: t.clientX, y: t.clientY }
  }
  const put = (scroll: number) => {
    if (y) el.scrollTop = scroll
    else el.scrollLeft = scroll
  }

  /** How far everything is moved now. Positive past the start. */
  let shown = 0
  const show = (v: number) => {
    shown = v
    const to = Math.abs(v) < 0.1 ? "" : y ? `0 ${v}px` : `${v}px 0`
    for (const child of el.children) (child as HTMLElement).style.translate = to
  }
  const spring = createSpring(0, show)

  let press: {
    id: number
    x: number
    y: number
    /** Px of finger past the end. Positive past the start, 0 when not. */
    past: number
    /** Whether it began at the start or the end. */
    from: "start" | "end" | "both" | ""
    /** False for a finger that goes the other way. */
    on: boolean | null
  } | null = null

  const down = (e: TouchEvent) => {
    if (e.touches.length > 1) return
    const t = e.changedTouches[0]
    const start = at() <= 1
    const end = at() >= most() - 1
    // Caught on its way back: it goes on from what is seen
    const o = Math.abs(shown)
    const past = shown
      ? (Math.sign(shown) * o * size()) / (FEEL.give * Math.max(1, size() - o))
      : 0
    if (spring.moving) spring.set(shown)
    press = {
      id: t.identifier,
      x: t.clientX,
      y: t.clientY,
      past,
      from: start && end ? "both" : start ? "start" : end ? "end" : "",
      on: past ? true : null,
    }
  }

  const move = (e: TouchEvent) => {
    if (!press || most() < 1) return
    const p = finger(e, press.id)
    if (!p) return
    const dx = p.x - press.x
    const dy = p.y - press.y
    if (press.on === null) press.on = y === Math.abs(dy) >= Math.abs(dx)
    press.x = p.x
    press.y = p.y
    if (!press.on) return
    const d = y ? dy : dx
    const was = press.past
    if (!was) {
      // Still inside, or going back inside: that is the browser's
      if (!((at() <= 0.5 && d > 0) || (at() >= most() - 0.5 && d < 0))) return
    }
    let past = was + d
    // Back at the end: from here the browser scrolls on, with the same finger
    if (was && Math.sign(past) !== Math.sign(was)) past = 0
    press.past = past
    if (e.cancelable) e.preventDefault()
    else if (was && Math.abs(past) < Math.abs(was))
      // The browser scrolls too while it comes back. That part is taken off
      put(was > 0 ? 0 : most())
    spring.set(stretch(past, size()))
  }

  const up = (e: TouchEvent) => {
    if (!press || [...e.touches].some((t) => t.identifier === press?.id)) return
    const { past, from } = press
    press = null
    if (!shown) return
    const end = past > 0 ? "start" : "end"
    const began = from === "both" || from === end
    if (e.type === "touchend" && began && Math.abs(past) >= FEEL.leave)
      onLeave?.(end)
    spring.to(0, 0)
  }

  // A scroll that is still going when it reaches the end
  let trail: { at: number; t: number }[] = []
  let touched = 0
  const live = () => (touched = performance.now())
  const scroll = () => {
    arm()
    const now = performance.now()
    trail = trail.filter((p) => now - p.t < 90)
    trail.push({ at: at(), t: now })
    // Not under a finger, and not a jump the code made
    if (press || shown || calm() || now - touched > 4000) return
    if (trail.length < 4 || most() < 1) return
    const end = at() <= 0.5 ? 1 : at() >= most() - 0.5 ? -1 : 0
    if (!end) return
    const a = trail[0]
    const b = trail[trail.length - 2]
    const v = b.t > a.t ? ((a.at - b.at) / (b.t - a.t)) * 1000 : 0
    trail = []
    if (v * end > 150) spring.to(0, overshoot(v))
  }

  // Listening this way makes the browser wait for the page, so only at an end
  let armed: boolean | null = null
  const arm = () => {
    const near = at() <= 1 || at() >= most() - 1
    if (near === armed) return
    armed = near
    el.removeEventListener("touchmove", move)
    el.addEventListener("touchmove", move, { passive: !near })
  }

  arm()
  el.addEventListener("touchstart", down, { passive: true })
  el.addEventListener("touchstart", live, { passive: true })
  el.addEventListener("touchend", live, { passive: true })
  el.addEventListener("wheel", live, { passive: true })
  el.addEventListener("touchend", up)
  el.addEventListener("touchcancel", up)
  el.addEventListener("scroll", scroll, { passive: true })
  return () => {
    spring.set(0)
    el.style.overscrollBehavior = ""
    el.removeEventListener("touchmove", move)
    el.removeEventListener("touchstart", down)
    el.removeEventListener("touchstart", live)
    el.removeEventListener("touchend", live)
    el.removeEventListener("wheel", live)
    el.removeEventListener("touchend", up)
    el.removeEventListener("touchcancel", up)
    el.removeEventListener("scroll", scroll)
  }
}
