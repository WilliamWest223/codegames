# CodeGames

Learn to code from scratch by playing games.

CodeGames teaches **Python** and **JavaScript**, starting at "Hello, World!" and
going all the way through data structures, algorithms, and defensive security. You
learn by playing games where **the code is the game**. Everything runs right in your
browser, so there's no server lag. It works fully offline by default and saves your
progress locally, with optional cloud sync if you want it on more than one device.

> **Status:** Python and JavaScript, Regions 0–7 (238 levels per language, Green and
> Blue belts). There's also the **Web Pages side quest** (13 levels where you work with
> a live DOM in JS), the **Security side quest** (13 levels on defensive basics,
> hashing, and ciphers, ending with The Vault boss), the first two **Cyber Range Labs**
> (9 levels: rules of engagement, then fixing XSS and IDOR in made-up apps), and two
> **Creator Workshops** (custom Hangman word lists and Text Adventure engines).

## What's in it

- **Read before you write (PRIMM).** Before you code freeform, you predict outputs,
  investigate logic, put lines in order (Parsons puzzles), fill in blanks, and finish
  guided builds.
- **Sandboxed in the browser.** JavaScript runs inside isolated Web Workers. Python
  runs on Pyodide (WebAssembly) with memory isolated per run and an interrupt buffer
  to stop runaway loops.
- **Offline first, cloud sync if you want it.** Progress saves in your browser by
  default. You can sign in any time with a passwordless magic link or OTP to sync to
  Supabase across devices.
- **Spaced warm-ups and belts.** Warm-ups bring older concepts back based on how well
  you know them. You earn belt ranks (White → Yellow → Orange → Green → Blue) by
  building boss projects on your own.
- **Admin Information Center.** A telemetry console for authorized operators, with live
  Supabase round-trip latency, database counters, an in-browser WebAssembly sandbox
  benchmark runner, storage cache cleanup, and site-wide announcements (MOTD).

## Getting started

Requirements: **Node.js 22.12+**.

```bash
npm install
npm run dev          # Start web app → http://localhost:5173
npm run typecheck    # Typecheck all workspaces strictly
npm test             # Run unit & curriculum tests (1,800+ tests)
npm run test:e2e     # Run Playwright end-to-end suite
npm run check:sinks  # Verify secure storage and DOM sink invariants
npm run build        # Production build
```

## Project structure

```
apps/
  web/          React + TypeScript + Vite front end
  runner/       Local server skeleton for future Java & C++ (127.0.0.1 only)
packages/
  shared/       Core TypeScript types, level definitions, and contracts
  runtime/      Sandboxed code execution (JS Web Worker, Pyodide WASM, robot simulation)
  curriculum/   Concept map, levels, mastery progression, and validation tests
e2e/            Playwright end-to-end integration and security test suites
scripts/        Verification tools (sink invariants, screenshots, export scripts)
```

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the web dev server |
| `npm run typecheck` | Run the TypeScript compiler check across all packages |
| `npm test` | Run all unit tests and verify every level solution in both languages |
| `npm run test:e2e` | Run the Playwright end-to-end browser tests |
| `npm run check:sinks` | Check that no forbidden storage or DOM sinks exist in the source |
| `npm run build` | Build for production, with fonts and workers bundled |

## Privacy and security

- No third-party trackers or ads.
- Local by default: if you play as a guest, nothing goes to the cloud.
- Hardened sandbox: isolated worker execution, a strict Content Security Policy (CSP),
  Cross-Origin Embedder/Opener Policies (COOP/COEP), and no secrets in the client.
- Role-based access control: admin actions require cryptographic token verification
  and Row-Level Security (RLS) in Supabase.
