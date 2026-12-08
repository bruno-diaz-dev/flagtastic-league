# Flagtastic League

Flagtastic League is the production platform of the FlagTastic Football League.

- **Public site:** the league home page, schedules, live games, standings, team pages, player season cards and leaderboards.
- **Private workflows:** tools for players, team representatives, referees and league administrators.
- **Mobile app:** an Expo app for players, referees and representatives.

| | |
|---|---|
| Production | <https://flagtastic.online> |
| API reference | `/docs` (Swagger UI) and `/redoc` on any deployment |
| Architecture | [`docs/architecture.md`](docs/architecture.md) |
| Full documentation index | [Documentation](#documentation) |

## Contents

- [Product capabilities](#product-capabilities)
- [Domain rules](#domain-rules)
- [Architecture](#architecture)
- [Technology](#technology)
- [Repository layout](#repository-layout)
- [Mobile application](#mobile-application)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [Database migrations](#database-migrations)
- [Tests and CI](#tests-and-ci)
- [Administrative utilities](#administrative-utilities)
- [Deployment and operations](#deployment-and-operations)
- [Security and privacy](#security-and-privacy)
- [Documentation](#documentation)
- [Current status](#current-status)
- [License](#license)

## Product capabilities

### Public site

**League home (`/`)**
- The next week with games to play: date, venue and how many games, fields and divisions it holds.
- The upcoming games and the latest results, led by the week's featured score.
- A division picker with the top five of the standings and the number one of each statistic.

**Season finale.** When no league game is left to play and the last week's finals are decided, the home band becomes the season's farewell:
- the champions of every final, and the season in numbers;
- a marquee with every club, a countdown to the new year and, from 15 November to 6 January, a holiday greeting.

It ends by itself as soon as a new calendar has a scheduled game.

**Teams**
- Teams are listed by division, and any team name anywhere on the site opens that team's page.
- The team page (`/teams/{id}/roster`) shows:
  - the roster with photos, aliases, jersey numbers and staff;
  - the place in the standings, the record, points for and against, and the last five results;
  - the full calendar with results;
  - the team's leader in each statistic.

**Players.** The player season card (`/players/{id}`) shows:
- the photo, jersey number, team, division and place;
- the season totals;
- a game-by-game log.

It never shows the CURP, email, age, roles or credentials.

**Games, standings and leaderboards**
- **Games:** filter by week, branch, category, team, status or field, grouped by week and kickoff time, with a featured result per week. Pending playoff games are listed before their teams are decided, as "Por definir" or "… en espera de equipos".
- **Live games:** a broadcast-style scoreboard, a play-by-play timeline and an illustrative field view, refreshed while the game is in progress.
- **Standings and leaderboards:** division standings and the top five per division in six leaderboards, each with its own icon.

**Sharing and installing**
- Game, team and player pages have a share button.
- Shared links show a generated preview image in WhatsApp and social apps (`/og/games|teams|players/{id}.png`).
- The site can be installed from the browser as a home-screen app (`/manifest.webmanifest`). It has no offline cache, so scores are always current.

**Privacy notice:** the full privacy notice is at `/privacy`.

### Players

- **Account:** create an account linked to an existing roster identity through a CURP, or through a provisional identifier plus a birth date.
- **Profile:** upload the required profile photo (the browser reduces large camera images) and keep an optional league alias.
- **Team:** join an eligible team with a jersey number from the personal dashboard.
- **Dashboard:** see your teams, standings, season totals and game-level statistics.

### Team representatives

- **Teams:** create a team and become its representative automatically. Representatives manage only the teams explicitly assigned to them.
- **Roster deadline:** roster changes closed on 16 October 2026 at 00:00 (`America/Mexico_City`), for representatives and for players joining a team. Administrators keep editing access.
- **Logo and staff:** update the team logo and staff (Head Coach, Coach, Manager).
- **Roster players:**
  - Add, edit, deactivate and photograph players, and import rosters from CSV or XLSX.
  - Existing player identities are reused instead of duplicated. Adding one requires its CURP or provisional document.
  - Only an administrator can change the name, document or photo of a player who has their own account or plays on another team. The jersey number stays editable.
  - An import row whose CURP belongs to an account under another name is reported as `identity_mismatch` and is not linked.
- **Overview:** see team standings, records and player statistics on the web and on mobile.

### Referees

- **Directory and profile:** referees appear in a private directory visible to signed-in users, with an aggregate experience profile and a self-managed alias and photo. Referees who also play reuse their player photo.
- **Assignments:** each referee sees only their own pending and completed assignments, with the week, field, position and full crew.
- **Scoring:** record final scores and run live capture: plays, attendance check-in and corrections. Finalizing a game publishes its score and statistics.
- **Combined roles:** the referee role combines with the player, representative and administrator roles.

### League administrators

- **Teams:** approve, rename and delete teams, manage representatives and review possible duplicate team names.
- **Accounts:**
  - Create staff accounts, grant cumulative roles, and reset or recover accounts.
  - Delete logins while keeping the sports history.
- **Calendar:**
  - Import the game calendar from XLSX, CSV or an image (OCR in the browser). Every game is reviewed before it is created, including the pending final and third-place slots.
  - Games may carry their own date and venue within a week.
  - Move games on the schedule board and schedule friendly games with guest teams.
  - Postpone, restore or delete a game or a whole week.
- **Referee roles:**
  - Import referee roles from XLSX, CSV or images, or assign officials manually.
  - A role import identifies each game by week, field and time, and only assigns officials. A game moves only when its row is explicitly marked to move.
- **Statistics:**
  - Import the official statistics workbook, with progress shown.
  - Imports link statistics to existing games only. Skipped records are listed and can be downloaded as CSV.
- **Finals eligibility:** review it at `/admin/finals-eligibility`.

Image recognition is an administrative aid, not an authoritative source. Every proposal must be reviewed before it is confirmed; see [`docs/game-schedule-import.md`](docs/game-schedule-import.md).

## Domain rules

### Players and teams

**Player identity**
- A player's identity is separate from roster membership. A player may belong to teams in different divisions, but not to two active teams in the same division.
- Jersey numbers are unique within a team.
- The CURP (or provisional identifier) resolves the person and stays private.
- Age is the player's completed years, from the CURP birth date or the provisional birth date. It is only shown to league administrators, to the team's own representatives and to the player.

**Team identity**
- A team is identified by name, branch and category, compared case-insensitively.
- U8, U10 and U12 are each one unified division:
  - new teams are stored as `mixto`, and historical teams keep their branch;
  - teams may play across branches;
  - standings and leaderboards combine every branch.

### Games and statistics

**The game schedule is the source of truth for games.**
- Statistics imports resolve players from branch, category, team and jersey number.
- They only link statistics to games that already exist. They never create games or write scores.
- Unresolved teams, games and jersey numbers are skipped and reported.
- Ambiguous team abbreviations are left for review instead of guessed.

**Every game counts.** For the league each game is a "jornada": a team that plays twice in one week (a rescheduled game) has played two. Player statistics count `games`, the distinct games with statistics. `weeks`, the distinct calendar weeks, stays in the API for mobile app versions already published.

### Leaderboards

Division leaderboards show the top five per division. In unified U8–U12, a player on several rosters appears once, with their best team record. Records are never summed across teams.

| Statistic | Leaderboard |
|---|---|
| Quarterback index | El Francotirador |
| Receptions | Manos de Acero |
| Points | Máquina de Puntos |
| Tackles | El Muro |
| Interceptions | Cazador Aéreo |
| Sacks | Cazador de QBs |

The quarterback index (0–100) is the average of three components:

| Component | Formula |
|---|---|
| Precision | completions ÷ attempts |
| Productivity | passing points per completion ÷ 2.5, capped at 1 |
| Safety | 1 − interception rate ÷ 10%, floored at 0 |

A player needs at least 50 cumulative attempts to qualify.

The team page shows each team's number one in the same six statistics. For the quarterback, the same 50-attempt minimum applies. When no passer on the team reaches it, the passer with the most attempts leads.

### Playoffs and finals

- **Pending slots:** final and third-place games are created in advance with pending labels. They are filled automatically once both semifinals have final scores, and a corrected semifinal updates them until that game starts.
- **Eligibility:** a player qualifies for the finals by attending at least half + 1 of their team's regular-season games (6 games → 4). See [`docs/architecture.md`](docs/architecture.md#finals-eligibility).
- **Standings adjustments:** an exceptional, administrator-approved credit lives in `services/standings_adjustments.py`; see [`docs/game-258-points-adjustment.md`](docs/game-258-points-adjustment.md).

## Architecture

The application is a layered FastAPI monolith with a server-rendered frontend, plus an Expo client for players, referees and team representatives:

```text
Browser (Jinja, CSS, vanilla JavaScript)     Expo mobile app (Bearer session)
                  \                                  /
                   +---------- FastAPI routes ------+
                                  |
                      dependencies (authorization)
                                  |
                      services and repositories
                                  |
                         PostgreSQL (Supabase)
```

- **Routes** (`routes/`) define the HTTP API. `main.py` assembles the app and serves the pages, media and health checks.
- **Dependencies** (`dependencies/auth.py`) resolve the session and enforce roles.
- **Services** (`services/`) hold domain rules, imports, OCR, media processing, preview images and email.
- **Repositories** (`repositories/`) hold PostgreSQL queries and read models.
- **Media storage:** profile photos and team logos are stored in PostgreSQL, so they survive stateless Vercel deployments. Their URLs are versioned and cached immutably.
- **Link previews:** the game, team and player page routes fill the Open Graph tags on the server (`routes/share.py`), because messaging apps do not run JavaScript. Preview images are drawn with Pillow (`services/share_images.py`).

See [`docs/architecture.md`](docs/architecture.md) for layers, data model, endpoints and authorization boundaries, and [`docs/ui-system.md`](docs/ui-system.md) for the interface conventions.

## Technology

| Area | Technology |
|---|---|
| Backend | Python 3.14, FastAPI, Pydantic, Jinja2, Uvicorn |
| Database | PostgreSQL through Psycopg 3; Alembic for schema history |
| Frontend | Vanilla JavaScript and responsive CSS, self-hosted Inter and Barlow Condensed fonts |
| Browser libraries | SheetJS 0.20.3 (vendored in `static/vendor/`) for workbooks; Tesseract.js 5, loaded on demand, for calendar OCR |
| Files and images | OpenPyXL for workbooks; Pillow for photos, logos and preview images; pytesseract for server-side OCR |
| Mobile | Expo SDK 57, React Native 0.86, React 19, Expo Router, TypeScript |
| Tests | pytest, Node's built-in test runner, Playwright |
| Delivery | GitHub Actions, CodeQL, Docker and GHCR, Vercel, Supabase |
| Operations | Sentry, Vercel Runtime Logs and Web Analytics, Supabase Logs Explorer, Better Stack |

## Repository layout

```text
flagtastic-league/
|-- main.py                 # Application assembly, pages, media, health checks
|-- database.py             # PostgreSQL connection boundary
|-- models.py               # Pydantic request and response contracts
|-- observability.py        # Structured logs and Sentry
|-- settings.py             # Environment-backed settings and upload limits
|-- routes/                 # HTTP API endpoints and link previews
|-- dependencies/           # Authentication and authorization
|-- services/               # Domain rules, imports, OCR, media, previews, email
|-- repositories/           # PostgreSQL access and read models
|-- migrations/             # Alembic migrations
|-- templates/              # Jinja templates
|-- static/                 # CSS, JavaScript, fonts, vendored libraries, assets
|-- mobile/                 # Expo app for players, referees and representatives
|-- scripts/                # Administrator bootstrap and development data utilities
|-- tests/                  # pytest; tests/js (Node); tests/browser (Playwright)
|-- docs/                   # Architecture, imports, operations; docs/sql twins
|-- .github/workflows/      # CI (ci.yml) and CodeQL (codeql.yml)
|-- Dockerfile
|-- vercel.json
|-- alembic.ini
|-- requirements.txt        # Runtime dependencies
`-- requirements-dev.txt    # Runtime + Alembic + pytest
```

## Mobile application

The Expo client signs in with the account's email and password. The API issues a revocable 12-hour Bearer session, which the app keeps in the platform's secure store. It uses the same API and data as the web client.

| Mode | Tabs |
|---|---|
| Player | Inicio, Posiciones, Líderes, Mis Stats, Mi perfil |
| Referee | Inicio, Mi agenda, Historial, Mi perfil |
| Representative | Inicio, Mis equipos, Partidos, Posiciones, Mi perfil |

- **Mi perfil:** switches between the account's roles and signs out.
- **Web links:** roster editing, game details and profile administration open the web application, where the browser may ask for its own sign-in.

See [`mobile/README.md`](mobile/README.md) for setup, environment variables and builds, and [`docs/mobile-release.md`](docs/mobile-release.md) for distribution.

## Local development

### Prerequisites

- Python 3.14
- PostgreSQL 18 (the version CI tests against)
- Node.js 22, for the JavaScript, browser and mobile tests
- Tesseract OCR, only for server-side image OCR:
  - It covers referee-role images and the server path for calendar images.
  - It is installed in the Docker image but not available on Vercel, where calendar images are read in the browser (`static/ocr_loader.js`).
  - XLSX and CSV imports need no OCR.

### Setup

```powershell
git clone <repository-url>
cd flagtastic-league
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r requirements-dev.txt
```

`requirements.txt` is the runtime set that Vercel and Docker install. Alembic and pytest are only in `requirements-dev.txt`.

Start PostgreSQL with Docker:

```powershell
docker run -d `
  --name flagtastic-postgres `
  -e POSTGRES_USER=flagtastic `
  -e POSTGRES_PASSWORD=flagtastic `
  -e POSTGRES_DB=flagtastic `
  -p 5432:5432 `
  -v flagtastic-postgres-data:/var/lib/postgresql/data `
  postgres:18
```

Configure local HTTP, apply the migrations and start the server:

```powershell
$env:DATABASE_URL="postgresql://flagtastic:flagtastic@localhost:5432/flagtastic"
$env:SESSION_COOKIE_SECURE="false"
python -m alembic upgrade head
uvicorn main:app --reload
```

Open <http://127.0.0.1:8000>. `DATABASE_URL` is mandatory: the application and Alembic both fail explicitly without it. [`.env.example`](.env.example) lists the local values.

To create the first administrator, see [Administrative utilities](#administrative-utilities).

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `DATABASE_URL` | Yes | PostgreSQL connection for the app and Alembic |
| `DATABASE_CONNECT_TIMEOUT` | No | Connection timeout in seconds (default `10`) |
| `SESSION_COOKIE_SECURE` | Production | Keep `true` (the default). Use `false` only for local HTTP |
| `PUBLIC_BASE_URL` | Password reset | Origin used in reset links (default `http://127.0.0.1:8000`) |
| `RESEND_API_KEY` | Password reset | Resend API key for reset emails |
| `PASSWORD_RESET_FROM_EMAIL` | Password reset | Sender address on a verified Resend domain |
| `APP_ENV` | No | Environment label for logs and Sentry. Falls back to `VERCEL_ENV`, then `development`. The value `test` also turns the authentication rate limits off |
| `AUTH_RATE_LIMITS` | No | Set to `false` to turn the sign-in, registration and recovery rate limits off (default on) |
| `LOG_LEVEL` | No | Structured log level (default `INFO`) |
| `SENTRY_DSN` | Production | Enables Sentry when set |
| `SENTRY_TRACES_SAMPLE_RATE` | No | Trace sampling rate (default `0.1`) |
| `SENTRY_RELEASE` | No | Explicit release name. Falls back to `VERCEL_GIT_COMMIT_SHA` |
| `TEST_DATABASE_URL` | Tests | Local test database. `tests/conftest.py` uses it (default `.../flagtastic_test`) instead of `DATABASE_URL` |
| `CI` | CI | When set, tests use `DATABASE_URL` as-is instead of `TEST_DATABASE_URL` |
| `FLAGTASTIC_DATA_TARGET` | Seed scripts | Must be `local`, `preview` or `test` before a data seed script will run |

- Vercel supplies `VERCEL_ENV` and `VERCEL_GIT_COMMIT_SHA`.
- Mobile variables such as `EXPO_PUBLIC_API_URL` are documented in [`mobile/README.md`](mobile/README.md).
- Never commit database URLs, DSNs, cookies, tokens or production credentials.

## Database migrations

The current Alembic head is `e8c1f5a3b7d2`. Its SQL twin is `docs/sql/add-auth-rate-limits.sql`.

Vercel deploys `main` on merge and **never runs migrations**. A schema change must therefore be applied to Preview and then Production **before** merging code that reads it. There are two supported paths:

1. **Alembic**, with the database owner's credentials:

   ```powershell
   python -m alembic current
   python -m alembic upgrade head
   ```

2. **SQL twin**, for additive changes: run the idempotent script from [`docs/sql/`](docs/sql/) in the Supabase SQL editor, for example `docs/sql/add-quarterback-passing-stats.sql`. These scripts do not edit `alembic_version`. A later `alembic upgrade head` stays compatible because the migration is idempotent.

Rules:

- Always apply to Preview first, verify, then apply to Production.
- A migration that may be applied through the SQL editor must be idempotent and ship with a `docs/sql/` twin.
- Never downgrade Preview or Production: several downgrades delete data. Fix forward with a new migration.
- Verify the downgrade and upgrade cycle only on a disposable database. CI does this on every run.
- Do not run `stamp head` unless the physical schema already matches the complete migration history.

## Tests and CI

Create and migrate an isolated local test database:

```powershell
docker exec flagtastic-postgres `
  psql -U flagtastic -d postgres `
  -c "CREATE DATABASE flagtastic_test;"

$env:TEST_DATABASE_URL="postgresql://flagtastic:flagtastic@localhost:5432/flagtastic_test"
$env:DATABASE_URL=$env:TEST_DATABASE_URL
python -m alembic upgrade head
pytest
```

JavaScript, browser and mobile tests:

```powershell
node --test tests/js/*.test.cjs

npm install --no-save --no-package-lock playwright@1.62.1
npx playwright install chromium
node tests/browser/live_capture.cjs   # every script in tests/browser runs the same way

cd mobile
npm ci
node --test tests/*.test.mjs
npm run typecheck
```

The browser tests mock the API and need no database.

The visual guards need the app running (`python -m uvicorn main:app`), then:

```powershell
$env:VISUAL_BASE_URL="http://127.0.0.1:8000"
node tests/browser/visual_guards.cjs
```

They check the home, teams, games, standings, statistics, roster and login pages at 320, 390, 768 and 1280 px.

GitHub Actions runs on pull requests to `main` and on pushes to `main`:

| Job | What it does |
|---|---|
| Test | Installs `requirements-dev.txt`, compiles the Python sources and runs Alembic upgrade, downgrade and upgrade on PostgreSQL 18. Then runs `pytest` and `node --test tests/js/*.test.cjs` |
| Docker | Builds the image. Pushes it to GHCR only outside pull requests |
| Mobile | `npm ci`, the mobile tests, the type-check and `expo-doctor` |
| Live capture browser | The Playwright scripts in `tests/browser/`, on mobile Chromium. Screenshots are uploaded as an artifact |
| Visual guards | Runs the app without a database and checks the public pages with `tests/browser/visual_guards.cjs`. Screenshots are uploaded as an artifact |
| CodeQL | Static analysis of Python and JavaScript (`codeql.yml`). Also runs weekly |

Vercel builds a Preview deployment for every pull request.

## Administrative utilities

These scripts connect to whatever `DATABASE_URL` points at.

**Create or promote the first trusted administrator**

```powershell
python -m scripts.create_admin `
  --email admin@flagtastic.com `
  --name "League Admin"
```

- The script asks for the password twice (minimum 8 characters).
- An existing player or representative keeps the same identity and password, and receives the administrator role.
- `scripts.create_admin` has no target guard, so check `DATABASE_URL` before running it.

**Seed a development database from the official workbook**

```powershell
$env:FLAGTASTIC_DATA_TARGET="local"   # or "preview"; never Production
python -m scripts.seed_statistics_workbook "C:\path\to\Stats ALL.xlsx"
```

It creates missing teams and mock roster identities, then imports statistics. Unlike the administrator import, this seed **creates missing games and writes scores inferred from the workbook**.

**Other utilities**

- `python -m scripts.balance_mock_games` adds non-tied mock games so every team in a division has the same count.
- `python -m scripts.seed_referee_schedule` creates development referee accounts.
- `scripts/seed_preview_live_players.sql` adds test rosters to Preview only; see [`docs/live-games.md`](docs/live-games.md).

The three Python seed scripts refuse to run unless `FLAGTASTIC_DATA_TARGET` is `local`, `preview` or `test`. `DATABASE_URL` alone cannot tell Preview from Production, so the operator has to confirm the target first.

## Deployment and operations

### Environments

- **Production:** runs on Vercel, with PostgreSQL supplied by Supabase. Merging to `main` deploys Production.
- **Preview:**
  - Every branch and pull request gets a Vercel Preview deployment; `vercel.json` enables Git deployments for all branches.
  - Previews are backed by the separate `flagtastic-league-preview` Supabase project, through a Preview-only `DATABASE_URL`.
  - Preview data is test data and may be replaced freely. Production data must never be copied into it.
- **Schema changes:** apply them as described in [Database migrations](#database-migrations) before merging.

### Caching

- `/static` assets are cached by the CDN for a year. Each template references them with a version query string, which is bumped when a file changes.
- The public page shells (`/`, `/teams`, `/games`, `/standings`, `/statistics`) are CDN-cacheable for five minutes. They carry no user data: session checks and role-scoped APIs stay private.

### Upload limits

- Vercel rejects request bodies over 4.5 MB before the application runs.
- Server-side limits:
  - 15 MiB for statistics workbooks and game calendars;
  - 10 MiB for referee roles;
  - 4 MiB (`UPLOAD_MAX_BYTES` in `settings.py`, below the Vercel cap) for roster imports, profile photos, referee photos and team logos. The roster page checks these sizes before uploading.
- Only two uploads are reduced in the browser: statistics workbooks above 4 MiB and registration profile photos above 3 MB. Every other upload must be under 4.5 MB in Production.

### Password recovery

- Password recovery sends email through Resend. It requires `PUBLIC_BASE_URL`, `RESEND_API_KEY` and `PASSWORD_RESET_FROM_EMAIL`.
- Reset links expire after 30 minutes, work once and revoke every existing session.
- The login page does not link to recovery until the league has a verified sending domain.

### Health and monitoring

- `GET /live` verifies the FastAPI process.
- `GET /ready` verifies PostgreSQL. It returns `503`, without database details, when the application is not ready.
- **Monitoring layers:**
  - Sentry captures scrubbed errors, logs and sampled traces.
  - Vercel Runtime Logs cover deployments and requests, and Supabase Logs Explorer covers PostgreSQL.
  - Better Stack checks `/live` and `/ready` every three minutes and sends email alerts.
  - See [`docs/observability.md`](docs/observability.md).
- **Visitor analytics:** Vercel Web Analytics records page views on `flagtastic.online` and `www.flagtastic.online` only (not on Previews or localhost). Query strings and fragments are stripped, and no account attribution or custom events are configured; see [`docs/analytics.md`](docs/analytics.md).

## Security and privacy

### Sessions and passwords

- **Sessions:**
  - Sign-in creates a random database session; only a SHA-256 hash of the token is stored.
  - The web client keeps the raw token in an `HttpOnly`, `SameSite=Lax` cookie, `Secure` in production. The mobile app sends it as a Bearer header.
  - Sessions last 12 hours.
- **Password resets:**
  - Reset tokens are stored only as SHA-256 hashes and expire after 30 minutes.
  - A reset request never discloses whether the submitted email exists.
  - Reset links carry the token in the URL fragment, so it never reaches request logs.
- **Password changes and failures:**
  - Changing a password signs out every other session of the account, in other browsers and in the mobile app.
  - A failed login takes the same time whether or not the email is registered.
  - Registration gives the same answer for every CURP that cannot be claimed.
- **Initial passwords:** operational staff must replace their initial password before any protected work.

### Rate limits

Sign-in, registration and password recovery are rate limited (`services/rate_limits.py`, table `auth_rate_limits`):

| Action | Limit |
|---|---|
| Sign-in attempts per client address | 60 per 5 minutes |
| Failed sign-ins per account | 10 per 15 minutes |
| Registrations per address | 10 per hour |
| Reset requests per address | 10 per 15 minutes |
| Reset emails per account | 5 per hour. Over the limit nothing is sent, and the answer does not change |
| Reset confirmations per address | 20 per 15 minutes |

- Over a limit, the API answers `429` with `Retry-After`.
- Counters store only SHA-256 hashes of addresses and emails.
- If the table is missing, sign-in is never blocked; a warning is logged instead.

### Authorization

- Roles are cumulative, and `user_roles` is the authorization source of truth.
- Representatives are scoped to the teams explicitly linked to them.
- Supabase Row Level Security is defense in depth; FastAPI still enforces every authorization boundary.

### Personal data

- The CURP is private and is used only for identity matching and administration.
- Player ages are private. Public rosters, public profiles and their APIs leave them out. Only league administrators, the team's own representatives and the player see them.
- Public responses exclude password and token hashes, tokens, CURPs, emails and authorization data.
- Player preview images never include the profile photo, because other services cache them and many players are minors.
- Telemetry scrubs credentials, cookies, CURPs, files and request bodies.

### Uploads

- Profile photos are decoded and re-encoded on upload:
  - EXIF metadata (camera, date, GPS location) is dropped;
  - the camera orientation is applied;
  - the longest side is limited to 1600 px.
- Photos and logos that declare more than 40 megapixels are rejected before they are decoded.

### Response headers

Every response sends:
- `X-Frame-Options: DENY`
- `Content-Security-Policy: frame-ancestors 'none'`
- `X-Content-Type-Options: nosniff`
- `Referrer-Policy: strict-origin-when-cross-origin`

## Documentation

| Document | Covers |
|---|---|
| [`docs/architecture.md`](docs/architecture.md) | Layers, request flow, data model, domain rules, authorization, endpoints, pages, media limits, delivery |
| [`docs/ui-system.md`](docs/ui-system.md) | Interface conventions: navigation, home page, season finale, team page, player card, sharing, statistic icons, typography, visual guards |
| [`docs/statistics-upload.md`](docs/statistics-upload.md) | Official statistics workbook import |
| [`docs/game-schedule-import.md`](docs/game-schedule-import.md) | Game calendar import from images, XLSX and CSV |
| [`docs/calendar-dates-and-venues.md`](docs/calendar-dates-and-venues.md) | Dates and venues within a week (in Spanish) |
| [`docs/playoff-advancement.md`](docs/playoff-advancement.md) | Filling the final and third-place games |
| [`docs/live-games.md`](docs/live-games.md) | Live game capture |
| [`docs/visual-live-coverage.md`](docs/visual-live-coverage.md) | The illustrative live field view |
| [`docs/provisional-player-identities.md`](docs/provisional-player-identities.md) | Provisional identifiers with a birth date |
| [`docs/game-258-points-adjustment.md`](docs/game-258-points-adjustment.md) | The approved standings adjustment for game 258 (in Spanish) |
| [`docs/navigation-performance.md`](docs/navigation-performance.md) | Logo derivatives and public page caching |
| [`docs/observability.md`](docs/observability.md) | Logs, errors, traces and uptime monitoring |
| [`docs/analytics.md`](docs/analytics.md) | Production visitor analytics |
| [`docs/mobile-release.md`](docs/mobile-release.md) | Mobile app distribution |
| [`docs/release-plan.md`](docs/release-plan.md) | Release plan |
| [`docs/sql/`](docs/sql/) | Idempotent SQL twins of additive migrations |
| [`mobile/README.md`](mobile/README.md) | Mobile app setup and builds |

## Current status

The platform is deployed and in active use for the 2026 season. The following are implemented:

- **Public site:** the league home page with the season finale, team pages, player season cards, link previews and the installable web app.
- **League data:**
  - teams, rosters, profiles and schedules, including schedule imports;
  - live capture, standings and statistics imports;
  - leaderboards with the quarterback index, playoff advancement and finals eligibility.
- **Accounts and roles:** role dashboards, referee assignments, the mobile app, authentication and administration.
- **Platform:** privacy controls and monitoring.

Open work belongs in tracked issues or the release plan, not in this list of completed functionality.

## License

Copyright © 2026 Bruno Mijail Díaz Barba. All rights reserved.

- **Software:** the original application software is proprietary; see [LICENSE](LICENSE) and [NOTICE](NOTICE). No public or open-source license is granted.
- **Third parties:** dependencies and third-party assets keep their own licenses and their owners' rights. The self-hosted fonts are under the SIL Open Font License, with the license files alongside them.

The platform was developed for the FlagTastic Football League.
- The League is completing its legal incorporation, and a separate written software license agreement remains to be formalized with the appropriate contracting party.
- These repository notices do not transfer ownership, nor do they state that an agreement has already been signed.
- Software rights are distinct from League branding, uploaded content, sports records and personal data.
