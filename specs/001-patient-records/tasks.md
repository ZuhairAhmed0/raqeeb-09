---

description: "Task list for Patient Records and Chronic Follow-up"
---

# Tasks: Patient Records and Chronic Follow-up

**Input**: Design documents from `/specs/001-patient-records/`

**Prerequisites**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/api.md](contracts/api.md), [quickstart.md](quickstart.md)

**Tests**: Only the two pieces of tricky logic named in research R16: grant enforcement (US2) and dose generation with adherence numbers (US3). Everything else is checked with the curl scenarios in [quickstart.md](quickstart.md).

**Organization**: Tasks are grouped by user story so each story can be built and checked on its own.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on unfinished tasks)
- **[Story]**: Which user story the task belongs to (US1 to US6)
- Every task names its exact file path

## Path Conventions

- Backend: `backend/` (Django project `config` plus apps `accounts`, `access`, `records`, `notifications`), per plan.md.
- Frontend: `frontend/` (Next.js, TypeScript). Paths below use the App Router under `frontend/src/app/`; the frontend owner may rename them (constitution: they choose the internal structure). Until a backend endpoint exists, a screen uses the example bodies from contracts/api.md as mock data.
- Rules that apply to every task (constitution III): no code comments, no docstrings, no emojis, no debug prints, no unused imports. All user-facing messages in Arabic; Latin digits in the UI.
- Exact field names, status codes and bodies come from contracts/api.md; field rules from data-model.md. When a task and the contract disagree, the contract wins.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Runnable empty backend and frontend

- [X] T001 Create `backend/requirements.txt` with `Django>=6.1,<6.2`, `djangorestframework>=3.18,<3.19`, `django-cors-headers>=4.9,<4.10` and nothing else (research R1)
- [X] T002 Create the Django project and apps: run `django-admin startproject config backend`, then in `backend/` run `python manage.py startapp` for `accounts`, `access`, `records`, `notifications`; delete the generated `tests.py` in `backend/accounts/` and `backend/notifications/` (no tests there, R16); add an empty `urlpatterns = []` in a new `urls.py` for each app
- [X] T003 Configure `backend/config/settings.py`: `SECRET_KEY` from `DJANGO_SECRET_KEY` with a local default, `DEBUG = os.environ.get("DJANGO_DEBUG", "1") == "1"`, `ALLOWED_HOSTS = ["localhost", "127.0.0.1"]`, `CORS_ALLOWED_ORIGINS` from the comma-separated env var (default `http://localhost:3000`); add `rest_framework`, `rest_framework.authtoken`, `corsheaders` and the four apps to `INSTALLED_APPS`; put `corsheaders.middleware.CorsMiddleware` first in `MIDDLEWARE`; `LANGUAGE_CODE = "ar"`, `TIME_ZONE = "Africa/Khartoum"`, `USE_TZ = True`; `MEDIA_URL = "/media/"`, `MEDIA_ROOT = BASE_DIR / "media"`; `REST_FRAMEWORK = {"DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.TokenAuthentication"], "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"], "COERCE_DECIMAL_TO_STRING": False}`
- [X] T004 Wire `backend/config/urls.py`: `admin/`, and `path("api/", include(...))` for `accounts.urls`, `access.urls`, `records.urls`, `notifications.urls`; append `static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)` when `DEBUG`
- [X] T005 [P] Create `backend/.gitignore` with `.venv/`, `db.sqlite3`, `media/`, `__pycache__/`
- [ ] T006 [P] Create the Next.js TypeScript app in `frontend/` (`npx create-next-app@latest frontend --ts --app --src-dir`); in `frontend/src/app/layout.tsx` set `<html lang="ar" dir="rtl">`, load an Arabic font with `next/font/google` (for example IBM Plex Sans Arabic), and style a phone-first single column (max width about 480px, centred)
- [ ] T007 [P] Create `frontend/src/lib/api.ts`: a `fetch` wrapper using `process.env.NEXT_PUBLIC_API_URL`, adding `Authorization: Token <token>` from `localStorage` when present, sending JSON or `FormData`, and throwing an error object that carries the status and the DRF error body (`detail`, `non_field_errors` or field lists)
- [ ] T008 [P] Create `frontend/src/lib/types.ts` with TypeScript types for every shared object in contracts/api.md (DoctorBrief, PatientProfile, DoctorProfile, AccessRequest, Prescription, Dose, CheckResult, Document, ScheduledCheck, TimelineItem, Notification) and `frontend/src/lib/mocks.ts` with the contract's example bodies
- [ ] T009 [P] Create `frontend/src/lib/format.ts` with date and time formatting in Khartoum time using `Intl.DateTimeFormat("ar-SD-u-nu-latn", {timeZone: "Africa/Khartoum"})` so digits are Latin everywhere (FR-060, R14), and Arabic labels for the enum values (`check_type`, `document_type`, `blood_group` with `unknown` = "غير معروف", `sex`, access `status`, dose `status`)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: All ten tables, the role and grant permissions, the shared read serializers and the seed skeleton. After this phase every story can be built and checked on its own, using the seeded grant from Dr. Osman to Khadija.

**CRITICAL**: No user story work can begin until this phase is complete

