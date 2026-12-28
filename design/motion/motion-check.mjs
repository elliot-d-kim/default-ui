// Does something on a page, films every frame of what happens, and says what
// looks wrong. Needs Playwright and a running app:
//
//   node motion-check.mjs http://localhost:5173 --do "click .open" --do "click .close"
//
// Each --do is filmed on its own: click <css>, hold <css>, key <name>,
// drag <css> <dx> <dy>, or js <code>. Add --size 390x844 for another screen.
// Without --do it only looks at the page at rest and at the ends of its scrolling.
// Add --frame "<css>" for what is inside an iframe, except a page of another site.
// It sees elements, not what is drawn inside a canvas.
import { createRequire } from "node:module"

const require = createRequire(`${process.cwd()}/`)
const load = () => {
  for (const name of ["playwright", "@playwright/test", "playwright-core"])
    try {
      return require(name)
    } catch {
      // Try the next one
    }
  console.error("Playwright is missing: npm i -D playwright")
  process.exit(2)
}
const { chromium } = load()

const args = process.argv.slice(2)
const url = args.find((a) => /^https?:|^file:/.test(a))
if (!url) {
  console.error('Usage: node motion-check.mjs <url> [--do "click <css>"]...')
  process.exit(2)
}
const todo = args.flatMap((a, i) => (args[i - 1] === "--do" ? [a] : []))
const [width, height] = (
  args.includes("--size") ? args[args.indexOf("--size") + 1] : "390x844"
)
  .split("x")
  .map(Number)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const px = (n) => `${Math.round(n)}px`

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width, height },
  hasTouch: true,
  isMobile: true,
})
const page = await context.newPage()
await page.goto(url)
await wait(1200)
const cdp = await context.newCDPSession(page)
let view = page
if (args.includes("--frame")) {
  const css = args[args.indexOf("--frame") + 1]
  const el = page.locator(css).first()
  await el.scrollIntoViewIfNeeded()
  view = await (await el.elementHandle()).contentFrame()
  if (!view) {
    console.error(`Not a frame: ${css}`)
    process.exit(2)
  }
}

await view.evaluate(() => {
  const ids = new WeakMap()
  let last = 0
  const id = (el) => {
    if (!ids.has(el)) ids.set(el, ++last)
    return ids.get(el)
  }
  const own = (el) =>
    [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim())
  const what = "img,svg,canvas,video,input,button,[data-key],[data-slot]"
  /** Everything that can be seen, with how strongly. */
  const look = () => {
    const out = []
    const walk = (el, strength, clip) => {
      if (/^(SCRIPT|STYLE)$/.test(el.tagName)) return
      const css = getComputedStyle(el)
      if (css.display === "none") return
      const on = strength * css.opacity
      const r = el.getBoundingClientRect()
      const cut = /hidden|clip|auto|scroll/
      const seen = {
        x0: Math.max(clip.x0, 0),
        y0: Math.max(clip.y0, 0),
        x1: Math.min(clip.x1, innerWidth),
        y1: Math.min(clip.y1, innerHeight),
      }
      const inside =
        Math.min(r.right, seen.x1) - Math.max(r.left, seen.x0) >
          r.width * 0.5 &&
        Math.min(r.bottom, seen.y1) - Math.max(r.top, seen.y0) > r.height * 0.5
      const text = own(el)
      const covered = () => {
        const x = r.x + r.width / 2
        const y = r.y + r.height / 2
        for (
          let top = document.elementFromPoint(x, y);
          top && !top.contains(el) && !el.contains(top);
          top = top.parentElement
        ) {
          const css = getComputedStyle(top)
          if (+css.opacity < 0.9) return false
          const color = css.backgroundColor
          if (color !== "transparent" && !/(\/ |, )0(\.\d+)?\)$/.test(color))
            return true
        }
        return false
      }
      if (r.width > 3 && r.height > 3 && (text || el.matches(what)))
        out.push({
          id: id(el),
          x: r.x,
          y: r.y,
          w: r.width,
          h: r.height,
          // The part that is not cut off
          part: {
            x0: Math.max(r.left, seen.x0),
            y0: Math.max(r.top, seen.y0),
            x1: Math.min(r.right, seen.x1),
            y1: Math.min(r.bottom, seen.y1),
          },
          on: css.visibility === "visible" ? on : 0,
          inside: inside && !covered(),
          text: text ? el.textContent.trim().slice(0, 24) : "",
          tag: el.tagName.toLowerCase(),
          name:
            el.textContent.trim().replace(/\s+/g, " ").slice(0, 24) ||
            el.getAttribute("aria-label") ||
            el.dataset.slot ||
            el.tagName.toLowerCase(),
          up: up.slice(),
        })
      up.push(id(el))
      const next =
        cut.test(css.overflowX) || cut.test(css.overflowY)
          ? {
              x0: Math.max(clip.x0, r.left),
              y0: Math.max(clip.y0, r.top),
              x1: Math.min(clip.x1, r.right),
              y1: Math.min(clip.y1, r.bottom),
            }
          : clip
      if (el.tagName !== "svg" && el.tagName !== "SVG")
        for (const child of el.children) walk(child, on, next)
      up.pop()
    }
    const up = []
    walk(document.body, 1, { x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 })
    return out
  }
  let film = null
  window.__film = {
    start() {
      const frames = (film = [])
      const go = (t) => {
        if (film !== frames) return
        frames.push({ t, all: look() })
        requestAnimationFrame(go)
      }
      requestAnimationFrame(go)
    },
    stop() {
      const f = film
      film = null
      return f
    },
  }
})

