import mimetypes
from datetime import timedelta

from django.contrib.auth.models import User
from django.core import signing
from django.db import transaction
from django.http import FileResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    parser_classes,
    permission_classes,
)
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from access.models import AccessLog, AccessRequest
from access.permissions import HasActiveGrant
from accounts.models import PatientProfile
from accounts.permissions import IsDoctor, IsPatient
from accounts.serializers import PatientProfileSerializer
from notifications.models import Notification

from .models import (
    DOSE_WINDOW_AFTER,
    DOSE_WINDOW_BEFORE,
    Document,
    Dose,
    Prescription,
    ScheduledCheck,
)
from .serializers import (
    DOCUMENT_LINK_MAX_AGE,
    DOCUMENT_LINK_SALT,
    CheckDoneSerializer,
    CheckResultCreateSerializer,
    CheckResultSerializer,
    DoctorDocumentCreateSerializer,
    DocumentCreateSerializer,
    DocumentSerializer,
    DoseMarkSerializer,
    DoseSerializer,
    PrescriptionCreateSerializer,
    PrescriptionSerializer,
    PrescriptionStopSerializer,
    ScheduledCheckCreateSerializer,
    ScheduledCheckSerializer,
)

AUTHOR_PROFILES = ("added_by__patient_profile", "added_by__doctor_profile")


def timeline_items(patient, request):
    context = {"request": request}
    sources = [
        ("result", patient.check_results.select_related(*AUTHOR_PROFILES), CheckResultSerializer),
        ("prescription", patient.prescriptions.select_related("doctor", *AUTHOR_PROFILES), PrescriptionSerializer),
        ("document", patient.documents.select_related(*AUTHOR_PROFILES), DocumentSerializer),
    ]
    entries = [
        (obj.created_at, {"kind": kind, **serializer_class(obj, context=context).data})
        for kind, queryset, serializer_class in sources
        for obj in queryset
    ]
    entries.sort(key=lambda entry: entry[0], reverse=True)
    return [item for _, item in entries]


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_records(request):
    return Response(timeline_items(request.user.patient_profile, request))


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsDoctor, HasActiveGrant])
def doctor_patient_summary(request, patient_id):
    doctor = request.user.doctor_profile
    grant = (
        AccessRequest.objects.filter(
            doctor=doctor, patient_id=patient_id, status="approved", expires_at__gt=timezone.now()
        )
        .select_related("patient")
        .latest("expires_at")
    )
    patient = grant.patient
    AccessLog.objects.create(doctor=doctor, patient=patient, action="viewed")
    context = {"request": request}
    active_prescriptions = (
        patient.prescriptions.filter(status="active").select_related("doctor", *AUTHOR_PROFILES).order_by("-created_at")
    )
    recent_results = patient.check_results.select_related(*AUTHOR_PROFILES).order_by("-measured_at")[:5]
    upcoming_checks = patient.scheduled_checks.filter(status="upcoming").select_related("doctor").order_by("due_date")
    return Response(
        {
            "patient": PatientProfileSerializer(patient).data,
            "access_expires_at": timezone.localtime(grant.expires_at),
            "active_prescriptions": PrescriptionSerializer(active_prescriptions, many=True, context=context).data,
            "recent_results": CheckResultSerializer(recent_results, many=True, context=context).data,
            "upcoming_checks": ScheduledCheckSerializer(upcoming_checks, many=True, context=context).data,
            "timeline": timeline_items(patient, request),
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsDoctor, HasActiveGrant])
def doctor_prescription_create(request, patient_id):
    serializer = PrescriptionCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    doctor = request.user.doctor_profile
    patient = PatientProfile.objects.select_related("user").get(pk=patient_id)
    with transaction.atomic():
        prescription = serializer.save(patient=patient, doctor=doctor, added_by=request.user, author_role="doctor")
        prescription.generate_doses()
        AccessLog.objects.create(doctor=doctor, patient=patient, action="added_prescription")
        Notification.objects.create(
            user=patient.user,
            notification_type="prescription_added",
            title="وصفة جديدة",
            body=f"أضاف {doctor.full_name} وصفة {prescription.medicine_name} {prescription.strength}",
            link="/patient/medicines",
        )
    return Response(PrescriptionSerializer(prescription).data, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsDoctor, HasActiveGrant])
