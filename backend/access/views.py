from datetime import timedelta

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.models import PatientProfile
from accounts.permissions import IsDoctor, IsPatient
from accounts.phone import normalize_phone, strip_separators
from notifications.models import Notification

from .models import AccessRequest
from .serializers import (
    AccessLogSerializer,
    AccessRequestCreateSerializer,
    AccessRequestSerializer,
)

REQUEST_SENT_REPLY = {"detail": "إذا كان هذا المريض مسجلا فسيصله طلبك"}
WRONG_STATE_REPLY = {"detail": "لا يمكن تنفيذ هذا الإجراء على طلب في هذه الحالة"}


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsDoctor])
def doctor_access_request_create(request):
    serializer = AccessRequestCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    doctor = request.user.doctor_profile
    identifier = serializer.validated_data["identifier"]
    days = serializer.validated_data["days"]
    patient = (
        PatientProfile.objects.filter(user__username=normalize_phone(identifier)).first()
        or PatientProfile.objects.filter(national_id=strip_separators(identifier)).first()
    )
    if patient is not None:
        open_request_exists = (
            AccessRequest.objects.filter(doctor=doctor, patient=patient)
            .filter(Q(status="pending") | Q(status="approved", expires_at__gt=timezone.now()))
            .exists()
        )
        if not open_request_exists:
            with transaction.atomic():
                AccessRequest.objects.create(doctor=doctor, patient=patient, requested_days=days)
                Notification.objects.create(
                    user=patient.user,
                    notification_type="access_requested",
                    title="طلب وصول جديد",
                    body=f"{doctor.full_name} ({doctor.specialty}، {doctor.hospital}) يطلب الوصول إلى سجلك لمدة {days} يوما",
                    link="/patient/access",
                )
    return Response(REQUEST_SENT_REPLY, status=status.HTTP_202_ACCEPTED)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_access_list(request):
    groups = {"pending": [], "active": [], "past": []}
    group_of_status = {
        "pending": "pending",
        "approved": "active",
        "rejected": "past",
        "revoked": "past",
        "expired": "past",
    }
    access_requests = request.user.patient_profile.access_requests.select_related("doctor").order_by("-created_at")
    for access_request in access_requests:
        groups[group_of_status[access_request.current_status]].append(AccessRequestSerializer(access_request).data)
    return Response(groups)


def patient_access_request(request, request_id):
    return get_object_or_404(AccessRequest, pk=request_id, patient=request.user.patient_profile)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_access_approve(request, request_id):
    access_request = patient_access_request(request, request_id)
    if access_request.status != "pending":
        return Response(WRONG_STATE_REPLY, status=status.HTTP_400_BAD_REQUEST)
    now = timezone.now()
    access_request.status = "approved"
    access_request.decided_at = now
    access_request.expires_at = now + timedelta(days=access_request.requested_days)
    patient = access_request.patient
    verb, record = ("وافق", "سجله") if patient.sex == "male" else ("وافقت", "سجلها")
    with transaction.atomic():
        access_request.save()
        Notification.objects.create(
            user=access_request.doctor.user,
            notification_type="access_approved",
            title="تمت الموافقة على طلب الوصول",
            body=f"{verb} {patient.full_name} على وصولك إلى {record} لمدة {access_request.requested_days} يوما",
            link=f"/doctor/patients/{patient.pk}",
        )
    return Response(AccessRequestSerializer(access_request).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_access_reject(request, request_id):
    access_request = patient_access_request(request, request_id)
    if access_request.status != "pending":
        return Response(WRONG_STATE_REPLY, status=status.HTTP_400_BAD_REQUEST)
    access_request.status = "rejected"
    access_request.decided_at = timezone.now()
    access_request.save()
    return Response(AccessRequestSerializer(access_request).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_access_revoke(request, request_id):
    access_request = patient_access_request(request, request_id)
    if access_request.current_status != "approved":
        return Response(WRONG_STATE_REPLY, status=status.HTTP_400_BAD_REQUEST)
    access_request.status = "revoked"
    access_request.revoked_at = timezone.now()
    access_request.save()
    return Response(AccessRequestSerializer(access_request).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_access_log(request):
    access_logs = request.user.patient_profile.access_logs.select_related("doctor").order_by("-created_at")
    return Response(AccessLogSerializer(access_logs, many=True).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsDoctor])
def doctor_patients(request):
    grants = (
        request.user.doctor_profile.access_requests.filter(status="approved", expires_at__gt=timezone.now())
        .select_related("patient")
        .order_by("-decided_at")
    )
    body = [
        {
            "patient": {
                "id": grant.patient.pk,
                "full_name": grant.patient.full_name,
                "age": grant.patient.age,
                "sex": grant.patient.sex,
            },
            "access_id": grant.pk,
            "expires_at": timezone.localtime(grant.expires_at),
        }
        for grant in grants
    ]
    return Response(body)
