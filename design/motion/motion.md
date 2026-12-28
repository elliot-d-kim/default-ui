# Motion

This project has the motion layer installed. It adds to `design-system.md`, which still applies.

**Setup, once:** import `components/app/motion.css` in the theme CSS file, after Tailwind (e.g., `@import "./components/app/motion.css";` in `src/index.css`).

## When to animate

- **Animate a change of state** the user needs to notice: something arrived, finished, opened, moved or failed
- **Do not animate** page load, decoration, anything triggered by a keyboard shortcut, or an action repeated all day (e.g., row hover, switching tabs)
- If removing the motion loses no meaning or feedback, remove it

## What to use

- `Reveal` (`components/app/reveal.tsx`): something opens, closes or joins a list
- `Swap` (`components/app/swap.tsx`): an icon or label changes in place (e.g., spinner to check)
- `press`: press feedback on our own clickable elements, never on shadcn's `Button`
- `Roll` (`components/app/roll.tsx`): a time, count or price changes to another. On a canvas: `createRoll` and `rollText` (`components/app/roll-canvas.ts`)
- `travel` (`components/app/travel.ts`): one thing goes from one place to another (e.g., a picture in a grid becomes the large one, and goes back). One thing at a time, only after a press

For anything a finger drags, pulls, swipes, slides or scrolls, and for vibration, follow `gestures.md`.

For anything else, use the tokens in `components/app/motion.css`:

- `ease-enter` for what arrives or moves, `ease-exit` for what leaves. Never `ease-in`, `ease-in-out` or `linear`, except for a spinner or progress
- Name the properties that change (`transition-colors`, `transition-opacity`), never `transition-all`

## Speeds

There are three, by how far something goes. Never write another number: uneven speeds are what makes an app feel unfinished.

| | In code (`components/app/feel.ts`) | In CSS |
|---|---|---|
| Under a finger: a press, a highlight, a stop | `SPEED.press` | `duration-quick`, `duration-base` |
| Changes in place, or goes a short way | `SPEED.move` | `duration-slow` |
| A sheet, a page, a whole screen | `SPEED.screen` | `duration-travel` |

`createSpring` moves a number at these speeds and can be sent elsewhere halfway. `feel.ts` needs no React, so canvas, WebGL and plain pages use it too.

## Always move, never jump

- **Nothing appears, vanishes or changes place in one frame.** That includes the rest of a group when one is picked: put `motion-recede` on the group, `data-recede` while one is held and `data-on` on that one
- **Nothing crosses.** When a group gets another order or shape (e.g., favorites become a full list), use `regroup` (`components/app/regroup.ts`), or `plan` while a finger leads it. They travel together if all have a clear way, or fade out and in as one group if not
- **Coming back can be seen.** Returning to a screen uses `arrive`, and what covered it uses `leave` (`components/app/arrive.ts`), out of and into the thing that was opened
- **Pictures and words keep their shape.** Scale both sides alike and crop, never stretch, also in the middle of a swipe
- **What did not change does not move.** When a minute passes, only the digits that differ do. Changing a theme or a setting never restarts something that is running
- **At rest, and when covered by another app, everything is still.** Inside a native app, call `setAway` when it is covered and when it is back
- **The phone's own tilt is barely noticed:** always `createLean`

## Loading

- **Be ready before it is needed.** Prepare what one swipe or press can reach (the next and the previous one, not all of them), out of sight, and keep it once it has been seen
- **A still that becomes the real thing must not be noticed.** It is the real thing's own first frame, at the same size, crop, colors and time of day. Use `handOver` (`components/app/ready.ts`): the real one starts beneath it, and the still goes only once that is drawn, not when it has loaded. If a still can't match, use a plain surface in the right color instead
- **Then it may move.** Nothing animates until the real one is on screen, so it never starts twice
- **Answer the press at once.** Open the surface in the same frame and let late content fade in. Never hold back the movement to wait for content
- **A spinner or skeleton only after 200 ms, and then for at least 400:** `withWait`. A skeleton has the shape of what comes, so nothing shifts
- **Its size comes from the layout,** never from what loads or from the keyboard. A preview is `inert`, and a fixed size: a keyboard that opens must not resize it
- **A preview shows the thing itself,** without circles for taps or a cursor

## Rules

- Numbers that count up use `tabular-nums`, so they do not jitter
- Going back undoes the way in: same path, same place, same scroll position
- Use CSS transitions, not keyframes, for anything the user can interrupt
- Hover effects need a pointer that hovers. Tailwind's `hover:` already checks this
- `components/ui/` keeps shadcn's own motion. Do not edit it
- Check the screen once with reduced motion turned on. Every state must still be clear

## Before you call it done

1. `npx eslint -c motion.eslint.mjs .` finds speeds and drags written by hand
2. `node motion-check.mjs <url> --do "click <selector>" --do "..."` films every frame and names what jumps, vanishes, crosses, stretches, takes too long, moves at rest or stops dead at the end of a scroll. Give it one `--do` for each way in and each way back. Add `--frame "<selector>"` for what is inside an iframe. It needs Playwright, and does not see inside a canvas
