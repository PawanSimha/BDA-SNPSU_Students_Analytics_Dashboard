# Architecture — SNPSU Student Performance Analytics

This document describes how the application is put together, how requests flow through it, and where each
responsibility lives. Route tables, configuration, and run instructions are in the root [`README.md`](../README.md).

## 1. System at a glance

```text
Browser
  ├── public landing page (GET /) ──────────────► Flask (app.py)
  │     ├── live aggregates from MongoDB          ├── Jinja templates/ + landing.css + landing.js
  │     ├── chart gallery + lightbox              ├── Chart.js (static/vendor/chart.umd.min.js)
  │     └── POST /api/feedback (CSRF)             └── rotating logs under logs/
  ├── POST /api/client-log (browser error reports)
  └── admin workspace (/login → session cookie)
        ├── dashboard, students, analytics, attendance, reports, data explorer, settings, spark charts
        ├── Chart.js + Plotly.js (vendored locally)
        └── CSRF-protected forms and JSON POSTs

MongoDB (database.py)
  ├── students collection  ── 655 records imported from data/students_data.xlsx
  └── feedback collection  ── anonymous landing feedback

Batch chart pipeline
  ├── spark_graphs.py (PySpark or pandas/Seaborn fast path) ──► static/images/spark/*.png
  └── scripts/spark_scheduler.py (optional APScheduler runner)
```

## 2. Directory layout

```text
.
├── app.py                     Flask application: routes, auth, CSRF, aggregates, exports, logging, Spark control
├── database.py                MongoDB access, filters, ordering, CRUD, normalization, metadata, feedback save
├── spark_graphs.py            Seaborn/Matplotlib batch chart generator with PySpark + pandas fast path
├── RUN_SNPSU.bat              Windows one-click launcher (MongoDB detection/start + Flask + browser)
├── requirements.txt           Python dependencies
├── data/
│   └── students_data.xlsx     Source college roster (three real facts per student)
├── scripts/
│   ├── import_students.py     Rebuilds the students collection from data/students_data.xlsx
│   ├── migrate_sqlite_to_mongo.py  Legacy SQLite → MongoDB helper
│   └── spark_scheduler.py     Optional scheduled batch chart generation
├── tests/
│   └── test_app.py            Deterministic route, data, CRUD, CSRF, landing and logging checks
├── docs/
│   ├── ARCHITECTURE.md        This document
│   ├── AGENT_NOTES.md         Contributor and coding-agent notes / constraints
│   ├── GOAL.md                Dataset import goal and analytics rollout record
│   ├── BIG DATA Project Synopsis.pdf
│   └── archive/               Historical planning documents
├── templates/                 Jinja2 templates (landing, base shell, login, error, feature pages)
├── static/
│   ├── css/app.css            Design tokens, layout, workspace and login styles
│   ├── css/landing.css        Public landing page styles and responsive rules
│   ├── images/                University brand assets, favicons, thank-you art
│   ├── images/spark/          Generated chart PNGs (12 current `*_fast_20261129_170649.png` files)
│   ├── js/                    Per-page scripts, shared Chart.js helpers, app/landing interactions
│   └── vendor/                Local Chart.js (`chart.umd.min.js`) and Plotly.js (`plotly.min.js`)
└── logs/                      Runtime logs written at run time (ignored by Git)
```

Runtime-only folders ignored by Git: `logs/`, `.data/` (portable MongoDB data), `.tools/` (portable MongoDB/Spark
binaries), `__pycache__/`, `.pytest_cache/`, `.venv/`.

## 3. Request lifecycle

1. **`before_request`** (`app.py`) assigns a short request ID, records the start time, and sets response headers when
   available. It also allows the small public API endpoints through the admin gate while still enforcing CSRF
   for state-changing requests.
2. **Auth gate** redirects unauthenticated requests for protected pages to `/login?next=...`. The signed-in admin
   session is stored in Flask's signed cookie session; login rotates the session and uses CSRF.
3. **CSRF** is checked on every state-changing request. HTML forms send `_csrf_token`; JSON endpoints send the
   `X-CSRF-Token` header. `POST /api/client-log` is the only unauthenticated endpoint that skips the CSRF check
   because it only accepts a bounded JSON log line.
4. **Route handler** builds aggregates from MongoDB via `database.py`, renders a Jinja template or returns
   JSON / CSV / XLSX.
5. **`after_request`** finishes the access log line with status, duration, byte count, user and request ID.
   Unhandled errors pass through `teardown_request` and the registered error handlers, which log details to
   `logs/error.log` and render `templates/error.html` (or JSON for API callers).

### Public endpoints

`PUBLIC_ENDPOINTS` in `app.py` contains `login`, `static`, `index`, `submit_feedback`, and `client_log`.
All other application routes require a signed-in administrator, except the friendly error handlers.

## 4. Data layer and provenance

