# Feature Specification: Patient Records and Chronic Follow-up

**Feature Branch**: `001-patient-records`

**Created**: 2026-11-25

**Status**: Draft

**Input**: ACS Challenge 04 (sector challenge, health sector): find a real problem in the sector and build a practical solution with a detailed proposal. Team idea: "Patient records and chronic follow-up POC spec" (2026-11-25). Deadline: 2026-11-26 15:00 Khartoum.

## Problem

Displacement separates chronic patients from their records and their care. About 8.59 million people
were internally displaced in October 2026 (IOM) and 37% of health facilities are non-functional (WHO,
April 2026). Among displaced people in Northern State, 45.7% interrupted their medication and 38.6%
lost regular follow-up (Elyas et al., 2024). Records are mostly on paper and stay behind when the
patient moves, so patients are diagnosed again before treatment restarts (APHRC and Elrha, 2026).

The solution: the patient owns one structured medical record that follows them across hospitals.
A doctor sees it only after the patient approves. The same record drives chronic care: doctors write
prescriptions and schedule checks; the patient gets in-app reminders and marks each dose taken or
missed; the doctor sees adherence.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Patient account and own record (Priority: P1)

A patient registers with a phone number and password, fills a base profile (name, date of birth,
sex, blood group, weight, height, allergies, chronic conditions, national ID, optional city), and
sees the whole record as a timeline, newest first, each entry showing who added it and when.

**Why this priority**: Without an account and a record there is nothing to share or follow up.

**Independent Test**: Register a patient, log in, open the profile and the (empty) timeline.

**Acceptance Scenarios**:

1. **Given** no account, **When** a patient registers with a new phone, password and profile, **Then** they are logged in and see their profile.
2. **Given** a phone already registered, **When** someone registers with it, **Then** registration fails with a field error.
3. **Given** a logged-in patient, **When** they open their record, **Then** they see results, prescriptions and documents newest first with author name, author role and date.

---

### User Story 2 - Consent-based doctor access (Priority: P1)

A doctor registers (name, specialty, hospital; not verified). The doctor requests access to a patient
by national ID or phone for 1 to 90 days. The patient sees the doctor's name, specialty, hospital and
requested days, and approves or rejects. The patient can revoke an approved access at any time and
sees an access log of which doctor opened or added to the record and when.

**Why this priority**: Patient-controlled access is the trust core of the solution and part of the demo.

**Independent Test**: Doctor requests access, patient approves, doctor opens the patient summary,
patient sees the log entry, patient revokes, doctor's next call is refused.

**Acceptance Scenarios**:

1. **Given** a doctor, **When** they request access with any identifier (registered or not), **Then** the reply is always the same message.
2. **Given** a pending request, **When** the patient approves, **Then** the doctor sees the patient in their list with expiry = approval time + requested days.
3. **Given** an approved access, **When** the doctor opens the record, **Then** an access log entry is written and the patient can see it.
4. **Given** an approved access, **When** the patient revokes it or the expiry passes, **Then** every doctor call for that patient is refused.
5. **Given** an open (pending or active) request for a doctor and patient pair, **When** the doctor requests again, **Then** no second request is created (same reply).
6. **Given** a doctor without an active grant for a patient, **When** they call any endpoint for that patient, **Then** it is refused, even though they have the doctor role.

---

### User Story 3 - Prescriptions, doses and adherence (Priority: P1)

A doctor with access writes a prescription (medicine, strength, units per dose, times of day, start
and end dates, total quantity, instructions). The patient's home screen shows doses due now and today's
schedule; the patient marks each dose taken or missed. The doctor sees the percentage of doses taken
per prescription; both see remaining quantity, days left and a running-out warning. The author doctor
can stop a prescription with a reason.

**Why this priority**: This is the chronic-care loop and the moment judges remember (the percentage).

**Independent Test**: Doctor writes metformin 500 mg twice a day for 30 days; patient sees "due now"
and marks it taken; doctor's summary shows the percentage and days left.

**Acceptance Scenarios**:

