# Implementation Plan: Patient Records and Chronic Follow-up

**Branch**: `001-patient-records` | **Date**: 2026-11-25 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-patient-records/spec.md`, built from ACS Challenge 04 (health sector) and the team's POC spec. Deadline 2026-11-26 15:00 Khartoum; feature freeze 10:30.

## Summary

A patient-owned medical record with consent-based doctor access and chronic follow-up. Patients
register by phone, keep a structured record (results, prescriptions, unverified uploads), approve,
reject or revoke time-limited doctor access, and see every doctor view in an access log. Doctors
write prescriptions that generate dose rows; patients mark doses taken or missed on a live "today"
screen; doctors see the percentage taken, days left and a running-out warning.

Technical approach: a Django REST Framework JSON API (four apps, SQLite, built-in `User` with the
phone as `username`, DRF token auth) and a separate Next.js Arabic RTL frontend, joined only by the
contract in [contracts/api.md](contracts/api.md). Access is enforced on the server by one
`HasActiveGrant` permission. Due doses, overdue checks, expiry and adherence are computed on each
request, so there is no scheduler.

## Technical Context

**Language/Version**: Python 3.12+ (3.14 on the dev machine); TypeScript with Node.js 20+ for the frontend

**Primary Dependencies**: Django 6.1, Django REST Framework 3.18 (with `rest_framework.authtoken`), django-cors-headers 4.9; Next.js (frontend teammate's choice of internals)

**Storage**: SQLite; uploaded files on disk under `MEDIA_ROOT`

**Testing**: Django `TestCase` for dose generation, adherence and grant enforcement only (research R16); everything else by curl ([quickstart.md](quickstart.md)) and the frontend

**Target Platform**: Local Linux dev server for the demo; phone-sized browser window

**Project Type**: Web application (JSON API backend + Next.js frontend)

**Performance Goals**: None beyond a responsive demo; `patient/today` polled every 60 seconds by one or two clients

**Constraints**: About 16 hours of build time; Arabic only, right to left; times stored in UTC, shown in Khartoum time (UTC+2, no daylight saving); uploads JPG, PNG or PDF up to 5 MB; access up to 90 days; no push, no background jobs

**Scale/Scope**: Demo scale (a handful of users); 10 tables, about 25 endpoints, 14 screens; at most 540 dose rows per prescription

No item is left as NEEDS CLARIFICATION; all decisions are in [research.md](research.md).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Result |
| --- | --- | --- |
| I. Simplicity | Built-in `User` (phone in `username`), DRF token auth, generic views, JSONField lists instead of lookup tables, computed states instead of jobs. No service layer. Four apps by domain. Only three packages. | Pass |
| I. Abstractions only at 3+ uses | `HasActiveGrant` is used by 6 views; `normalize_phone` by 3 (register, login, lookup); `IsPatient` and `IsDoctor` by every view. `timeline_items` is a function in `records/views.py` (not a new module) used by 2 views, justified in Complexity Tracking. Nothing else is shared. | Pass |
| I. Only what the challenge asks | `ChronicCondition` table, `auth/refresh` and the separate doctor records endpoint are dropped. Caregivers, push, verification are future work. | Pass |
| II. Every line understood | No signals, no metaclasses, no custom auth backend. Notifications and access log entries are created explicitly in the view where the event happens. | Pass |
| III. No AI slop | Applies to the code and is checked in review. Plan constraint: no comments or docstrings, no emojis in API messages or UI text, no README beyond a short run guide. | Pass (enforced at review) |
| IV. Contract first | Full request and response shapes, status codes and error bodies in [contracts/api.md](contracts/api.md), with examples usable as frontend mocks. JSON only. DRF default error bodies. Changes from the POC outline are listed for the frontend teammate. | Pass |
| V. Always demoable | Vertical slices in demo order (below), `seed_demo` command, cut order kept from the POC spec, curl checks in quickstart. Tests only for the tricky logic. | Pass |
| Stack | Django + DRF + SQLite, Next.js frontend, django-cors-headers, built-in user with DRF token auth, settings from environment variables with local defaults. | Pass |

Deviations from the team's POC spec (not from the constitution), made to comply with it:

- The POC spec's custom user model becomes the built-in `User` with the phone in `username` (constitution: built-in user model).
- `auth/refresh` is dropped because DRF tokens do not expire.

**Post-design re-check (after Phase 1)**: Pass. The data model has 10 tables (the POC spec had 12 with `User` and the optional lookup table); the contract adds no endpoint beyond the POC outline and removes two. One item is listed in Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/001-patient-records/
├── spec.md              # Feature spec (from the POC spec)
├── plan.md              # This file
├── research.md          # Phase 0: decisions R1 to R18
├── data-model.md        # Phase 1: tables, rules, state transitions
├── quickstart.md        # Phase 1: run guide and curl validation
├── contracts/
│   └── api.md           # Phase 1: the backend/frontend contract
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

```text
backend/
├── manage.py
├── requirements.txt
├── config/
│   ├── settings.py          # TIME_ZONE Africa/Khartoum, LANGUAGE_CODE ar, DRF token auth, CORS, MEDIA
│   └── urls.py              # /api/ includes (documents are served by records.views.document_file, not /media/)
├── accounts/
│   ├── models.py            # PatientProfile, DoctorProfile
│   ├── phone.py             # normalize_phone
│   ├── permissions.py       # IsPatient, IsDoctor
│   ├── serializers.py
│   ├── views.py             # register, login, me/profile
│   └── urls.py
├── access/
│   ├── models.py            # AccessRequest, AccessLog
│   ├── permissions.py       # HasActiveGrant
│   ├── serializers.py
│   ├── views.py             # doctor requests and patient list, patient decisions and log
│   ├── urls.py
│   └── tests.py             # grant enforcement
├── records/
│   ├── models.py            # CheckResult, Document, Prescription (dose generation, adherence), Dose, ScheduledCheck
│   ├── serializers.py
│   ├── views.py             # today, timeline, prescriptions, doses, checks, documents, summary, doctor additions, stop
│   ├── urls.py
│   ├── tests.py             # dose generation and adherence
│   └── management/commands/seed_demo.py
├── notifications/
│   ├── models.py            # Notification
│   ├── serializers.py
│   ├── views.py
│   └── urls.py
└── media/                   # uploads, git-ignored

