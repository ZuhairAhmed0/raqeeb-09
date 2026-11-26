from datetime import datetime, time, timedelta
from pathlib import Path
from uuid import uuid4
from zoneinfo import ZoneInfo

from django.contrib.auth.models import User
from django.db import models
from django.utils import timezone

KHARTOUM = ZoneInfo("Africa/Khartoum")
DOSE_WINDOW_BEFORE = timedelta(minutes=30)
DOSE_WINDOW_AFTER = timedelta(hours=2)

AUTHOR_ROLE_CHOICES = [("patient", "مريض"), ("doctor", "طبيب")]

CHECK_TYPE_CHOICES = [
    ("blood_pressure", "ضغط الدم"),
    ("blood_glucose", "سكر الدم"),
    ("hba1c", "السكر التراكمي"),
    ("creatinine", "الكرياتينين"),
    ("weight", "الوزن"),
    ("other", "أخرى"),
]


class CheckResult(models.Model):
    patient = models.ForeignKey("accounts.PatientProfile", on_delete=models.CASCADE, related_name="check_results")
    added_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name="+")
    author_role = models.CharField(max_length=10, choices=AUTHOR_ROLE_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
    check_type = models.CharField(max_length=20, choices=CHECK_TYPE_CHOICES)
    value = models.DecimalField(max_digits=7, decimal_places=2)
    value_secondary = models.DecimalField(max_digits=7, decimal_places=2, null=True, blank=True)
    unit = models.CharField(max_length=20)
    measured_at = models.DateTimeField()
    notes = models.TextField(blank=True)
    corrects = models.ForeignKey(
        "self", on_delete=models.SET_NULL, null=True, blank=True, related_name="corrections"
    )


def document_upload_to(instance, filename):
    return f"documents/{uuid4().hex}{Path(filename).suffix.lower()}"


class Document(models.Model):
    DOCUMENT_TYPE_CHOICES = [
        ("lab_result", "نتيجة مختبر"),
        ("prescription", "وصفة طبية"),
        ("report", "تقرير طبي"),
        ("imaging", "صورة أشعة"),
        ("other", "أخرى"),
    ]

    patient = models.ForeignKey("accounts.PatientProfile", on_delete=models.CASCADE, related_name="documents")
    added_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name="+")
    author_role = models.CharField(max_length=10, choices=AUTHOR_ROLE_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
    file = models.FileField(upload_to=document_upload_to)
    title = models.CharField(max_length=120)
    document_type = models.CharField(max_length=20, choices=DOCUMENT_TYPE_CHOICES)
    document_date = models.DateField(null=True, blank=True)
    linked_result = models.ForeignKey(
        CheckResult, on_delete=models.SET_NULL, null=True, blank=True, related_name="documents"
    )
    verified = models.BooleanField(default=False)


class Prescription(models.Model):
    STATUS_CHOICES = [("active", "فعالة"), ("stopped", "موقوفة")]

    patient = models.ForeignKey("accounts.PatientProfile", on_delete=models.CASCADE, related_name="prescriptions")
    doctor = models.ForeignKey("accounts.DoctorProfile", on_delete=models.CASCADE, related_name="prescriptions")
    added_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name="+")
    author_role = models.CharField(max_length=10, choices=AUTHOR_ROLE_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
    medicine_name = models.CharField(max_length=120)
    strength = models.CharField(max_length=40)
    units_per_dose = models.PositiveSmallIntegerField()
    times_of_day = models.JSONField()
    start_date = models.DateField()
    end_date = models.DateField()
    total_quantity = models.PositiveIntegerField()
    instructions = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="active")
    stopped_at = models.DateTimeField(null=True, blank=True)
    stop_reason = models.TextField(blank=True)

    def generate_doses(self):
        doses = []
        day = self.start_date
        while day <= self.end_date:
            for time_of_day in self.times_of_day:
                scheduled_at = datetime.combine(day, time.fromisoformat(time_of_day), tzinfo=KHARTOUM)
                if scheduled_at + DOSE_WINDOW_AFTER >= self.created_at:
                    doses.append(Dose(prescription=self, scheduled_at=scheduled_at))
            day += timedelta(days=1)
        Dose.objects.bulk_create(doses)

    @property
    def taken_count(self):
        return self.doses.filter(status="taken").count()

    @property
    def due_count(self):
        window_ended = models.Q(status="pending", scheduled_at__lt=timezone.now() - DOSE_WINDOW_AFTER)
        return self.doses.filter(models.Q(status__in=["taken", "missed"]) | window_ended).count()

    @property
    def percent_taken(self):
        due_count = self.due_count
        if due_count == 0:
            return None
        return round(100 * self.taken_count / due_count)

    @property
    def remaining_quantity(self):
        return max(self.total_quantity - self.taken_count * self.units_per_dose, 0)

    @property
    def days_left(self):
        return self.remaining_quantity // (self.units_per_dose * len(self.times_of_day))

    @property
    def running_out(self):
        return self.status == "active" and self.days_left <= 3


class Dose(models.Model):
    STATUS_CHOICES = [("pending", "بانتظار التسجيل"), ("taken", "أخذت"), ("missed", "فاتت")]

    prescription = models.ForeignKey(Prescription, on_delete=models.CASCADE, related_name="doses")
    scheduled_at = models.DateTimeField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")
    marked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["prescription", "scheduled_at"], name="unique_dose_time"),
        ]

    @property
    def window_start(self):
        return self.scheduled_at - DOSE_WINDOW_BEFORE

    @property
    def window_end(self):
        return self.scheduled_at + DOSE_WINDOW_AFTER

    @property
    def shown_status(self):
        if self.status != "pending":
            return self.status
        now = timezone.now()
        if now < self.window_start:
            return "upcoming"
        if now <= self.window_end:
            return "due"
        return "missed"


class ScheduledCheck(models.Model):
    STATUS_CHOICES = [("upcoming", "قادم"), ("done", "تم")]

    patient = models.ForeignKey("accounts.PatientProfile", on_delete=models.CASCADE, related_name="scheduled_checks")
    doctor = models.ForeignKey("accounts.DoctorProfile", on_delete=models.CASCADE, related_name="scheduled_checks")
    check_type = models.CharField(max_length=20, choices=CHECK_TYPE_CHOICES)
    due_date = models.DateField()
    repeat_every_days = models.PositiveSmallIntegerField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="upcoming")
    completed_at = models.DateTimeField(null=True, blank=True)
    linked_result = models.ForeignKey(
        CheckResult, on_delete=models.SET_NULL, null=True, blank=True, related_name="scheduled_checks"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    @property
    def is_overdue(self):
        return self.status == "upcoming" and self.due_date < timezone.localdate()
