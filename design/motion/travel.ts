import { flushSync } from "react-dom"

/** Takes the mark off the travel that is under way. */
let settle = () => {}

/**
 * Makes a change while one thing moves from where it was to where it ends up
 * (e.g., a picture in a grid that becomes the large one). `find` is called
 * before and after the change, and returns that thing in each.
 */
function travel(change: () => void, find: () => HTMLElement | null) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches
  if (still || !document.startViewTransition) return change()

  settle()
  let marked: HTMLElement | null = null
  const mark = () => {
    marked?.style.removeProperty("view-transition-name")
    marked = find()
    marked?.style.setProperty("view-transition-name", "travel")
  }
  const done = () => {
    if (settle !== done) return
    settle = () => {}
    marked?.style.removeProperty("view-transition-name")
    delete document.documentElement.dataset.travel
  }

  mark()
  settle = done
  document.documentElement.dataset.travel = ""
  const transition = document.startViewTransition(() => {
    flushSync(change)
    mark()
  })
  // Skipped when another one starts. The change itself has still been made
  transition.ready.catch(() => {})
  transition.finished.finally(done)
}

export { travel }
