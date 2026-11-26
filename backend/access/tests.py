from datetime import date, timedelta

from django.contrib.auth.models import User
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import DoctorProfile, PatientProfile

from .models import AccessLog, AccessRequest


class GrantEnforcementTests(TestCase):
    def setUp(self):
        self.patient = PatientProfile.objects.create(
            user=User.objects.create_user(username="0911000001", password="demo1234"),
            full_name="آمنة محمد",
            national_id="11223344556",
            date_of_birth=date(1972, 3, 14),
            sex="female",
            blood_group="O+",
            weight_kg=78.5,
            height_cm=160,
        )
        self.doctor = DoctorProfile.objects.create(
            user=User.objects.create_user(username="0922000001", password="demo1234"),
            full_name="د. عثمان الأمين",
            specialty="باطنية",
            hospital="مستشفى بورتسودان التعليمي",
        )
        self.doctor_client = APIClient()
        self.doctor_client.force_authenticate(self.doctor.user)
        self.patient_client = APIClient()
        self.patient_client.force_authenticate(self.patient.user)

    def summary_url(self, patient_id):
        return f"/api/doctor/patients/{patient_id}/summary/"

    def request_access(self):
        return AccessRequest.objects.create(doctor=self.doctor, patient=self.patient, requested_days=30)

    def approve(self, access_request):
        response = self.patient_client.post(f"/api/patient/access/{access_request.pk}/approve/")
        self.assertEqual(response.status_code, 200)

    def test_no_request_is_forbidden(self):
        response = self.doctor_client.get(self.summary_url(self.patient.pk))
        self.assertEqual(response.status_code, 403)

    def test_pending_request_is_forbidden(self):
        self.request_access()
        response = self.doctor_client.get(self.summary_url(self.patient.pk))
        self.assertEqual(response.status_code, 403)

    def test_unknown_patient_is_forbidden(self):
        response = self.doctor_client.get(self.summary_url(self.patient.pk + 1000))
        self.assertEqual(response.status_code, 403)

    def test_patient_token_is_forbidden(self):
        self.approve(self.request_access())
        response = self.patient_client.get(self.summary_url(self.patient.pk))
        self.assertEqual(response.status_code, 403)

    def test_approved_grant_allows_and_logs_one_view(self):
        self.approve(self.request_access())
        response = self.doctor_client.get(self.summary_url(self.patient.pk))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(AccessLog.objects.filter(doctor=self.doctor, patient=self.patient, action="viewed").count(), 1)
        self.assertEqual(AccessLog.objects.count(), 1)

    def test_revoked_grant_is_forbidden(self):
        access_request = self.request_access()
        self.approve(access_request)
        response = self.patient_client.post(f"/api/patient/access/{access_request.pk}/revoke/")
        self.assertEqual(response.status_code, 200)
        response = self.doctor_client.get(self.summary_url(self.patient.pk))
        self.assertEqual(response.status_code, 403)

    def test_expired_grant_is_forbidden(self):
        access_request = self.request_access()
        self.approve(access_request)
        AccessRequest.objects.filter(pk=access_request.pk).update(expires_at=timezone.now() - timedelta(minutes=1))
        response = self.doctor_client.get(self.summary_url(self.patient.pk))
        self.assertEqual(response.status_code, 403)
