/**
 * The feel of everything that moves, in one place. No React and no DOM needed,
 * so a canvas, WebGL or plain page uses the same numbers as a component.
 * Change a value here and everything built on it follows.
 */

/**
 * Seconds for a spring, by how far something goes. Nothing else is needed: a
 * number that is not one of these is what makes an app feel uneven.
 * motion.css has the steps for CSS transitions.
 */
export const SPEED = {
  /** Under a finger: a press, a highlight, a tick. */
  press: 0.2,
  /** Something changes in place, or goes a short way. */
  move: 0.35,
  /** A sheet, a page or a whole screen. */
  screen: 0.45,
}

/** Dragging and scrolling. Distances in px, times in seconds, speeds in px/s. */
export const FEEL = {
  /** Less than this is a tap, or a hand that is not quite still. */
  slop: 8,
  /** Let go faster than this and it goes on to the next stop. */
  flick: 500,
  /** How far ahead a flick is read, so a hard one can pass a stop. */
  ahead: 0.1,
  /** How long it takes to settle. Lower is snappier. It never bounces. */
  settle: SPEED.move,
  /** How much still follows the finger past the end. */
  give: 0.55,
  /** How far past the end a scroll that runs into it goes, at most. */
  over: 72,
  /** How quickly a scroll that was let go slows down, per second. */
  drag: 2,
  /** How far past the end it takes to go on to what lies beyond it. */
  leave: 96,
}

/**
 * How strong each vibration is, 0 to 1. What repeats must be the weakest: a
 * list going by is felt, never noticed.
 */
export const TOUCH = {
  /** A row, letter or number goes by. */
  pass: 0.3,
  /** It lands on a stop, or letting go would now act. */
  stop: 0.45,
  /** Something was pressed or done. */
  press: 0.6,
  /** Something was picked up. */
  hold: 0.9,
}

/** Covered by another app. See `setAway`. */
let away = false

let play = (strength: number) => {
  // A browser has no strength, only a length, and under 10 ms is not felt. It
  // also stays silent until the page has had one full tap or drag
  if (navigator.userActivation?.hasBeenActive)
    navigator.vibrate?.(Math.round(6 + strength * 30))
}
/** Vibrates, where the device can. Never while the app is covered: `setAway`. */
export const tick = (strength: number = TOUCH.stop) => {
  if (!away) play(strength)
}
/** For an app's own vibration, inside a native shell. The strength is final. */
export const setTick = (with_: (strength: number) => void) =>
  void (play = with_)

/** What the phone's own movement may do. It should barely be noticed. */
export const LEAN = {
  /** Degrees something turns, at most. Or px it moves. */
  most: 2,
  /** Tilts smaller than this, in degrees, are a hand that is not quite still. */
  still: 1.5,
  /** Degrees of tilt that reach `most`. */
  full: 25,
  /** Seconds to catch up. Slow, so it drifts and never follows. */
  time: 0.9,
}

export const calm = () =>
  typeof matchMedia === "function" &&
  matchMedia("(prefers-reduced-motion: reduce)").matches

/**
 * The last few px of a spring take as long as the rest, and look like standing
 * still. Within this much of the way it counts as there, so a tap is a tap.
 */
export const THERE = 0.03

/** Past `size` it follows less and less, and never stops dead. */
export const stretch = (over: number, size: number) =>
  (over * size * FEEL.give) / (size + FEEL.give * Math.abs(over))

/**
 * A detent: the small resistance that holds something at each stop, like the
 * stops of a pipette. `t` is how far the finger is from one stop (0) to the next
 * (1), and what comes back is how far the thing has come. `grip` is 0 to 0.9.
 * Give a tick when it lands on a stop, never in between.
 */
export const detent = (t: number, grip = 0.8) =>
  t - (grip * Math.sin(2 * Math.PI * t)) / (2 * Math.PI)

/**
 * Where a spring is `t` seconds after leaving `from` at `speed`, on its way to
 * 0. Exact at any frame rate, and it never swings past.
 */
export function settleAt(from: number, speed: number, time: number, t: number) {
  const w = (2 * Math.PI) / time
  // Faster than this towards 0 would run past it
  const v =
    from > 0
      ? Math.max(speed, -w * from)
      : from < 0
        ? Math.min(speed, -w * from)
        : speed
  const b = v + w * from
  const fade = Math.exp(-w * t)
  const at = (from + b * t) * fade
  return { at, speed: b * fade - w * at }
}

/** Everything on its way now, with what puts it at its end. */
const going = new Set<() => void>()
/**
 * Tell it when the app is covered by another (true) and seen again (false).
 * What was moving is then simply there, so coming back never shows an old frame
 * or the rest of a movement nobody saw, and nothing vibrates. A browser tab does this by itself.
 */
