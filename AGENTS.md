# AGENTS.md

Project: Pirin Golf. TypeScript 7 + Vite + PlayCanvas 2.x browser game.

## Tooling

Use pnpm for every package command. All dependencies must stay at their latest
version (`pnpm up --latest`).

Tools:

- Formatter: Prettier (`pnpm format:write`)
- Linter: oxlint (`pnpm lint`, `pnpm lint:fix`)
- Type checker: TypeScript (`pnpm typecheck`)
- Tests: Vitest (`pnpm test`)
- Build: Vite (`pnpm build`)
- Version control: Jujutsu (jj), colocated with git

## Rules for every step

1. Run the full check suite before every commit:
   `pnpm format && pnpm lint && pnpm typecheck && pnpm test`
   Fix every failure. Do not commit red output.
2. Run `pnpm build` before every commit that changes app code.
3. Make one jj commit per logical change, after checks pass:
   `jj commit -m "<type>: <summary>"`
   Use Conventional Commits types: `feat`, `fix`, `chore`, `test`, `docs`,
   `refactor`.
4. Keep the working copy empty: run `jj status` and confirm no changes are left
   uncommitted after each step.
5. When adding or updating dependencies, use pnpm and pick the latest stable
   version.

## Project layout

- `index.html` — page shell with the PlayCanvas canvas
- `src/main.ts` — PlayCanvas setup and bounce animation loop
- `src/bounce.ts` — pure bounce physics used by the renderer
- `src/bounce.test.ts` — Vitest tests for the physics