def doctor_prescription_stop(request, prescription_id):
    prescription = get_object_or_404(Prescription, pk=prescription_id)
    grant_permission = HasActiveGrant()
    if not grant_permission.has_object_permission(request, None, prescription):
        raise PermissionDenied(grant_permission.message)
    if prescription.doctor_id != request.user.doctor_profile.pk:
        raise PermissionDenied("فقط الطبيب الذي كتب الوصفة يمكنه إيقافها")
    serializer = PrescriptionStopSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    if prescription.status == "stopped":
        return Response({"detail": "الوصفة موقوفة مسبقا"}, status=status.HTTP_400_BAD_REQUEST)
    now = timezone.now()
    prescription.status = "stopped"
    prescription.stopped_at = now
    prescription.stop_reason = serializer.validated_data["reason"]
    with transaction.atomic():
        prescription.save()
        prescription.doses.filter(status="pending", scheduled_at__gte=now - DOSE_WINDOW_AFTER).delete()
    return Response(PrescriptionSerializer(prescription).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_prescriptions(request):
    prescriptions = (
        request.user.patient_profile.prescriptions.select_related("doctor", *AUTHOR_PROFILES)
        .order_by("status", "-created_at")
    )
    return Response(PrescriptionSerializer(prescriptions, many=True).data)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_dose_mark(request, dose_id):
    dose = get_object_or_404(
        Dose.objects.select_related("prescription"), pk=dose_id, prescription__patient=request.user.patient_profile
    )
    serializer = DoseMarkSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    new_status = serializer.validated_data["status"]
    if dose.prescription.status == "stopped":
        return Response({"detail": "هذه الوصفة موقوفة"}, status=status.HTTP_400_BAD_REQUEST)
    now = timezone.now()
    if not dose.window_start <= now <= dose.window_end:
        return Response({"detail": "لا يمكن تسجيل الجرعة خارج وقتها"}, status=status.HTTP_400_BAD_REQUEST)
    dose.status = new_status
    dose.marked_at = now
    dose.save()
    return Response(DoseSerializer(dose).data)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_today(request):
    patient = request.user.patient_profile
    now = timezone.now()
    today = timezone.localdate()
    active_doses = Dose.objects.filter(prescription__patient=patient, prescription__status="active").select_related(
        "prescription"
    )
    due_now = active_doses.filter(
        status="pending", scheduled_at__gte=now - DOSE_WINDOW_AFTER, scheduled_at__lte=now + DOSE_WINDOW_BEFORE
    ).order_by("scheduled_at")
    today_doses = active_doses.filter(scheduled_at__date=today).order_by("scheduled_at")
    checks_due = (
        patient.scheduled_checks.filter(status="upcoming", due_date__lte=today).select_related("doctor").order_by("due_date")
    )
    running_out = [
        {
            "prescription_id": prescription.pk,
            "medicine_name": prescription.medicine_name,
            "strength": prescription.strength,
            "remaining_quantity": prescription.remaining_quantity,
            "days_left": prescription.days_left,
        }
        for prescription in patient.prescriptions.filter(status="active").order_by("-created_at")
        if prescription.running_out
    ]
    return Response(
        {
            "now": timezone.localtime(now),
            "due_now": DoseSerializer(due_now, many=True).data,
            "today_doses": DoseSerializer(today_doses, many=True).data,
            "checks_due": ScheduledCheckSerializer(checks_due, many=True).data,
            "running_out": running_out,
            "unread_count": request.user.notifications.filter(read_at__isnull=True).count(),
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsDoctor, HasActiveGrant])
def doctor_result_create(request, patient_id):
    patient = PatientProfile.objects.get(pk=patient_id)
    serializer = CheckResultCreateSerializer(data=request.data, context={"patient": patient})
    serializer.is_valid(raise_exception=True)
    doctor = request.user.doctor_profile
    with transaction.atomic():
        result = serializer.save(patient=patient, added_by=request.user, author_role="doctor")
        AccessLog.objects.create(doctor=doctor, patient=patient, action="added_result")
    return Response(CheckResultSerializer(result).data, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsDoctor, HasActiveGrant])
def doctor_check_create(request, patient_id):
    serializer = ScheduledCheckCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    doctor = request.user.doctor_profile
    patient = PatientProfile.objects.select_related("user").get(pk=patient_id)
    with transaction.atomic():
        check = serializer.save(patient=patient, doctor=doctor)
        AccessLog.objects.create(doctor=doctor, patient=patient, action="scheduled_check")
        Notification.objects.create(
            user=patient.user,
            notification_type="check_scheduled",
            title="فحص مجدول",
            body=f"حدد {doctor.full_name} موعد فحص {check.get_check_type_display()} بتاريخ {check.due_date}",
            link="/patient/checks",
        )
    return Response(ScheduledCheckSerializer(check).data, status=status.HTTP_201_CREATED)


