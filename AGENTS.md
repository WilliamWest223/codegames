<!-- project-scaffold:begin -->
# codegames
Learn to code from the ground up by playing games: Python and JavaScript in the browser (React + Vite + TypeScript, npm workspaces).

## Commands (repo root, Node >= 22.12)
- Install: `npm ci --ignore-scripts` (the `prepare` script installs a git hook via simple-git-hooks)
- Dev: `npm run dev` (web, :5173)
- Lint: `npm run lint`
- Typecheck (per workspace): `npm run typecheck --workspaces --if-present`
- Test (per workspace): `npm run test --workspaces --if-present`
- Sink invariants: `npm run check:sinks`
- Build: `npm run build`
- E2E: `npm run test:e2e` (Playwright)
- Known: root `npm run typecheck` and `npm test` fail here because `api/` is not in this repo (they reference `api/tsconfig.json`); use the per-workspace forms above.

## Conventions the code can't show
- Layout: `apps/web` (front end), `apps/runner` (local Java/C++ runner), `packages/{shared,runtime,curriculum}`, `e2e/`, `scripts/`.
- Packages are consumed as TypeScript source; there is no per-package build step.
- Direct `localStorage`/`sessionStorage` use is limited to the store and backup adapters (`npm run check:sinks` enforces it).

## Never
- Add barrel `index.ts` files. Import from the file that defines the thing.
- Put secrets in code or in this file.
<!-- project-scaffold:end -->
