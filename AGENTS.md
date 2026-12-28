# For agents

Build every interface with stock shadcn/ui in the Nova style, unless the user or the project names another design system. This applies to a request that never mentions design.

## Set up a project

1. **New React app:** `npx shadcn@latest init --base base --preset nova --template vite --name <app> --no-monorepo -y`
2. **Any shadcn project without the rules:** `npx shadcn@latest add elliot-d-kim/default-ui/default-ui`. It writes `.claude/rules/design-system.md` and `design-system.eslint.mjs`
3. **Read the rules before writing UI,** and pass the check before calling the work done

If you do not load `.claude/rules/` and `.claude/skills/` by yourself (anything other than Claude Code), open the files there directly, and add a line to the project's `AGENTS.md` that points to them.

**Python templates and plain HTML:** use Basecoat's Nova style (`basecoat-css`), the same look without React. Follow [design/design-system.md](design/design-system.md) where it applies.

## Add more when the work calls for it

- **A consumer-style app, exploring ideas, or inspiration for one part:** `npx shadcn@latest add elliot-d-kim/default-ui/ui-references`, then follow `.claude/skills/ui-references/SKILL.md`. Straightforward input/output SaaS-style apps stay on the default alone
- **Motion, dragging, swiping or custom scrolling:** when the user asks for it or the chosen direction needs it, `npx shadcn@latest add elliot-d-kim/default-ui/default-ui-motion`, then follow `.claude/rules/motion.md` and `.claude/rules/gestures.md`. Never write a speed or a drag by hand. [A worked example](design/motion/example/agent-run.tsx)
- **Vibration in an Android app:** `npx shadcn@latest add elliot-d-kim/default-ui/default-ui-haptics`

If the install fails (e.g., a blocked network), clone this repository and copy the files to the `target` paths in [design/registry.json](design/registry.json). `~/` there means the project's root.

## Taste

- Keep copy in the interface short. No conversational sentences where a label will do
- Skills that push for a distinctive look (e.g., `frontend-design`) apply only when the user asks for one