frontend/                    # Next.js, owned by the frontend teammate (14 screens, Arabic RTL)
```

**Structure Decision**: Web application with `backend/` (Django project `config` plus four apps,
research R17) and `frontend/` (Next.js, structure chosen by its owner). Each app registers its models
in `admin.py` so the demo data can be inspected in the Django admin.

## Key Design Points

- **Grant check** (research R5): `HasActiveGrant` on every `doctor/patients/{patient_id}/...` view and on prescription stop; each view writes its own `AccessLog` row.
- **Lookup** (R7): always `202` with one fixed body; a request and notification are created only for a real patient with no open request.
- **Doses** (R8, R9): generated in Khartoum local time with `bulk_create` when a prescription is created; displayed status (`upcoming`, `due`, `taken`, `missed`) and adherence are computed on read.
- **Expiry and overdue** (R6, data model): computed from timestamps on every request, never stored.
- **Integrity**: no update or delete views for results, documents or prescriptions; corrections link with `corrects`; stop is the only prescription change.
- **Demo data** (R15): `seed_demo` resets Amna, Khadija and Dr. Osman; Khadija's history yields 71% and a 3-day warning.

## Build Order (vertical slices, from the POC timeline)

| Slice | Backend | Frontend | Demo step |
| --- | --- | --- | --- |
| 0. Contract (Wed 23:00) | Agree [contracts/api.md](contracts/api.md) together | Mocks from its examples | |
| 1. Accounts | Settings, profiles, register, login, `me/profile`, `seed_demo` skeleton | RTL layout, Arabic font, login and register | 1, 2 |
| 2. Access | AccessRequest, AccessLog, `HasActiveGrant`, request, decide, revoke, log, doctor patient list, tests | Access screen, doctor patient list, request form | 3, 6 |
| 3. Prescriptions and doses | Prescription, Dose generation, mark, adherence, `today`, prescriptions list, stop, tests | Patient home, my medicines, prescription form | 4, 5 |
| 4. Summary and results | CheckResult, `summary` with timeline, `patient/records` | Patient summary, add result, record timeline | 4, 5 |
| 5. Checks and documents | ScheduledCheck with repeat, Document upload and validation | Checks screen, schedule form, upload | 2, 4 |
| 6. Notifications | Notification creation in the four events, feed, read | Notifications screen, unread badge | |
| Freeze (Thu 10:30) | Full `seed_demo` with Khadija's history; run quickstart | Connect every screen to the real API | all |

If behind, cut in this order: the access log screen, linking documents to results, repeating checks,
the notifications feed. Never cut access approval, dose marking, or the percentage on the doctor's screen.

## Complexity Tracking

| Item | Why | Simpler option rejected |
| --- | --- | --- |
| `timeline_items` shared by 2 views (Principle I asks for 3 uses) | The patient record and the doctor summary must return the same timeline in the same order | Copying the load, serialise and sort code into both views would let the two lists drift apart |
