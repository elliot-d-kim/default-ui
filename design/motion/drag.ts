import { useCallback, useEffect, useRef } from "react"

import {
  FEEL,
  THERE,
  TOUCH,
  calm,
  detent,
  settleAt,
  stretch,
  tick,
} from "@/components/app/feel"

type Point = { x: number; y: number }
type Axis = "x" | "y" | "any"

export type DragOptions = {
  /** "any" follows the finger every way and always comes back. */
  axis: Axis
  /** Where it can rest along the axis, in px from where it is drawn. */
  stops?: number[] | (() => number[])
  /** The stop it is at. Change it and the thing moves there. */
  at?: number
  /** Let go at another stop. Set `at` to it. */
  onStop?: (stop: number) => void
  /** Let go now and this is where it goes. Runs each time that changes. */
  onNear?: (stop: number) => void
  /** How far from its stop it must be to leave it. Default: halfway. */
  far?: number
  /** False when only the distance counts, for anything hard to undo. */
  flick?: boolean
  /** "any" only: let go at least `far` away. */
  onAway?: () => void
  /** 0 to 0.9. Detents: how much each stop holds on before it lets go. */
  grip?: number
  /** Seconds to settle, from `SPEED`. */
  settle?: number
  /** Comes to the finger when picked up elsewhere: the position wanted there. */
  reach?: (at: Point) => number | undefined
  /** Every change of position, without a render. */
  onMove?: (at: Point, held: boolean) => void
  /** Dragging began, or ended. `kept` is false when it was called off. */
  onHold?: (held: boolean, kept: boolean) => void
  /** False if the caller puts it in its new place itself, as a list does. */
  settles?: boolean
  /** With `settles` false: is it still on its way, so a touch catches it? */
  moving?: () => boolean
  /** It came to rest. */
  onRest?: (stop: number) => void
  /** What moves, if not the element that is held. Null: `onMove` draws it. */
  moves?: () => HTMLElement | null
  disabled?: boolean
}

/** Which element has each finger, so one inside another never both move. */
const taken = new Map<number, Element>()