`database.py` owns all MongoDB access. The application database defaults to `bigdata` on
`mongodb://localhost:27017`; both are configurable through `MONGO_URI` and `MONGO_DB_NAME`.

- **`students`** — 655 documents keyed by explicit `MG01 … MG655` string IDs in MCA-first order.
  `data/students_data.xlsx` supplies the only real facts: `student_id` (USN/SRN), `name` and `department`.
  The remaining fields (`semester`, `cgpa`, `attendance_percentage`, `status`, `eligible_next_sem`,
  `enrollment_date`, `email`, `phone`, `address`) are deterministic demonstration values produced by
  `scripts/import_students.py`. Names are normalized to uppercase via `database.normalize_name`.
- **`feedback`** — anonymous landing feedback saved by `database.save_feedback()` with rating, bounded comment,
  page, timestamp and IP. It never contains student records.

Analytical rules are defined in `app.py` and mirrored in the Settings page:

- attendance `< 25` → `Inactive`
- CGPA `< 4.0` → `Not Eligible`
- percentage equivalent = `CGPA × 9.5`
- students needing attention = inactive or not eligible

Missing or non-numeric values are treated as zero for aggregates and counted in the Settings data-quality panel.
No synthetic records or invented trends are generated by the application.

### Import and maintenance scripts

All scripts resolve the project root from `__file__`, so they work from any working directory:

```bash
python scripts/import_students.py          # rebuild the 655-student collection
python scripts/spark_scheduler.py          # optional scheduled batch charts
python scripts/migrate_sqlite_to_mongo.py  # legacy SQLite helper, if needed
```

## 5. Frontend architecture

- **Templates** — `templates/base.html` is the workspace shell (floating sidebar, glass top bar, auth chip,
  flash messages, **Sign out** controls, shared script includes). `templates/landing.html` is standalone public
  markup with embedded JSON payloads consumed by `static/js/landing.js`. `templates/login.html` is a standalone
  two-panel sign-in page.
- **Design system** — `static/css/app.css` defines CSS tokens (navy/gold palette, typography, radii, shadows,
  `--sidebar-w`, `--sidebar-gap`), layout, components, login styles and responsive rules. Floating sidebar:
  rounded corners, margin from viewport edges, subtle shadows; it becomes a drawer at `≤1024px`.
- **Typography & icons** — Google Fonts (`Plus Jakarta Sans`, `Inter`, `JetBrains Mono`) and
  `Material Symbols Rounded` are linked from `fonts.googleapis.com` in the document head. Charts and libraries
  remain local under `static/vendor/`.
- **Scripts** — `static/js/app.js` handles the mobile drawer, flash dismissal, delete confirmations, password
  visibility toggle and browser error reporting. `static/js/landing.js` handles scroll progress, reveal
  animations, count-up metrics, the hero Chart.js chart, department explorer tabs/keyboard navigation, gallery
  lightbox, feedback submission and thank-you swap. Page-specific scripts live beside it (`dashboard.js`,
  `analytics.js`, `attendance.js`, `reports.js`, `data.js`, `spark.js`, `form.js`, `profile.js`, `charts.js`).
- **Brand assets** — `static/images/`: `logo.png` (hero crest), `navbar-logo.webp` (transparency wordmark),
  `footer-logo.webp` (login and sidebar brand), `student-bg.png` (footer watermark), `favicon.png`/`favicon.ico`,
  `thank-you-feedback.webp` (feedback success state).

## 6. Observability

Logging is configured at startup in `app.py` using `RotatingFileHandler` and a console handler:

| File | Contents |
|---|---|
| `logs/app.log` | Application events: startup, DB init, auth, CRUD, exports, Spark runs, feedback |
| `logs/access.log` | One line per request: request ID, IP, user, method, path, status, duration, bytes, referer, UA |
| `logs/error.log` | Warnings, HTTP 4xx/5xx errors, `PyMongoError` (503) and unhandled exceptions with tracebacks |
| `logs/client.log` | Browser-reported JavaScript errors and page events from `POST /api/client-log` |
| `logs/mongod.log` | Portable MongoDB output |
| `logs/spark_runs.log` | Batch chart-generation job history |

`database.py` also logs database initialization and collection counts through the `snpsu.database` logger.

## 7. Testing and verification

```bash
python -m py_compile app.py database.py spark_graphs.py scripts/import_students.py \
    scripts/migrate_sqlite_to_mongo.py scripts/spark_scheduler.py tests/test_app.py
python tests/test_app.py
```

`tests/test_app.py` is deterministic and requires MongoDB to be running. It covers Jinja compilation, auth and
CSRF, the public landing page and its live payloads, feedback validation/persistence, client-log ingestion, all
primary routes, table filtering/sorting, the imported dataset invariants, data relationships, chart payloads
(including Plotly inputs), filters, empty states, CSV/Excel exports, CRUD lifecycle, legacy delete protections
and error pages. It creates and removes one temporary student record and deletes its feedback probe.
