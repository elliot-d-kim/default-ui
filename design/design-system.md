# Design system

This project uses stock shadcn/ui. `components.json` names the current style. Another design system named by the user or the project's own docs wins over this file.

## Building

- Look for an existing component before writing markup: `npx shadcn@latest add <name>`
- Change a component's look through its `variant` and `size` props
- Use `className` on components for layout only (width, margin, grid placement)
- Use named theme colors (`text-muted-foreground`), never palette colors (`text-zinc-500`)
- Page headings use `font-heading`, so they change with the style
- No middle dots (`·`) between items; use columns, line breaks or plain punctuation

## Where code goes

- `components/ui/`: shadcn's files. A style swap overwrites them, so leave them stock
- `components/app/`: our components, composed from the ones above
- New meaning needs a new color (e.g., success): add a token to the theme CSS file and use it from `components/app/`

## Plain or expressive

- **Plain is the default,** and the right choice for straightforward input/output SaaS-style apps. Do not add showy motion or decoration nobody asked for
- **Use the `ui-references` skill** to brainstorm a consumer-style app or explore ideas before building, or when the user asks for inspiration for one part. If it is missing: `npx shadcn@latest add elliot-d-kim/default-ui/ui-references`
- **Motion is opt-in.** Only when the user asks for it, or a chosen direction needs it: `npx shadcn@latest add elliot-d-kim/default-ui/default-ui-motion`, then follow `.claude/rules/motion.md`
- **If `DIRECTION.md` exists,** a direction was already chosen. Follow it

## Polish

If Emil Kowalski's skills are installed, use them for motion, gestures and stress tests in our own code. Inside `components/ui/`, shadcn wins: do not "fix" its transitions, press states or toast component.

## Before finishing

Run both and fix every error. Never add a disable comment to pass.

```
npx eslint -c design-system.eslint.mjs .
npm run build
```

## Swapping the style

1. Commit, then branch from the last commit where `components/ui/` was stock
2. `npx shadcn@latest apply <style> -y` (e.g., `luma`, `sera`; `nova` is the default)
3. Commit and merge into the working branch, so any local component edits survive
4. Update icon imports in our code if `iconLibrary` changed in `components.json`
5. Run the checks above, then look at the pages at desktop and phone width (wider labels can overflow a tab bar)