1. **Given** a saved prescription, **Then** one dose exists per scheduled time from start date to end date, except times whose window had already ended when it was saved.
2. **Given** a dose within its window (30 minutes before to 2 hours after), **When** the patient marks it taken, **Then** it is taken and counts toward the percentage.
3. **Given** a dose whose window has passed unmarked, **Then** it is shown and counted as missed.
4. **Given** seeded two-week history with 10 of 14 doses taken, **Then** the doctor sees 71% and a warning that the medicine runs out in 3 days.
5. **Given** an active prescription, **When** a doctor other than the author tries to stop it, **Then** it is refused.

---

### User Story 4 - Check results and scheduled checks (Priority: P2)

A doctor with access adds a check result (blood pressure, blood glucose, HbA1c, creatinine, weight,
other) and schedules a check once or repeating (for example, HbA1c every 90 days). The patient sees
upcoming and overdue checks and marks a check done; a repeating check then creates the next one.

**Why this priority**: Completes the record and the follow-up, but the demo survives without repeats.

**Independent Test**: Doctor adds an HbA1c result and schedules a repeating HbA1c check; patient marks
it done and sees the next one.

**Acceptance Scenarios**:

1. **Given** a blood pressure result, **Then** both systolic and diastolic values are required.
2. **Given** an existing result, **When** a correction is needed, **Then** a new result is added pointing to the corrected one; the original is never edited or deleted.
3. **Given** a repeating check, **When** the patient marks it done, **Then** the next check is created with due date = previous due date + interval (if that date is already past, whole intervals are added until it is today or later).
4. **Given** an upcoming check whose due date has passed, **Then** it is shown as overdue.

---

### User Story 5 - Uploaded documents (Priority: P2)

A patient or a doctor with access uploads a photo or PDF (title, type, optional date). Uploads are
labelled "unverified upload" and appear in the record timeline.

**Why this priority**: Brings old paper records in, but they are supporting evidence, not the record.

**Independent Test**: Patient uploads a JPG lab result; it appears in the timeline marked unverified.

**Acceptance Scenarios**:

1. **Given** a JPG, PNG or PDF of 5 MB or less, **When** uploaded, **Then** it is saved and marked unverified.
2. **Given** a file of another type or over 5 MB, **When** uploaded, **Then** it is rejected with a field error.

---

### User Story 6 - In-app reminders and notifications (Priority: P3)

The patient home screen works out live what is due now, overdue checks and low stock, refreshed when
the app opens and every 60 seconds. Events (new access request, access approved, new prescription,
check scheduled) are saved as notifications in a feed with unread markers.

**Why this priority**: Due items already appear on the home screen; the feed is first to cut after the access log screen, linking documents and repeats.

**Independent Test**: Doctor sends a request; patient's unread count increases and the feed shows it; patient marks it read.

**Acceptance Scenarios**:

1. **Given** a new access request, **Then** the patient gets a notification.
2. **Given** an unread notification, **When** the user marks it read, **Then** the unread count decreases.

### Edge Cases

- Identifier not registered, or registered to a doctor: same reply, no request created.
- Doctor requests access to the same patient while a request is pending or active: same reply, no duplicate.
- New request after rejection, revocation or expiry: allowed.
- Approve or reject a request that is not pending, or revoke one that is not active: refused.
- Requested days outside 1 to 90: field error.
- Prescription end date before start date, empty times of day, or a span over 90 days: field error.
- Marking a dose outside its window, or a dose of a stopped prescription: refused.
- Stopping an already stopped prescription: refused.
- Phone typed with spaces, dashes, or the +249 prefix: normalised to the same number. Digits typed in Arabic-Indic form are converted to Latin by the frontend before sending.

## Requirements *(mandatory)*

### Functional Requirements

**Accounts**

- **FR-001**: Patients MUST register with phone, national ID and password plus profile fields; city is optional.
- **FR-002**: Doctors MUST register with phone, password, full name, specialty and hospital; doctors are stored as not verified.
- **FR-003**: Users MUST log in with phone and password; patients MAY log in with national ID instead of phone. Phone is unique across all users, national ID across all patients, and no national ID equals a phone.
- **FR-004**: Users MUST be able to view and update their own profile.

