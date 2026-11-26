# Research: Patient Records and Chronic Follow-up

All Technical Context unknowns are resolved below. Each decision follows the constitution:
framework defaults first, nothing the challenge does not need.

## R1. Versions

- **Decision**: Python 3.12 or newer (3.14 on the dev machine), Django 6.1, Django REST Framework 3.18, django-cors-headers 4.9. SQLite. No other backend packages.
- **Rationale**: Current releases, already installable here. SQLite needs no setup and the data is small.
- **Alternatives considered**: Django 5.2 LTS (fine, but no reason to pick an older line for a 2-day POC); PostgreSQL (setup time, no benefit at this scale).

## R2. User model and login by phone or national ID

- **Decision**: Django's built-in `User`, with `username` holding the normalised phone number. Role comes from which profile exists (`PatientProfile` or `DoctorProfile`).
- **Rationale**: The constitution requires the built-in user model. `username` is already unique and indexed, and `authenticate(username=phone, password=...)` works with no custom backend. A patient may also log in with the national ID: the login serializer looks the profile up and authenticates with its user's `username`.
- **Alternatives considered**: A custom user model with a `phone` field and `USERNAME_FIELD = "phone"` (the POC spec's suggestion). Rejected: it needs a custom manager and is a constitution deviation for no gain. A `role` field on a separate table: redundant with the profile.

## R3. Tokens

- **Decision**: DRF `TokenAuthentication` (`rest_framework.authtoken`). Login returns `{token, role}`. Requests send `Authorization: Token <key>`. No refresh endpoint.
- **Rationale**: Built into DRF and allowed by the constitution. Tokens do not expire, so `auth/refresh` from the POC spec is not needed.
- **Alternatives considered**: SimpleJWT (extra package and a refresh flow to explain); session auth (CSRF and cookie setup across the two origins).
- **Contract change from the POC spec**: `auth/refresh` is dropped. The frontend teammate must know.

## R4. Phone normalisation

- **Decision**: One function `normalize_phone` in `accounts`: drop spaces and dashes, change a leading `+249` or `249` to `0`. Digits arrive Latin: the frontend converts Arabic-Indic digits before sending (R14). Used by register, login and the access request lookup. National IDs never start with `249`; they only have spaces and dashes dropped (`strip_separators`). Login and the access request lookup try the phone first, then the national ID. Registration and profile edits refuse a national ID that is a registered phone, and a phone that is a registered national ID, so one identifier always means one person.
- **Rationale**: Users type `+249 91 234 5678`, `0912345678` or `٠٩١٢٣٤٥٦٧٨`; all must match. It is needed in three places, so a function is justified.
- **Alternatives considered**: A phone-number library (extra package for one country).

## R5. Enforcing access on the server

- **Decision**: Permission classes `IsPatient`, `IsDoctor` and `HasActiveGrant`. `HasActiveGrant` reads `patient_id` from the URL and checks for an `AccessRequest` with this doctor, this patient, `status="approved"` and `expires_at > now`. Each doctor-patient view writes its own `AccessLog` entry with its action (`viewed`, `added_result`, `added_prescription`, `uploaded`, `scheduled_check`).
- **Rationale**: One check used by six views. Writing the log in the view keeps the permission free of side effects and lets each view record its exact action.
- **Alternatives considered**: Checking only the doctor role (explicitly forbidden by the spec); writing the log inside the permission (it runs for failed and OPTIONS requests too, and cannot know the action).
- **No grant**: `403` with `{"detail": "..."}`. Unknown patient id: also `403`, so the doctor learns nothing.

## R6. The "expired" state

- **Decision**: Stored statuses are `pending`, `approved`, `rejected`, `revoked`. "Expired" is computed: `approved` and `expires_at <= now`. The API returns the computed value in `status`.
- **Rationale**: The spec says expiry is checked on every request with no background job. Computing it means it can never be stale.
- **Alternatives considered**: Updating rows to `expired` lazily (writes during reads, two sources of truth).

## R7. Identical lookup reply

- **Decision**: `POST doctor/access-requests` always returns `202` with the same body `{"detail": "إذا كان هذا المريض مسجلا فسيصله طلبك"}` after validation of `days` passes. A request and a notification are created only when the identifier matches a patient and no open request exists for the pair.
- **Rationale**: Same status and body for every case, so nobody can test who is registered.
- **Alternatives considered**: Returning the created request (leaks existence).

## R8. Time zone

- **Decision**: `USE_TZ = True`, `TIME_ZONE = "Africa/Khartoum"`. The database stores UTC; DRF outputs ISO 8601 with `+02:00`. Prescription `times_of_day` are Khartoum wall-clock `"HH:MM"`; dose generation combines each date with each time in `ZoneInfo("Africa/Khartoum")`. "Today" means the Khartoum date (`timezone.localdate()`).
- **Rationale**: Meets "store UTC, show Khartoum" with Django defaults. Khartoum has no daylight saving, so there are no gaps or repeats.
- **Alternatives considered**: Frontend conversion from UTC (every screen must remember to do it).

## R9. Dose status and adherence

- **Decision**: Stored dose status is `pending`, `taken` or `missed` (the last two only when the patient marks it). The API reports a pending dose whose window ended (`scheduled_at + 2h < now`) as `missed`. Marking is allowed only inside the window, and only for an active prescription.
  - Percentage taken = taken / (doses marked taken or missed + pending doses whose window ended). `null` when the denominator is 0.
  - Remaining = total quantity - taken x units per dose. Days left = remaining // (units per dose x len(times of day)). Running out when days left <= 3.
- **Rationale**: The spec's "doses whose time has passed" would count a dose 10 minutes old, still inside its window, as not taken and drop the percentage on stage. Using the window end avoids that. No job is needed to flip statuses.
- **Alternatives considered**: A scheduled job that marks missed doses (needs a scheduler, which the spec forbids).

## R10. Stopping a prescription

- **Decision**: Set `status="stopped"`, `stopped_at=now`, `stop_reason`, and delete its pending doses whose window has not ended (`scheduled_at >= now - 2 h`), including the one due right now. Doses already taken, missed, or past their window stay.
- **Rationale**: Future doses of a stopped medicine must not appear as due or count as missed. Doses are generated rows, not record entries, so removing future ones does not break the add-only rule for the record.
- **Alternatives considered**: A `cancelled` dose status (one more state to filter in every query).

## R11. File uploads

- **Decision**: `FileField` under `MEDIA_ROOT/documents/` with a random file name (`uuid4` + the original extension). Files are never served from `MEDIA_URL`: `file_url` points to `GET api/documents/{id}/file/` with a `TimestampSigner` signature of (document id, viewer id) valid for 1 hour, and that view re-checks ownership or an active grant on every request, so a revoke also ends file access. A signed link, not a token header, so `<img src>` works. The serializer checks the extension (`.jpg`, `.jpeg`, `.png`, `.pdf`) and size (5 MB or less). Multipart requests.
- **Rationale**: `FileField` needs no Pillow. Checking the extension and size meets the spec.
- **Alternatives considered**: `ImageField` (needs Pillow and does not accept PDF); object storage (not needed for a POC).

## R12. Lists inside profiles and prescriptions

- **Decision**: `JSONField` lists for `allergies`, `chronic_conditions` and `times_of_day`. No `ChronicCondition` table.
- **Rationale**: The POC spec allows text lists, and the lookup table is marked optional. A pick list can be a constant in the frontend.
- **Alternatives considered**: Related tables (more models, serializers and joins for the same screen).

## R13. Record timeline

- **Decision**: One view loads the patient's results, prescriptions and documents, serialises each with a `kind` field, and sorts the combined list by `created_at` descending in Python.
- **Rationale**: Three small querysets; no pagination needed for a POC.
- **Alternatives considered**: A generic "entry" table (a schema built only for one screen).

## R14. Arabic messages and digits

- **Decision**: `LANGUAGE_CODE = "ar"` so Django and DRF validation errors come out in Arabic. Messages written by the team are in Arabic. The UI uses Latin digits everywhere (dates, times, percentages, phone numbers).
- **Rationale**: Free translations from Django. Latin digits match what phones and IDs show and avoid converting in two directions.
- **Alternatives considered**: Arabic-Indic digits.
- **Input digits**: the frontend sends Latin digits only, converting any Arabic-Indic or Persian digits the user types. The backend does not convert them.

## R15. Demo seed data

- **Decision**: A management command `seed_demo` that clears demo users and creates:
  - Patient **Amna** (phone `0911000001`), 54, type 2 diabetes and hypertension, penicillin allergy, no doctor access yet. Used for the live flow.
  - Doctor **Dr. Osman** (phone `0922000001`), internal medicine, Port Sudan Teaching Hospital. Used for the live flow.
  - Patient **Khadija** (phone `0911000002`, national ID `22334455667`) with a grant to Dr. Osman approved 14 days ago for 60 days, and amlodipine 5 mg, 1 unit at 21:00, from 14 days ago to 15 days ahead, total quantity 13. The 14 past doses: 10 taken, 4 missed. That gives 71% taken, 3 remaining, 3 days left, so the warning shows. Plus a few results (blood pressure, HbA1c) and one overdue HbA1c check.
  - All passwords `demo1234`.
- **Rationale**: Step 5 of the demo needs two weeks of history and cannot wait two weeks. A second patient already on the doctor's list makes the switch one click. One evening dose a day keeps the numbers fixed from 00:00 to 23:00 Khartoum, whenever the seed runs that day; a twice-daily history would shift the percentage depending on the hour.
- **Alternatives considered**: Faking the clock (confusing to explain); giving Amna the history (she would already have records, which contradicts "her paper file stayed behind").

## R16. Tests

- **Decision**: A small Django `TestCase` set for two pieces of logic only: dose generation and the adherence numbers (R9), and grant enforcement (`403` without an active grant, after revoke, after expiry). Everything else is checked by running it with curl and the frontend.
- **Rationale**: The constitution asks for tests only where logic is tricky. These are the two places where a mistake ruins the demo or the privacy claim.
- **Alternatives considered**: Contract tests for every endpoint (no time).

## R17. Django apps

- **Decision**: Four apps: `accounts` (profiles, register, login, me, phone normalisation, role permissions), `access` (requests, grants, access log), `records` (results, documents, prescriptions, doses, checks, today, timeline, summary), `notifications`.
- **Rationale**: One app per domain area. `records` is the largest but its models are tightly linked (today and summary need all of them).
- **Alternatives considered**: A single app (one huge models file); one app per model (forbidden by the constitution).

## R18. Notifications

- **Decision**: Created in the view where the event happens, with `Notification.objects.create(...)`: `access_requested` (to the patient), `access_approved` (to the doctor), `prescription_added` and `check_scheduled` (to the patient). Due doses, overdue checks and low stock are not stored; `today` computes them.
- **Rationale**: Follows the spec. `access_approved` gives the doctor's feed something to show.
- **Alternatives considered**: Django signals (hidden control flow, harder to explain).
