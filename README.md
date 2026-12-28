# default-ui

A default design system for coding agents: stock [shadcn/ui](https://ui.shadcn.com) in the Nova style, rules an agent follows, checks that enforce them, a catalog of design references, and a motion system.

## Use it

Tell your agent:

> Use https://github.com/elliot-d-kim/default-ui for all UI work. Read its AGENTS.md first.

To make that permanent, put the same line in the agent's global instructions (e.g., `~/.claude/CLAUDE.md` or `~/.codex/AGENTS.md`).

## What is in it

| Install | What it adds | Source |
|---|---|---|
| `default-ui` | Rules and a lint check | [design/](design/design-system.md) |
| `ui-references` | Reference catalog and a skill for choosing a direction | [design/ui-references/](design/ui-references/catalog.md) |
| `default-ui-motion` | Speeds, transitions, scrolling, gestures, and checks that film and drag the real page | [design/motion/](design/motion/motion.md) |
| `default-ui-haptics` | Vibration for Android apps | [design/motion/android/](design/motion/android/Haptics.kt) |

Each installs with `npx shadcn@latest add elliot-d-kim/default-ui/<name>`. The catalog links to other people's work and holds none of it.