/** What is wrong in one film. `led` while a finger moves things itself. */
function read(frames, { led = 0 } = {}) {
  const bad = []
  const list = (names) => {
    const all = [...new Set(names)]
    return `${all.slice(0, 4).join(", ")}${all.length > 4 ? ` and ${all.length - 4} more` : ""}`
  }
  const tracks = new Map()
  frames.forEach((f, i) => {
    for (const e of f.all) {
      if (!tracks.has(e.id)) tracks.set(e.id, [])
      tracks.get(e.id)[i] = e
    }
  })
  const seen = (e) => (e && e.inside ? e.on : 0)
  const start = frames[0].t

  // There in one frame and gone in the next, or the other way round
  const gone = []
  const came = []
  for (const track of tracks.values()) {
    for (let i = 1; i < frames.length; i++) {
      const a = track[i - 1]
      const b = track[i]
      const [p, q] = [seen(a), seen(b)]
      if (Math.abs(p - q) < 0.6 || frames[i].t - frames[i - 1].t > 40) continue
      const e = a ?? b
      // Only slid out of sight, or carried on by another one in the same place
      if (a && b && Math.abs(a.on - b.on) < 0.3) continue
      if (a && b && a.inside !== b.inside && Math.min(a.on, b.on) > 0.3)
        continue
      // A finger leads it, and a quick finger takes it far in one frame
      if (frames[i].t - start < led && Math.min(p, q) > 0.1) continue
      const other = p > q ? frames[i].all : frames[i - 1].all
      const carried = other.some(
        (o) =>
          o.id !== e.id &&
          o.name === e.name &&
          Math.hypot(o.x - e.x, o.y - e.y) < 24 &&
          seen(o) > 0.5
      )
      if (!carried) (p > q ? gone : came).push(e.name)
    }
  }
  if (gone.length) bad.push(`gone in one frame: ${list(gone)}`)
  if (came.length) bad.push(`there in one frame: ${list(came)}`)

  // How each thing moves
  const jumps = []
  const slow = []
  const wide = []
  const moving = []
  for (const track of tracks.values()) {
    const on = track.map((e, i) => ({ e, i })).filter(({ e }) => e)
    if (on.length < 3) continue
    let total = 0
    let most = 0
    let end = 0
    let begin = null
    for (let k = 1; k < on.length; k++) {
      const { e, i } = on[k]
      const was = on[k - 1].e
      const d = Math.hypot(e.x - was.x, e.y - was.y)
      if (frames[i].t - start < led) continue
      // Out of sight on either side, so it was not seen to jump
      if (Math.min(seen(e), seen(was)) < 0.3) continue
      total += d
      if (d > 0.2) {
        begin ??= frames[i].t
        end = frames[i].t
      }
      if (d > most && frames[i].t - frames[i - 1].t < 40) most = d
    }
    const { e } = on[on.length - 1]
    if (total > 24 && most > total * 0.6) jumps.push(e.name)
    else if (total > 8 && begin !== null) {
      moving.push(track)
      if (end - begin > 700) slow.push([e.name, end - begin])
    }
    if (/img|svg|canvas|video/.test(e.tag)) {
      const shape = on
        .filter(({ e }) => seen(e) > 0.3)
        .map(({ e }) => e.w / e.h)
      const s = Math.max(...shape) / Math.min(...shape)
      if (s > 1.04) wide.push(e.name)
    }
  }
  if (jumps.length) bad.push(`jumps instead of moving: ${list(jumps)}`)
  if (slow.length)
    bad.push(
      `still moving after ${Math.round(Math.max(...slow.map((s) => s[1])))} ms: ${list(slow.map((s) => s[0]))}`
    )
  if (wide.length) bad.push(`stretched on the way: ${list(wide)}`)

  // Two words that pass through each other
  const words = moving.filter((t) => t.some((e) => e?.text))
  const all = [...tracks.values()].filter((t) => t.some((e) => e?.text))
  const crossed = []
  const over = (a, b) => {
    const [p, q] = [a.part, b.part]
    const w = Math.min(p.x1, q.x1) - Math.max(p.x0, q.x0)
    const h = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0)
    return w > 2 && h > 2 ? (w * h) / Math.min(a.w * a.h, b.w * b.h) : 0
  }
  for (const a of words)
    for (const b of all) {
      if (a === b) continue
      const ids = [a, b].map((t) => t.find(Boolean))
      if (ids[0].id > ids[1].id && words.includes(b)) continue
      if (ids[0].up.includes(ids[1].id) || ids[1].up.includes(ids[0].id))
        continue
      let hit = 0
      for (let i = 0; i < frames.length; i++)
        if (
          a[i] &&
          b[i] &&
          seen(a[i]) > 0.3 &&
          seen(b[i]) > 0.3 &&
          over(a[i], b[i]) > 0.25
        )
          hit++
      // At rest it is how the page is laid out, not a crossing
      const z = frames.length - 1
      const rest = [0, z].some((i) => a[i] && b[i] && over(a[i], b[i]) > 0.25)
      if (hit > 1 && !rest) crossed.push(`${ids[0].name} / ${ids[1].name}`)
    }
  if (crossed.length) bad.push(`cross each other: ${list(crossed)}`)
  return bad
}

