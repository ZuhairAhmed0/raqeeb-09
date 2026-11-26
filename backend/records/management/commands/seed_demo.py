from datetime import date, datetime, time, timedelta

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from access.models import AccessRequest
from accounts.models import DoctorProfile, PatientProfile
from notifications.models import Notification
from records.models import KHARTOUM, CheckResult, Prescription, ScheduledCheck

DEMO_PASSWORD = "demo1234"
AMNA_PHONE = "0911000001"
KHADIJA_PHONE = "0911000002"
OSMAN_PHONE = "0922000001"
IBRAHIM_PHONE = "0911000003"
SARA_PHONE = "0922000002"
DEMO_PHONES = [AMNA_PHONE, KHADIJA_PHONE, OSMAN_PHONE, IBRAHIM_PHONE, SARA_PHONE]


class Command(BaseCommand):
    help = "Reset the demo accounts and their data"

    @transaction.atomic
    def handle(self, *args, **options):
        User.objects.filter(username__in=DEMO_PHONES).delete()
        now = timezone.now()

        PatientProfile.objects.create(
            user=User.objects.create_user(username=AMNA_PHONE, password=DEMO_PASSWORD),
            full_name="آمنة محمد",
            national_id="11223344556",
            date_of_birth=date(1972, 3, 14),
            sex="female",
            blood_group="O+",
            weight_kg="78.5",
            height_cm=160,
            allergies=["البنسلين"],
            chronic_conditions=["السكري النوع الثاني", "ارتفاع ضغط الدم"],
            city="بورتسودان",
        )
        khadija = PatientProfile.objects.create(
            user=User.objects.create_user(username=KHADIJA_PHONE, password=DEMO_PASSWORD),
            full_name="خديجة عبد الله",
            national_id="22334455667",
            date_of_birth=date(1961, 7, 2),
            sex="female",
            blood_group="A+",
            weight_kg="70.0",
            height_cm=158,
            chronic_conditions=["ارتفاع ضغط الدم"],
            city="كسلا",
        )
        osman = DoctorProfile.objects.create(
            user=User.objects.create_user(username=OSMAN_PHONE, password=DEMO_PASSWORD),
            full_name="د. عثمان الأمين",
            specialty="باطنية",
            hospital="مستشفى بورتسودان التعليمي",
        )

        decided_at = now - timedelta(days=14)
        grant = AccessRequest.objects.create(
            doctor=osman,
            patient=khadija,
            requested_days=60,
            status="approved",
            decided_at=decided_at,
            expires_at=decided_at + timedelta(days=60),
        )
        AccessRequest.objects.filter(pk=grant.pk).update(created_at=decided_at)

        today = timezone.localdate()
        amlodipine = Prescription.objects.create(
            patient=khadija,
            doctor=osman,
            added_by=osman.user,
            author_role="doctor",
            medicine_name="أملوديبين",
            strength="5 mg",
            units_per_dose=1,
            times_of_day=["21:00"],
            start_date=today - timedelta(days=14),
            end_date=today + timedelta(days=15),
            total_quantity=13,
        )
        created_at = datetime.combine(amlodipine.start_date, time(0, 0), tzinfo=KHARTOUM)
        Prescription.objects.filter(pk=amlodipine.pk).update(created_at=created_at)
        amlodipine.refresh_from_db()
        amlodipine.generate_doses()
        past_doses = amlodipine.doses.filter(scheduled_at__date__lt=today).order_by("scheduled_at")
        for number, dose in enumerate(past_doses, start=1):
            dose.status = "missed" if number in (3, 7, 10, 12) else "taken"
            dose.marked_at = dose.scheduled_at + timedelta(minutes=10)
            dose.save()

        for check_type, value, value_secondary, unit, days_ago in [
            ("blood_pressure", 150, 95, "mmHg", 7),
            ("hba1c", "7.8", None, "%", 100),
        ]:
            measured_at = now - timedelta(days=days_ago)
            result = CheckResult.objects.create(
                patient=khadija,
                added_by=osman.user,
                author_role="doctor",
                check_type=check_type,
                value=value,
                value_secondary=value_secondary,
                unit=unit,
                measured_at=measured_at,
            )
            CheckResult.objects.filter(pk=result.pk).update(created_at=measured_at)
        ScheduledCheck.objects.create(
            patient=khadija,
            doctor=osman,
            check_type="hba1c",
            due_date=today - timedelta(days=3),
            repeat_every_days=90,
        )

        ibrahim = PatientProfile.objects.create(
            user=User.objects.create_user(username=IBRAHIM_PHONE, password=DEMO_PASSWORD),
            full_name="إبراهيم الطيب",
            national_id="33445566778",
            date_of_birth=date(1968, 11, 20),
            sex="male",
            blood_group="B+",
            weight_kg="91.0",
            height_cm=174,
            allergies=["الأسبرين"],
            chronic_conditions=["السكري النوع الثاني"],
            city="الخرطوم",
        )
        sara = DoctorProfile.objects.create(
            user=User.objects.create_user(username=SARA_PHONE, password=DEMO_PASSWORD),
            full_name="د. سارة حسن",
            specialty="غدد صماء وسكري",
            hospital="مستشفى الخرطوم",
        )

        decided_at = now - timedelta(days=10)
        grant = AccessRequest.objects.create(
            doctor=sara,
            patient=ibrahim,
            requested_days=30,
            status="approved",
            decided_at=decided_at,
            expires_at=decided_at + timedelta(days=30),
        )
        AccessRequest.objects.filter(pk=grant.pk).update(created_at=decided_at)

        metformin = Prescription.objects.create(
            patient=ibrahim,
            doctor=sara,
            added_by=sara.user,
            author_role="doctor",
            medicine_name="ميتفورمين",
            strength="500 mg",
            units_per_dose=1,
            times_of_day=["08:00", "20:00"],
            start_date=today - timedelta(days=10),
            end_date=today + timedelta(days=20),
            total_quantity=60,
            instructions="بعد الأكل",
        )
        created_at = datetime.combine(metformin.start_date, time(0, 0), tzinfo=KHARTOUM)
        Prescription.objects.filter(pk=metformin.pk).update(created_at=created_at)
        metformin.refresh_from_db()
        metformin.generate_doses()
        past_doses = metformin.doses.filter(scheduled_at__date__lt=today).order_by("scheduled_at")
        for number, dose in enumerate(past_doses, start=1):
            dose.status = "missed" if number in (4, 9, 15) else "taken"
            dose.marked_at = dose.scheduled_at + timedelta(minutes=15)
            dose.save()
        notification = Notification.objects.create(
            user=ibrahim.user,
            notification_type="prescription_added",
            title="وصفة جديدة",
            body=f"أضاف {sara.full_name} وصفة {metformin.medicine_name} {metformin.strength}",
            link="/patient/medicines",
        )
        Notification.objects.filter(pk=notification.pk).update(created_at=created_at)

        for check_type, value, value_secondary, unit, days_ago in [
            ("blood_glucose", 182, None, "mg/dL", 9),
            ("blood_glucose", 145, None, "mg/dL", 2),
            ("hba1c", "8.4", None, "%", 10),
            ("weight", "91.0", None, "kg", 10),
        ]:
            measured_at = now - timedelta(days=days_ago)
            result = CheckResult.objects.create(
                patient=ibrahim,
                added_by=sara.user,
                author_role="doctor",
                check_type=check_type,
                value=value,
                value_secondary=value_secondary,
                unit=unit,
                measured_at=measured_at,
            )
            CheckResult.objects.filter(pk=result.pk).update(created_at=measured_at)
        ScheduledCheck.objects.create(
            patient=ibrahim,
            doctor=sara,
            check_type="creatinine",
            due_date=today + timedelta(days=5),
        )
        Notification.objects.create(
            user=ibrahim.user,
            notification_type="check_scheduled",
            title="فحص مجدول",
            body=f"حدد {sara.full_name} موعد فحص الكرياتينين بتاريخ {today + timedelta(days=5)}",
            link="/patient/checks",
        )

        AccessRequest.objects.create(doctor=sara, patient=khadija, requested_days=14)
        Notification.objects.create(
            user=khadija.user,
            notification_type="access_requested",
            title="طلب وصول جديد",
            body=f"{sara.full_name} ({sara.specialty}، {sara.hospital}) يطلب الوصول إلى سجلك لمدة 14 يوما",
            link="/patient/access",
        )

        self.stdout.write(f"Amna (patient): {AMNA_PHONE} or national ID 11223344556 / {DEMO_PASSWORD}")
        self.stdout.write(f"Khadija (patient): {KHADIJA_PHONE} or national ID 22334455667 / {DEMO_PASSWORD}")
        self.stdout.write(f"Dr. Osman (doctor): {OSMAN_PHONE} / {DEMO_PASSWORD}")
        self.stdout.write(f"Ibrahim (patient): {IBRAHIM_PHONE} or national ID 33445566778 / {DEMO_PASSWORD}")
        self.stdout.write(f"Dr. Sara (doctor): {SARA_PHONE} / {DEMO_PASSWORD}")
