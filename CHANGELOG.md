# Changelog

All notable changes to **SNPSU — Student Performance Analytics** are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [2026-12-25] — Public landing page, floating UI shell, observability and repository cleanup

### Added

- **Public landing page at `/`** for anonymous visitors (signed-in administrators still redirect to `/dashboard`):
  ten responsive sections with a floating navigation bar, live institutional metrics, an animated hero chart,
  an institutional snapshot KPI grid, platform overview, interactive department explorer (mouse + keyboard),
  batch-workflow band with a chart gallery and accessible lightbox, student-support rules and cohorts,
  data-provenance panel, feedback form with thank-you illustration, and a footer with back-to-top control.
  Landing data is loaded from `/static/images/` and live MongoDB aggregates only — no synthetic metrics.
- **Landing feedback pipeline**: `POST /api/feedback` with CSRF protection, rating validation
  (`helpful`, `clear`, `confusing`), a bounded comment field and persistence to the MongoDB `feedback` collection
  via `database.save_feedback()`.
- **Client-side logging**: `POST /api/client-log` receives browser JavaScript errors and page events
  and writes bounded lines to `logs/client.log`.
- **Structured runtime logging**: rotating files under `logs/` (`app.log`, `error.log`, `access.log`, `client.log`)
  plus console output. Includes request IDs, timings, access lines, startup and database initialization events,
  auth events, CRUD operations, exports, Spark runs, feedback activity and detailed error-handler logs
  (400 / 404 / 405 / PyMongoError 503 / 500). Browser-side script errors are reported to the client log.
- **Sign-out controls**: a clearly visible full-width gold-outlined **Sign out** button with icon in the sidebar
  footer and a matching outlined **Sign out** button in the top bar (desktop and mobile). Both are CSRF-protected
  POST forms and end the session back at `/login`.
- **SNPSU Official sidebar link**: the System section now links to the official college website
  <https://snpsu.edu.in> (new tab, `rel="noopener noreferrer"`) labelled **SNPSU Official**.
- **Login page buttons**: **Back to overview** is now a full-width secondary button directly beneath the
  **Sign in** button (same height, rounded corners, border, icon, hover and focus states).
- **Documentation set**: `docs/ARCHITECTURE.md`, `docs/AGENT_NOTES.md`, `docs/GOAL.md`,
  `docs/archive/PLAN-2026-11-UI-REDESIGN.md`, this changelog, and the restored project synopsis PDF under `docs/`.
- **Repository hygiene**: `.gitattributes` for normalized line endings and binary assets; expanded `.gitignore`.

### Changed

- **Workspace shell**: floating sidebar with rounded corners (`22px`), gap from viewport edges, subtle shadow,
  navy gradient surface and glass top bar; mobile drawer offsets updated. Nav items use Material Symbols Rounded icons.
- **Typography & icons**: official Google Fonts pairing — **Plus Jakarta Sans** (display), **Inter** (body) and
  **JetBrains Mono** (data) — plus **Material Symbols Rounded**, linked from `fonts.googleapis.com` across
  the landing page, login screen and workspace pages.
- **Login page redesign**: two-panel layout with university wordmark, administrative console explanation,
  icon-prefixed inputs and a password visibility toggle.
- **SNPSU imagery**: hero crest (`logo.png`), transparency wordmark (`navbar-logo.webp`), footer watermark
  (`student-bg.png`), feedback thank-you artwork (`thank-you-feedback.webp`), favicons and the new generated
  chart set under `static/images/spark/`.
- **Vendored libraries**: moved `plotly.min.js` to `static/vendor/` alongside `chart.umd.min.js`; Chart.js and
  Plotly.js remain local bundles (no chart CDN dependency).
- **Project layout** reorganised professionally:
  - `data/students_data.xlsx` (renamed from root `students data.xlsx`)
  - `scripts/import_students.py`, `scripts/migrate_sqlite_to_mongo.py`, `scripts/spark_scheduler.py`
  - `tests/test_app.py`
  - `docs/` for architecture, notes, goals, archive and synopsis
  - `static/vendor/` for third-party browser bundles
  - Scripts and paths made location-independent via project-root resolution; `app.py` and `spark_graphs.py`
    resolve `spark_graphs.py` and the chart output directory from the project directory instead of the current
    working directory.
- **Test coverage** expanded from 106 to **116 checks**, adding landing page rendering, live payloads,
  CSRF-protected feedback validation/persistence and client-log ingestion.

### Fixed

- Jinja dictionary key collision with `.values` on the landing page (`['values']` / `['labels']` access).
- Mobile hero floating cards overlapping or clipping below the chart card; hidden on narrow screens.
- Excessively bright footer watermark opacity reduced for legibility.
- `.lp-body a` selector no longer overrides link colors on `body` itself.

### Removed

- Unused legacy `static/css/style.css`.
- Unused compatibility templates `templates/index.html` and `templates/add_student.html`.
- Stale duplicate generated chart PNGs (only the current `*_fast_20261129_170649.png` set remains).
- Zero-byte root log placeholders (`flask.log`, `flask_output.log`).
- Local coding-agent tooling metadata (`.agents/` and `skills-lock.json`) removed from version control and ignored.

### Verified

- `python tests/test_app.py` → **116 PASS, 0 FAIL**.
- Headless Chrome checks: landing sections and interactions (department explorer click + keyboard, lightbox
  open/next/Escape, feedback validation/success/reset, mobile menu, no horizontal overflow at 390 px),
  login password toggle and **Back to overview** button geometry/hover, sign-out buttons on desktop and mobile,
  and `SNPSU Official` external link markup.
- Static asset references on `/` all return `200`; all protected routes render with the floating shell.

## Earlier repository milestones

- **2026-12-13** — `6f6d8cf` Add expanded analytics charts and uppercase name normalization.
- **2026-11-22** — `1468cc6` Rebuild SNPSU student analytics app with launcher and GitHub-ready source.
