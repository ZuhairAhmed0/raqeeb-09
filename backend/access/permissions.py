from django.utils import timezone
from rest_framework.permissions import BasePermission

from .models import AccessRequest


class HasActiveGrant(BasePermission):
    message = "ليس لديك وصول فعال إلى سجل هذا المريض"

    def has_permission(self, request, view):
        if "patient_id" not in view.kwargs:
            return True
        return self.grant_exists(request.user.doctor_profile, view.kwargs["patient_id"])

    def has_object_permission(self, request, view, obj):
        return self.grant_exists(request.user.doctor_profile, obj.patient_id)

    def grant_exists(self, doctor, patient_id):
        return AccessRequest.objects.filter(
            doctor=doctor,
            patient_id=patient_id,
            status="approved",
            expires_at__gt=timezone.now(),
        ).exists()
