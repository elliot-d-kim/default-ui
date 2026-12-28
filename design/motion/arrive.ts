import { SPEED, calm } from "@/components/app/feel"

/**
 * A whole screen comes back into sight (e.g., home, after an app closes). It
 * settles into place from slightly small, out of `from`, the thing that was
 * opened, when that is still there. Long enough to see, and never in the way:
 * the screen can be used from the first frame.
 */
export function arrive(screen: HTMLElement, from?: Element | null) {
  for (const a of screen.getAnimations()) if (a.id === "arrive") a.cancel()
  const box = screen.getBoundingClientRect()
  const on = from?.isConnected ? from.getBoundingClientRect() : null
  const x = on ? on.x + on.width / 2 - box.x : box.width / 2
  const y = on ? on.y + on.height / 2 - box.y : box.height / 2
  const small = calm() ? 1 : 0.92
  const a = screen.animate(
    [
      {
        opacity: 0,
        transform: `scale(${small})`,
        transformOrigin: `${x}px ${y}px`,
      },
      { opacity: 1, offset: 0.45 },
      { transform: "none", transformOrigin: `${x}px ${y}px` },
    ],
    {
      duration: SPEED.screen * 1000,
      easing: "cubic-bezier(0.22, 1, 0.36, 1)",
    }
  )
  a.id = "arrive"
  return a
}

/** The other way: a screen goes back into the thing that opened it. */
export function leave(screen: HTMLElement, to?: Element | null) {
  for (const a of screen.getAnimations()) if (a.id === "arrive") a.cancel()
  const box = screen.getBoundingClientRect()
  const on = to?.isConnected ? to.getBoundingClientRect() : null
  const x = on ? on.x + on.width / 2 - box.x : box.width / 2
  const y = on ? on.y + on.height / 2 - box.y : box.height / 2
  screen.style.pointerEvents = "none"
  const a = screen.animate(
    [
      { opacity: 1, transform: "none", transformOrigin: `${x}px ${y}px` },
      {
        opacity: 0,
        transform: `scale(${calm() ? 1 : 0.92})`,
        transformOrigin: `${x}px ${y}px`,
      },
    ],
    {
      duration: SPEED.press * 1000,
      easing: "ease-out",
      fill: "forwards",
    }
  )
  a.id = "arrive"
  return a
}