export function setAway(is: boolean) {
  away = is
  if (is) for (const end of [...going]) end()
}
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => setAway(document.hidden))

/**
 * A number that moves. `to` glides from wherever it is now, at the speed it has
 * now, so it can be sent somewhere else halfway. `set` puts it under a finger.
 */
export function createSpring(
  value: number,
  on: (value: number) => void,
  time: number = SPEED.move
) {
  let goal = value
  let speed = 0
  let frame = 0
  let from = 0
  let push = 0
  let start = 0
  let long = time
  const end = () => {
    cancelAnimationFrame(frame)
    going.delete(end)
    value = goal
    speed = frame = 0
    on(value)
  }
  const step = (now: number) => {
    const s = settleAt(from, push, long, Math.max(0, now - start) / 1000)
    // Close enough for px as well as for 0 to 1
    const near = Math.max(
      1e-4,
      (Math.abs(from) + (Math.abs(push) * long) / 6) * 1e-3
    )
    if (Math.abs(s.at) < near && Math.abs(s.speed) < near * 20) return end()
    value = goal + s.at
    speed = s.speed
    frame = requestAnimationFrame(step)
    on(value)
  }
  return {
    get value() {
      return value
    },
    get goal() {
      return goal
    },
    get speed() {
      return speed
    },
    get moving() {
      return frame !== 0
    },
    /** To the eye it is there, though the last few px still settle. */
    get there() {
      return !frame || Math.abs(value - goal) <= Math.abs(from) * THERE
    },
    to(next: number, at = speed) {
      cancelAnimationFrame(frame)
      goal = next
      from = value - next
      push = at
      long = calm() ? time / 3 : time
      if (away || (!from && !push)) return end()
      going.add(end)
      start = performance.now()
      frame = requestAnimationFrame(step)
    },
    set(next: number) {
      goal = next
      end()
    },
  }
}

/**
 * A scroll of your own, for a canvas or a list that is moved by hand. It runs on
 * after it is let go, slows down, and goes softly past either end. For a normal
 * scrolling element use `softScroll`, which leaves the scrolling to the browser.
 */
export function createScroll(
  on: (at: number) => void,
  range: () => { min: number; max: number; size: number },
  /** The nearest place it may come to rest, e.g. on a row. Without it, anywhere. */
  rest?: (at: number) => number
) {
  let raw = 0
  let speed = 0
  let frame = 0
  let last = 0
  let goal: number | null = null
  const shown = () => {
    const { min, max, size } = range()
    return raw < min
      ? min + stretch(raw - min, size)
      : raw > max
        ? max + stretch(raw - max, size)
        : raw
  }
  const spring = createSpring(0, (v) => {
    raw = v
    on(v)
  })
  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
    speed = 0
    going.delete(land)
  }
  /** Covered on its way: it is where it would have come to rest. */
  const land = () => {
    const { min, max } = range()
    const at = goal ?? raw + speed / FEEL.drag
    stop()
    spring.set(Math.min(max, Math.max(min, at)))
  }
  const run = (now: number) => {
    const { min, max } = range()
    const dt = Math.min(0.034, Math.max(0.001, (now - last) / 1000))
    last = now
    speed *= Math.exp(-FEEL.drag * dt)
    raw += speed * dt
    const end = raw < min ? min : raw > max ? max : null
    if (end !== null) {
      const v = overshoot(speed)
      stop()
      spring.set(end)
      return spring.to(end, v)
    }
    if (Math.abs(speed) < (goal === null ? 8 : 40)) {
      const v = speed
      stop()
      if (goal === null) return
      spring.set(raw)
      return spring.to(goal, v)
    }
    on(raw)
    frame = requestAnimationFrame(run)
  }
  return {
    get value() {
      return spring.moving ? spring.value : shown()
    },
    /** The finger is down. Catches it wherever it is. */
    hold() {
      stop()
      const { min, max, size } = range()
      const at = spring.moving ? spring.value : raw
      spring.set(at)
      // From what is seen back to where the finger would have to be
      const back = (o: number) =>
        (o * size) / (FEEL.give * Math.max(1, size - Math.abs(o)))
      raw =
        at < min ? min + back(at - min) : at > max ? max + back(at - max) : at
    },
    by(d: number) {
      raw += d
      on(shown())
    },
    /** Let go at `v` px/s. */
    release(v: number) {
      const { min, max } = range()
      const at = shown()
      if (raw < min || raw > max) {
        spring.set(at)
        return spring.to(raw < min ? min : max, 0)
      }
      goal = null
      if (rest) {
        const far = raw + v / FEEL.drag
        const to = Math.min(max, Math.max(min, rest(far)))
        const pace = (to - raw) * FEEL.drag
        // Runs past an end: that end is where it rests
        if (far >= min && far <= max) {
          // Too short a way, or too far from what the hand did, to run on
          if (Math.abs(v) < 200 || pace / v < 0.7 || pace / v > 1.4) {
            spring.set(at)
            return spring.to(to, v)
          }
          goal = to
          v = pace
        }
      }
      if (Math.abs(v) < 40) return
      speed = v
      going.add(land)
      if (away) return land()
      last = performance.now()
      frame = requestAnimationFrame(run)
    },
    to(at: number) {
      stop()
      spring.set(shown())
      spring.to(at)
    },
    set(at: number) {
      stop()
      spring.set(at)
    },
  }
}

