<!--
Sync Impact Report
Version change: 1.0.0 -> 1.1.0
Modified principles:
  IV. Contract-First Backend/Frontend Split (title kept): one owner builds both sides, possibly with
      parallel agents; a contract change is recorded in the contract before code depends on it.
  II. Every Line Is Understood: also covers code written by parallel agents.
Modified sections:
  Technology Stack and Constraints: the frontend is no longer the teammate's; its structure follows the
      feature's frontend plan.
  Team Workflow: one owner for backend and frontend; the teammate's frontend code is the style reference;
      rules for parallel agents.
  Governance: amendments are proposed and approved by the owner.
Added sections: none
Removed sections: none
Templates: not modified (they read this file at runtime)
Deferred TODOs: none
-->

# Raqeeb Constitution

## Core Principles

### I. Simplicity Under Time Pressure

Challenges are time-boxed, so the simplest solution that meets the stated requirements wins.

- Build only what the challenge asks for. No speculative features, settings, or extension points.
- Prefer framework defaults: Django models, the admin, built-in auth, generic views and
  DRF generic views or viewsets before any custom machinery.
- No new abstraction (base class, mixin, service layer, helper module) until the same code is
  needed in at least three places.
- Add a third-party package only when it saves more time than it costs to learn and explain.
- Flat, obvious structure: one Django app per clear domain area, not one per model.

Rationale: every extra layer costs build time and is one more thing to defend in front of judges.

### II. Every Line Is Understood

AI assistance is allowed; code the owner cannot explain is not.

- The owner MUST be able to explain any line in the project, why it is there, and what would
  break without it.
- AI output MUST be read and understood before it is accepted, including code written by several
  agents working in parallel. Anything unclear is rewritten more simply or removed.
- Prefer explicit, readable code over clever one-liners, metaprogramming, or magic.
- Names MUST say what things are and do, so the code reads without explanation.

Rationale: judges ask questions about the code; a correct answer requires real understanding.

### III. No AI Slop

The code MUST look like it was written by a focused developer, not generated.

- No code comments and no docstrings. Clear names replace them.
- No emojis anywhere: code, commit messages, API responses, logs, UI text, or docs.
- No leftover debug prints, commented-out code, unused imports, unused variables, or dead
  functions.
- No placeholder or TODO stubs in delivered code.
- No defensive boilerplate for cases that cannot happen: redundant try/except, repeated
  validation the framework already does, or wrapper functions that only forward a call.
- No filler files: no long READMEs, changelogs, or docs the challenge did not ask for.
  A short run guide is allowed.

Rationale: slop signals unreviewed AI output and makes the code harder to read and defend.

### IV. Contract-First Backend/Frontend Split

The backend (Django) and the frontend (Next.js) are joined only by the HTTP API. One owner builds
both sides, and the two sides MAY be built at the same time, for example by parallel agents.

- Before coding a feature, its endpoints are written in the feature's contract: method, URL,
  request body, response body, and status codes. The contract lives in the feature's spec folder
  (for example `specs/001-patient-records/contracts/api.md`).
- The backend serves JSON only. It does not render HTML pages for the frontend.
- Response shapes stay consistent: the same field names and error format across endpoints.
  Errors use standard HTTP status codes and DRF's default error body.
- A contract change MUST be recorded in the contract file before code on either side depends on
  it, and any work running in parallel on the other side MUST be told of the change.

Rationale: a fixed, written contract lets each side be built at full speed, by one person or by
parallel agents, without one blocking or silently breaking the other.

### V. Always Demoable

The project MUST be in a runnable, presentable state as early and as often as possible.

- Build in vertical slices: finish one feature end to end (model, endpoint, page) before
  starting the next.
- Core requirements first, extras only after the core works.
- Verification is by running it: curl, the DRF browsable API, or the frontend page.
  Automated tests are written only when the challenge requires them or when a piece of logic
  is tricky enough that a test is faster than manual checking.
- Seed or fixture data exists so the demo works on a fresh database.

Rationale: when time runs out, a working subset scores better than a broken whole.

## Technology Stack and Constraints

- Backend: Python, Django, Django REST Framework. SQLite unless the challenge requires another
  database.
- Frontend: Next.js. Its structure and rules are set in the feature's frontend plan
  (`specs/001-patient-records/frontend-plan.md`); the frontend code a teammate started is the
  style reference for the rest of it.
- Cross-origin access via django-cors-headers, allowing the frontend's dev origin.
- Authentication, when needed, uses Django's built-in user model with DRF token or session
  auth. No custom auth system.
- Configuration via environment variables with safe local defaults; secrets are never committed.
- The backend starts with the standard commands: install requirements, `migrate`, `runserver`.

## Team Workflow

- Ownership: one developer owns both the Django project and the Next.js project and reviews and
  understands all code in both, AI-written or not. The frontend was started by a teammate; that
  code is kept as the style reference, and may be restructured or replaced where the frontend
  plan says so.
- Spec Kit flow is used lightly: a short spec and plan per challenge, with the API contract as
  the most important part of the plan, plus a frontend plan for the Next.js side.
- Parallel agents MAY build separate parts at once when each owns a disjoint set of files and
  they coordinate through one shared written log. Their output is reviewed like any other AI code
  (Principle II) before it is committed.
- Before committing, the author runs the code, removes slop per Principle III, and confirms
  they can explain the change.
- Commit messages are short, plain, and descriptive.

## Governance

This constitution overrides other practices for this project. Any spec, plan, task list, or
code that conflicts with it is changed to comply.

- Amendments: the owner proposes and approves a change; the file is updated with a new version
  and the Sync Impact Report at the top.
- Versioning: MAJOR for removing or redefining a principle, MINOR for adding a principle or
  section or materially expanding guidance, PATCH for wording fixes.
- Compliance: every plan checks the five principles before design starts, and every review
  checks Principles II and III. Added complexity MUST be justified in the plan.

**Version**: 1.1.0 | **Ratified**: 2026-11-25 | **Last Amended**: 2026-11-26
