// Drags everything that can be dragged on a page, with a real touch, and says
// what feels wrong. Needs Playwright and a running app:
//
//   node drag-check.mjs http://localhost:5173
//   node drag-check.mjs http://localhost:5173 --select ".row"           hand-written
//   node drag-check.mjs http://localhost:5173 --select ".handle>>.row"  handle>>what moves
//   node drag-check.mjs http://localhost:5173 --click ".open"           press this first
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
  console.error("Usage: node drag-check.mjs <url> [--select <css>[>><css>]]")
  process.exit(2)
}
const picked = args.includes("--select")
  ? args[args.indexOf("--select") + 1]
  : "[data-drag]"
const first = args.includes("--click") ? args[args.indexOf("--click") + 1] : ""
const [handle, moving] = picked.split(">>")
const SIZE = { width: 390, height: 844 }

const browser = await chromium.launch()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

/** A fresh page, with every frame of element `n`'s position written down. */
async function open(n) {
  const context = await browser.newContext({
    viewport: SIZE,
    hasTouch: true,
    isMobile: true,
  })
  const page = await context.newPage()
  await page.goto(url)
  await page.waitForSelector(handle, { state: "attached", timeout: 10_000 })
  if (first) await page.click(first)
  await wait(first ? 1000 : 400)
  const info = await page.evaluate(
    ([handle, moving, n]) => {
      const el = document.querySelectorAll(handle)[n]
      if (!el || !el.checkVisibility({ visibilityProperty: true })) return null
      el.scrollIntoView({ block: "center", behavior: "instant" })
      const thing =
        (moving && (el.closest(moving) ?? el.querySelector(moving))) ||
        (el.closest('[data-slot="reorder"]') && el.closest("li")) ||
        el.querySelector('[data-slot="slide-marker"]') ||
        el
      const log = (window.__log = [])
      const box0 = thing.getBoundingClientRect()
      const at = () => {
        const b = thing.getBoundingClientRect()
        return { x: b.x - box0.x, y: b.y - box0.y }
      }
      window.__at = at
      const top = scrollY
      window.__scrolled = () => scrollY - top
      const frame = () => {
        log.push({ t: performance.now(), ...at(), on: thing.isConnected })
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
      window.__clicks = 0
      addEventListener("click", (e) => {
        if (el.contains(e.target) && !e.defaultPrevented) window.__clicks++
      })
      const hit = (thing === el ? el : thing).getBoundingClientRect()
      const grab = el.getBoundingClientRect()
      const on = thing !== el && el.contains(thing) ? hit : grab
      const css = getComputedStyle(el)
      return {
        name:
          el.getAttribute("aria-label") ||
          el.textContent.trim().replace(/\s+/g, " ").slice(0, 32) ||
          el.className,
        x: on.x + on.width / 2,
        y: on.y + on.height / 2,
        width: grab.width,
        height: grab.height,
        axis: el.dataset.drag,
        action: css.touchAction,
        select: css.userSelect,
      }
    },
    [handle, moving, n]
  )
  if (!info) {
    await context.close()
    return null
  }
  const cdp = await context.newCDPSession(page)
  const touch = (type, points) =>
    cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map((p, id) => ({ x: p.x, y: p.y, id })),
    })
  const finger = { x: info.x, y: info.y }
  return {
    info,
    page,
    close: () => context.close(),
    at: () => page.evaluate(() => window.__at()),
    log: () => page.evaluate(() => window.__log),
    async down() {
      await touch("touchStart", [finger])
    },
    async by(dx, dy, steps = 8, gap = 16) {
      for (let i = 0; i < steps; i++) {
        finger.x += dx / steps
        finger.y += dy / steps
        await touch("touchMove", [finger])
        await wait(gap)
      }
    },
    async second() {
      await touch("touchStart", [
        finger,
        { x: finger.x + 60, y: finger.y + 60 },
      ])
      await wait(40)
    },
    up: () => touch("touchEnd", []),
    cancel: () => touch("touchCancel", []),
    async wheel(dx) {
      await page.mouse.move(info.x, info.y)
      await page.mouse.wheel(dx, 0)
    },
  }
}

const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const px = (n) => `${Math.round(n)}px`

