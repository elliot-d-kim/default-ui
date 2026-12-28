import { SPEED, calm } from "@/components/app/feel"

export type Box = { x: number; y: number; w: number; h: number }

/** Where something is on its way from `a` to `b`, `t` from 0 to 1. */
export function along(a: Box, b: Box, t: number) {
  const mix = (p: number, q: number) => p + (q - p) * t
  return {
    x: mix(a.x, b.x),
    y: mix(a.y, b.y),
    // By height only, so words and pictures never stretch
    scale: mix(a.h / b.h, 1),
  }
}

/**
 * Which things may travel when a group is put in a different order or shape
 * (e.g., favorites become a full list). They travel together if every one of
 * them has a clear way. If any two would meet, none does, because a few that fly
 * while the rest fade looks like a mistake: then the group fades out where it
 * was, and in as one where it goes. What stays where it is just stays. So
 * nothing crosses, whatever the two layouts are.
 */
export function plan(
  from: Map<string, Box>,
  to: Map<string, Box>,
  /** Let the ones with a clear way travel, and only fade the others. */
  some = false
) {
  const both = [...from.keys()].filter((k) => to.has(k))
  const far = (k: string) => {
    const a = from.get(k)!
    const b = to.get(k)!
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const at = (k: string, t: number): Box => {
    const b = to.get(k)!
    const p = along(from.get(k)!, b, t)
    return { x: p.x, y: p.y, w: b.w * p.scale, h: b.h * p.scale }
  }
  const meet = (p: Box, q: Box) =>
    Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x) > 1 &&
    Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y) > 1
  const go = new Set<string>()
  // The nearest first: they are the ones the eye can follow
  for (const k of both.sort((a, b) => far(a) - far(b))) {
    let free = true
    for (let i = 0; i <= 16 && free; i++)
      for (const other of go)
        if (meet(at(k, i / 16), at(other, i / 16))) {
          free = false
          break
        }
    if (free) go.add(k)
  }
  if (!some && go.size < both.length)
    for (const k of go) if (far(k) > 1) go.delete(k)
  return go
}

/** For what fades: gone by a third of the way, there from halfway. */
export const leaves = (t: number) => Math.max(0, 1 - t / 0.35)
export const enters = (t: number) => Math.min(1, Math.max(0, (t - 0.45) / 0.45))
/** How far what fades in still has to rise, in px. */
export const RISE = 8

/**
 * Changes a group and moves it to its new layout by `plan`. Everything in it
 * that is the same before and after has the same `data-key`.
 *
 *   regroup(list, () => flushSync(() => setOpen(true)))
 *
 * For a change a finger makes, use `plan` once and `along` as it goes.
 */
export function regroup(box: HTMLElement, change: () => void) {
  const all = () =>
    new Map(
      [...box.querySelectorAll<HTMLElement>("[data-key]")]
        .filter((el) => !el.closest("[data-ghost]"))
        .map((el) => [el.dataset.key!, el])
    )
  const view = box.getBoundingClientRect()
  const seen = (els: Map<string, HTMLElement>) =>
    new Map(
      [...els].flatMap(([key, el]) => {
        const r = el.getBoundingClientRect()
        // Only what is in sight
        return r.width && r.bottom > view.top - 1 && r.top < innerHeight
          ? [[key, { x: r.x, y: r.y, w: r.width, h: r.height }] as const]
          : []
      })
    )

  const was = all()
  const from = seen(was)
  // What it looks like now, for the ones that will fade out there
  const copies = new Map(
    [...from.keys()].map((key) => {
      const el = was.get(key)!
      const css = getComputedStyle(el)
      const copy = el.cloneNode(true) as HTMLElement
      copy.style.cssText = `position:fixed;margin:0;pointer-events:none;font:${css.font};color:${css.color};letter-spacing:${css.letterSpacing}`
      return [key, copy] as const
    })
  )
  for (const el of was.values()) for (const a of el.getAnimations()) a.cancel()
  box.querySelectorAll("[data-ghost]").forEach((el) => el.remove())

  change()

  const now = all()
  const to = seen(now)
  const time = SPEED.screen * 1000
  const go = calm() ? new Set<string>() : plan(from, to)
  const easing = "cubic-bezier(0.22, 1, 0.36, 1)"

  for (const [key, b] of to) {
    const el = now.get(key)!
    const a = from.get(key)
    if (a && go.has(key)) {
      const p = along(a, b, 0)
      if (Math.abs(p.x - b.x) + Math.abs(p.y - b.y) < 0.5 && p.scale === 1)
        continue
      el.animate(
        {
          transformOrigin: ["0 0", "0 0"],
          transform: [
            `translate(${p.x - b.x}px, ${p.y - b.y}px) scale(${p.scale})`,
            "none",
          ],
        },
        { duration: time, easing }
      )
    } else
      el.animate(
        calm()
          ? { opacity: [0, 1] }
          : { opacity: [0, 1], translate: [`0 ${RISE}px`, "0 0"] },
        {
          duration: time * 0.5,
          delay: time * 0.3,
          easing,
          fill: "backwards",
        }
      )
  }

  const ghosts = document.createElement("div")
  ghosts.dataset.ghost = ""
  ghosts.setAttribute("aria-hidden", "true")
  ghosts.inert = true
  // A box that is moved or scaled is what `fixed` is counted from
  const probe = document.createElement("i")
  probe.style.cssText = "position:fixed;left:0;top:0"
  box.append(probe)
  const zero = probe.getBoundingClientRect()
  probe.remove()
  for (const [key, a] of from) {
    if (go.has(key)) continue
    const copy = copies.get(key)!
    Object.assign(copy.style, {
      left: `${a.x - zero.x}px`,
      top: `${a.y - zero.y}px`,
      width: `${a.w}px`,
      height: `${a.h}px`,
    })
    ghosts.append(copy)
  }
  if (!ghosts.childElementCount) return
  box.append(ghosts)
  ghosts.animate(
    { opacity: [1, 0] },
    { duration: time * 0.35, easing: "ease-out", fill: "forwards" }
  ).onfinish = () => ghosts.remove()
}
