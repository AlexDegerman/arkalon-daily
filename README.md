# Arkalon Daily

A browser daily puzzle platform that I designed, directed and operate solo with LLM-generated code: five optional puzzles a day, one identical seeded challenge for every player, scored entirely on the server. One attempt per puzzle, resets at 00:00 UTC.

**Play:** [https://daily.rpsleague.fi](https://daily.rpsleague.fi/?utm_source=github) (free, no ads, no email or password)

<p align="center">
  <img src="./assets/daily-short.gif" width="280" alt="Arkalon Daily preview" />
  <br />
  <a href="https://network.rpsleague.fi/daily-long.mp4">Watch the full walkthrough with sound</a>
</p>

## At a glance

| | |
| --- | --- |
| Role | Solo creator: design, direction, playtesting, deployment and operations. The code is LLM generated. |
| Stack | Next.js 16 (App Router, Server Actions), TypeScript, Tailwind CSS v4, Zustand 5, PostgreSQL 17, Zod |
| Technical highlights | Deterministic daily seeds with no server tick, server-authoritative scoring, a solvability proof for generated puzzles, a 60 fps render path that bypasses React |
| Quality | 304 Vitest tests across 39 test files, CI on every push and pull request (type check, tests, build), health-checked Docker deploys |
| Status | Live in production with the complete feature set; more puzzle families are planned |
| AI use | Code, tests, text and graphics are LLM written, described in [How this was built](#how-this-was-built) |

---

## The game in one minute

Every day brings five optional puzzles, each testing a different skill. Everyone who opens a category on the same day gets the same challenge. You get one attempt per category, your score is computed on the server, and a score of 15 or higher counts as a solve and keeps your streak alive. Daily, weekly and all-time leaderboards rank players, and result cards can be shared as images. Missed days cannot be replayed, and nothing is mandatory.

| Puzzle | Skill | What you do | Variety |
| --- | --- | --- | --- |
| Recall | Working memory | Watch a glyph sequence, then reproduce it from memory over three rounds | 4 archetypes (standard, shuffled, reverse, nightmare) |
| Surge | Reflexes | Tap energy nodes for 60 seconds while avoiding red decoys, with a combo multiplier | 7 spawn patterns, 8 timing profiles |
| Cipher | Pattern reasoning | Deduce hidden rules and cycles across 7 to 12 rounds, one attempt each | 5 generators, 6 constraint rule classes |
| Strike | Timing accuracy | Fire when a moving reticle crosses the target window | 6 motion functions, including feints and stepper motion |
| Depths | Spatial deduction | Excavate a grid using numeric, directional, hot-cold or adjacency clues | 4 clue types, 8 deposit layouts |

<table>
  <tr>
    <td align="center"><strong>Recall</strong><br /><img src="./assets/recall-showcase.gif" width="150" alt="Recall" /></td>
    <td align="center"><strong>Surge</strong><br /><img src="./assets/surge-showcase.gif" width="150" alt="Surge" /></td>
    <td align="center"><strong>Cipher</strong><br /><img src="./assets/cipher-showcase.gif" width="150" alt="Cipher" /></td>
    <td align="center"><strong>Strike</strong><br /><img src="./assets/strike-showcase.gif" width="150" alt="Strike" /></td>
    <td align="center"><strong>Depths</strong><br /><img src="./assets/depths-showcase.gif" width="150" alt="Depths" /></td>
  </tr>
</table>

First contact with each category opens a Trial: a short explainer and a practice run on fixed seeds that never counts toward streaks or leaderboards. Also included: shareable public profiles with a per-category skill chart, three independent audio channels, an installable PWA and a spoken Arkalon voice using the browser's built-in speech synthesis.

---

## Engineering highlights

What the codebase does under the hood. This section describes the result of the LLM-generated build.

**1. Identical challenges for everyone, with no server tick**
Each day's seed comes from `HMAC-SHA256(secret, "YYYY-MM-DD:category")` and feeds `mulberry32`, a seeded 32-bit PRNG, entirely on the server. The raw seed never reaches the client. Each category has 15 base configurations, and continuous variation of timing, windows and speed produces 200+ distinct daily instances per category. If a generated challenge fails validation, it is re-seeded with a deterministic counter prefix (up to 20 attempts), so the accepted challenge is the same no matter how many retries it took. A VPS cron job at 00:00 UTC persists the day's puzzles before the first player arrives.
Evidence: tests loop every family across many seeds and assert that `generate(seed)` is pure, that different seeds diverge, and that deterministic retry with derived seeds works.

**2. Server-authoritative scoring**
Clients submit raw performance metrics, and the server recomputes the 0 to 100 score from scratch, so no client score is trusted. A database unique constraint enforces one attempt per player, date and category, and submissions are rate limited to 5 per minute.
Evidence: tests cover the five scoring formulas, payload schema rejection, puzzle-date enforcement, duplicate blocking through the unique-constraint error, rate limiting, and that the seed is never exposed to clients.

**3. Puzzles that are provably solvable**
Every generated challenge passes a per-family validator before it is accepted. For Depths, a clue-elimination proof runs on the server and rejects any grid that cannot be deduced within the charge budget. Other validators reject, for example, decoy ratios above 40%, deceptive motion that is too fast for a narrow target, and Cipher rounds with duplicate choices or a missing correct answer.
Evidence: tests cover `validateDepthsSolvability`, the validator registry and the retry path, and every Cipher generator is asserted to include the correct answer within its choices.

**4. Streaks that cannot drift**
Rather than incrementing a counter, streaks are recomputed on every submission by walking consecutive UTC dates backward from the latest result, which makes them immune to missed writes, race conditions and clock drift. Milestones at 7, 30, 100 and 365 days fire once per category.
Evidence: tests cover streak breaks on low scores and date gaps, empty histories, longest-streak preservation, and celebrate-once milestones.

**5. A render path that keeps React out of the loop**
Strike's reticle and Surge's nodes are driven directly from a `requestAnimationFrame` loop through DOM refs, and React only sees batched state at round completion. Rapid taps run through a Web Audio engine with 6-voice polyphony and voice stealing, because ordinary audio pools clip under burst input. Share cards render client-side with `html2canvas`, with animations stripped from the cloned document and hard timeouts so a slow device cannot hang the share flow.

**6. Fair play by design**
A BroadcastChannel tab guard pauses duplicate tabs, real-time puzzles pause when the tab is hidden, and the pause overlay blurs the play surface so nothing can be studied while paused. Paused time is excluded from all timing metrics. Turn-based puzzles resume exact progress after a refresh, and real-time puzzles track wall-clock time so a refresh cannot restart a timer.
Evidence: tests cover the tab guard with a mocked BroadcastChannel and the full CategorySurface state machine from loading through result.

---

## Architecture

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 App Router with Server Actions |
| Styling | Tailwind CSS v4 (CSS-first), score-tier shader hierarchy |
| Client platform | Progressive Web App (standalone manifest) |
| State | Zustand 5 (`puzzleStore`, `uiStore`, `musicStore`) |
| Database | PostgreSQL 17 through `pg.Pool` |
| Seed generation | HMAC-SHA256 and mulberry32 |
| Validation | Zod schemas on every Server Action input |
| Share cards | html2canvas and the Web Share API |
| Testing | Vitest |
| Deployment | Docker on a Hetzner VPS behind Caddy |

```mermaid
graph TD
    Cron[VPS crontab 00:00 UTC]
    Route[/api/cron/generate-daily/]
    Browser([Player Browser])
    Next[Next.js Frontend]
    Actions[Server Actions: seed, score, streak]
    Hub[Arkalon Network Hub]
    DB[(PostgreSQL arkalon_daily)]

    Cron -->|CRON_SECRET| Route
    Route --> Actions
    Browser <-->|UI / Zustand| Next
    Next <--> Actions
    Actions <-->|Identity / shared root cookie| Hub
    Actions <--> DB
```

Design decisions:

- **Server-authoritative everything.** Seeds, scores, streaks and ranks never trust the client.
- **Determinism over ticks.** A seeded PRNG replaces a live challenge generator, so fairness costs no sustained server load.
- **One-entry family registry.** Adding a puzzle family costs one registry line and one component.
- **Pause over penalty.** Interruptions pause real-time puzzles instead of punishing them.
- **Optional by design.** Five optional puzzles framed as daily extensions, with no punitive locks for missing a day.
- **Spectacle at zero server cost.** Share cards, the spoken voice and result animations all render locally.
- **Identity delegated to the Arkalon Network.** The app stores no emails or passwords, and the recovery code lives on the hub.

---

## Testing, CI/CD and operations

304 Vitest tests across 39 test files (details in [TESTS.md](./TESTS.md)):

| Area | Covers |
| --- | --- |
| Puzzle engine (13 files) | Scoring formulas, seeded PRNG, challenge validation, composition, five families, determinism, pattern generators, streaks, registry |
| Server actions and API (14 files) | 12 server actions and 2 routes, including score submission, challenge delivery, leaderboards, the cron route and the health probe |
| Utility libraries (7 files) | Formatting, leaderboard periods, display metrics, HMAC, updates, speech, recommendations |
| Frontend (6 files) | Three stores, two hooks, and the CategorySurface state machine |

- **CI** (`ci.yml`): `tsc --noEmit`, the test suite and a production build on every push and pull request, using dummy build-time environment variables.
- **Deploy** (`deploy.yml`): on pushes to `main` (documentation-only changes are ignored), it syncs the source to the Hetzner VPS, builds a Docker image tagged with the commit SHA, recreates the container with Docker Compose, verifies `/api/health` inside the container and prunes old images. A concurrency group queues deploys so two never run at once.
- **Operations:** `/api/health` runs a live database probe and returns 200 or 503. A VPS crontab calls a secret-protected route at 00:00 UTC to generate the day's puzzles, and a daily `pg_dump` is rotated to Backblaze B2 as part of the ecosystem-wide backup.
- **Hosting:** one container behind a shared Caddy proxy with automatic HTTPS. The database sits on a private Docker network with no public port and its own isolated `arkalon_daily` database.

---

## The Arkalon ecosystem

Daily is one of five apps in production in the Arkalon ecosystem. The ecosystem is a hub-and-satellite design: one identity hub and portal, plus independent apps that each run in their own container with their own isolated database.

| App | Link | What it is |
| --- | --- | --- |
| Arkalon Network | [network.rpsleague.fi](https://network.rpsleague.fi) | Central hub: identity, app directory, Arkalon AI, feedback |
| RPS League | [rpsleague.fi](https://rpsleague.fi/) | Live-service Rock Paper Scissors prediction arena, 4M+ matches processed |
| Arkalon Daily | [daily.rpsleague.fi](https://daily.rpsleague.fi) | This app |
| Arkalon Laboratories | [labs.rpsleague.fi](https://labs.rpsleague.fi) | Browser idle game with nested prestige and exact numbers to 10^1000 |
| Arkalon Nexus | [nexus.rpsleague.fi](https://nexus.rpsleague.fi) | Anonymous live stats for the whole ecosystem, with no leaderboards |

- **Shared identity:** the Network provisions each player an anonymous UUID, a generated nickname and a recovery code, shared across apps through first-party cookies on the root domain. A floating network beacon in the app links to Arkalon AI, the feedback portal and the other apps.
- **Shared hosting:** all apps run on one VPS behind Caddy, each with its own database and its own GitHub Actions deployment.

---

## How this was built

Arkalon Daily was designed and directed by me, and all of its code is generated by LLMs. It is part of a year of continuous work on the Arkalon ecosystem, with five apps now live in production.

I start with a detailed design, then have LLMs generate the project from it. After that it is an iterative loop: I give the repo to an LLM to audit and fix startup errors, and once it runs I playtest it, direct the visual design, and tell the LLM what to change. I apply the code it returns, test it by hand, and repeat until I judge the project complete.

AI use, stated plainly:

- **Code:** all of it is LLM generated, including the logo, the Tailwind and CSS interface and shaders, and the 304 tests.
- **Text:** the Arkalon voice lines and interface copy were written with LLMs.
- **Audio:** sound effects and music are free Pixabay assets. The Arkalon voice is not an audio file; it is the browser's built-in Web Speech API.
- **Tools:** several LLMs were used across the project.

What is mine: the design, the direction of every change, the playtesting, the deployment and the ongoing operation.

---

## Documentation

| File | Contents |
| --- | --- |
| [TESTS.md](./TESTS.md) | The full test suite breakdown |
| [CHANGELOG.md](./CHANGELOG.md) | Release history, also shown in-app through the Update Modal and the `/updates` page |

---

## Status and roadmap

Arkalon Daily is live in production with its complete feature set: five puzzle categories, deterministic generation, server-authoritative scoring, three leaderboard scopes, streaks, identity, share cards and audio. Next:

- New puzzle families and new categories
- More mechanics, modifiers and layouts for existing puzzles, and a bigger seed pool beyond 15 base configurations per category
- Social features: ghost skill-profile overlays, pinned rivals and direct challenge links
- Deeper Arkalon Network integration: a milestone trophy case and shared ecosystem achievements

---

## Compatibility, privacy and license

- **Supported:** modern Chrome, Firefox, Safari and Edge. Installable as a PWA on iOS 14+, Android 9+ and desktop. The layout holds down to 320 px with no horizontal overflow, and audio degrades gracefully where autoplay or speech synthesis is restricted. Internet Explorer and browsers without Web Audio support are not supported.
- **Privacy:** no emails, passwords or real names are collected. Identity is an anonymous ecosystem UUID provisioned by the Arkalon Network, and sound preferences and version acknowledgements live only in browser localStorage. Full details are in the [Privacy Policy](https://network.rpsleague.fi/privacy).
- **Disclaimer:** scores, streaks and rankings are recreational and hold no monetary value. Challenges reset at 00:00 UTC, and missed days cannot be replayed. See the [Terms of Use](https://network.rpsleague.fi/terms).

Copyright (c) 2026 Alex Degerman. All Rights Reserved.

Arkalon Daily and all associated source code, assets, systems and files are proprietary. Unauthorized copying, modification, distribution, public hosting, sublicensing, or use of this software, in whole or in part, is strictly prohibited without prior written permission from the copyright holder.

One of five apps in production in the [Arkalon ecosystem](https://network.rpsleague.fi): Arkalon Network, RPS League, Arkalon Daily, Arkalon Laboratories and Arkalon Nexus.