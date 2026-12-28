---
name: ui-references
description: A catalog of saved design references for creative direction. Use when brainstorming what a consumer-style app could look and feel like, when exploring several design ideas, or when asked for inspiration for one part of an interface. Not for routine UI work or straightforward input/output SaaS screens, where the design system alone is enough.
---

# UI references

The references are for choosing a direction, not for decorating. `.claude/rules/design-system.md` applies throughout, including its lint check.

## Which way to use it

- **A direction for a whole app:** consumer-style app, or the user wants to explore ideas. Follow "Brainstorm"
- **One part of an app:** the user asked for inspiration for it (e.g., "make the filter bar more interesting"). Follow "One part"
- **Neither:** stop here and build with the design system alone

## Brainstorm

1. Read all of [catalog.md](catalog.md)
2. Before building, propose three directions that differ in idea, not only in color. For each:
   - The idea in one sentence, tied to what this app does
   - The one moment that carries it
   - The references it borrows from, with links, and what it takes from each
   - What stays plain
3. Let the user pick or mix. If they asked you not to stop, pick one and say why
4. Write the choice to `DIRECTION.md` in the project root: the idea, the moment, the references used, what stays plain
5. Build it. From here on, follow `DIRECTION.md`. Go back to the catalog only when the user asks for new ideas

The chosen direction may change the theme tokens (color, type, radius, shadow) in the theme CSS file and add components to `components/app/`. `components/ui/` stays stock.

## One part

1. Read the sections of [catalog.md](catalog.md) that match the part
2. Offer two or three ideas, each with its reference and what it would change
3. Build the one the user picks, in that part only. If `DIRECTION.md` exists, the idea has to fit it

## Restraint

- One signature moment per app. A second one needs the user's yes
- Something used many times a day stays instant and quiet, however good the reference is
- Take the idea from a reference, not its whole look
- If removing an effect loses no meaning or feedback, remove it
- Respect `prefers-reduced-motion`
