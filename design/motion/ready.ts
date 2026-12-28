import { SPEED, calm } from "@/components/app/feel"

const frames = (w: Window, n = 2) =>
  new Promise<void>((done) => {
    const next = () => (n-- > 0 ? w.requestAnimationFrame(next) : done())
    next()
  })

/**
 * Waits until a picture, video or frame can really be seen, not only until it
 * has loaded. A page of another origin says so itself, once its first frame is
 * drawn: `parent.postMessage("drawn", "*")`. Never waits longer than `most` ms.
 */
export function whenDrawn(
  el: HTMLImageElement | HTMLVideoElement | HTMLIFrameElement,
  most = 4000
) {
  const drawn = (async () => {
    if (el instanceof HTMLImageElement) return void (await el.decode())
    if (el instanceof HTMLVideoElement)
      return void (await new Promise((done) =>
        el.requestVideoFrameCallback(done)
      ))
    const inside = () => {
      try {
        const page = el.contentDocument
        return page?.readyState === "complete" && page.URL !== "about:blank"
          ? el.contentWindow
          : null
      } catch {
        return null
      }
    }
    await new Promise<void>((done) => {
      const end = () => {
        el.removeEventListener("load", look)
        window.removeEventListener("message", heard)
        done()
      }
      const look = async () => {
        const w = inside()
        if (!w) return
        await w.document.fonts.ready
        await frames(w)
        end()
      }
      const heard = (e: MessageEvent) =>
        e.source === el.contentWindow && e.data === "drawn" && end()
      el.addEventListener("load", look)
      window.addEventListener("message", heard)
      void look()
    })
  })().catch(() => {})
  return Promise.race([
    drawn,
    new Promise<void>((done) => setTimeout(done, most)),
  ])
}

/**
 * From a still to the real thing without anyone noticing. The still lies on
 * top, in the same box, and is the real thing's own first frame. It goes once
 * the real one is drawn beneath it. Start any motion in the real one after this.
 */
export async function handOver(
  still: HTMLElement,
  live: Parameters<typeof whenDrawn>[0]
) {
  await whenDrawn(live)
  if (!still.isConnected) return
  await still.animate(
    { opacity: [1, 0] },
    { duration: calm() ? 0 : SPEED.press * 1000, fill: "forwards" }
  ).finished
  still.style.visibility = "hidden"
}

/**
 * Shows a spinner or skeleton only for what takes long enough to need one, and
 * then long enough to be seen: `show(true)` after 200 ms, never for less than
 * 400. Returns what `work` returns.
 */
export async function withWait<T>(
  work: Promise<T>,
  show: (on: boolean) => void
) {
  let since = 0
  const timer = setTimeout(() => {
    since = performance.now()
    show(true)
  }, 200)
  try {
    return await work
  } finally {
    clearTimeout(timer)
    if (since) {
      const left = 400 - (performance.now() - since)
      if (left > 0) await new Promise((done) => setTimeout(done, left))
      show(false)
    }
  }
}
