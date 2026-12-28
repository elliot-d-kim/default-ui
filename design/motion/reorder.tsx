import { useCallback, useEffect, useRef, useState } from "react"
import type * as React from "react"
import { flushSync } from "react-dom"
import { cn } from "@/lib/utils"
import { createDrag } from "@/components/app/drag"
import { SPEED, TOUCH, tick } from "@/components/app/feel"

/** Within this of the edge, the list scrolls along. */
const EDGE = 56

type Handle = {
  ref: (el: HTMLElement | null) => (() => void) | undefined
  onKeyDown: (e: React.KeyboardEvent) => void
  "aria-label": string
}

/**
 * A list put in order by dragging a handle. Spread `handle` on a button in each
 * row. The arrow keys work on it too. `move` is for a button or menu item that
 * moves the row by one, which every list needs beside the handle.
 */
function Reorder<Item>({
  items,
  getKey,
  getName,
  onReorder,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"ul">, "children"> & {
  items: Item[]
  getKey: (item: Item) => string
  /** For a screen reader. */
  getName: (item: Item) => string
  onReorder: (items: Item[]) => void
  children: (
    item: Item,
    row: { handle: Handle; move: (by: 1 | -1) => void }
  ) => React.ReactNode
}) {
  const list = useRef<HTMLUListElement>(null)
  const [said, setSaid] = useState("")
  const latest = useRef({ items, getKey, getName, onReorder })
  useEffect(() => {
    latest.current = { items, getKey, getName, onReorder }
  })
  const rows = () => [...(list.current?.children ?? [])] as HTMLElement[]

  const place = useCallback((key: string, to: number) => {
    const now = latest.current
    const from = now.items.findIndex((i) => now.getKey(i) === key)
    if (from < 0 || to < 0 || to >= now.items.length || to === from) return
    const next = [...now.items]
    next.splice(to, 0, ...next.splice(from, 1))
    now.onReorder(next)
    setSaid(`${now.getName(next[to])}, ${to + 1} of ${next.length}`)
  }, [])

  /** By a key or a button: the rows move to their new places. */
  const step = (key: string, by: 1 | -1) => {
    const was = new Map(rows().map((r) => [r, r.getBoundingClientRect().top]))
    const from = items.findIndex((i) => getKey(i) === key)
    flushSync(() => place(key, from + by))
    for (const [row, top] of was) {
      const d = top - row.getBoundingClientRect().top
      if (d) shift(row, d)
    }
  }

  const grab = useCallback(
    (key: string, el: HTMLElement | null) => {
      if (!el) return
      let row: HTMLElement
      let all: HTMLElement[] = []
      let tops: number[] = []
      let from = 0
      let to = 0
      let y = 0
      let lead = 0
      let settling = false
      let frame = 0
      let scroller: HTMLElement | null = null
      let scrolled = 0
      let size = 0

      const set = () => {
        const by = lead + y + (scroller ? scroller.scrollTop - scrolled : 0)
        const top = tops[0] - tops[from]
        const end = tops[tops.length - 1] + all[all.length - 1].offsetHeight
        const on = Math.min(
          Math.max(by, top),
          end - row.offsetHeight - tops[from]
        )
        row.style.translate = `0 ${on}px`
        const mid = tops[from] + on + row.offsetHeight / 2
        let next = from
        all.forEach((r, i) => {
          // It has to cover half of a row before that row makes room
          const half = tops[i] + r.offsetHeight / 2
          if (i < from && mid - row.offsetHeight / 2 < half)
            next = Math.min(next, i)
          if (i > from && mid + row.offsetHeight / 2 > half) next = i
        })
        if (next === to) return
        to = next
        tick(TOUCH.pass)
        all.forEach((r, i) => {
          if (r === row) return
          const by =
            i > from && i <= to ? -size : i < from && i >= to ? size : 0
          r.style.translate = by ? `0 ${by}px` : ""
        })
      }
      /** Near an edge the list comes along, faster the closer it is. */
      const along = () => {
        frame = requestAnimationFrame(along)
        if (!scroller) return
        const box = scroller.getBoundingClientRect()
        const at = row.getBoundingClientRect()
        const top = Math.max(0, box.top)
        const end = Math.min(innerHeight, box.bottom)
        const all = list.current!.getBoundingClientRect()
        // Only the way it was moved, and only while there is more list there
        const by =
          y < 0 && at.top < top + EDGE && all.top < top
            ? at.top - top - EDGE
            : y > 0 && at.bottom > end - EDGE && all.bottom > end
              ? at.bottom - end + EDGE
              : 0
        const was = scroller.scrollTop
        scroller.scrollTop += Math.max(-10, Math.min(10, by * 0.15))
        if (scroller.scrollTop !== was) set()
      }
      const drag = createDrag(el, () => ({
        axis: "y",
        stops: [-1e5, 0, 1e5],
        at: 1,
        far: Infinity,
        flick: false,
        settles: false,
        moving: () => settling,
        moves: () => null,
        onHold(held, kept) {
          if (!held) {
            cancelAnimationFrame(frame)
            return drop(kept ? to : from)
          }
          row = el.closest("li")!
          tick(TOUCH.hold)
          // Caught on its way to its place: it goes on from there
          const seen = row.getBoundingClientRect().top
          finish()
          lead = seen - row.getBoundingClientRect().top
          all = rows()
          tops = all.map((r) => r.offsetTop)
          from = to = all.indexOf(row)
          const gap =
            all.length > 1 ? tops[1] - tops[0] - all[0].offsetHeight : 0
          size = row.offsetHeight + gap
          scroller = scrollerOf(list.current)
          scrolled = scroller?.scrollTop ?? 0
          row.setAttribute("data-held", "")
          list.current?.setAttribute("data-held", "")
          frame = requestAnimationFrame(along)
          y = 0
          set()
        },
        onMove(at, held) {
          y = at.y
          if (held) set()
        },
      }))
      let finish = () => {}
      const drop = (to: number) => {
        const now = parseFloat(row.style.translate.split(" ")[1] ?? "0")
        const slot =
          to > from
            ? tops[to] + all[to].offsetHeight - row.offsetHeight
            : tops[to]
        const left = now - (slot - tops[from])
        list.current?.removeAttribute("data-held")
        flushSync(() => place(key, to))
        // The new order is drawn, so every row is already where it was shown
        for (const r of all) {
          r.style.transition = "none"
          r.style.translate = ""
        }
        void row.offsetHeight
        for (const r of all) r.style.transition = ""
        const end = shift(row, left)
        settling = end !== null
        const lay = () => {
          settling = false
          row.removeAttribute("data-held")
        }
        finish = () => {
          end?.cancel()
          lay()
          finish = () => {}
        }
        if (end) end.onfinish = lay
        else lay()
      }
      return () => {
        cancelAnimationFrame(frame)
        drag.stop()
      }
    },
    [place]
  )

  return (
    <>
      <ul
        ref={list}
        data-slot="reorder"
        className={cn("motion-reorder", className)}
        {...props}
      >
        {items.map((item) => {
          const key = getKey(item)
          return (
            <Row key={key} id={key} grab={grab}>
              {(ref) =>
                children(item, {
                  move: (by) => step(key, by),
                  handle: {
                    ref,
                    "aria-label": `Move ${getName(item)}`,
                    onKeyDown(e) {
                      const by =
                        e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0
                      if (!by) return
                      e.preventDefault()
                      step(key, by)
                    },
                  },
                })
              }
            </Row>
          )
        })}
      </ul>
      <span role="status" className="sr-only">
        {said}
      </span>
    </>
  )
}

/** Keeps one ref per row, so a render during a drag does not end it. */
function Row({
  id,
  grab,
  children,
}: {
  id: string
  grab: (key: string, el: HTMLElement | null) => (() => void) | undefined
  children: (ref: Handle["ref"]) => React.ReactNode
}) {
  const ref = useCallback((el: HTMLElement | null) => grab(id, el), [grab, id])
  return <li>{children(ref)}</li>
}

/** Slides a row to where it is drawn, from `from` px away. */
function shift(row: HTMLElement, from: number) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return null
  return row.animate(
    { translate: [`0 ${from}px`, "0 0"] },
    { duration: SPEED.move * 1000, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
  )
}

function scrollerOf(el: HTMLElement | null) {
  for (let p = el?.parentElement; p; p = p.parentElement)
    if (
      /auto|scroll/.test(getComputedStyle(p).overflowY) &&
      p.scrollHeight > p.clientHeight
    )
      return p
  return document.scrollingElement as HTMLElement | null
}

export { Reorder }
