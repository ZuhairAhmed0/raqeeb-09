from rest_framework.permissions import BasePermission


class IsPatient(BasePermission):
    message = "هذه الخدمة للمرضى فقط"

    def has_permission(self, request, view):
        return hasattr(request.user, "patient_profile")


class IsDoctor(BasePermission):
    message = "هذه الخدمة للأطباء فقط"

    def has_permission(self, request, view):
        return hasattr(request.user, "doctor_profile")
