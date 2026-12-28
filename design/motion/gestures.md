# Gestures

For anything a person drags, pulls, swipes or slides. Adds to `motion.md` and `design-system.md`.

**Never write a drag by hand.** Every value for the feel is in `components/app/feel.ts`. Change it there, never in one place on its own.

## Pick the piece

| The person wants to | Use |
|---|---|
| Scroll, flick through pages or cards, or run a scale under a marker | The browser's own scrolling, with `snap-x snap-mandatory` and `snap-center`. Never a drag |
| Open or close a panel from an edge | shadcn's `Drawer`, with `snapPoints` for halfway |
| Set a number | shadcn's `Slider` |
| Pick one of a few choices | `Slide` (`components/app/slide.tsx`) |
| Reach the actions on a row | `Swipe` (`components/app/swipe.tsx`) |
| Put a list in order | `Reorder` (`components/app/reorder.tsx`) |
| Pull a page or notice away | `Pull` (`components/app/pull.tsx`) |
| Do something that must not happen by accident | `PullButton` (`components/app/pull.tsx`) |
| Resize a panel | shadcn's `Resizable` |
| See options for something by holding it | shadcn's `ContextMenu` |
| Anything else | `useDrag` (`components/app/drag.ts`) |

## What `useDrag` already does

Do not add these again: following the finger exactly, starting after 8px without a jump, leaving the other direction to the page, flicks, settling at the finger's speed without a bounce, being caught on the way, resistance past the end, extra fingers, calls and Escape cancelling it, not counting the end of a drag as a tap, trackpads, and reduced motion.

## What you still have to decide

- **Show it can be dragged** before anyone touches it: a handle, a part of the next thing in view, or the word for what happens. If someone new could not say where to begin, it is not clear enough
- **A tap must get there too.** Everything a drag does also has a button, or a tap that leads to it. This is required by WCAG 2.5.7, and a keyboard shortcut alone does not count
- **Show what letting go will do** while there is still time to go back. `data-past` is on the element from the moment it would act: change the word or its color there, not after
- **Letting go never does more than the drag showed.** It does not open or start something the finger only passed
- **Hard to undo** (e.g., stop, delete, pay): `flick={false}` or `PullButton`, so only the distance counts. Never a timed hold
- **Easy to undo** (e.g., close, reveal): keep the flick. Do not make people drag the whole way
- **Every way in and out is one movement.** The close button, Escape and whatever opens it move the thing along the same path as the drag, never a cut. With `Pull` they only change `open`
- **What it covers is already there** while it is pulled, not swapped in after it has gone
- **Easy to see in dark as well.** What is lifted or slides needs its own lighter surface there, because shadows do not show. Look at it mid-drag in both
- **Within reach:** drags start in the lower half of a phone screen where they can, and choices stay within about 100px of the thumb
- **Clear of the edges:** nothing to grab within 24px of the left and right edges, where the phone's own Back begins, or under a camera cutout. Use `env(safe-area-inset-*)`
- **A vertical drag never sits on something that scrolls.** Put it on a handle or header, or use `Drawer`
- **No scrolling when everything fits**
- **An axis with nowhere to go does not move.** If there is no page to the side, a sideways swipe does nothing at all
- **A hold and a drag never both happen.** Moving 8px ends the hold for good, and a hold that opened something ends the drag
- **Detents** (stops that hold on a little, like a pipette's): `grip: 0.8` with `settle: SPEED.press`, for a few distinct choices or levels. None for a smooth value. Outside `useDrag`, use `detent` from `feel.ts`

## Scrolling

- **No hard stop, anywhere.** Every list, page and row gets `softScroll` (`components/app/soft-scroll.ts`), or `createScroll` when you draw it yourself. Give `createScroll` a `rest` when it must stop on a row
- **A scroll never carries on into the next thing.** To go past an end (e.g., pull a list down to close it), the finger begins at that end and pulls `FEEL.leave`: that is `onLeave`. When you draw both places yourself (e.g., a home and the list above it), use `createGate`

## Vibration

- **Name what happened, not how it feels.** Android apps install `default-ui-haptics` and connect it: `setTick` in `feel.ts` for what the pieces do, `play` for the rest

| | When | Android's own | Pulse |
|---|---|---|---|
| `PASS` | A row, letter or number goes by. In a page, through `createPass` | Texture tick | 10ms, half strength |
| `STOP` | It lands on a detent, or letting go would now act | Tick | 10ms |
| `PRESS` | Something was chosen. Not for every button | Click | 20ms |
| `HOLD` | A press became a hold, or something was picked up | Heavy click | 30ms |
| `DONE` | What was asked for has happened | Click | 20ms |
| `NO` | It can't be done | Double click | 30ms, 100ms pause, 30ms |

These are what Android 12 plays for the same events, so keep them unless the person using the app asks for others. Apple's guidelines draw the same lines: a selection tick while values change, an impact when something snaps into place, a notification for an outcome.

- **One thing the hand does is felt once.** Opening an app after a press doesn't buzz again. `Haptics.kt` leaves out what follows within 300ms, unless it is stronger
- **The more often it comes, the weaker it is**
- **A covered app never vibrates.** What resets itself under an opened app stays silent: `setAway` for the page, `covered` in `Haptics.kt`
- **On the frame it is seen,** never after an animation or an answer from elsewhere
- **Three strengths at most.** They need a ratio of 1.4 to feel different, and two pulses need 50ms between them to feel like two
- **A reminder or alarm uses a `Pattern`:** separate pulses that start and end softly, never one long buzz. `TWO` is the default, Android's own for a notification. The person can choose another, and choosing plays it once. The screen itself stays still, since the phone already moves
- **The person can turn it off.** Android's own switch counts, unless the app has one
- Judge vibration only in the installed app on the phone. In a browser it is an extra that may not be felt at all, and iPhones and computers have none there

## Before you call it done

1. `npx eslint -c motion.eslint.mjs .` finds drags written by hand
2. `node drag-check.mjs <url>` drags everything on the page with a real touch in Chromium and names what feels wrong. It needs Playwright. For something that opens first, add `--click "<selector>"`
3. Say plainly that it has not been felt on a phone, unless it has. Weight and haptics can only be judged there
