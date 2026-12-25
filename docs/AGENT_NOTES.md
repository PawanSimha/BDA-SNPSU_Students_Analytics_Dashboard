# Agent Notes — SNPSU

## Current implementation

The application is a Flask + MongoDB + PySpark student analytics system with a server-rendered, responsive
interface. `README.md` is the authoritative route/configuration/run reference; `docs/ARCHITECTURE.md` explains
the internals; `CHANGELOG.md` records release changes.

## Run locally

```bash
python -m pip install -r requirements.txt
python app.py
```

Open <http://localhost:4000>. Anonymous visitors see the public landing page at `/`; **Sign in** opens `/login`,
and signed-in administrators are redirected from `/` to `/dashboard`. Windows users can double-click
`RUN_SNPSU.bat` instead.

## Architecture

- `app.py` — routes, admin auth gate, CSRF, validation, aggregation, exports, logging setup, landing data, Spark job control
- `database.py` — Mongo queries, CRUD, filters, whitelisted sorting, curated `record_order`, pagination, metadata, `save_feedback`
- `scripts/import_students.py` — rebuilds the 655-student collection from `data/students_data.xlsx`
- `scripts/migrate_sqlite_to_mongo.py` — legacy SQLite → MongoDB migration helper
- `scripts/spark_scheduler.py` — optional APScheduler runner for `spark_graphs.py`
- `data/students_data.xlsx` — source workbook (three real facts per student)
- `spark_graphs.py` — Seaborn/Matplotlib batch PNG generation with a PySpark path (pandas fast path available)
- `templates/base.html` — floating sidebar shell, glass top bar, auth chip, sign-out controls, flashes, asset wiring
- `templates/landing.html` + `static/css/landing.css` + `static/js/landing.js` — public landing page (live metrics, department explorer, chart gallery + lightbox, feedback form)
- `templates/components.html` — reusable Jinja macros
- `templates/login.html` — two-panel administrative sign-in screen with password toggle and Back to overview button
- `templates/data.html` — Data Explorer table and record inspector
- `static/css/app.css` — centralized design system, floating rounded sidebar, Google Fonts and Material Symbols styling
- `static/js/` — modular page scripts, Data Explorer interactions, landing interactions, client-side error reporting, shared Chart.js/Plotly helpers
- `static/vendor/plotly.min.js` — local Plotly.js bundle for violin, box and heatmap charts
- `static/vendor/chart.umd.min.js` — local Chart.js bundle
- `logs/` — rotating runtime logs (`app.log`, `error.log`, `access.log`, `client.log`)
- `tests/test_app.py` — deterministic route/data/CRUD/landing checks
- `docs/ARCHITECTURE.md`, `docs/GOAL.md`, `docs/archive/`, `CHANGELOG.md` — supporting documentation

## Constraints

- Use the design tokens in `static/css/app.css`; do not inline large CSS/JS blocks.
- All values shown in the UI must come from MongoDB or be derived from those records. Landing page metrics,
  department explorer rows, chart payloads and gallery items all come from live aggregates or generated files.
- Only `student_id`, `name` and `department` are real workbook facts; the other nine fields are deterministic demo
  values created by `scripts/import_students.py`. Keep the provenance banner in `templates/data.html` and the
  provenance disclosure on the landing page.
- Every student name must be uppercase in storage, tables, exports, JSON payloads and chart labels.
  `database.normalize_name` is the shared helper; `scripts/import_students.py`, `app.public_student`, form
  validation and analytics frames all use it.
- Demo performance values are stratified, not cyclic. Preserve high/average/low cohorts and department/semester
  effects so charts stay varied and non-flat.
- Semesters must stay within `1, 3, 5, 7`. Mongo IDs use the explicit `MG01` … `MG655` scheme. The default Data
  Explorer order is MCA first, then CSE, ISE, ECE, EEE, BioTech, Mechanical.
- Keep rules: attendance `<25` → Inactive, CGPA `<4.0` → Not Eligible, percentage `CGPA × 9.5`.
- State-changing requests, including login, logout, feedback and Spark generation, require CSRF. Delete is
  POST-only with confirmation.
- All application pages require an authenticated administrator. Public endpoints are limited to `login`, `static`,
  `index` (landing), `submit_feedback` (CSRF-protected) and `client_log` (bounded browser log lines), plus error handling.
- Write logs for errors and key events through `app.logger`/`db_logger`; rotate files under `logs/`.
- Raw contact values stay masked in the Data Explorer until an admin explicitly reveals them.
- Do not expose connection strings, credentials, addresses, or unnecessary student contact details.
- Do not use CDN assets for charts; Chart.js and Plotly.js are vendored under `static/vendor/`. Google Fonts
  (Plus Jakarta Sans, Inter, JetBrains Mono) and Material Symbols Rounded are linked from `fonts.googleapis.com`
  by explicit design requirement.
- Prefer bars, lines, scatter, histograms, box/violin plots and heatmaps over pie/donut charts; use
  colour-blind-friendly colours and labelled axes.
- The admin sidebar System section links externally to the official college site <https://snpsu.edu.in> as
  **SNPSU Official**; keep `target="_blank"` and `rel="noopener noreferrer"`.
- Keep the visible **Sign out** buttons (sidebar footer and top bar) and the full-width **Back to overview**
  button directly below **Sign in** on the login page.

## Verification

```bash
python -m py_compile app.py database.py spark_graphs.py scripts/import_students.py \
    scripts/migrate_sqlite_to_mongo.py scripts/spark_scheduler.py tests/test_app.py
python scripts/import_students.py
python tests/test_app.py
```

The test client creates and removes one temporary student record and deletes its feedback probe. MongoDB must
be running.