/** Everything `useDrag` does, for code that is not a React component. */
export function createDrag(el: HTMLElement, read: () => DragOptions) {
  const pos: Point = { x: 0, y: 0 }
  const speed: Point = { x: 0, y: 0 }
  let at = read().at ?? 0
  let frame = 0
  /** To the eye it has arrived, though the last few px still settle. */
  let there = true
  /** The stop it would go to if let go now, without a flick. */
  let near = at
  let past = false
  let swallow = false
  let press: {
    id: number
    from: Point
    /** Where the finger is counted from, once dragging. */
    zero: Point
    trail: { x: number; y: number; t: number }[]
    on: boolean
    /** Caught on its way, and the finger has not moved since: only a tap. */
    tap: boolean
    late: { by: number; since: number } | null
  } | null = null

  const stops = () => {
    const s = read().stops ?? [0]
    return typeof s === "function" ? s() : s
  }
  const main = () => (read().axis === "y" ? "y" : "x")
  const thing = () => {
    const { moves } = read()
    return moves ? moves() : el
  }

  function draw() {
    const box = thing()
    if (box) box.style.translate = pos.x || pos.y ? `${pos.x}px ${pos.y}px` : ""
    read().onMove?.({ ...pos }, press?.on ?? false)
  }

  // --- After the finger ---

  /** A spring that never overshoots, worked out exactly, so it can be caught. */
  function settle(to: Point, then?: () => void) {
    cancelAnimationFrame(frame)
    const long = read().settle ?? FEEL.settle
    const time = calm() ? long / 3 : long
    const start = performance.now()
    const from = { ...pos }
    const push = { ...speed }
    const left = () => Math.hypot(pos.x - to.x, pos.y - to.y)
    const near = left() * THERE
    there = left() < 1
    const step = (now: number) => {
      const t = Math.max(0, now - start) / 1000
      let still = true
      for (const k of ["x", "y"] as const) {
        const s = settleAt(from[k] - to[k], push[k], time, t)
        speed[k] = s.speed
        pos[k] = to[k] + s.at
        if (Math.abs(s.at) > 0.3 || Math.abs(speed[k]) > 12) still = false
      }
      there = left() <= near
      if (still) {
        there = true
        pos.x = to.x
        pos.y = to.y
        speed.x = speed.y = 0
        frame = 0
      } else frame = requestAnimationFrame(step)
      draw()
      if (still) then?.()
    }
    frame = requestAnimationFrame(step)
  }

  function go(stop: number) {
    at = near = stop
    const k = main()
    const to = { x: 0, y: 0, [k]: stops()[stop] ?? 0 }
    settle(to, () => read().onRest?.(stop))
  }

  // --- Under the finger ---

  /** Where the thing is when the finger is at `p` along the axis. */
  function bend(p: number, s: number[]) {
    const lo = Math.min(...s)
    const hi = Math.max(...s)
    const size = Math.max(
      120,
      el[read().axis === "y" ? "offsetHeight" : "offsetWidth"]
    )
    if (p < lo) return lo + stretch(p - lo, size)
    if (p > hi) return hi + stretch(p - hi, size)
    const grip = read().grip ?? 0
    if (!grip) return p
    const line = [...s].sort((a, b) => a - b)
    const i = Math.max(
      1,
      line.findIndex((v) => v >= p)
    )
    const [a, b] = [line[i - 1], line[i]]
    return b === a ? a : a + (b - a) * detent((p - a) / (b - a), grip)
  }

  /** The finger position that puts the thing at `p`. The other way round. */
  function unbend(p: number, s: number[]) {
    let lo = Math.min(...s) - 4000
    let hi = Math.max(...s) + 4000
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2
      if (bend(mid, s) < p) lo = mid
      else hi = mid
    }
    return (lo + hi) / 2
  }

  /** The stop for a thing let go at `p`, going at `v`. */
  function choose(p: number, v: number, s: number[]) {
    const { far, flick = true } = read()
    const closest = (q: number, list = s.map((_, i) => i)) =>
      list.reduce((a, b) => (Math.abs(s[b] - q) < Math.abs(s[a] - q) ? b : a))
    if (flick && Math.abs(v) >= FEEL.flick) {
      const way = Math.sign(v)
      const on = s.map((_, i) => i).filter((i) => (s[i] - p) * way > 0)
      if (on.length) {
        const next = closest(p, on)
        const thrown = closest(p + v * FEEL.ahead)
        return (s[thrown] - s[next]) * way > 0 ? thrown : next
      }
    }
    if (far === undefined) return closest(p)
    const gone = p - s[at]
    if (Math.abs(gone) < far) return at
    const on = s.map((_, i) => i).filter((i) => (s[i] - s[at]) * gone > 0)
    return on.length ? closest(p, on) : at
  }

  function follow(to: Point) {
    if (!press) return
    const o = read()
    if (o.axis === "any") {
      pos.x = to.x - press.zero.x
      pos.y = to.y - press.zero.y
      const out = Math.hypot(pos.x, pos.y) >= (o.far ?? 72)
      if (out !== past) mark(out)
    } else {
      const k = main()
      const s = stops()
      let p = to[k] - press.zero[k]
      if (press.late) {
        const left = Math.exp((press.late.since - performance.now()) / 60)
        p -= press.late.by * left
        if (left < 0.01) press.late = null
      }
      pos[k] = bend(p, s)
      const next = choose(pos[k], 0, s)
      if (next !== near) {
        near = next
        mark(next !== at)
        o.onNear?.(next)
      }
    }
    draw()
  }

  function mark(out: boolean) {
    past = out
    el.toggleAttribute("data-past", out)
    tick(out ? TOUCH.stop : TOUCH.pass)
  }

  function hold(on: boolean, kept = true) {
    el.toggleAttribute("data-held", on)
    if (!on) el.removeAttribute("data-past")
    read().onHold?.(on, kept)
  }

  function begin(e: PointerEvent) {
    if (!press) return
    const o = read()
    taken.set(e.pointerId, el)
    try {
      el.setPointerCapture(e.pointerId)
    } catch {
      // Not a real pointer, e.g. a scripted one
    }
    cancelAnimationFrame(frame)
    speed.x = speed.y = 0
    press.on = true
    swallow = true
    past = false
    near = at
    // Counted from here, so nothing jumps by the distance it took to begin
    const now = { x: e.clientX, y: e.clientY }
    if (o.axis === "any") press.zero = { x: now.x - pos.x, y: now.y - pos.y }
    else {
      const k = main()
      const was = unbend(pos[k], stops())
      const want = o.reach?.(now)
      press.zero = { ...now, [k]: now[k] - (want ?? was) }
      if (want !== undefined)
        press.late = { by: want - was, since: performance.now() }
    }
    hold(true)
    if (press.late) {
      const id = press.id
      const chase = () => {
        if (press?.id !== id || !press.late) return
        const last = press.trail[press.trail.length - 1]
        follow(last)
        requestAnimationFrame(chase)
      }
      requestAnimationFrame(chase)
    }
  }

  function down(e: PointerEvent) {
    const o = read()
    if (press || o.disabled || e.button > 0 || !e.isPrimary) return
    const on = e.target as Element
    if (
      on.closest("input, textarea, select, [contenteditable], [data-no-drag]")
    )
      return
    swallow = false
    const p = { x: e.clientX, y: e.clientY }
    press = {
      id: e.pointerId,
      from: p,
      zero: p,
      trail: [{ ...p, t: e.timeStamp }],
      on: false,
      tap: false,
      late: null,
    }
    addEventListener("pointermove", move)
    addEventListener("pointerup", up)
    addEventListener("pointercancel", cancel)
    addEventListener("keydown", escape, true)
    // Already moving: it is caught at once, and a tap only lets it go on
    if (((frame && !there) || o.moving?.()) && !taken.has(e.pointerId)) {
      press.tap = true
      begin(e)
    }
  }

  function move(e: PointerEvent) {
    if (!press || e.pointerId !== press.id) return
    press.trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp })
    press.trail = press.trail.filter((p) => e.timeStamp - p.t < 80)
    if (!press.on) {
      if (taken.has(press.id)) return drop()
      const x = Math.abs(e.clientX - press.from.x)
      const y = Math.abs(e.clientY - press.from.y)
      if (Math.hypot(x, y) < FEEL.slop) return
      // The other way is a scroll, or belongs to something else
      const { axis } = read()
      if ((axis === "x" && y > x) || (axis === "y" && x > y)) return drop()
      begin(e)
    }
    if (press.tap) {
      const { from } = press
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < FEEL.slop) return
      press.tap = false
    }
    follow({ x: e.clientX, y: e.clientY })
  }

  function drop() {
    if (press && taken.get(press.id) === el) taken.delete(press.id)
    press = null
    removeEventListener("pointermove", move)
    removeEventListener("pointerup", up)
    removeEventListener("pointercancel", cancel)
    removeEventListener("keydown", escape, true)
  }

  function up(e: PointerEvent) {
    if (!press || e.pointerId !== press.id) return
    const { trail, on, tap } = press
    const away = past
    drop()
    if (!on) return
    if (tap) {
      // On to where it was going, however far it had come
      hold(false)
      if (!rest()) go(at)
      return
    }
    const a = trail[0]
    const b = trail[trail.length - 1]
    // Held still before letting go is not a flick, whatever came before
    const dt = e.timeStamp - b.t < 50 ? (b.t - a.t) / 1000 : 0
    speed.x = dt ? (b.x - a.x) / dt : 0
    speed.y = dt ? (b.y - a.y) / dt : 0
    release(away)
  }

  /** Back to nothing at once, when the caller does the settling. */
  function rest() {
    if (read().settles !== false) return false
    pos.x = pos.y = speed.x = speed.y = 0
    return true
  }

  function release(away: boolean) {
    const o = read()
    hold(false)
    if (rest()) return
    if (o.axis === "any") {
      go(at)
      if (away) o.onAway?.()
      return
    }
    const k = main()
    speed[k === "x" ? "y" : "x"] = 0
    const was = at
    const next = choose(pos[k], speed[k], stops())
    go(next)
    if (next !== was) o.onStop?.(next)
  }

  /** The system took the finger, or Escape: back to where it was. */
  function cancel(e?: PointerEvent) {
    if (!press || (e && e.pointerId !== press.id)) return
    const { on } = press
    drop()
    if (!on) return
    speed.x = speed.y = 0
    hold(false, false)
    if (!rest()) go(at)
  }
  function escape(e: KeyboardEvent) {
    if (e.key !== "Escape" || !press?.on) return
    e.preventDefault()
    e.stopPropagation()
    cancel()
  }

  /** The end of a drag is not a tap. Seen first, before any other listener. */
  function click(e: MouseEvent) {
    // A key press or a screen reader is a tap
    if (!swallow || e.detail === 0 || !el.contains(e.target as Node)) return
    swallow = false
    e.preventDefault()
    e.stopPropagation()
  }
  const native = (e: Event) => e.preventDefault()

  // --- A trackpad: two fingers sideways ---

  let roll: { p: number; last: number; fading: number; done: boolean } | null =
    null
  let quiet = 0
  function wheel(e: WheelEvent) {
    const o = read()
    if (o.axis !== "x" || o.disabled || press || e.ctrlKey) return
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) && !roll) return
    e.preventDefault()
    const s = stops()
    if (!roll) {
      cancelAnimationFrame(frame)
      roll = { p: unbend(pos.x, s), last: 0, fading: 0, done: false }
    }
    clearTimeout(quiet)
    quiet = window.setTimeout(() => {
      const open = roll && !roll.done
      roll = null
      if (open) release(false)
    }, 120)
    if (roll.done) return
    // The fingers are off and it only coasts: that is letting go
    const size = Math.abs(e.deltaX)
    roll.fading = size < roll.last ? roll.fading + 1 : 0
    roll.last = size
    roll.p -= e.deltaX
    pos.x = bend(roll.p, s)
    draw()
    if (roll.fading >= 4) {
      roll.done = true
      speed.x = 0
      release(false)
    }
  }

  const { axis } = read()
  el.setAttribute("data-drag", axis)
  el.addEventListener("pointerdown", down)
  addEventListener("click", click, true)
  el.addEventListener("dragstart", native)
  el.addEventListener("wheel", wheel, { passive: false })
  const place = () => {
    if (press?.on || frame || roll) return
    pos[main()] = stops()[at] ?? 0
    draw()
  }
  const size = new ResizeObserver(place)
  size.observe(el)
  place()

  return {
    /** Moves to a stop, from wherever it is now. */
    to(stop: number) {
      if (stop !== at && !press?.on) go(stop)
      else at = stop
    },
    get at() {
      return at
    },
    stop() {
      drop()
      cancelAnimationFrame(frame)
      clearTimeout(quiet)
      size.disconnect()
      el.removeEventListener("pointerdown", down)
      removeEventListener("click", click, true)
      el.removeEventListener("dragstart", native)
      el.removeEventListener("wheel", wheel)
    },
  }
}

/**
 * Lets an element be dragged. Put the returned ref on it:
 *
 *   const row = useDrag({ axis: "x", stops: [0, -84], at, onStop: setAt })
 *   <div ref={row}>
 *
 * It has `data-held` while dragged, and `data-past` once letting go would act.
 */
export function useDrag(options: DragOptions) {
  const latest = useRef(options)
  const drag = useRef<ReturnType<typeof createDrag> | null>(null)
  useEffect(() => {
    latest.current = options
  })
  const { at = 0 } = options
  useEffect(() => {
    drag.current?.to(at)
  }, [at])
  return useCallback((el: HTMLElement | null) => {
    if (!el) return
    drag.current = createDrag(el, () => ({
      ...latest.current,
      onStop(stop) {
        latest.current.onStop?.(stop)
        // The caller may have said no
        requestAnimationFrame(() => {
          const { at } = latest.current
          if (at !== undefined) drag.current?.to(at)
        })
      },
    }))
    return () => {
      drag.current?.stop()
      drag.current = null
    }
  }, [])
}
