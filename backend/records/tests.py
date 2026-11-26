import io
import tempfile
import time as time_module
from datetime import UTC, date, datetime, time, timedelta
from unittest import mock

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from access.models import AccessRequest
from accounts.models import DoctorProfile, PatientProfile

from .models import KHARTOUM, Document, Dose, Prescription, ScheduledCheck
from .serializers import DOCUMENT_LINK_MAX_AGE


def make_doctor(phone, full_name):
    return DoctorProfile.objects.create(
        user=User.objects.create_user(username=phone, password="demo1234"),
        full_name=full_name,
        specialty="باطنية",
        hospital="مستشفى بورتسودان التعليمي",
    )


def grant_access(doctor, patient):
    now = timezone.now()
    AccessRequest.objects.create(
        doctor=doctor,
        patient=patient,
        requested_days=30,
        status="approved",
        decided_at=now,
        expires_at=now + timedelta(days=30),
    )


class RecordsTestCase(TestCase):
    def setUp(self):
        self.patient = PatientProfile.objects.create(
            user=User.objects.create_user(username="0911000002", password="demo1234"),
            full_name="خديجة عبد الله",
            national_id="22334455667",
            date_of_birth=date(1961, 7, 2),
            sex="female",
            blood_group="A+",
            weight_kg=70,
            height_cm=158,
        )
        self.doctor = make_doctor("0922000001", "د. عثمان الأمين")
        self.today = timezone.localdate()

    def create_prescription(self, times_of_day, start_date, end_date, total_quantity=60, created_at=None):
        prescription = Prescription.objects.create(
            patient=self.patient,
            doctor=self.doctor,
            added_by=self.doctor.user,
            author_role="doctor",
            medicine_name="ميتفورمين",
            strength="500 mg",
            units_per_dose=1,
            times_of_day=times_of_day,
            start_date=start_date,
            end_date=end_date,
            total_quantity=total_quantity,
        )
        if created_at is not None:
            Prescription.objects.filter(pk=prescription.pk).update(created_at=created_at)
            prescription.refresh_from_db()
        prescription.generate_doses()
        return prescription

    def create_seeded_history(self):
        prescription = self.create_prescription(
            ["21:00"],
            self.today - timedelta(days=14),
            self.today + timedelta(days=15),
            total_quantity=13,
            created_at=datetime.combine(self.today - timedelta(days=14), time(0, 0), tzinfo=KHARTOUM),
        )
        past_doses = list(prescription.doses.filter(scheduled_at__date__lt=self.today).order_by("scheduled_at"))
        for number, dose in enumerate(past_doses, start=1):
            dose.status = "missed" if number in (3, 7, 10, 12) else "taken"
            dose.marked_at = dose.scheduled_at + timedelta(minutes=10)
            dose.save()
        return prescription