/** Which way it goes: the first way that moves it. */
async function way(n) {
  for (const [x, y] of [
    [-1, 0],
    [1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const p = await open(n)
    if (!p) return null
    await p.down()
    await p.by(x * 40, y * 40)
    const at = await p.at()
    const went = at.x * x + at.y * y
    await p.close()
    if (went > 12) return { x, y }
  }
  return undefined
}

async function check(n) {
  const bad = []
  const go = await way(n)
  if (go === null) return null
  const p = await open(n)
  const { info } = p
  if (go === undefined) {
    await p.close()
    return { name: info.name, bad: ["does not move when a finger drags it"] }
  }

  if (Math.min(info.width, info.height) < 40)
    bad.push(
      `small to hit: ${px(info.width)} by ${px(info.height)}, needs 44px`
    )
  const free = go.x ? /pan-y|none/ : /pan-x|none/
  if (!free.test(info.action))
    bad.push(`the page can scroll it away: touch-action is ${info.action}`)
  if (info.select !== "none") bad.push("dragging selects its text")

  // Under the finger: starts without a jump, then goes exactly along
  await p.down()
  await p.by(go.x * 6, go.y * 6, 3)
  if (far(await p.at(), { x: 0, y: 0 }) > 0.5)
    bad.push("moves on the slightest touch: needs 8px first")
  await p.by(go.x * 8, go.y * 8, 4)
  await wait(120)
  const a = await p.at()
  if (far(a, { x: 0, y: 0 }) > 16)
    bad.push(`jumps ${px(far(a, { x: 0, y: 0 }))} when picked up`)
  await p.by(go.x * 24, go.y * 24, 6)
  await wait(20)
  const soon = await p.at()
  await wait(250)
  const later = await p.at()
  if (far(soon, later) > 1.5)
    bad.push(`trails the finger: still moving ${px(far(soon, later))} after it`)
  const went = (later.x - a.x) * go.x + (later.y - a.y) * go.y
  if (went < 8) bad.push(`follows only ${px(went)} of a 24px move`)

  await p.second()
  const two = await p.at()
  if (far(later, two) > 3)
    bad.push(`a second finger moves it ${px(far(later, two))}`)

  // Taken away by the system: back where it was, and nothing happens
  await p.cancel()
  await wait(900)
  if (far(await p.at(), { x: 0, y: 0 }) > 1.5)
    bad.push("stays out of place when the system takes the finger")
  await p.close()

  // Let go: no jump, comes to rest, and is not also a tap
  const q = await open(n)
  await q.down()
  await q.by(go.x * 34, go.y * 34, 8)
  await wait(100)
  const start = (await q.log()).length
  await q.up()
  await wait(1200)
  const log = (await q.log()).slice(Math.max(0, start - 1))
  const steps = log.slice(1).map((v, i) => ({
    d: far(v, log[i]),
    t: v.t - log[0].t,
    on: v.on,
  }))
  const moved = steps.filter((s) => s.on && s.d > 0.3)
  const total = steps.reduce((sum, s) => sum + s.d, 0)
  const jump = Math.max(0, ...steps.map((s) => s.d))
  if (total > 12 && jump > total * 0.6)
    bad.push(`jumps ${px(jump)} in one frame when let go`)
  const end = moved.length ? moved[moved.length - 1].t : 0
  if (end > 700) bad.push(`takes ${Math.round(end)} ms to settle, over 700`)
  if (await q.page.evaluate(() => window.__clicks))
    bad.push("letting go also counts as a tap")
  await q.close()

  // Caught while it settles
  const r = await open(n)
  await r.down()
  await r.by(go.x * 34, go.y * 34, 8)
  await wait(100)
  await r.up()
  await wait(50)
  const box = await r.at()
  await r.down()
  await wait(60)
  const held = await r.at()
  await wait(200)
  const still = await r.at()
  // Only counts if the finger is still over it, and it was still on its way
  if (far(box, { x: 0, y: 0 }) > 6 && far(held, still) > 2)
    bad.push("cannot be caught while it settles")
  await r.close()

  // A mouse ends in the same place as a finger, though it also sends a click
  const ends = []
  for (const mouse of [false, true]) {
    const m = await open(n)
    const [x, y] = [m.info.x, m.info.y]
    if (mouse) {
      await m.page.mouse.move(x, y)
      await m.page.mouse.down()
      await m.page.mouse.move(x + go.x * 90, y + go.y * 90, { steps: 8 })
      await wait(100)
      await m.page.mouse.up()
    } else {
      await m.down()
      await m.by(go.x * 90, go.y * 90)
      await wait(100)
      await m.up()
    }
    await wait(900)
    ends.push(await m.at())
    await m.close()
  }
  if (far(ends[0], ends[1]) > 12)
    bad.push("a mouse ends somewhere else than a finger")

  // The other way belongs to the page
  if (info.axis !== "any") {
    const s = await open(n)
    await s.down()
    await s.by(go.y * 60, go.x * 60)
    const scrolled = await s.page.evaluate(() => window.__scrolled())
    const went = far(await s.at(), { x: 0, y: -scrolled })
    // A hand-written one that follows this way too is meant to go any way
    if (went > 4 && (info.axis || went < 40))
      bad.push("moves when the finger goes the other way")
    await s.cancel()
    await s.close()
  }
  return { name: info.name, bad }
}

const look = await browser.newPage({ viewport: SIZE })
await look.goto(url)
await look.waitForTimeout(400)
const count = await look.locator(handle).count()
await look.close()
if (!count) {
  console.log(`Nothing matches ${handle}`)
  await browser.close()
  process.exit(1)
}

// A few at a time: more would slow the frames being measured
const results = []
let next = 0
await Promise.all(
  Array.from({ length: 3 }, async () => {
    while (next < count) {
      const n = next++
      results[n] = await check(n)
    }
  })
)
await browser.close()

const tried = results.filter(Boolean)
const wrong = tried.filter((r) => r.bad.length).length
for (const { name, bad } of tried) {
  console.log(bad.length ? `✗ ${name}` : `✓ ${name}`)
  for (const b of bad) console.log(`    ${b}`)
}
if (tried.length < count)
  console.log(
    `- ${count - tried.length} hidden, not tried. Show them with --click`
  )
console.log(
  wrong ? `\n${wrong} of ${tried.length} need work` : `\n${tried.length} fine`
)
process.exit(wrong ? 1 : 0)
