# Data Model: Patient Records and Chronic Follow-up

Ten tables in four apps, plus Django's built-in `User` and DRF's `Token`. All datetimes are stored
in UTC (`USE_TZ = True`) and output in Khartoum time. Every model has an auto `id`. "Required" is the
default; optional fields say so.

## accounts

### User (built in: `django.contrib.auth.models.User`)

| Field | Use |
| --- | --- |
| `username` | Normalised phone, for example `0912345678` (research R4). Unique. |
| `password` | Hashed by Django. |

Role: `patient` if `user.patient_profile` exists, `doctor` if `user.doctor_profile` exists. Exactly one is created at registration.

### PatientProfile

| Field | Type | Rules |
| --- | --- | --- |
| `user` | OneToOne(User), `related_name="patient_profile"` | |
| `full_name` | Char(120) | |
| `national_id` | Char(20), required, unique | Digits only after normalising; never equal to a registered phone |
| `date_of_birth` | Date | Not in the future |
| `sex` | Char choices: `male`, `female` | |
| `blood_group` | Char choices: `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`, `unknown` | |
| `weight_kg` | Decimal(5,1) | 1 to 400 |
| `height_cm` | PositiveSmallInteger | 30 to 250 |
| `allergies` | JSON list of strings, default `[]` | |
| `chronic_conditions` | JSON list of strings, default `[]` | |
| `city` | Char(80), optional (blank) | Current state or city |

### DoctorProfile

| Field | Type | Rules |
| --- | --- | --- |
| `user` | OneToOne(User), `related_name="doctor_profile"` | |
| `full_name` | Char(120) | |
| `specialty` | Char(80) | |
| `hospital` | Char(120) | |
| `verified` | Boolean, default `False` | Never set by the API in the POC |

## access

### AccessRequest

| Field | Type | Rules |
| --- | --- | --- |
| `doctor` | FK(DoctorProfile) | |
| `patient` | FK(PatientProfile) | |
| `requested_days` | PositiveSmallInteger | 1 to 90 |
| `status` | Char choices: `pending`, `approved`, `rejected`, `revoked` | default `pending` |
| `created_at` | DateTime, `auto_now_add` | |
| `decided_at` | DateTime, optional | Set on approve or reject |
| `expires_at` | DateTime, optional | Set on approve: `decided_at + requested_days` |
| `revoked_at` | DateTime, optional | Set on revoke |

Computed `current_status` (returned as `status` by the API): `expired` when `status == "approved"` and `expires_at <= now`, otherwise `status`.

Active grant: `status="approved"` and `expires_at > now`.

Open request for a pair: `pending`, or an active grant. At most one per doctor and patient (checked in the create view).

State transitions:

```text
pending  --patient approves-->  approved  --patient revokes-->  revoked
pending  --patient rejects-->   rejected
approved --expires_at passes--> expired (computed, not stored)
```

Any other transition returns `400`.

### AccessLog

| Field | Type | Rules |
| --- | --- | --- |
| `doctor` | FK(DoctorProfile) | |
| `patient` | FK(PatientProfile) | |
| `action` | Char choices: `viewed`, `added_result`, `added_prescription`, `uploaded`, `scheduled_check` | |
| `created_at` | DateTime, `auto_now_add` | |

Written only by doctor-patient views (research R5). No API to create, edit or delete it.

## records

Every record entry stores who added it: `added_by` FK(User) and `author_role` (`patient` or `doctor`), plus `created_at` (`auto_now_add`). No update or delete endpoints exist for results, documents or prescriptions.

### CheckResult

| Field | Type | Rules |
| --- | --- | --- |
| `patient` | FK(PatientProfile) | |
| `added_by`, `author_role`, `created_at` | as above | Doctors only in the POC |
| `check_type` | Char choices: `blood_pressure`, `blood_glucose`, `hba1c`, `creatinine`, `weight`, `other` | |
| `value` | Decimal(7,2) | Systolic for blood pressure |
| `value_secondary` | Decimal(7,2), optional | Required for `blood_pressure` (diastolic), empty for others |
| `unit` | Char(20) | For example `mmHg`, `mg/dL`, `%` |
| `measured_at` | DateTime | Not in the future |
| `notes` | Text, optional (blank) | |
| `corrects` | FK(self), optional, `related_name="corrections"` | Must belong to the same patient |

### Document

| Field | Type | Rules |
| --- | --- | --- |
| `patient` | FK(PatientProfile) | |
| `added_by`, `author_role`, `created_at` | as above | Patient or doctor |
| `file` | FileField, `upload_to="documents/"` | `.jpg`, `.jpeg`, `.png`, `.pdf`; 5 MB or less |
| `title` | Char(120) | |
| `document_type` | Char choices: `lab_result`, `prescription`, `report`, `imaging`, `other` | |
| `document_date` | Date, optional | |
| `linked_result` | FK(CheckResult), optional | Same patient |
| `verified` | Boolean, default `False` | Never set by the API in the POC |

