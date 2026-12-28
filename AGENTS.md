# AGENTS.md

Instructions for coding agents (Codex, Claude Code and others) working in this repository.
The [README](README.md) and [`docs/architecture.md`](docs/architecture.md) describe the product
and the code. This file only adds how to work here.

## Language

- Chat with the maintainer in Spanish.
- Write commits, pull requests, code comments and documentation in English.

## Never without explicit authorization

- **Production.** Never deploy directly, never run commands against the Production database, and
  never change Production data by hand. Production deploys only when a pull request is merged
  into `main` (Vercel). Do not clean up, rewrite or "fix" scores, calendars, rosters, accounts or
  any other records as a side task.
- **Migrations.** Ask before creating or applying an Alembic migration, and before running any
  SQL from `docs/sql/`. Vercel never runs migrations: a schema change is applied to Preview,
  verified, then to Production, **before** merging the code that reads it. Never downgrade
  Preview or Production; fix forward with a new migration. Never run `alembic stamp head` unless
  the schema already matches the full history.
- **Tests.** Do not run the test suites unless the maintainer asks for it. CI runs them on every
  pull request.
- **Merging.** Do not merge pull requests. Open them and let the maintainer merge.
- **Mock data.** The seed and balance scripts in `scripts/` write fake data and refuse to run
  unless `FLAGTASTIC_DATA_TARGET` is `local`, `preview` or `test`. Never point them at
  Production and never set that variable for a Production `DATABASE_URL`.

## Git and pull requests

- Never commit to `main`. Create a branch, commit there and open a pull request against `main`.
- Every branch gets a Vercel Preview deployment backed by the separate Preview database. Preview
  data is test data; Production data must never be copied into it.
- Do not commit secrets or environment files (`.env`, `.env.*` other than `.env.example`).
- Keep each pull request to one change, and describe what changed and how it was checked.

## Privacy rules that code must keep

- A player's CURP, email, roles and credentials are never shown on public pages.
- **Player ages are private:** only league administrators, the team's own representatives and the
  player can see them. Never add an age to a public page, a share preview or a public API.
- Statistics count every game a team plays, including two in the same week (each game is a
  "jornada"); never count calendar weeks.

## Where things are

- `main.py` assembles the app; `routes/` are the HTTP endpoints, `services/` the domain rules,
  `repositories/` the PostgreSQL access, `dependencies/` authentication and authorization.
- `migrations/` holds Alembic; `docs/sql/` holds the idempotent SQL twins of additive migrations.
- `templates/` and `static/` are the web front end (vanilla JavaScript and CSS). When a static
  file changes, bump its version query string in the templates (the CDN caches `/static` for a
  year).
- `mobile/` is the Expo app; see `mobile/README.md` and `docs/mobile-release.md`.
- `tests/` is pytest; `tests/js` runs with Node's test runner and `tests/browser` with Playwright.
  The README's "Tests and CI" section has the exact commands for when tests are requested.

## Skills

`.agents/skills/` has two security skills, each with its own `SKILL.md`:

- `flagtastic-security-audit` reviews the code and documents findings with evidence.
- `flagtastic-security-fix` fixes documented findings with regression tests, without deploying.

They run only when invoked.