const middle = async (css) => {
  const el = view.locator(css).first()
  await el.scrollIntoViewIfNeeded()
  const r = await el.boundingBox()
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
}
const touch = (type, p) =>
  cdp.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: p ? [{ x: p.x, y: p.y, id: 0 }] : [],
  })
async function pull(p, dx, dy, pause = 0) {
  await touch("touchStart", p)
  for (let i = 1; i <= 12; i++) {
    await touch("touchMove", { x: p.x + (dx * i) / 12, y: p.y + (dy * i) / 12 })
    await wait(16)
  }
  if (pause) await wait(pause)
}

let wrong = 0
const say = (name, bad) => {
  if (bad.length) wrong++
  console.log(`${bad.length ? "✗" : "✓"} ${name}`)
  for (const b of bad) console.log(`    ${b}`)
}

// Nothing moves while nothing happens
await view.evaluate(() => window.__film.start())
await wait(1500)
{
  const film = await view.evaluate(() => window.__film.stop())
  const [a, b] = [film[0].all, film[film.length - 1].all]
  const moved = film
    .slice(1)
    .flatMap((f, i) =>
      f.all.filter((e) => {
        const was = film[i].all.find((o) => o.id === e.id)
        return was && e.on && Math.hypot(was.x - e.x, was.y - e.y) > 0.3
      })
    )
    .map((e) => e.name)
  say(
    "at rest",
    moved.length && a && b
      ? [
          `moves while nothing happens: ${[...new Set(moved)].slice(0, 4).join(", ")}`,
        ]
      : []
  )
}