### Prescription

| Field | Type | Rules |
| --- | --- | --- |
| `patient` | FK(PatientProfile) | |
| `doctor` | FK(DoctorProfile) | The author |
| `added_by`, `author_role`, `created_at` | as above | Always the doctor's user and `doctor` |
| `medicine_name` | Char(120) | |
| `strength` | Char(40) | For example `500 mg` |
| `units_per_dose` | PositiveSmallInteger | 1 or more |
| `times_of_day` | JSON list of `"HH:MM"` strings | 1 to 6 items, valid times, no duplicates, stored sorted |
| `start_date` | Date | |
| `end_date` | Date | `>= start_date`, span at most 90 days |
| `total_quantity` | PositiveInteger | 1 or more |
| `instructions` | Text, optional (blank) | |
| `status` | Char choices: `active`, `stopped` | default `active` |
| `stopped_at` | DateTime, optional | |
| `stop_reason` | Text, optional (blank) | Required when stopping |

Computed values (research R9), returned by prescription, today and summary endpoints:

- `taken_count`: doses with status `taken`.
- `due_count`: doses with status `taken` or `missed`, plus `pending` doses with `scheduled_at + 2h < now`.
- `percent_taken`: `round(100 * taken_count / due_count)`, or `null` when `due_count` is 0.
- `remaining_quantity`: `total_quantity - taken_count * units_per_dose`, not below 0.
- `days_left`: `remaining_quantity // (units_per_dose * len(times_of_day))`.
- `running_out`: `status == "active"` and `days_left <= 3`.

State transitions: `active --author doctor stops with reason--> stopped`. On stop, pending doses whose window has not ended are deleted, including the one due now (research R10).

### Dose

| Field | Type | Rules |
| --- | --- | --- |
| `prescription` | FK(Prescription), `related_name="doses"` | |
| `scheduled_at` | DateTime | Unique together with `prescription` |
| `status` | Char choices: `pending`, `taken`, `missed` | default `pending` |
| `marked_at` | DateTime, optional | Set when marked |

Generation: when a prescription is created, one row per date from `start_date` to `end_date` and per time in `times_of_day`, built as Khartoum local time, skipping a dose whose window had already ended at the prescription's `created_at` (`scheduled_at + 2h < created_at`; the seed moves `created_at` back first so its past doses are kept), saved with `bulk_create`. 90 days x 6 times = 540 rows at most.

Due window: from `scheduled_at - 30 min` to `scheduled_at + 2 h`.

Displayed status: `pending` past the window end is shown as `missed`; inside the window it is shown as `due`.

State transitions (patient only, inside the window, prescription active):

```text
pending --mark taken--> taken
pending --mark missed--> missed
```

Re-marking a marked dose inside the window is allowed (fixes a wrong tap). Outside the window returns `400`.

### ScheduledCheck

| Field | Type | Rules |
| --- | --- | --- |
| `patient` | FK(PatientProfile) | |
| `doctor` | FK(DoctorProfile) | Who scheduled it |
| `check_type` | Char, same choices as CheckResult | |
| `due_date` | Date | Not in the past when scheduled |
| `repeat_every_days` | PositiveSmallInteger, optional | 1 to 365; empty means once |
| `status` | Char choices: `upcoming`, `done` | default `upcoming` |
| `completed_at` | DateTime, optional | |
| `linked_result` | FK(CheckResult), optional | Same patient |
| `created_at` | DateTime, `auto_now_add` | |

Computed `is_overdue`: `status == "upcoming"` and `due_date < today` (Khartoum date). The POC spec's `missed` status is shown as overdue and not stored.

State transitions: `upcoming --patient marks done--> done`. If `repeat_every_days` is set, a new `upcoming` check is created with `due_date = old due_date + repeat_every_days`, same patient, doctor, type and interval.

## notifications

### Notification

| Field | Type | Rules |
| --- | --- | --- |
| `user` | FK(User) | The receiver |
| `notification_type` | Char choices: `access_requested`, `access_approved`, `prescription_added`, `check_scheduled` | |
| `title` | Char(120) | Arabic |
| `body` | Text | Arabic |
| `link` | Char(200), optional (blank) | Frontend path, for example `/patient/access` |
| `created_at` | DateTime, `auto_now_add` | |
| `read_at` | DateTime, optional | |

Created in the view where the event happens (research R18).

## Relationships

```text
User 1-1 PatientProfile | DoctorProfile
DoctorProfile 1-n AccessRequest n-1 PatientProfile
DoctorProfile 1-n AccessLog     n-1 PatientProfile
PatientProfile 1-n CheckResult, Document, Prescription, ScheduledCheck
Prescription 1-n Dose
CheckResult 0-1 CheckResult (corrects)
Document, ScheduledCheck 0-1 CheckResult (linked_result)
User 1-n Notification
```

The POC spec's `ChronicCondition` lookup table is not built (research R12).