**Access**

- **FR-010**: Doctors MUST be able to request access by national ID or phone for 1 to 90 days; the reply MUST be identical whether or not the patient exists.
- **FR-011**: There MUST be at most one open (pending or active) request per doctor and patient pair.
- **FR-012**: Patients MUST be able to approve or reject pending requests and revoke active ones; expiry = approval time + requested days.
- **FR-013**: Expiry MUST be checked on every request; no background job.
- **FR-014**: Every doctor endpoint for a patient MUST verify an approved, unexpired grant for that exact patient on the server.
- **FR-015**: Every doctor view of or addition to a record MUST write an access log entry, visible to the patient.

**Record integrity**

- **FR-020**: Check results and documents MUST be add-only; a correction is a new result linked to the corrected one.
- **FR-021**: A prescription MUST NOT be edited or deleted; only its author can stop it, with a reason and stop time.
- **FR-022**: Every entry MUST store who added it, their role and when.
- **FR-023**: Uploads MUST be JPG, PNG or PDF, at most 5 MB, and labelled unverified.

**Doses and adherence**

- **FR-030**: Saving a prescription MUST create one dose per scheduled time from start date to end date (Khartoum local times), skipping any dose whose window (FR-031) had already ended when the prescription was saved.
- **FR-031**: A dose is due from 30 minutes before to 2 hours after its time; unmarked after that, it counts as missed.
- **FR-032**: Percentage taken = taken doses / doses whose window has passed or that were marked, per prescription.
- **FR-033**: Remaining quantity = total quantity - taken doses x units per dose; days left = remaining / (units per dose x doses per day); warn at 3 days or fewer.
- **FR-034**: Times MUST be stored in UTC and shown in Khartoum time.

**Checks**

- **FR-040**: Doctors with access MUST be able to add results and schedule checks, once or repeating every N days.
- **FR-041**: Patients MUST be able to mark a check done; a repeating check then creates the next one.

**Reminders and notifications**

- **FR-050**: A "today" endpoint MUST compute doses due now, today's doses, overdue checks, low-stock warnings and the unread count on each call.
- **FR-051**: Events (access requested, access approved, prescription added, check scheduled) MUST create notifications.

**Interface**

- **FR-060**: The interface MUST be Arabic only, right to left, phone first, with one digit style used throughout.
- **FR-061**: Demo seed data MUST exist so the demo works on a fresh database.

### Key Entities

- **User / PatientProfile / DoctorProfile**: an account identified by phone, with exactly one profile that sets its role.
- **AccessRequest**: a doctor's request to see one patient's record for N days, with a lifecycle (pending, approved, rejected, revoked, expired).
- **AccessLog**: an append-only entry of a doctor viewing or adding to a record.
- **CheckResult**: a structured measurement, add-only, optionally correcting an earlier one.
- **Document**: an unverified uploaded photo or PDF.
- **Prescription / Dose**: a medicine plan and its generated scheduled doses with taken or missed status.
- **ScheduledCheck**: a check due on a date, optionally repeating.
- **Notification**: a saved event for a user.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: The full demo story (record, access, care, follow-up, revoke) runs in about 3 minutes on a fresh database after seeding.
- **SC-002**: 100% of doctor calls for a patient without an active grant are refused.
- **SC-003**: The access request reply is byte-identical for registered and unregistered identifiers.
- **SC-004**: The seeded history shows 71% taken and "runs out in 3 days" on the doctor's summary.
- **SC-005**: A patient completes registration and sees their home screen in under 2 minutes.

## Assumptions

- The characters in the demo are invented, and the presentation says so.
- Doctors are not verified; patient approval, the time limit and the access log are the safeguards.
- Reminders exist only while the website is open; no push, SMS or offline mode.
- Caregiver accounts, data-protection framework, anonymised analysis and integration with Ministry systems are future work.
- Blood group accepts "unknown", because displaced patients often do not know it.
- The proposal (problem, evidence, survey results, solution, screenshots, limitations) is written separately and is not part of the code.
