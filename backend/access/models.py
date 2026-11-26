from django.db import models
from django.utils import timezone


class AccessRequest(models.Model):
    STATUS_CHOICES = [
        ("pending", "قيد الانتظار"),
        ("approved", "موافق عليه"),
        ("rejected", "مرفوض"),
        ("revoked", "ملغى"),
    ]

    doctor = models.ForeignKey("accounts.DoctorProfile", on_delete=models.CASCADE, related_name="access_requests")
    patient = models.ForeignKey("accounts.PatientProfile", on_delete=models.CASCADE, related_name="access_requests")
    requested_days = models.PositiveSmallIntegerField()
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="pending")
    created_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    @property
    def current_status(self):
        if self.status == "approved" and self.expires_at <= timezone.now():
            return "expired"
        return self.status


class AccessLog(models.Model):
    ACTION_CHOICES = [
        ("viewed", "عرض السجل"),
        ("added_result", "أضاف نتيجة فحص"),
        ("added_prescription", "أضاف وصفة"),
        ("uploaded", "رفع مستندا"),
        ("scheduled_check", "حدد موعد فحص"),
    ]

    doctor = models.ForeignKey("accounts.DoctorProfile", on_delete=models.CASCADE, related_name="access_logs")
    patient = models.ForeignKey("accounts.PatientProfile", on_delete=models.CASCADE, related_name="access_logs")
    action = models.CharField(max_length=20, choices=ACTION_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
