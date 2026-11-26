# API Contract: Patient Records and Chronic Follow-up

The agreed interface between the Django backend and the Next.js frontend. The examples are valid
response bodies, so the frontend can use them as mock data while the backend is built. Any change is
told to the other side before it is merged (constitution IV).

## Conventions

- Base URL: `http://localhost:8000/api/`. Every path ends with `/`.
- JSON everywhere, except document uploads (`multipart/form-data`).
- Auth: `Authorization: Token <token>` on every call except register and login.
- Dates: `"YYYY-MM-DD"`. Datetimes: ISO 8601 in Khartoum time, for example `"2026-11-26T08:00:00+02:00"`. Send datetimes the same way.
- Numbers are JSON numbers (`COERCE_DECIMAL_TO_STRING = False`), including decimals such as `7.8`.
- Lists are newest first, except schedules, which are soonest first: doses by `scheduled_at` ascending, checks by `due_date` ascending.
- No pagination.
- Messages are Arabic. Numbers are shown with Latin digits in the UI.
- The frontend sends Latin digits only, in every field. If a user types Arabic-Indic (`٠-٩`) or Persian (`۰-۹`) digits, the frontend converts them before sending; the backend does not.

### Errors (DRF default bodies)

| Status | When | Body |
| --- | --- | --- |
| `400` | Field validation | `{"field_name": ["رسالة"]}` |
| `400` | Rule broken (wrong state, outside dose window) | `{"detail": "رسالة"}` |
| `400` | Wrong phone, national ID or password | `{"non_field_errors": ["رقم الهاتف أو الرقم الوطني أو كلمة المرور غير صحيحة"]}` |
| `401` | Missing or invalid token | `{"detail": "..."}` |
| `403` | Wrong role, no active grant, not the author | `{"detail": "..."}` |
| `404` | Object id not found in the caller's own data | `{"detail": "..."}` |

A doctor calling `doctor/patients/{patient_id}/...` for a patient they have no active grant for gets
`403`, whether or not that patient exists.

## Shared objects

These shapes are reused below by name.

**DoctorBrief**

```json
{"id": 3, "full_name": "د. عثمان الأمين", "specialty": "باطنية", "hospital": "مستشفى بورتسودان التعليمي", "verified": false}
```

**PatientProfile** (returned by `me/profile` for a patient and in the doctor summary)

```json
{
  "id": 7,
  "full_name": "آمنة محمد",
  "national_id": "11223344556",
  "date_of_birth": "1972-03-14",
  "age": 54,
  "sex": "female",
  "blood_group": "O+",
  "weight_kg": 78.5,
  "height_cm": 160,
  "allergies": ["البنسلين"],
  "chronic_conditions": ["السكري النوع الثاني", "ارتفاع ضغط الدم"],
  "city": "بورتسودان"
}
```

`sex`: `male`, `female`. `blood_group`: `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`, `unknown`. `age` is read-only.

**DoctorProfile**

```json
{"id": 3, "full_name": "د. عثمان الأمين", "specialty": "باطنية", "hospital": "مستشفى بورتسودان التعليمي", "verified": false}
```

**AccessRequest**

```json
{
  "id": 12,
  "doctor": {"id": 3, "full_name": "د. عثمان الأمين", "specialty": "باطنية", "hospital": "مستشفى بورتسودان التعليمي", "verified": false},
  "requested_days": 60,
  "status": "approved",
  "created_at": "2026-11-26T11:02:10+02:00",
  "decided_at": "2026-11-26T11:03:00+02:00",
  "expires_at": "2027-01-25T11:03:00+02:00",
  "revoked_at": null
}
```

`status`: `pending`, `approved`, `rejected`, `revoked`, `expired` (computed).

**Prescription**

```json
{
  "id": 21,
  "medicine_name": "ميتفورمين",
  "strength": "500 mg",
  "units_per_dose": 1,
  "times_of_day": ["08:00", "20:00"],
  "start_date": "2026-11-26",
  "end_date": "2026-12-25",
  "total_quantity": 60,
  "instructions": "بعد الأكل",
  "status": "active",
  "stopped_at": null,
  "stop_reason": "",
  "doctor": {"id": 3, "full_name": "د. عثمان الأمين", "specialty": "باطنية", "hospital": "مستشفى بورتسودان التعليمي", "verified": false},
  "added_by_name": "د. عثمان الأمين",
  "author_role": "doctor",
  "created_at": "2026-11-26T11:05:00+02:00",
  "taken_count": 1,
  "due_count": 1,
  "percent_taken": 100,
  "remaining_quantity": 59,
  "days_left": 29,
  "running_out": false
}
```

