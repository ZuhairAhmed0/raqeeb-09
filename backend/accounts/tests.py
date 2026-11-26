from datetime import date

from django.contrib.auth.models import User
from django.test import TestCase
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIClient

from .models import PatientProfile
from .serializers import PatientRegisterSerializer

PATIENT = {
    "phone": "0911000009",
    "password": "demo1234",
    "national_id": "11223344556",
    "full_name": "آمنة محمد",
    "date_of_birth": "1972-03-14",
    "sex": "female",
    "blood_group": "O+",
    "weight_kg": 78.5,
    "height_cm": 160,
}


def make_patient(phone="0911000003", national_id="22334455667"):
    return PatientProfile.objects.create(
        user=User.objects.create_user(username=phone, password="demo1234"),
        full_name="خديجة",
        national_id=national_id,
        date_of_birth=date(1961, 7, 2),
        sex="female",
        blood_group="A+",
        weight_kg=70,
        height_cm=158,
    )


class RegistrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def register(self, **changes):
        return self.client.post("/api/auth/register/patient/", {**PATIENT, **changes}, format="json")

    def test_national_id_is_required(self):
        body = {key: value for key, value in PATIENT.items() if key != "national_id"}
        response = self.client.post("/api/auth/register/patient/", body, format="json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("national_id", response.data)
        self.assertEqual(self.register(national_id="").status_code, 400)

    def test_national_id_cannot_be_the_patients_own_phone(self):
        for national_id in ("0911000009", "249911000009"):
            response = self.register(national_id=national_id)
            self.assertEqual(response.status_code, 400, national_id)
            self.assertEqual(response.data["national_id"], ["الرقم الوطني لا يمكن أن يكون رقم هاتف"])

    def test_national_id_cannot_be_another_users_phone(self):
        make_patient(phone="0911000003")
        self.assertEqual(self.register(national_id="249911000003").status_code, 400)

    def test_phone_cannot_be_another_patients_national_id(self):
        make_patient(national_id="249911000009")
        response = self.register(phone="0911000009")
        self.assertEqual(response.status_code, 400)
        self.assertIn("phone", response.data)

    def test_national_id_cannot_be_cleared_or_set_to_a_phone_by_patch(self):
        patient = make_patient()
        self.client.force_authenticate(patient.user)
        self.assertEqual(self.client.patch("/api/me/profile/", {"national_id": ""}, format="json").status_code, 400)
        self.assertEqual(self.client.patch("/api/me/profile/", {"national_id": "0911000003"}, format="json").status_code, 400)
        self.assertEqual(self.client.patch("/api/me/profile/", {"national_id": "33445566778"}, format="json").status_code, 200)

    def test_weak_password_is_rejected(self):
        response = self.register(password="12345678")
        self.assertEqual(response.status_code, 400)
        self.assertIn("password", response.data)

    def test_phone_taken_by_concurrent_registration_returns_400(self):
        serializer = PatientRegisterSerializer(data=PATIENT)
        self.assertTrue(serializer.is_valid())
        User.objects.create_user(username=PATIENT["phone"], password="demo1234")
        with self.assertRaises(ValidationError) as caught:
            serializer.save()
        self.assertEqual(caught.exception.detail, {"phone": ["رقم الهاتف مسجل مسبقا"]})


class LoginTests(TestCase):
    def setUp(self):
        self.patient = make_patient(phone="0911000003", national_id="22334455667")
        self.client = APIClient()

    def login(self, identifier, password="demo1234"):
        return self.client.post("/api/auth/login/", {"identifier": identifier, "password": password}, format="json")

    def test_patient_logs_in_with_phone_or_national_id(self):
        for identifier in ("0911000003", "+249 911 000 003", "22334455667", "223-344-556-67"):
            response = self.login(identifier)
            self.assertEqual(response.status_code, 200, identifier)
            self.assertEqual(response.data["role"], "patient")
            self.assertEqual(response.data["token"], self.patient.user.auth_token.key)

    def test_wrong_password_or_unknown_identifier_is_refused(self):
        for identifier, password in (("22334455667", "wrongpass"), ("99999999999", "demo1234")):
            response = self.login(identifier, password)
            self.assertEqual(response.status_code, 400)
            self.assertEqual(response.data["non_field_errors"], ["رقم الهاتف أو الرقم الوطني أو كلمة المرور غير صحيحة"])


class NoProfileUserTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_superuser(username="0900000000", password="demo1234")
        self.client = APIClient()

    def test_login_is_refused(self):
        response = self.client.post("/api/auth/login/", {"identifier": "0900000000", "password": "demo1234"}, format="json")
        self.assertEqual(response.status_code, 400)

    def test_me_profile_is_forbidden(self):
        self.client.force_authenticate(self.user)
        response = self.client.get("/api/me/profile/")
        self.assertEqual(response.status_code, 403)


class AccessRequestLookupTests(TestCase):
    def test_doctor_finds_the_patient_by_phone_or_national_id(self):
        from records.tests import make_doctor

        patient = make_patient(phone="0911000003", national_id="22334455667")
        doctor = make_doctor("0922000001", "د. عثمان الأمين")
        client = APIClient()
        client.force_authenticate(doctor.user)
        for identifier in ("22334455667", "+249911000003"):
            patient.access_requests.all().delete()
            response = client.post("/api/doctor/access-requests/", {"identifier": identifier, "days": 30}, format="json")
            self.assertEqual(response.status_code, 202)
            self.assertTrue(patient.access_requests.filter(doctor=doctor).exists(), identifier)
