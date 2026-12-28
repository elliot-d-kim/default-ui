// A time or a count that changes, on a canvas. The same movement as roll.tsx: only the figures that change move, the old one up and out, the new one in from below.
import { SPEED, calm } from "@/components/app/feel"

export interface Part {
  is: string
  was: string
  /** 0 to 1. */ t: number
}

export const ease = (t: number) => 1 - (1 - t) ** 3

/**
 * Keeps what a text said before. Call the result while drawing: it gives the
 * figures and how far each one is, and asks for `again` until all of them are there.
 */
export function createRoll(
  again: () => void,
  seconds: number = SPEED.move,
  away: () => boolean = () => false
) {
  let is = "",
    was = "",
    from = 0,
    asked = 0
  const roll = (text: string): Part[] => {
    if (text !== is) {
      // Out of sight, or said for the first time, it is just there.
      was = is && !away() && !calm() ? is : text
      is = text
      from = performance.now()
    }
    const t = Math.min(1, (performance.now() - from) / 1000 / seconds)
    if (t >= 1) was = is
    else if (!asked)
      asked = requestAnimationFrame(() => {
        asked = 0
        again()
      })
    // Matched from the end, so 9:59 and 10:00 share their places.
    const old = [...was],
      now = [...is]
    return now.map((c, i) => {
      const o = old[old.length - now.length + i] ?? ""
      return { is: c, was: o, t: o === c ? 1 : t }
    })
  }
  return Object.assign(roll, {
    get moving() {
      return was !== is
    },
  })
}

/** Where each figure starts: on its way from its place in the old text to its place in the new one. */
export function places(
  parts: Part[],
  width: (s: string) => number,
  right = false
) {
  const is = parts.map((p) => p.is).join(""),
    was = parts.map((p) => p.was).join(""),
    none = parts.length - [...was].length
  const e = ease(Math.min(...parts.map((p) => p.t))),
    start = (all: string, i: number) =>
      width(all.slice(0, i + 1)) - width(all[i]) - (right ? width(all) : 0)
  return parts.map((_, i) => {
    const to = start(is, i)
    return e >= 1 || i < none ? to : start(was, i - none) * (1 - e) + to * e
  })
}

/**
 * Writes it with the font, spacing, color and alignment (left or right) that are set.
 * A figure goes through its own window, so the old and the new one never lie on each
 * other. With `inPlace` it goes dark where it is as the next one lights up.
 */
export function rollText(
  g: CanvasRenderingContext2D,
  parts: Part[],
  x: number,
  y: number,
  size: number,
  { inPlace = false, colon = 0 } = {}
) {
  const right = g.textAlign === "right",
    alpha = g.globalAlpha,
    width = (s: string) => g.measureText(s).width
  if (!colon && parts.every((p) => p.t >= 1))
    return g.fillText(parts.map((p) => p.is).join(""), x, y)
  const at = places(parts, width, right),
    high = size * 0.76
  g.textAlign = "left"
  parts.forEach((p, i) => {
    const left = x + at[i],
      e = ease(p.t)
    g.globalAlpha = alpha
    if (p.t >= 1) return g.fillText(p.is, left, p.is === ":" ? y - colon : y)
    if (inPlace) {
      g.globalAlpha = alpha * (1 - Math.min(1, p.t * 1.7))
      g.fillText(p.was, left, y)
      g.globalAlpha = alpha * Math.max(0, p.t * 1.7 - 0.7)
      return g.fillText(p.is, left, y)
    }
    g.save()
    g.beginPath()
    g.rect(
      left - size * 0.1,
      y - high,
      Math.max(width(p.is), width(p.was)) + size * 0.2,
      high + size * 0.03
    )
    g.clip()
    g.globalAlpha = alpha * (1 - e)
    g.fillText(p.was, left, y - e * high)
    g.globalAlpha = alpha * e
    g.fillText(p.is, left, y + (1 - e) * high)
    g.restore()
  })
  g.globalAlpha = alpha
  g.textAlign = right ? "right" : "left"
}
