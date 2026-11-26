# Quickstart: Patient Records and Chronic Follow-up

How to run the POC and prove it works end to end. Endpoint details are in
[contracts/api.md](contracts/api.md); field rules are in [data-model.md](data-model.md).

## Prerequisites

- Python 3.12 or newer, Node.js 20 or newer.
- `curl` and `jq` for the API checks.

## Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Environment variables (all have local defaults): `DJANGO_SECRET_KEY`, `DJANGO_DEBUG` (default `1`),
`CORS_ALLOWED_ORIGINS` (default `http://localhost:3000`).

Expected: `seed_demo` prints the demo accounts; `http://localhost:8000/api/` answers.

## Frontend

```bash
cd frontend
npm install
cp .env.example .env && npm run dev
```

Expected: `http://localhost:3000` shows the Arabic, right-to-left login screen.

## Demo accounts (from `seed_demo`)

| Who | Phone | National ID | Password | State |
| --- | --- | --- | --- | --- |
| Amna (patient) | `0911000001` | `11223344556` | `demo1234` | Profile with allergy and conditions, no doctor access |
| Khadija (patient) | `0911000002` | `22334455667` | `demo1234` | Two weeks of amlodipine history, 10 of 14 doses taken |
| Dr. Osman (doctor) | `0922000001` | | `demo1234` | Active grant to Khadija |

Run `seed_demo` again before each rehearsal and before the live demo; it resets these accounts.

## Validation scenarios

Set up helpers:

```bash
API=http://localhost:8000/api
login() { curl -s -X POST $API/auth/login/ -H 'Content-Type: application/json' -d "{\"identifier\":\"$1\",\"password\":\"demo1234\"}" | jq -r .token; }
P=$(login 0911000001)
D=$(login 0922000001)
K=$(login 0911000002)
```

### 1. Same reply for any identifier

```bash
curl -s -X POST $API/doctor/access-requests/ -H "Authorization: Token $D" -H 'Content-Type: application/json' -d '{"identifier":"0911000001","days":60}'
curl -s -X POST $API/doctor/access-requests/ -H "Authorization: Token $D" -H 'Content-Type: application/json' -d '{"identifier":"0999999999","days":60}'
```

Expected: both return `202` with the identical body. Amna's `GET patient/access/` shows one pending request; nothing exists for the unknown number.

### 2. No grant, no data

```bash
AMNA_ID=$(curl -s $API/me/profile/ -H "Authorization: Token $P" | jq .profile.id)
curl -s -o /dev/null -w '%{http_code}\n' $API/doctor/patients/$AMNA_ID/summary/ -H "Authorization: Token $D"
```

Expected: `403` while the request is still pending.

### 3. Approve, view, log

```bash
REQ=$(curl -s $API/patient/access/ -H "Authorization: Token $P" | jq '.pending[0].id')
curl -s -X POST $API/patient/access/$REQ/approve/ -H "Authorization: Token $P" | jq '{status, expires_at}'
curl -s $API/doctor/patients/$AMNA_ID/summary/ -H "Authorization: Token $D" | jq '.patient.allergies'
curl -s $API/patient/access-log/ -H "Authorization: Token $P" | jq '.[0].action'
```

Expected: `approved` with expiry 60 days ahead; the doctor sees `["البنسلين"]`; the log's newest action is `"viewed"`.

### 4. Prescription creates doses; patient marks one

```bash
TODAY=$(date +%F); END=$(date -d '+29 days' +%F); NOW=$(TZ=Africa/Khartoum date +%H:%M)
curl -s -X POST $API/doctor/patients/$AMNA_ID/prescriptions/ -H "Authorization: Token $D" -H 'Content-Type: application/json' \
  -d "{\"medicine_name\":\"ميتفورمين\",\"strength\":\"500 mg\",\"units_per_dose\":1,\"times_of_day\":[\"08:00\",\"$NOW\"],\"start_date\":\"$TODAY\",\"end_date\":\"$END\",\"total_quantity\":60,\"instructions\":\"بعد الأكل\"}" | jq '{id, percent_taken, days_left}'
DOSE=$(curl -s $API/patient/today/ -H "Authorization: Token $P" | jq '.due_now[0].id')
curl -s -X POST $API/patient/doses/$DOSE/mark/ -H "Authorization: Token $P" -H 'Content-Type: application/json' -d '{"status":"taken"}' | jq .status
```