`status`: `active`, `stopped`. `percent_taken` is `null` while no dose is due yet. A dose whose window had already ended when the prescription was saved is not created. The computed fields are defined in [data-model.md](../data-model.md#prescription).

**Dose**

```json
{
  "id": 501,
  "prescription_id": 21,
  "medicine_name": "ميتفورمين",
  "strength": "500 mg",
  "units_per_dose": 1,
  "scheduled_at": "2026-11-26T20:00:00+02:00",
  "status": "due",
  "marked_at": null
}
```

`status` as shown: `upcoming` (before the window), `due` (inside the window, not marked), `taken`, `missed` (marked missed, or window ended unmarked).

**CheckResult**

```json
{
  "id": 40,
  "check_type": "blood_pressure",
  "value": 150,
  "value_secondary": 95,
  "unit": "mmHg",
  "measured_at": "2026-11-26T11:04:00+02:00",
  "notes": "",
  "corrects": null,
  "added_by_name": "د. عثمان الأمين",
  "author_role": "doctor",
  "created_at": "2026-11-26T11:04:30+02:00"
}
```

`check_type`: `blood_pressure`, `blood_glucose`, `hba1c`, `creatinine`, `weight`, `other`. `value_secondary` is the diastolic value, required for `blood_pressure` and `null` otherwise. `corrects` is the id of the result this one corrects.

**Document**

```json
{
  "id": 9,
  "title": "نتيجة سكر تراكمي قديمة",
  "document_type": "lab_result",
  "document_date": "2025-06-10",
  "file_url": "http://localhost:8000/api/documents/9/file/?signature=9%3A2%3A1t8xQ2%3A...",
  "linked_result": null,
  "verified": false,
  "added_by_name": "آمنة محمد",
  "author_role": "patient",
  "created_at": "2026-11-26T11:00:40+02:00"
}
```

`document_type`: `lab_result`, `prescription`, `report`, `imaging`, `other`. `verified` is always `false`; the UI shows "رفع غير موثق".

`file_url` is a signed link for the user who fetched the object, valid for 1 hour; use it directly in `<img src>`, `<a href>` or `window.open`, with no `Authorization` header. Fetch the record again for a fresh link. See [GET `documents/{document_id}/file/`](#get-documentsdocument_idfile).

**ScheduledCheck**

```json
{
  "id": 15,
  "check_type": "hba1c",
  "due_date": "2027-02-24",
  "repeat_every_days": 90,
  "status": "upcoming",
  "is_overdue": false,
  "completed_at": null,
  "linked_result": null,
  "doctor": {"id": 3, "full_name": "د. عثمان الأمين", "specialty": "باطنية", "hospital": "مستشفى بورتسودان التعليمي", "verified": false}
}
```

`status`: `upcoming`, `done`. `repeat_every_days` is `null` for a one-time check.

**TimelineItem**: a CheckResult, Prescription or Document object with one extra field `kind`
(`"result"`, `"prescription"`, `"document"`), sorted by `created_at`, newest first.

```json
[
  {"kind": "prescription", "id": 21, "medicine_name": "ميتفورمين", "...": "all Prescription fields"},
  {"kind": "result", "id": 40, "check_type": "blood_pressure", "...": "all CheckResult fields"},
  {"kind": "document", "id": 9, "title": "نتيجة سكر تراكمي قديمة", "...": "all Document fields"}
]
```

**Notification**

```json
{
  "id": 30,
  "notification_type": "access_requested",
  "title": "طلب وصول جديد",
  "body": "د. عثمان الأمين (باطنية، مستشفى بورتسودان التعليمي) يطلب الوصول إلى سجلك لمدة 60 يوما",
  "link": "/patient/access",
  "created_at": "2026-11-26T11:02:10+02:00",
  "read_at": null
}
```

`notification_type`: `access_requested`, `access_approved`, `prescription_added`, `check_scheduled`.

## Auth and profile

### POST `auth/register/patient/`

Anyone. Request:

```json
{
  "phone": "0911000001",
  "password": "demo1234",
  "full_name": "آمنة محمد",
  "national_id": "11223344556",
  "date_of_birth": "1972-03-14",
  "sex": "female",
  "blood_group": "O+",
  "weight_kg": 78.5,
  "height_cm": 160,
  "allergies": ["البنسلين"],
  "chronic_conditions": ["السكري النوع الثاني", "ارتفاع ضغط الدم"],
  "city": "بورتسودان"
}
```

`national_id` is required, `city` is optional. Password at least 8 characters and must pass Django's password validators (not common, not all digits, not too similar to the phone), each failure under `password`. Phone is normalised (research R4); `national_id` only has spaces and dashes dropped and must be digits. A national ID can never be a phone number: `400` `{"national_id": ["الرقم الوطني لا يمكن أن يكون رقم هاتف"]}` when it is the patient's own phone or any registered phone (in `09…` or `2499…` form), and a phone that is already some patient's national ID is refused as taken.

`201`:

```json
{"token": "9944b09199c62bcf9418ad846dd0e4bbdfc6ee4b", "role": "patient", "profile": {"...": "PatientProfile"}}
```

`400` when the phone or national ID is already used, or a field is invalid.

### POST `auth/register/doctor/`

Anyone. Request:

```json
{"phone": "0922000001", "password": "demo1234", "full_name": "د. عثمان الأمين", "specialty": "باطنية", "hospital": "مستشفى بورتسودان التعليمي"}
```

`201`: `{"token": "...", "role": "doctor", "profile": {"...": "DoctorProfile"}}`

### POST `auth/login/`

Anyone. Request: `{"identifier": "0911000001", "password": "demo1234"}`. `identifier` is the phone, or for a patient the national ID (`{"identifier": "11223344556", ...}`). Doctors log in with their phone.

`200`: `{"token": "9944b09199c62bcf9418ad846dd0e4bbdfc6ee4b", "role": "patient"}`

`400`: `{"non_field_errors": ["رقم الهاتف أو الرقم الوطني أو كلمة المرور غير صحيحة"]}`

There is no refresh endpoint; the token does not expire (research R3). Logging out is dropping the token in the frontend.

### GET, PATCH `me/profile/`

Both roles. `200`:

```json
{"role": "patient", "phone": "0911000001", "profile": {"...": "PatientProfile or DoctorProfile"}}
```

PATCH takes any subset of the profile fields (not `phone`, `id`, `age`, `verified`) and returns the same shape.

`403` for an account with neither profile (for example an admin). Such an account also cannot log in: `auth/login/` returns `400` `{"non_field_errors": ["هذا الحساب ليس حساب مريض أو طبيب"]}`.

## Patient endpoints

All require a patient token; a doctor token gets `403`.

### GET `patient/today/`

Called when the app opens and every 60 seconds while it is open. `200`:

```json
{
  "now": "2026-11-26T20:05:00+02:00",
  "due_now": [{"...": "Dose with status due"}],
  "today_doses": [{"...": "every Dose scheduled today (Khartoum date), soonest first"}],
  "checks_due": [{"...": "ScheduledCheck upcoming with due_date <= today, overdue ones have is_overdue true"}],
  "running_out": [{"prescription_id": 21, "medicine_name": "ميتفورمين", "strength": "500 mg", "remaining_quantity": 4, "days_left": 2}],
  "unread_count": 2
}
```

### GET `patient/records/`

`200`: `[TimelineItem, ...]` for the patient's own record.

### GET `patient/prescriptions/`

`200`: `[Prescription, ...]`, active ones first, then stopped, each group newest first.

### POST `patient/doses/{dose_id}/mark/`

Request: `{"status": "taken"}` or `{"status": "missed"}`.

`200`: the updated Dose.
`400` `{"detail": "..."}`: outside the window (30 minutes before to 2 hours after) or the prescription is stopped.
`404`: not this patient's dose.

### GET `patient/checks/`

`200`: `[ScheduledCheck, ...]` with `status` `upcoming`, soonest first.

### POST `patient/checks/{check_id}/done/`

Request: `{"linked_result": 40}` or `{}`.

`200`:

```json
{"done": {"...": "ScheduledCheck with status done"}, "next": {"...": "the new ScheduledCheck, or null for a one-time check"}}
```

`400` when already done. `404` when not this patient's check.

The next check is due on the previous due date + `repeat_every_days`. When that date is already past (the check was done late), whole intervals are added until it is today or later, so the new check is never born overdue.

### POST `patient/documents/`

`multipart/form-data`: `file` (JPG, PNG or PDF, 5 MB or less), `title`, `document_type`, `document_date` (optional).

`201`: Document with `author_role` `patient`. `400` `{"file": ["..."]}` for a wrong type or size.

### GET `patient/access/`

`200`:

```json
{
  "pending": [{"...": "AccessRequest with status pending"}],
  "active": [{"...": "AccessRequest with status approved"}],
  "past": [{"...": "AccessRequest with status rejected, revoked or expired"}]
}
```

### POST `patient/access/{request_id}/approve/`, `reject/`, `revoke/`

No body. `200`: the updated AccessRequest.

- `approve`, `reject`: only from `pending`. Approve sets `expires_at = now + requested_days` and notifies the doctor.
- `revoke`: only from an active `approved` grant.
- `400` `{"detail": "..."}` for any other state. `404` when not this patient's request.

### GET `patient/access-log/`

`200`:

```json
[{"id": 77, "doctor": {"...": "DoctorBrief"}, "action": "viewed", "created_at": "2026-11-26T11:03:20+02:00"}]
```

`action`: `viewed`, `added_result`, `added_prescription`, `uploaded`, `scheduled_check`.

## Doctor endpoints

All require a doctor token; a patient token gets `403`. Every `doctor/patients/{patient_id}/...`
endpoint also requires an active grant for that patient (`403` otherwise) and writes an access log entry.

### POST `doctor/access-requests/`

Request: `{"identifier": "0911000001", "days": 60}`. `identifier` is a national ID or a phone number (the patient can give the doctor either). `days` is 1 to 90.

`202`, always the same body:

```json
{"detail": "إذا كان هذا المريض مسجلا فسيصله طلبك"}
```

`400` only for invalid `identifier` (empty) or `days`. The reply never tells whether the patient exists or a request was created.

### GET `doctor/patients/`

`200`, patients with an active grant, most recently approved first:

```json
[
  {
    "patient": {"id": 7, "full_name": "آمنة محمد", "age": 54, "sex": "female"},
    "access_id": 12,
    "expires_at": "2027-01-25T11:03:00+02:00"
  }
]
```

### GET `doctor/patients/{patient_id}/summary/`

Writes an access log entry `viewed`. `200`:

```json
{
  "patient": {"...": "PatientProfile"},
  "access_expires_at": "2027-01-25T11:03:00+02:00",
  "active_prescriptions": [{"...": "Prescription"}],
  "recent_results": [{"...": "CheckResult, last 5, newest first"}],
  "upcoming_checks": [{"...": "ScheduledCheck, soonest first"}],
  "timeline": [{"...": "TimelineItem"}]
}
```

The summary includes the full timeline so the screen needs one call and writes one log entry. The
POC spec's separate `doctor/patients/{id}/records` endpoint is not built.

### POST `doctor/patients/{patient_id}/results/`

Log action `added_result`. Request:

```json
{"check_type": "hba1c", "value": 8.1, "value_secondary": null, "unit": "%", "measured_at": "2026-11-26T11:04:00+02:00", "notes": "", "corrects": null}
```

`201`: CheckResult. `400` when `blood_pressure` has no `value_secondary`, another type has one, `measured_at` is in the future, or `corrects` is not this patient's result.

### POST `doctor/patients/{patient_id}/prescriptions/`

Log action `added_prescription`; notifies the patient. Request:

```json
{
  "medicine_name": "ميتفورمين",
  "strength": "500 mg",
  "units_per_dose": 1,
  "times_of_day": ["08:00", "20:00"],
  "start_date": "2026-11-26",
  "end_date": "2026-12-25",
  "total_quantity": 60,
  "instructions": "بعد الأكل"
}
```

`201`: Prescription. Its doses are created in the same request. `400` for an end date before the start date, a span over 90 days, or empty, invalid or duplicate times.

### POST `doctor/patients/{patient_id}/checks/`

Log action `scheduled_check`; notifies the patient. Request:

```json
{"check_type": "hba1c", "due_date": "2027-02-24", "repeat_every_days": 90}
```

`201`: ScheduledCheck. `400` for a past due date.

### POST `doctor/patients/{patient_id}/documents/`

Log action `uploaded`. Same multipart fields as `patient/documents/`, plus optional `linked_result` (a result id of this patient).

`201`: Document with `author_role` `doctor`.

### POST `doctor/prescriptions/{prescription_id}/stop/`

Request: `{"reason": "ارتفاع الكرياتينين"}`

`200`: Prescription with `status` `stopped`. Pending doses whose window has not ended are removed, including the one due right now, so none of them later counts as missed.
`403`: not the author, or no active grant for the prescription's patient.
`400`: already stopped, or empty reason.

## Both roles

### GET `documents/{document_id}/file/`

The URL in a Document's `file_url`; no `Authorization` header. The `signature` query parameter names the document and the user it was made for. `200`: the file. `403` when the signature is missing, wrong or older than 1 hour, or when that user is no longer the owner or a doctor with an active grant (a revoke takes effect on the next request). Files are not served from `/media/`.

### GET `notifications/`

`200`:

```json
{"unread_count": 1, "results": [{"...": "Notification, newest first"}]}
```

### POST `notifications/{notification_id}/read/`

No body. `200`: the Notification with `read_at` set. `404` when it is not the caller's.

## Changes from the POC spec's API outline

| POC spec | This contract | Why |
| --- | --- | --- |
| `auth/refresh` | Not built | DRF tokens do not expire (research R3) |
| `doctor/patients/{id}/records` | Folded into `summary` as `timeline` | One call and one log entry per screen |
| Check status `missed` | `is_overdue` flag | Computed, no job (data-model ScheduledCheck) |
| Paths without trailing slash | Every path ends with `/` | Django and DRF default |