for (const line of todo) {
  const [, verb, rest = ""] = line.match(/^(\w+)\s*(.*)$/)
  const drag = verb === "drag" && rest.match(/^(.*)\s(-?\d+)\s(-?\d+)$/)
  const p = /click|hold/.test(verb)
    ? await middle(rest)
    : drag
      ? await middle(drag[1])
      : null
  await wait(150)
  await view.evaluate(() => window.__film.start())
  await wait(60)
  let led = 0
  if (verb === "click") await page.touchscreen.tap(p.x, p.y)
  else if (verb === "key") await page.keyboard.press(rest)
  else if (verb === "js") await view.evaluate(rest)
  else if (verb === "hold") {
    await touch("touchStart", p)
    await wait(900)
    await touch("touchEnd")
  } else if (drag) {
    const t = Date.now()
    await pull(p, +drag[2], +drag[3])
    await touch("touchEnd")
    led = Date.now() - t + 80
  } else {
    console.error(`Unknown: ${line}`)
    process.exit(2)
  }
  await wait(1300)
  say(line, read(await view.evaluate(() => window.__film.stop()), { led }))
}

// The ends of everything that scrolls
const scrollers = await view.evaluate(() => {
  const out = []
  for (const el of document.querySelectorAll("*")) {
    const css = getComputedStyle(el)
    const y =
      /auto|scroll/.test(css.overflowY) && el.scrollHeight > el.clientHeight + 4
    const x =
      /auto|scroll/.test(css.overflowX) && el.scrollWidth > el.clientWidth + 4
    const r = el.getBoundingClientRect()
    if ((!x && !y) || r.height < 40 || !el.children.length) continue
    if (el === document.scrollingElement || el === document.body) continue
    el.dataset.motionCheck = String(out.length)
    out.push({
      axis: y ? "y" : "x",
      name: el.getAttribute("aria-label") || el.textContent.trim().slice(0, 24),
    })
  }
  return out
})
for (const [i, { axis, name }] of scrollers.entries()) {
  const css = `[data-motion-check="${i}"]`
  if (!(await view.locator(css).isVisible())) continue
  const bad = []
  for (const end of ["start", "end"]) {
    const sign = end === "start" ? 1 : -1
    await view.locator(css).evaluate((el, end) => {
      el.scrollIntoView({ block: "center", behavior: "instant" })
      const to = end === "start" ? 0 : 1e6
      el.scrollTo({ top: to, left: to, behavior: "instant" })
    }, end)
    await wait(150)
    const at = () =>
      view.locator(css).evaluate((el) => {
        const r = el.children[0].getBoundingClientRect()
        const b = el.getBoundingClientRect()
        return { x: r.x - b.x, y: r.y - b.y }
      })
    const was = await at()
    const p = await middle(css)
    await pull(p, axis === "x" ? sign * 100 : 0, axis === "y" ? sign * 100 : 0)
    const now = await at()
    await touch("touchEnd")
    await wait(700)
    const back = await at()
    if (Math.abs(now[axis] - was[axis]) < 6)
      bad.push(`stops dead at the ${end}`)
    else if (Math.abs(back[axis] - was[axis]) > 2)
      bad.push(
        `does not come back from past the ${end}: ${px(back[axis] - was[axis])}`
      )
  }
  say(`scroll ${name}`, bad)
}

await browser.close()
process.exit(wrong ? 1 : 0)