Expected: the prescription is created with 60 doses, or 59 when today's `08:00` window had already ended (that dose is not created, so it is not counted as missed); `due_now` holds the dose set to the current time; marking returns `"taken"`. A dose outside its window returns `400`.

### 5. Adherence numbers on the seeded history

```bash
KHADIJA_ID=$(curl -s $API/doctor/patients/ -H "Authorization: Token $D" | jq '.[] | select(.patient.full_name | startswith("خديجة")) | .patient.id')
curl -s $API/doctor/patients/$KHADIJA_ID/summary/ -H "Authorization: Token $D" | jq '.active_prescriptions[0] | {percent_taken, remaining_quantity, days_left, running_out}'
```

Expected: `{"percent_taken": 71, "remaining_quantity": 3, "days_left": 3, "running_out": true}` (any time from 00:00 to 23:00 Khartoum on the day of seeding).

### 6. Results, repeating check, done creates the next one

```bash
curl -s -X POST $API/doctor/patients/$AMNA_ID/results/ -H "Authorization: Token $D" -H 'Content-Type: application/json' \
  -d "{\"check_type\":\"blood_pressure\",\"value\":150,\"unit\":\"mmHg\",\"measured_at\":\"$(date -Iseconds)\"}"
CHECK=$(curl -s -X POST $API/doctor/patients/$AMNA_ID/checks/ -H "Authorization: Token $D" -H 'Content-Type: application/json' \
  -d "{\"check_type\":\"hba1c\",\"due_date\":\"$TODAY\",\"repeat_every_days\":90}" | jq .id)
curl -s -X POST $API/patient/checks/$CHECK/done/ -H "Authorization: Token $P" -H 'Content-Type: application/json' -d '{}' | jq '.next.due_date'
```

Expected: the blood pressure result is refused with `400` on `value_secondary`; the check is created; marking it done returns a next due date 90 days later.

### 7. Upload rules

```bash
curl -s -X POST $API/patient/documents/ -H "Authorization: Token $P" -F file=@old_result.jpg -F title='نتيجة قديمة' -F document_type=lab_result | jq '{verified, author_role}'
curl -s -o /dev/null -w '%{http_code}\n' -X POST $API/patient/documents/ -H "Authorization: Token $P" -F file=@notes.txt -F title=x -F document_type=other
```

Expected: `{"verified": false, "author_role": "patient"}`, then `400` for the text file.

### 8. Revoke ends access immediately

```bash
curl -s -X POST $API/patient/access/$REQ/revoke/ -H "Authorization: Token $P" | jq .status
curl -s -o /dev/null -w '%{http_code}\n' $API/doctor/patients/$AMNA_ID/summary/ -H "Authorization: Token $D"
```

Expected: `"revoked"`, then `403`.

### 9. Notifications

```bash
curl -s $API/notifications/ -H "Authorization: Token $P" | jq '{unread_count, types: [.results[].notification_type]}'
curl -s $API/notifications/ -H "Authorization: Token $D" | jq '.results[0].notification_type'
```

Expected: Amna has `access_requested`, `prescription_added` and `check_scheduled`; the doctor has `access_approved`.

## Automated tests

```bash
cd backend && python manage.py test
```

Covers only dose generation, the adherence numbers and grant enforcement (research R16). Expected: all pass.

## Live demo check (two browser windows)

Follow the demo story in the POC spec, after `seed_demo`. Pass when: Amna's upload shows "رفع غير موثق";
the doctor's request reaches Amna with name, specialty and hospital; the log shows the doctor's view;
Amna's home shows the metformin dose as due and marking it works; Khadija's summary shows 71% and a
3-day warning; after revoke the doctor's screen shows the access error.