@api_view(["GET"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_checks(request):
    checks = (
        request.user.patient_profile.scheduled_checks.filter(status="upcoming")
        .select_related("doctor")
        .order_by("due_date")
    )
    return Response(ScheduledCheckSerializer(checks, many=True).data)


def next_due_date(due_date, repeat_every_days):
    interval = timedelta(days=repeat_every_days)
    today = timezone.localdate()
    next_date = due_date + interval
    if next_date < today:
        next_date += interval * -(-(today - next_date).days // repeat_every_days)
    return next_date


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsPatient])
def patient_check_done(request, check_id):
    patient = request.user.patient_profile
    with transaction.atomic():
        check = get_object_or_404(
            ScheduledCheck.objects.select_for_update().select_related("doctor"), pk=check_id, patient=patient
        )
        if check.status == "done":
            return Response({"detail": "تم إجراء هذا الفحص مسبقا"}, status=status.HTTP_400_BAD_REQUEST)
        serializer = CheckDoneSerializer(data=request.data, context={"patient": patient})
        serializer.is_valid(raise_exception=True)
        check.status = "done"
        check.completed_at = timezone.now()
        check.linked_result = serializer.validated_data.get("linked_result")
        check.save()
        next_check = None
        if check.repeat_every_days:
            next_check = ScheduledCheck.objects.create(
                patient=patient,
                doctor=check.doctor,
                check_type=check.check_type,
                due_date=next_due_date(check.due_date, check.repeat_every_days),
                repeat_every_days=check.repeat_every_days,
            )
    return Response(
        {
            "done": ScheduledCheckSerializer(check).data,
            "next": ScheduledCheckSerializer(next_check).data if next_check else None,
        }
    )


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsPatient])
@parser_classes([MultiPartParser])
def patient_document_create(request):
    serializer = DocumentCreateSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    document = serializer.save(
        patient=request.user.patient_profile, added_by=request.user, author_role="patient"
    )
    return Response(DocumentSerializer(document, context={"request": request}).data, status=status.HTTP_201_CREATED)


DOCUMENT_LINK_INVALID = "رابط الملف غير صالح أو منتهي الصلاحية"


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def document_file(request, document_id):
    try:
        signed_value = signing.TimestampSigner(salt=DOCUMENT_LINK_SALT).unsign(
            request.query_params.get("signature", ""), max_age=DOCUMENT_LINK_MAX_AGE
        )
        signed_document_id, viewer_id = (int(part) for part in signed_value.split(":"))
    except (signing.BadSignature, ValueError):
        raise PermissionDenied(DOCUMENT_LINK_INVALID) from None
    if signed_document_id != document_id:
        raise PermissionDenied(DOCUMENT_LINK_INVALID)
    document = get_object_or_404(Document.objects.select_related("patient"), pk=document_id)
    viewer = User.objects.filter(pk=viewer_id, is_active=True).select_related("patient_profile", "doctor_profile").first()
    is_owner = viewer is not None and document.patient.user_id == viewer.pk
    has_grant = (
        viewer is not None
        and hasattr(viewer, "doctor_profile")
        and HasActiveGrant().grant_exists(viewer.doctor_profile, document.patient_id)
    )
    if not (is_owner or has_grant):
        raise PermissionDenied(HasActiveGrant.message)
    try:
        file = document.file.open("rb")
    except FileNotFoundError:
        raise NotFound("الملف غير موجود") from None
    content_type = mimetypes.guess_type(document.file.name)[0] or "application/octet-stream"
    response = FileResponse(file, content_type=content_type)
    response["Cache-Control"] = "private, no-store"
    response["X-Content-Type-Options"] = "nosniff"
    return response


@api_view(["POST"])
@permission_classes([IsAuthenticated, IsDoctor, HasActiveGrant])
@parser_classes([MultiPartParser])
def doctor_document_create(request, patient_id):
    patient = PatientProfile.objects.get(pk=patient_id)
    serializer = DoctorDocumentCreateSerializer(data=request.data, context={"patient": patient})
    serializer.is_valid(raise_exception=True)
    doctor = request.user.doctor_profile
    with transaction.atomic():
        document = serializer.save(patient=patient, added_by=request.user, author_role="doctor")
        AccessLog.objects.create(doctor=doctor, patient=patient, action="uploaded")
    return Response(DocumentSerializer(document, context={"request": request}).data, status=status.HTTP_201_CREATED)