class PrescriptionTests(RecordsTestCase):
    def test_twice_daily_for_30_days_creates_60_doses(self):
        start_date = self.today + timedelta(days=1)
        prescription = self.create_prescription(["08:00", "20:00"], start_date, start_date + timedelta(days=29))
        self.assertEqual(prescription.doses.count(), 60)
        first_dose = prescription.doses.order_by("scheduled_at").first()
        self.assertEqual(first_dose.scheduled_at, datetime.combine(start_date, time(6, 0), tzinfo=UTC))

    def test_dose_whose_window_ended_before_saving_is_skipped(self):
        created_at = datetime.combine(self.today, time(14, 0), tzinfo=KHARTOUM)
        prescription = self.create_prescription(["08:00", "20:00"], self.today, self.today, created_at=created_at)
        local_hours = [timezone.localtime(dose.scheduled_at, KHARTOUM).hour for dose in prescription.doses.all()]
        self.assertEqual(local_hours, [20])

    def test_seeded_history_adherence_numbers(self):
        prescription = self.create_seeded_history()
        self.assertEqual(prescription.taken_count, 10)
        self.assertEqual(prescription.percent_taken, 71)
        self.assertEqual(prescription.remaining_quantity, 3)
        self.assertEqual(prescription.days_left, 3)
        self.assertTrue(prescription.running_out)

    def test_pending_dose_inside_window_is_not_due(self):
        start_date = self.today + timedelta(days=1)
        prescription = self.create_prescription(["08:00"], start_date, start_date)
        inside_window = Dose.objects.create(prescription=prescription, scheduled_at=timezone.now() - timedelta(minutes=10))
        window_ended = Dose.objects.create(prescription=prescription, scheduled_at=timezone.now() - timedelta(hours=3))
        self.assertEqual(prescription.due_count, 1)
        self.assertEqual(inside_window.shown_status, "due")
        self.assertEqual(window_ended.shown_status, "missed")

    def test_percent_taken_is_none_without_due_doses(self):
        start_date = self.today + timedelta(days=1)
        prescription = self.create_prescription(["08:00"], start_date, start_date + timedelta(days=5))
        self.assertEqual(prescription.due_count, 0)
        self.assertIsNone(prescription.percent_taken)

    def test_stop_deletes_future_pending_doses_and_keeps_past_ones(self):
        prescription = self.create_seeded_history()
        grant_access(self.doctor, self.patient)
        client = APIClient()
        client.force_authenticate(self.doctor.user)
        response = client.post(f"/api/doctor/prescriptions/{prescription.pk}/stop/", {"reason": "ارتفاع الكرياتينين"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "stopped")
        self.assertFalse(prescription.doses.filter(scheduled_at__gt=timezone.now()).exists())
        self.assertEqual(prescription.doses.filter(status__in=["taken", "missed"]).count(), 14)

    def test_stop_by_another_doctor_with_grant_is_forbidden(self):
        prescription = self.create_seeded_history()
        other_doctor = make_doctor("0922000002", "د. سلمى الطيب")
        grant_access(other_doctor, self.patient)
        client = APIClient()
        client.force_authenticate(other_doctor.user)
        response = client.post(f"/api/doctor/prescriptions/{prescription.pk}/stop/", {"reason": "سبب"}, format="json")
        self.assertEqual(response.status_code, 403)
        prescription.refresh_from_db()
        self.assertEqual(prescription.status, "active")


class PrescriptionValidationTests(RecordsTestCase):
    def setUp(self):
        super().setUp()
        grant_access(self.doctor, self.patient)
        self.client = APIClient()
        self.client.force_authenticate(self.doctor.user)

    def test_unhashable_times_of_day_entry_returns_400(self):
        body = {
            "medicine_name": "ميتفورمين",
            "strength": "500 mg",
            "units_per_dose": 1,
            "start_date": str(self.today),
            "end_date": str(self.today + timedelta(days=5)),
            "total_quantity": 10,
        }
        for bad in ([["08:00"]], [{}]):
            response = self.client.post(
                f"/api/doctor/patients/{self.patient.pk}/prescriptions/", {**body, "times_of_day": bad}, format="json"
            )
            self.assertEqual(response.status_code, 400, bad)
            self.assertIn("times_of_day", response.data)

    def test_stop_with_list_body_returns_400(self):
        prescription = self.create_seeded_history()
        response = self.client.post(f"/api/doctor/prescriptions/{prescription.pk}/stop/", ["سبب"], format="json")
        self.assertEqual(response.status_code, 400)

    def test_stop_without_reason_returns_400(self):
        prescription = self.create_seeded_history()
        response = self.client.post(f"/api/doctor/prescriptions/{prescription.pk}/stop/", {"reason": "  "}, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.data["reason"], ["سبب الإيقاف مطلوب"])

    def test_stop_removes_the_dose_due_right_now(self):
        prescription = self.create_seeded_history()
        due_now = Dose.objects.create(prescription=prescription, scheduled_at=timezone.now() - timedelta(minutes=30))
        due_count_before = prescription.due_count
        response = self.client.post(f"/api/doctor/prescriptions/{prescription.pk}/stop/", {"reason": "سبب"}, format="json")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(Dose.objects.filter(pk=due_now.pk).exists())
        with mock.patch("django.utils.timezone.now", return_value=timezone.now() + timedelta(hours=3)):
            self.assertEqual(prescription.due_count, due_count_before)

    def test_dose_mark_with_list_body_returns_400(self):
        prescription = self.create_seeded_history()
        dose = Dose.objects.create(prescription=prescription, scheduled_at=timezone.now() - timedelta(minutes=10))
        client = APIClient()
        client.force_authenticate(self.patient.user)
        response = client.post(f"/api/patient/doses/{dose.pk}/mark/", ["taken"], format="json")
        self.assertEqual(response.status_code, 400)
        response = client.post(f"/api/patient/doses/{dose.pk}/mark/", {"status": "lost"}, format="json")
        self.assertEqual(response.data, {"status": ["حالة الجرعة غير صحيحة"]})
        response = client.post(f"/api/patient/doses/{dose.pk}/mark/", {"status": "taken"}, format="json")
        self.assertEqual(response.status_code, 200)


class ScheduledCheckTests(RecordsTestCase):
    def mark_done(self, due_date, repeat_every_days):
        check = ScheduledCheck.objects.create(
            patient=self.patient, doctor=self.doctor, check_type="hba1c", due_date=due_date, repeat_every_days=repeat_every_days
        )
        client = APIClient()
        client.force_authenticate(self.patient.user)
        response = client.post(f"/api/patient/checks/{check.pk}/done/", {}, format="json")
        self.assertEqual(response.status_code, 200)
        return date.fromisoformat(response.data["next"]["due_date"])

    def test_on_time_repeat_is_previous_due_date_plus_interval(self):
        self.assertEqual(self.mark_done(self.today, 90), self.today + timedelta(days=90))

    def test_late_repeat_skips_intervals_already_past(self):
        due_date = self.today - timedelta(days=86)
        next_due = self.mark_done(due_date, 30)
        self.assertEqual(next_due, due_date + timedelta(days=90))
        self.assertGreaterEqual(next_due, self.today)


@override_settings(MEDIA_ROOT=tempfile.mkdtemp())
class DocumentFileTests(RecordsTestCase):
    def setUp(self):
        super().setUp()
        self.patient_client = APIClient()
        self.patient_client.force_authenticate(self.patient.user)
        upload = SimpleUploadedFile("hba1c_2025.jpg", b"\xff\xd8\xff fake jpeg", content_type="image/jpeg")
        response = self.patient_client.post(
            "/api/patient/documents/", {"file": upload, "title": "سكر تراكمي", "document_type": "lab_result"}, format="multipart"
        )
        self.assertEqual(response.status_code, 201)
        self.document = Document.objects.get(pk=response.data["id"])
        self.patient_url = response.data["file_url"]

    def download(self, url):
        return APIClient().get(url)

    def doctor_url(self):
        client = APIClient()
        client.force_authenticate(self.doctor.user)
        response = client.get(f"/api/doctor/patients/{self.patient.pk}/summary/")
        self.assertEqual(response.status_code, 200)
        return next(item["file_url"] for item in response.data["timeline"] if item["kind"] == "document")

    def test_file_is_stored_under_a_random_name(self):
        self.assertNotIn("hba1c_2025", self.document.file.name)
        self.assertTrue(self.document.file.name.endswith(".jpg"))

    def test_media_url_is_not_served(self):
        self.assertEqual(self.download(f"/media/{self.document.file.name}").status_code, 404)

    def test_owner_link_downloads_without_a_token(self):
        response = self.download(self.patient_url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(b"".join(response.streaming_content), b"\xff\xd8\xff fake jpeg")

    def test_link_without_or_with_tampered_signature_is_refused(self):
        path = f"/api/documents/{self.document.pk}/file/"
        self.assertEqual(self.download(path).status_code, 403)
        self.assertEqual(self.download(self.patient_url + "x").status_code, 403)

    def test_doctor_link_stops_working_after_revoke(self):
        grant_access(self.doctor, self.patient)
        url = self.doctor_url()
        self.assertEqual(self.download(url).status_code, 200)
        AccessRequest.objects.filter(doctor=self.doctor, patient=self.patient).update(status="revoked")
        self.assertEqual(self.download(url).status_code, 403)

    def test_expired_link_is_refused(self):
        with mock.patch("django.core.signing.time.time", return_value=time_module.time() + DOCUMENT_LINK_MAX_AGE + 1):
            self.assertEqual(self.download(self.patient_url).status_code, 403)


class SeedDemoTests(TestCase):
    def test_late_evening_seed_gives_the_quickstart_numbers(self):
        late_evening = datetime.combine(date(2026, 11, 26), time(23, 30), tzinfo=KHARTOUM)
        with mock.patch("django.utils.timezone.now", return_value=late_evening):
            call_command("seed_demo", stdout=io.StringIO())
            prescription = Prescription.objects.get(medicine_name="أملوديبين")
            self.assertEqual(prescription.doses.filter(status__in=["taken", "missed"]).count(), 14)
            self.assertEqual(prescription.taken_count, 10)
            self.assertEqual(prescription.percent_taken, 67)
            self.assertEqual(prescription.days_left, 3)