/**
 * From one place to another with nothing between, e.g. a home and the list above
 * it. It holds, gives a little, and past `FEEL.leave` it is free and catches up
 * with the finger. Let go before that and it goes back, unless it was a flick.
 *
 * `far` is how far apart they are. `on` gets where it is, 0 to `far`.
 */
export function createGate(on: (at: number) => void, far: () => number) {
  let way = 0
  let free = false
  let from = 0
  let at = 0
  const show = (v: number) => on((at = v))
  const spring = createSpring(0, show, SPEED.screen)
  const behind = createSpring(0, () => free && follow(), SPEED.press)
  const follow = () => {
    const size = far()
    const d = way * (from ? -1 : 1)
    const gone =
      d <= 0 ? stretch(d, size) : free ? d - behind.value : stretch(d, size)
    const past = gone > size ? size + stretch(gone - size, size) : gone
    show(from ? size - past : past)
  }
  return {
    get value() {
      return at
    },
    /** The finger is down. Caught on the way, it is free at once. */
    hold() {
      const size = far()
      spring.set(at)
      const between = at > size * THERE && at < size * (1 - THERE)
      from = between || at < size / 2 ? 0 : size
      free = between
      // Nearly there still goes on from what is seen
      const off = Math.max(0, from ? size - at : at)
      const back = (off * size) / (FEEL.give * (size - off))
      way = between ? at : from ? -back : back
      behind.set(0)
    },
    /** The finger moved `d` px, towards the other place when positive. */
    by(d: number) {
      way += d
      const gone = way * (from ? -1 : 1)
      if (!free && gone >= FEEL.leave) {
        free = true
        tick(TOUCH.stop)
        behind.set(gone - stretch(gone, far()))
        behind.to(0)
      }
      follow()
    },
    /** Let go at `v` px/s. Returns where it goes, 0 or `far`. */
    release(v: number) {
      const size = far()
      const quick = Math.abs(v) > FEEL.flick
      // A flick that began at one of the two goes over as well. What never goes
      // over is a scroll that only ran into the end
      const over = quick && v > 0 === (from === 0) && way * v > 0
      const to = free
        ? quick
          ? v > 0
            ? size
            : 0
          : from
            ? 0
            : size
        : over
          ? size - from
          : from
      free = false
      behind.set(0)
      spring.set(at)
      spring.to(to, to === from ? 0 : v)
      return to
    },
    to(place: "start" | "end") {
      spring.set(at)
      spring.to(place === "start" ? 0 : far())
    },
  }
}

/** The speed to leave an end with, so it goes at most `FEEL.over` past it. */
export function overshoot(speed: number, time: number = SPEED.move) {
  const most = FEEL.over * ((2 * Math.PI) / time) * Math.E
  return (speed / (Math.abs(speed) + most)) * most
}

/**
 * What the phone's tilt becomes: at most `LEAN.most`, slowly, and nothing for a
 * hand that is not quite still. Feed it degrees away from how the phone is
 * usually held. It moves on its own to follow, and stops when it has.
 */
export function createLean(on: (x: number, y: number) => void) {
  const ease = (deg: number) => {
    const over = Math.max(0, Math.abs(deg) - LEAN.still)
    const t = Math.min(1, over / (LEAN.full - LEAN.still))
    return Math.sign(deg) * Math.sin((t * Math.PI) / 2) * LEAN.most
  }
  const show = () => on(x.value, y.value)
  const x = createSpring(0, show, LEAN.time)
  const y = createSpring(0, show, LEAN.time)
  return (dx: number, dy: number) => {
    if (calm()) return
    // Only for a real change, so it comes to rest
    if (Math.abs(ease(dx) - x.goal) > 0.05) x.to(ease(dx))
    if (Math.abs(ease(dy) - y.goal) > 0.05) y.to(ease(dy))
  }
}

/**
 * Lets through a vibration for each thing that goes by, but never a buzz: the
 * quicker they come, the weaker, and at most about 16 a second.
 */
export function createPass(play: (strength: number) => void) {
  let last = 0
  return () => {
    const now = performance.now()
    const gap = now - last
    if (gap < 60) return
    last = now
    play(TOUCH.pass * Math.min(1, 0.6 + gap / 600))
  }
}