- [X] T010 Implement `normalize_phone(value)` in `backend/accounts/phone.py`: remove spaces and dashes (Arabic-Indic digits are converted by the frontend, R14), replace a leading `+249` or `249` with `0`, return the string (R4)
- [X] T011 Create `PatientProfile` and `DoctorProfile` in `backend/accounts/models.py` exactly as in data-model.md (OneToOne to `User` with `related_name="patient_profile"` / `"doctor_profile"`, choices for `sex` and `blood_group` with Arabic labels, `MinValueValidator`/`MaxValueValidator` for weight 1 to 400 and height 30 to 250, `national_id` `null=True, blank=True, unique=True`, `allergies` and `chronic_conditions` as `JSONField(default=list)`, `verified` default `False`); add an `age` property on `PatientProfile` computed from `date_of_birth` and `timezone.localdate()`
- [X] T012 Create `IsPatient` and `IsDoctor` permission classes in `backend/accounts/permissions.py`: `hasattr(request.user, "patient_profile")` / `hasattr(request.user, "doctor_profile")`, with `message` "هذه الخدمة للمرضى فقط" / "هذه الخدمة للأطباء فقط"
- [X] T013 [P] Create `AccessRequest` and `AccessLog` in `backend/access/models.py` as in data-model.md (stored statuses `pending`, `approved`, `rejected`, `revoked`; `AccessLog.action` choices `viewed`, `added_result`, `added_prescription`, `uploaded`, `scheduled_check`); add a `current_status` property on `AccessRequest` returning `"expired"` when `status == "approved"` and `expires_at <= timezone.now()`, else `status` (R6)
- [X] T014 Create `HasActiveGrant` in `backend/access/permissions.py` with `message` "ليس لديك وصول فعال إلى سجل هذا المريض": `has_permission` checks, when `"patient_id"` is in `view.kwargs`, that `AccessRequest.objects.filter(doctor=request.user.doctor_profile, patient_id=view.kwargs["patient_id"], status="approved", expires_at__gt=timezone.now()).exists()`; `has_object_permission` runs the same check for `obj.patient` (used by prescription stop); it writes nothing (R5). Unknown patient ids fail the same check, so they get `403`
- [X] T015 [P] Create `CheckResult`, `Document`, `Prescription`, `Dose` and `ScheduledCheck` in `backend/records/models.py` with every field, choice (Arabic labels for `check_type` and `document_type`) and default from data-model.md: `added_by` FK(User), `author_role` choices `patient`/`doctor`, `created_at` `auto_now_add` on the three record entries; `CheckResult.corrects` FK self `null=True, related_name="corrections"`; `Document.file = FileField(upload_to="documents/")`; `Prescription.times_of_day = JSONField()`; `Dose` with `related_name="doses"` and a `UniqueConstraint` on `prescription` + `scheduled_at`; `ScheduledCheck.repeat_every_days` `null=True`; add an `is_overdue` property on `ScheduledCheck` (`status == "upcoming"` and `due_date < timezone.localdate()`). Use string FKs such as `"accounts.PatientProfile"`
- [X] T016 [P] Create `Notification` in `backend/notifications/models.py` as in data-model.md (`notification_type` choices `access_requested`, `access_approved`, `prescription_added`, `check_scheduled`)
- [X] T017 Generate and apply migrations: `python manage.py makemigrations accounts access records notifications && python manage.py migrate` (creates `backend/*/migrations/0001_initial.py`)
- [X] T018 [P] Register every model with `admin.site.register` in `backend/accounts/admin.py`, `backend/access/admin.py`, `backend/records/admin.py`, `backend/notifications/admin.py`
- [X] T019 [P] Create read serializers in `backend/accounts/serializers.py`: `DoctorProfileSerializer` (`id`, `full_name`, `specialty`, `hospital`, `verified`; `id` and `verified` read-only; serves as DoctorBrief too) and `PatientProfileSerializer` (all PatientProfile fields of the contract; `id` and `age` read-only; `validate_national_id` turns an empty value into `None`, runs `normalize_phone`, requires digits only ("الرقم الوطني يجب أن يتكون من أرقام فقط") and returns "الرقم الوطني مسجل مسبقا" when another profile (not `self.instance`) uses it, with `extra_kwargs = {"national_id": {"validators": []}}` so the check runs on the normalised value; `validate_date_of_birth` returns "تاريخ الميلاد لا يمكن أن يكون في المستقبل" when after `timezone.localdate()`; register (T024) and profile PATCH (T027) both get these rules)
- [X] T020 [P] Create `AccessRequestSerializer` (fields of the contract's AccessRequest, `doctor` nested with `DoctorProfileSerializer`, `status` from `current_status`) and `AccessLogSerializer` (`id`, nested `doctor`, `action`, `created_at`) in `backend/access/serializers.py`
- [X] T021 [P] Create read serializers in `backend/records/serializers.py` matching the contract shapes: `CheckResultSerializer`, `DocumentSerializer` (`file_url` via `request.build_absolute_uri(obj.file.url)`), `ScheduledCheckSerializer` (with `is_overdue`, nested `doctor`) and `PrescriptionSerializer` with the stored fields, `author_role`, `added_by_name` and nested `doctor` (the computed fields are added in T054); `added_by_name` on results, prescriptions and documents is a `SerializerMethodField` returning the `full_name` of the user's `patient_profile` or `doctor_profile`
- [X] T022 [P] Create `NotificationSerializer` in `backend/notifications/serializers.py` with the contract's Notification fields
- [X] T023 Create the `seed_demo` command skeleton in `backend/records/management/commands/seed_demo.py` (plus empty `__init__.py` in `management/` and `commands/`): inside `transaction.atomic()` delete the users with phones `0911000001`, `0911000002`, `0922000001` (cascades), then create with password `demo1234`: Amna (`0911000001`, `آمنة محمد`, national ID `11223344556`, born `1972-03-14`, female, `O+`, 78.5 kg, 160 cm, allergies `["البنسلين"]`, conditions `["السكري النوع الثاني", "ارتفاع ضغط الدم"]`, city `بورتسودان`), Khadija (`0911000002`, `خديجة عبد الله`, female, hypertension, city `كسلا`), Dr. Osman (`0922000001`, `د. عثمان الأمين`, `باطنية`, `مستشفى بورتسودان التعليمي`); create an approved AccessRequest from Dr. Osman to Khadija for 60 days with `decided_at = now - 14 days`, `expires_at = decided_at + 60 days`, and set `created_at` to the same time with `.update()`; print the three accounts (R15)

**Checkpoint**: `python manage.py migrate && python manage.py seed_demo` runs twice without error; the admin shows the three users and Khadija's grant.

---

## Phase 3: User Story 1 - Patient account and own record (Priority: P1) MVP

**Goal**: A patient registers by phone with a profile, logs in, edits the profile and sees their record timeline newest first.

**Independent Test**: Register a patient, log in, open the profile and the (empty) timeline; registering the same phone again returns a field error on `phone`.

### Implementation for User Story 1

- [X] T024 [US1] Add `PatientRegisterSerializer` to `backend/accounts/serializers.py`: `phone` (run `normalize_phone`, field error "رقم الهاتف مسجل مسبقا" when `User.objects.filter(username=phone)` exists), `password` (`min_length=8`, write-only); it subclasses `PatientProfileSerializer` so the profile fields and their rules from T019 are shared, not repeated; `create()` in `transaction.atomic()` makes the `User` with `create_user(username=phone, password=...)`, the `PatientProfile`, and a `Token`
- [X] T025 [US1] Add `DoctorRegisterSerializer` to `backend/accounts/serializers.py` (phone, password, `full_name`, `specialty`, `hospital`; same phone rules and atomic create of User, `DoctorProfile`, `Token`)
- [X] T026 [US1] Add `LoginSerializer` to `backend/accounts/serializers.py`: normalise `phone`, call `authenticate(username=phone, password=password)`, raise `ValidationError("رقم الهاتف أو كلمة المرور غير صحيحة")` (DRF puts it under `non_field_errors`) when it returns `None`
- [X] T027 [US1] Implement views in `backend/accounts/views.py`: `PatientRegisterView` and `DoctorRegisterView` (`permission_classes = [AllowAny]`, `201` with `{"token", "role", "profile"}`), `LoginView` (`AllowAny`, `200` with `{"token": Token.objects.get_or_create(user=user)[0].key, "role"}`), `MeProfileView` (GET and PATCH; returns `{"role", "phone": user.username, "profile"}`; PATCH uses the role's profile serializer with `partial=True`, so `phone`, `id`, `age`, `verified` cannot change and the T019 national ID and date of birth rules apply). Role is `"patient"` when `hasattr(user, "patient_profile")`, else `"doctor"`
- [X] T028 [US1] Add routes to `backend/accounts/urls.py`: `auth/register/patient/`, `auth/register/doctor/`, `auth/login/`, `me/profile/`
- [X] T029 [US1] In `backend/records/views.py` add a function `timeline_items(patient, request)` that loads the patient's CheckResults, Prescriptions and Documents, serialises each with its serializer (context `{"request": request}`), adds `kind` (`"result"`, `"prescription"`, `"document"`), sorts by the model `created_at` descending and returns the list (R13); add `PatientRecordsView` (`IsPatient`) returning `timeline_items(request.user.patient_profile, request)`
- [X] T030 [US1] Add `patient/records/` to `backend/records/urls.py`
- [ ] T031 [P] [US1] Build the login screen in `frontend/src/app/login/page.tsx`: one field for phone or national ID (sent as `identifier`) and password, call `auth/login/`, store `token` and `role` in `localStorage`, go to `/patient` or `/doctor`; show `non_field_errors`
- [ ] T032 [P] [US1] Build the register screen in `frontend/src/app/register/page.tsx` with a patient/doctor switch: patient fields from the contract (sex and blood group as selects including "غير معروف"; allergies and chronic conditions as tag inputs with a constant pick list of common items; national ID required, city optional), doctor fields (name, specialty, hospital); store the returned token and role; show each field error under its field
- [ ] T033 [US1] Create the patient area shell in `frontend/src/app/patient/layout.tsx`: redirect to `/login` when there is no token or the role is not `patient`; bottom navigation links to home, medicines, record, checks, access, notifications; a header with a profile link to `/patient/profile` and a logout action that clears `localStorage`
- [ ] T034 [P] [US1] Build the profile screen in `frontend/src/app/patient/profile/page.tsx`: GET `me/profile/`, edit form, PATCH, show the phone read-only
- [ ] T035 [P] [US1] Build the record timeline in `frontend/src/app/patient/records/page.tsx`: GET `patient/records/`, one card per item by `kind` (result value and unit, prescription medicine and strength, document title and file link), each with `added_by_name`, author role ("طبيب" / "مريض") and date; documents show the label "رفع غير موثق"; empty state text

**Checkpoint**: US1 works alone: curl `auth/register/patient/`, `auth/login/`, `me/profile/`, `patient/records/` (`[]`), and the three screens.

---

## Phase 4: User Story 2 - Consent-based doctor access (Priority: P1)

**Goal**: A doctor requests access, the patient approves, rejects or revokes, the doctor opens the summary only with an active grant, and every view is logged for the patient.

**Independent Test**: Quickstart scenarios 1, 2, 3 and 8: identical reply for any identifier, `403` while pending, approve then summary then log entry `viewed`, revoke then `403`.

### Tests for User Story 2

- [X] T036 [US2] Write grant enforcement tests in `backend/access/tests.py` (Django `TestCase`, `APIClient` with `force_authenticate`): for `GET /api/doctor/patients/{id}/summary/` assert `403` with no request, with a pending request, for a non-existent patient id, for a patient token, after revoke, and after expiry (set `expires_at` to the past); assert `200` after approve and that exactly one `AccessLog` with action `viewed` was created. Run `python manage.py test access`; it fails until T045

### Implementation for User Story 2

- [X] T037 [US2] Add `AccessRequestCreateSerializer` to `backend/access/serializers.py`: `identifier` (`CharField`, not blank) and `days` (`IntegerField(min_value=1, max_value=90)`)
- [X] T038 [US2] Implement `DoctorAccessRequestCreateView` in `backend/access/views.py` (`[IsDoctor]`, POST): validate; `value = normalize_phone(identifier)`; find `PatientProfile.objects.filter(Q(user__username=value) | Q(national_id=value)).first()`; if found and no open request exists for the pair (`status="pending"`, or `status="approved"` with `expires_at > now`), create the `AccessRequest` and a `Notification` for the patient user (`access_requested`, title "طلب وصول جديد", body "{doctor full_name} ({specialty}، {hospital}) يطلب الوصول إلى سجلك لمدة {days} يوما", link `/patient/access`); in every case return `Response({"detail": "إذا كان هذا المريض مسجلا فسيصله طلبك"}, status=202)` (R7, FR-010, FR-011)
- [X] T039 [US2] Implement `PatientAccessListView` in `backend/access/views.py` (`[IsPatient]`, GET): the patient's requests newest first, split by `current_status` into `pending`, `active` (`approved`), `past` (`rejected`, `revoked`, `expired`), each serialised with `AccessRequestSerializer`
- [X] T040 [US2] Implement the patient decisions in `backend/access/views.py` (`[IsPatient]`, POST, `get_object_or_404(AccessRequest, pk=request_id, patient=request.user.patient_profile)`): `approve` (only when `status == "pending"`; set `status="approved"`, `decided_at=now`, `expires_at=now + timedelta(days=requested_days)`; create a `Notification` for the doctor user: `access_approved`, title "تمت الموافقة على طلب الوصول", body "وافقت {patient full_name} على وصولك إلى سجلها لمدة {days} يوما" ("وافق ... سجله" for a male patient), link `/doctor/patients/{patient_id}`), `reject` (only from `pending`; `status="rejected"`, `decided_at=now`), `revoke` (only when `current_status == "approved"`; `status="revoked"`, `revoked_at=now`); any other state returns `400` `{"detail": "لا يمكن تنفيذ هذا الإجراء على طلب في هذه الحالة"}`; return the updated AccessRequest
- [X] T041 [US2] Implement `PatientAccessLogView` in `backend/access/views.py` (`[IsPatient]`, GET): the patient's `AccessLog` rows newest first with `AccessLogSerializer`
- [X] T042 [US2] Implement `DoctorPatientsView` in `backend/access/views.py` (`[IsDoctor]`, GET): the doctor's active grants ordered by `-decided_at`, each as `{"patient": {"id", "full_name", "age", "sex"}, "access_id", "expires_at"}`
- [X] T043 [US2] Add routes to `backend/access/urls.py`: `doctor/access-requests/`, `doctor/patients/`, `patient/access/`, `patient/access/<int:request_id>/approve/`, `.../reject/`, `.../revoke/`, `patient/access-log/`
- [X] T044 [US2] Implement `DoctorPatientSummaryView` in `backend/records/views.py` (`[IsDoctor, HasActiveGrant]`, GET `patient_id`): create `AccessLog(action="viewed")`; return `patient` (PatientProfileSerializer), `access_expires_at` (the active grant's `expires_at`), `active_prescriptions` (status `active`, newest first), `recent_results` (last 5 CheckResults by `-measured_at`), `upcoming_checks` (status `upcoming` by `due_date`), `timeline` (`timeline_items`)
- [X] T045 [US2] Add `doctor/patients/<int:patient_id>/summary/` to `backend/records/urls.py`; run `python manage.py test access` until it passes
- [ ] T046 [US2] Create the doctor area shell in `frontend/src/app/doctor/layout.tsx`: redirect to `/login` without a token or with role `patient`; navigation to patients, request access, notifications; logout
- [ ] T047 [P] [US2] Build the doctor patient list in `frontend/src/app/doctor/page.tsx`: GET `doctor/patients/`, name, age, sex and access expiry per patient, each linking to `/doctor/patients/{id}`
- [ ] T048 [P] [US2] Build the access request form in `frontend/src/app/doctor/request/page.tsx`: identifier (national ID or phone) and days (1 to 90, default 30); after `202` show the reply's `detail` exactly
- [ ] T049 [US2] Build the doctor patient summary in `frontend/src/app/doctor/patients/[patientId]/page.tsx`: GET `summary/`; show profile with allergies and chronic conditions first, access expiry, active prescriptions, recent results, upcoming checks and the timeline; on `403` show the `detail` message and a link back to the list
- [ ] T050 [P] [US2] Build the patient access screen in `frontend/src/app/patient/access/page.tsx`: pending requests with doctor name, specialty, hospital, requested days and approve / reject buttons; active grants with expiry and a revoke button with a confirm step; past requests with their status
- [ ] T051 [US2] Build the access log screen in `frontend/src/app/patient/access-log/page.tsx`: doctor name, action in Arabic, date and time; add a link to it in `frontend/src/app/patient/access/page.tsx` (after T050) (cut 1 if behind)

**Checkpoint**: Quickstart scenarios 1, 2, 3 and 8 pass by curl; `python manage.py test access` passes; the access flow works in two browser windows.

---

## Phase 5: User Story 3 - Prescriptions, doses and adherence (Priority: P1)

**Goal**: The doctor writes a prescription that generates doses; the patient marks doses taken or missed on a live home screen; the doctor sees the percentage taken, days left and a running-out warning; the author can stop it.

**Independent Test**: Quickstart scenarios 4 and 5: metformin twice a day for 30 days creates its doses (today's `08:00` is left out when its window has already ended), the dose at the current time is in `due_now` and marking it returns `taken`; after `seed_demo` Khadija's summary shows `{"percent_taken": 71, "remaining_quantity": 3, "days_left": 3, "running_out": true}`.

### Tests for User Story 3

- [X] T052 [US3] Write tests in `backend/records/tests.py` (Django `TestCase`): `generate_doses` for `["08:00", "20:00"]` over 30 days starting tomorrow creates 60 doses and the first is `08:00` Khartoum (`06:00` UTC); a prescription starting today whose `created_at` is set to today 14:00 Khartoum (`.update()` then `refresh_from_db()`) gets no dose at today's `08:00` but does get today's `20:00`; 14 past single daily doses (prescription `created_at` moved 14 days back the same way) with 10 taken and 4 missed, total 13, give `percent_taken` 71, `remaining_quantity` 3, `days_left` 3, `running_out` True; a pending dose inside its window is not in `due_count`; `percent_taken` is `None` with no due dose; stopping deletes pending doses after now and keeps past ones; `POST doctor/prescriptions/{id}/stop/` by another doctor with an active grant returns `403`. Run `python manage.py test records`; it fails until T060

### Implementation for User Story 3

- [X] T053 [US3] Add to `Prescription` in `backend/records/models.py`: `generate_doses()` (for each date from `start_date` to `end_date` and each `"HH:MM"` in `times_of_day`, `datetime.combine(date, time, tzinfo=ZoneInfo("Africa/Khartoum"))`, skipping a dose whose window had already ended when the prescription was saved (`scheduled_at + 2h < self.created_at`), then `Dose.objects.bulk_create`, R8) and the computed properties `taken_count`, `due_count` (`taken` or `missed`, plus `pending` with `scheduled_at < now - 2h`), `percent_taken` (`round(100 * taken / due)` or `None`), `remaining_quantity` (not below 0), `days_left` (`remaining_quantity // (units_per_dose * len(times_of_day))`), `running_out` (`status == "active"` and `days_left <= 3`) exactly as in data-model.md; add to `Dose` a `window_start` (`scheduled_at - 30 min`), `window_end` (`scheduled_at + 2 h`) and `shown_status` (`taken`/`missed` when marked, else `upcoming` before the window, `due` inside it, `missed` after it, R9)
- [X] T054 [US3] In `backend/records/serializers.py` add the computed fields (`taken_count`, `due_count`, `percent_taken`, `remaining_quantity`, `days_left`, `running_out`) to `PrescriptionSerializer` as read-only fields, and add `DoseSerializer` (`id`, `prescription_id`, `medicine_name`, `strength`, `units_per_dose` from the prescription, `scheduled_at`, `status` from `shown_status`, `marked_at`)
- [X] T055 [US3] Add `PrescriptionCreateSerializer` to `backend/records/serializers.py`: `times_of_day` a list of 1 to 6 valid `"HH:MM"` strings with no duplicates, stored sorted (error "أوقات الجرعات غير صحيحة"); `end_date >= start_date` (error on `end_date` "تاريخ النهاية قبل تاريخ البداية"); `(end_date - start_date).days + 1 <= 90` (error on `end_date` "مدة الوصفة لا تتجاوز 90 يوما"); `units_per_dose` and `total_quantity` at least 1
- [X] T056 [US3] Implement `DoctorPrescriptionCreateView` in `backend/records/views.py` (`[IsDoctor, HasActiveGrant]`, POST `patient_id`): in `transaction.atomic()` save with `patient`, `doctor`, `added_by=request.user`, `author_role="doctor"`, call `generate_doses()`, create `AccessLog(action="added_prescription")` and a `Notification` for the patient (`prescription_added`, title "وصفة جديدة", body "أضاف {doctor full_name} وصفة {medicine_name} {strength}", link `/patient/medicines`); return `201` with `PrescriptionSerializer`
- [X] T057 [US3] Implement `DoctorPrescriptionStopView` in `backend/records/views.py` (`[IsDoctor, HasActiveGrant]`, POST `prescription_id`): `get_object_or_404`, then `self.check_object_permissions(request, prescription)` (grant on its patient); not the author raises `PermissionDenied("فقط الطبيب الذي كتب الوصفة يمكنه إيقافها")`; empty `reason` returns `400` `{"reason": ["سبب الإيقاف مطلوب"]}`; already stopped returns `400` `{"detail": "الوصفة موقوفة مسبقا"}`; set `status="stopped"`, `stopped_at=now`, `stop_reason`, delete its `pending` doses with `scheduled_at > now` (R10); return the Prescription
- [X] T058 [US3] Implement `PatientPrescriptionsView` (`[IsPatient]`, GET, `order_by("status", "-created_at")` so active come first) and `PatientDoseMarkView` (`[IsPatient]`, POST `dose_id`; `get_object_or_404(Dose, pk=dose_id, prescription__patient=...)`; body `status` must be `taken` or `missed`; stopped prescription returns `400` `{"detail": "هذه الوصفة موقوفة"}`; `now` outside `window_start`..`window_end` returns `400` `{"detail": "لا يمكن تسجيل الجرعة خارج وقتها"}`; set `status` and `marked_at=now`; return `DoseSerializer`) in `backend/records/views.py`
- [X] T059 [US3] Implement `PatientTodayView` in `backend/records/views.py` (`[IsPatient]`, GET): `now`; `due_now` = pending doses of active prescriptions with `scheduled_at` between `now - 2h` and `now + 30min`; `today_doses` = doses of active prescriptions whose Khartoum date is `timezone.localdate()` (`scheduled_at__date=` works with `USE_TZ` and `TIME_ZONE`), soonest first; `checks_due` = upcoming ScheduledChecks with `due_date <= today` by `due_date`; `running_out` = active prescriptions with `running_out` as `{"prescription_id", "medicine_name", "strength", "remaining_quantity", "days_left"}`; `unread_count` = the user's notifications with `read_at` null
- [X] T060 [US3] Add routes to `backend/records/urls.py`: `patient/today/`, `patient/prescriptions/`, `patient/doses/<int:dose_id>/mark/`, `doctor/patients/<int:patient_id>/prescriptions/`, `doctor/prescriptions/<int:prescription_id>/stop/`; run `python manage.py test records` until it passes
- [X] T061 [US3] Extend `seed_demo` in `backend/records/management/commands/seed_demo.py`: Khadija's amlodipine (`أملوديبين`, `5 mg`, 1 unit, `["21:00"]`, start today minus 14 days, end today plus 15 days, total 13, by Dr. Osman) with `created_at` set to 14 days ago by `.update()`, then `refresh_from_db()` so `generate_doses()` keeps the past doses; call `generate_doses()`; mark the 14 past doses (the days before today) with 10 `taken` and 4 `missed` (for example the 3rd, 7th, 10th and 12th), `marked_at = scheduled_at + 10 minutes` (R15)
- [ ] T062 [US3] Build the patient home in `frontend/src/app/patient/page.tsx`: GET `patient/today/` on open and every 60 seconds; "due now" cards with taken and missed buttons calling `patient/doses/{id}/mark/` and refreshing; today's schedule with each dose's status; checks due (overdue highlighted); running-out warnings with days left; the unread count as a badge linking to notifications
- [ ] T063 [P] [US3] Build my medicines in `frontend/src/app/patient/medicines/page.tsx`: GET `patient/prescriptions/`; per prescription the medicine, strength, units, times, dates, instructions, prescribing doctor, percentage taken, remaining quantity, days left and running-out warning; stopped ones with reason and date
- [ ] T064 [P] [US3] Build the prescription form in `frontend/src/app/doctor/patients/[patientId]/prescriptions/new/page.tsx`: medicine, strength, units per dose, one to six times of day, start and end dates, total quantity, instructions; show field errors; return to the summary on `201`
- [ ] T065 [US3] In `frontend/src/app/doctor/patients/[patientId]/page.tsx` show for each active prescription the percentage taken in large type, days left and the running-out warning; add a "new prescription" link and, on prescriptions where the doctor is the author, a stop action that asks for a reason and calls `doctor/prescriptions/{id}/stop/`

**Checkpoint**: Quickstart scenarios 4 and 5 pass; `python manage.py test` passes; the patient home updates within 60 seconds of a new dose window opening.

---

## Phase 6: User Story 4 - Check results and scheduled checks (Priority: P2)

**Goal**: The doctor adds results and schedules one-time or repeating checks; the patient sees upcoming and overdue checks and marks them done, and a repeating check creates the next one.

**Independent Test**: Quickstart scenario 6: blood pressure without `value_secondary` is refused with `400`; a repeating HbA1c check marked done returns a next due date 90 days later.

### Implementation for User Story 4

- [X] T066 [US4] Add `CheckResultCreateSerializer` to `backend/records/serializers.py` (patient in serializer context): `blood_pressure` requires `value_secondary` (error on it "قيمة الضغط الانبساطي مطلوبة لقياس ضغط الدم"); other types must leave it empty ("هذا النوع من الفحوصات لا يقبل قيمة ثانية"); `measured_at` not after now ("لا يمكن أن يكون وقت القياس في المستقبل"); `corrects` must belong to the same patient ("النتيجة المصححة لا تخص هذا المريض")
- [X] T067 [US4] Add `ScheduledCheckCreateSerializer` to `backend/records/serializers.py`: `check_type`, `due_date` not before `timezone.localdate()` ("لا يمكن أن يكون موعد الفحص في الماضي"), `repeat_every_days` optional, 1 to 365
- [X] T068 [US4] Implement `DoctorResultCreateView` in `backend/records/views.py` (`[IsDoctor, HasActiveGrant]`, POST `patient_id`): save with `patient`, `added_by`, `author_role="doctor"`; create `AccessLog(action="added_result")`; `201` with `CheckResultSerializer`
- [X] T069 [US4] Implement `DoctorCheckCreateView` in `backend/records/views.py` (`[IsDoctor, HasActiveGrant]`, POST `patient_id`): save with `patient` and `doctor`; create `AccessLog(action="scheduled_check")` and a `Notification` for the patient (`check_scheduled`, title "فحص مجدول", body "حدد {doctor full_name} موعد فحص {get_check_type_display()} بتاريخ {due_date}", link `/patient/checks`); `201` with `ScheduledCheckSerializer`
- [X] T070 [US4] Implement `PatientChecksView` (`[IsPatient]`, GET, upcoming by `due_date`) and `PatientCheckDoneView` (`[IsPatient]`, POST `check_id`; `get_object_or_404` within the patient's checks; already `done` returns `400` `{"detail": "تم إجراء هذا الفحص مسبقا"}`; optional `linked_result` must be the patient's result; in `transaction.atomic()` set `status="done"`, `completed_at=now`, `linked_result`, and when `repeat_every_days` is set create the next upcoming check with `due_date + timedelta(days=repeat_every_days)`, same patient, doctor, type and interval; return `{"done", "next"}` with `next` null for a one-time check) in `backend/records/views.py`
- [X] T071 [US4] Add routes to `backend/records/urls.py`: `doctor/patients/<int:patient_id>/results/`, `doctor/patients/<int:patient_id>/checks/`, `patient/checks/`, `patient/checks/<int:check_id>/done/`
- [X] T072 [US4] Extend `seed_demo` in `backend/records/management/commands/seed_demo.py` with Khadija's results added by Dr. Osman (blood pressure 150/95 mmHg 7 days ago, HbA1c 7.8 % 100 days ago, each with `created_at` set to its `measured_at` by `.update()` so the timeline order and dates are right) and one upcoming HbA1c check due 3 days ago, repeating every 90 days, created directly with the model so it shows as overdue
- [ ] T073 [P] [US4] Build the add result form in `frontend/src/app/doctor/patients/[patientId]/results/new/page.tsx`: type select; for blood pressure two inputs (systolic, diastolic) and unit `mmHg`; a default unit per type (`mg/dL`, `%`, `kg`); measured date and time; notes; optional "corrects" select listing the patient's earlier results
- [ ] T074 [P] [US4] Build the schedule check form in `frontend/src/app/doctor/patients/[patientId]/checks/new/page.tsx`: type, due date, once or repeat every N days (repeat cut 3 if behind)
- [ ] T075 [P] [US4] Build the checks screen in `frontend/src/app/patient/checks/page.tsx`: GET `patient/checks/`, overdue ones marked "متأخر", a done button calling `done/`, and after success show the next due date when `next` is returned
- [ ] T076 [US4] In `frontend/src/app/doctor/patients/[patientId]/page.tsx` add "add result" and "schedule check" links to the two new forms

**Checkpoint**: Quickstart scenario 6 passes; Khadija's summary shows the two results and the overdue check.

---

## Phase 7: User Story 5 - Uploaded documents (Priority: P2)

**Goal**: A patient or a doctor with access uploads a JPG, PNG or PDF up to 5 MB; it is saved as an unverified upload and appears in the timeline.

**Independent Test**: Quickstart scenario 7: a JPG upload returns `{"verified": false, "author_role": "patient"}` and appears in `patient/records/`; a `.txt` file returns `400` on `file`.

### Implementation for User Story 5

- [X] T077 [US5] Add `DocumentCreateSerializer` to `backend/records/serializers.py`: `file` with the extension (lowercased) in `.jpg`, `.jpeg`, `.png`, `.pdf` (error "يسمح فقط بملفات JPG أو PNG أو PDF") and `file.size <= 5 * 1024 * 1024` (error "يجب ألا يتجاوز حجم الملف 5 ميغابايت"); `title`, `document_type`, optional `document_date` (R11)
- [X] T078 [US5] Implement `PatientDocumentCreateView` (`[IsPatient]`, POST, `parser_classes = [MultiPartParser]`; save with `patient`, `added_by`, `author_role="patient"`) and `DoctorDocumentCreateView` (`[IsDoctor, HasActiveGrant]`, POST `patient_id`, multipart; `author_role="doctor"`; create `AccessLog(action="uploaded")`) in `backend/records/views.py`, both returning `201` with `DocumentSerializer`
- [X] T079 [US5] Add `patient/documents/` and `doctor/patients/<int:patient_id>/documents/` to `backend/records/urls.py`
- [X] T080 [US5] Add the optional `linked_result` field to `DocumentCreateSerializer` in `backend/records/serializers.py`, validated to belong to the patient in context ("النتيجة المرتبطة لا تخص هذا المريض"), and accept it only in `DoctorDocumentCreateView` (cut 2 if behind)
- [ ] T081 [P] [US5] Build the patient upload screen in `frontend/src/app/patient/documents/new/page.tsx`: file input with `accept=".jpg,.jpeg,.png,.pdf"`, a client-side 5 MB check, title, type, optional date; send `FormData`; show the `file` field error; a note that uploads appear as "رفع غير موثق"; add a link to it in `frontend/src/app/patient/records/page.tsx`
- [ ] T082 [P] [US5] Build the doctor upload screen in `frontend/src/app/doctor/patients/[patientId]/documents/new/page.tsx` with the same fields plus an optional linked result select, and add a link to it in `frontend/src/app/doctor/patients/[patientId]/page.tsx`

**Checkpoint**: Quickstart scenario 7 passes; uploads show in both timelines labelled "رفع غير موثق".

---

## Phase 8: User Story 6 - In-app reminders and notifications (Priority: P3)

**Goal**: Users see a feed of saved events with unread markers and can mark them read. (Notifications are already created by US2, US3 and US4; the home screen already computes due items.)

**Independent Test**: Quickstart scenario 9: after a doctor's request the patient's `unread_count` rises and the feed lists `access_requested`; marking it read lowers the count.

### Implementation for User Story 6

- [X] T083 [US6] Implement `NotificationListView` (GET; `{"unread_count", "results"}` for `request.user`, newest first) and `NotificationReadView` (POST `notification_id`; `get_object_or_404` within the user's notifications; set `read_at=now` when it is null; return the Notification) in `backend/notifications/views.py` (default `IsAuthenticated`, both roles)
- [X] T084 [US6] Add `notifications/` and `notifications/<int:notification_id>/read/` to `backend/notifications/urls.py`
- [ ] T085 [US6] Build the notifications screen in `frontend/src/app/notifications/page.tsx` for both roles: list with unread items marked, tapping one calls `read/` and goes to its `link`
- [ ] T086 [US6] Show the unread count as a badge on the notifications link in `frontend/src/app/patient/layout.tsx` and `frontend/src/app/doctor/layout.tsx` (patient from `patient/today/`, doctor from `notifications/`)

**Checkpoint**: Quickstart scenario 9 passes. The feed is cut 4 if behind; the four events are still saved.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Freeze (Thursday 10:30): everything connected, verified and clean

- [X] T087 Audit `backend/records/views.py` and `backend/access/views.py`: every `doctor/patients/<patient_id>/...` view has `[IsDoctor, HasActiveGrant]` and writes its own `AccessLog`; every `patient/...` view has `[IsPatient]` and filters by `request.user.patient_profile` (FR-014, FR-015, SC-002)
- [X] T088 Run `python manage.py seed_demo` twice on a fresh `db.sqlite3` and confirm it resets cleanly; run `python manage.py test` in `backend/` and confirm all pass
- [X] T089 Run quickstart scenarios 1 to 9 from `specs/001-patient-records/quickstart.md` with curl and fix any response that differs from `specs/001-patient-records/contracts/api.md`
- [ ] T090 [P] Replace every mock in `frontend/src/lib/mocks.ts` with real API calls, then delete `frontend/src/lib/mocks.ts`
- [X] T091 [P] Slop review of `backend/` (constitution III): no comments, docstrings, prints, unused imports or variables, commented-out code or emojis; `python manage.py check` reports no issues
- [ ] T092 [P] Slop review of `frontend/src/` (constitution III) and a pass for Arabic-only, right-to-left UI text with Latin digits (FR-060); `npm run lint` and `npm run build` pass
- [X] T093 [P] Write a short run guide in `README.md` at the repository root (backend and frontend start commands, demo accounts), pointing to `specs/001-patient-records/quickstart.md` for the rest
- [ ] T094 Rehearse the live demo in two browser windows after `seed_demo` following the "Live demo check" in `specs/001-patient-records/quickstart.md` and time it (about 3 minutes, SC-001)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies.
- **Foundational (Phase 2)**: Depends on Setup. Blocks every user story.
- **User stories (Phases 3 to 8)**: Each depends only on Foundational. Build order is priority order: US1, US2, US3 (all P1), then US4, US5 (P2), then US6 (P3).
- **Polish (Phase 9)**: After the stories that made it in.

### User Story Dependencies

- **US1**: Foundational only.
- **US2**: Foundational only. The summary view (T044) reuses `timeline_items` from US1 (T029); if US2 is built first, write `timeline_items` as part of T044.
- **US3**: Foundational only on the backend (the seeded Khadija grant gives a doctor with access). Frontend T065 extends the summary screen from T049.
- **US4**: Foundational only on the backend. Frontend T076 extends T049.
- **US5**: Foundational only. Frontend T082 extends T049.
- **US6**: Foundational only; its feed is richer once US2 to US4 create events.

### Within Each Story

- Tests (US2, US3) are written first and fail until the views exist.
- Model methods, then serializers, then views, then urls, then seed data.
- Backend tasks in the same story mostly share `views.py` and `serializers.py`, so they run in order. Frontend tasks marked [P] can run alongside the backend using the contract mocks.

### Cut Order (from plan.md, if behind)

1. Access log screen: T051
2. Linking documents to results: T080 and the linked result select in T082
3. Repeating checks: the repeat branch in T070 and the repeat option in T074
4. Notifications feed: T083 to T086

Never cut: access approval (T038 to T040), dose marking (T058, T062), the percentage on the doctor's screen (T053, T054, T065).

---

## Parallel Example: Setup and Foundational

```bash
Task: "T005 Create backend/.gitignore"
Task: "T006 Create the Next.js app in frontend/"
Task: "T007 Create frontend/src/lib/api.ts"
Task: "T008 Create frontend/src/lib/types.ts and mocks.ts"

Task: "T013 Create AccessRequest and AccessLog in backend/access/models.py"
Task: "T015 Create the records models in backend/records/models.py"
Task: "T016 Create Notification in backend/notifications/models.py"
```

## Parallel Example: User Story 2

```bash
Task: "T038 to T043 backend access views (one developer, in order)"
Task: "T047 Doctor patient list in frontend/src/app/doctor/page.tsx"
Task: "T048 Access request form in frontend/src/app/doctor/request/page.tsx"
Task: "T050 Patient access screen in frontend/src/app/patient/access/page.tsx"
```

## Parallel Example: User Story 3

```bash
Task: "T053 to T061 backend prescriptions, doses, today, seed (one developer, in order)"
Task: "T063 My medicines in frontend/src/app/patient/medicines/page.tsx"
Task: "T064 Prescription form in frontend/src/app/doctor/patients/[patientId]/prescriptions/new/page.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. Phase 1 and Phase 2 (Wednesday evening, after the contract is agreed).
2. Phase 3 (US1): register, login, profile, timeline.
3. **Stop and check** with curl and the three screens.

### Incremental Delivery (plan.md build order)

1. US1 accounts, demo steps 1 and 2.
2. US2 access, demo steps 3 and 6. The privacy claim is now demoable.
3. US3 prescriptions and doses, demo steps 4 and 5. The 71% moment is now demoable; this is the minimum for the live demo.
4. US4 results and checks, then US5 documents.
5. US6 notifications feed.
6. Freeze at Thursday 10:30: Phase 9, then rehearse.

### Two-Person Split

- Backend developer: Phases 1 and 2 backend tasks, then every backend task story by story.
- Frontend developer: T006 to T009, then every frontend task story by story against the mocks, switching to the real API as each story's backend checkpoint passes.

---

## Notes

- [P] tasks touch different files and have no dependency on unfinished tasks.
- The [Story] label maps each task to a user story in spec.md.
- Commit after each task or logical group, with a short plain message (constitution, Team Workflow).
- No update or delete endpoints exist for results, documents or prescriptions (FR-020, FR-021); do not add them.
