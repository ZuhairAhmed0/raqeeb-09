from datetime import time
from urllib.parse import urlencode

from django.conf import settings
from django.core import signing
from django.urls import reverse
from django.utils import timezone
from rest_framework import serializers

from accounts.serializers import DoctorProfileSerializer

from .models import CheckResult, Document, Dose, Prescription, ScheduledCheck

DOCUMENT_LINK_SALT = "records.document-file"
DOCUMENT_LINK_MAX_AGE = 60 * 60


def user_full_name(user):
    if hasattr(user, "patient_profile"):
        return user.patient_profile.full_name
    if hasattr(user, "doctor_profile"):
        return user.doctor_profile.full_name
    return user.get_full_name() or user.username


class CheckResultSerializer(serializers.ModelSerializer):
    added_by_name = serializers.SerializerMethodField()

    class Meta:
        model = CheckResult
        fields = [
            "id",
            "check_type",
            "value",
            "value_secondary",
            "unit",
            "measured_at",
            "notes",
            "corrects",
            "added_by_name",
            "author_role",
            "created_at",
        ]

    def get_added_by_name(self, obj):
        return user_full_name(obj.added_by)


class DocumentSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()
    added_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Document
        fields = [
            "id",
            "title",
            "document_type",
            "document_date",
            "file_url",
            "linked_result",
            "verified",
            "added_by_name",
            "author_role",
            "created_at",
        ]

    def get_file_url(self, obj):
        request = self.context["request"]
        signature = signing.TimestampSigner(salt=DOCUMENT_LINK_SALT).sign(f"{obj.pk}:{request.user.pk}")
        path = reverse("document-file", kwargs={"document_id": obj.pk})
        return f"{settings.PUBLIC_URL}{path}?{urlencode({'signature': signature})}"

    def get_added_by_name(self, obj):
        return user_full_name(obj.added_by)


class ScheduledCheckSerializer(serializers.ModelSerializer):
    is_overdue = serializers.BooleanField(read_only=True)
    doctor = DoctorProfileSerializer(read_only=True)

    class Meta:
        model = ScheduledCheck
        fields = [
            "id",
            "check_type",
            "due_date",
            "repeat_every_days",
            "status",
            "is_overdue",
            "completed_at",
            "linked_result",
            "doctor",
        ]


class PrescriptionSerializer(serializers.ModelSerializer):
    doctor = DoctorProfileSerializer(read_only=True)
    added_by_name = serializers.SerializerMethodField()
    taken_count = serializers.IntegerField(read_only=True)
    due_count = serializers.IntegerField(read_only=True)
    percent_taken = serializers.IntegerField(read_only=True)
    remaining_quantity = serializers.IntegerField(read_only=True)
    days_left = serializers.IntegerField(read_only=True)
    running_out = serializers.BooleanField(read_only=True)

    class Meta:
        model = Prescription
        fields = [
            "id",
            "medicine_name",
            "strength",
            "units_per_dose",
            "times_of_day",
            "start_date",
            "end_date",
            "total_quantity",
            "instructions",
            "status",
            "stopped_at",
            "stop_reason",
            "doctor",
            "added_by_name",
            "author_role",
            "created_at",
            "taken_count",
            "due_count",
            "percent_taken",
            "remaining_quantity",
            "days_left",
            "running_out",
        ]

    def get_added_by_name(self, obj):
        return user_full_name(obj.added_by)


class PrescriptionCreateSerializer(serializers.ModelSerializer):
    units_per_dose = serializers.IntegerField(min_value=1)
    total_quantity = serializers.IntegerField(min_value=1)

    class Meta:
        model = Prescription
        fields = [
            "medicine_name",
            "strength",
            "units_per_dose",
            "times_of_day",
            "start_date",
            "end_date",
            "total_quantity",
            "instructions",
        ]

    def validate_times_of_day(self, value):
        message = "أوقات الجرعات غير صحيحة"
        if not isinstance(value, list) or not 1 <= len(value) <= 6:
            raise serializers.ValidationError(message)
        if not all(isinstance(time_of_day, str) and len(time_of_day) == 5 for time_of_day in value):
            raise serializers.ValidationError(message)
        if len(set(value)) != len(value):
            raise serializers.ValidationError(message)
        for time_of_day in value:
            try:
                time.fromisoformat(time_of_day)
            except ValueError:
                raise serializers.ValidationError(message) from None
        return sorted(value)

    def validate(self, attrs):
        start_date = attrs["start_date"]
        end_date = attrs["end_date"]
        if end_date < start_date:
            raise serializers.ValidationError({"end_date": "تاريخ النهاية قبل تاريخ البداية"})
        if (end_date - start_date).days + 1 > 90:
            raise serializers.ValidationError({"end_date": "مدة الوصفة لا تتجاوز 90 يوما"})
        return attrs


class DoseSerializer(serializers.ModelSerializer):
    prescription_id = serializers.IntegerField(read_only=True)
    medicine_name = serializers.CharField(source="prescription.medicine_name", read_only=True)
    strength = serializers.CharField(source="prescription.strength", read_only=True)
    units_per_dose = serializers.IntegerField(source="prescription.units_per_dose", read_only=True)
    status = serializers.CharField(source="shown_status", read_only=True)

    class Meta:
        model = Dose
        fields = [
            "id",
            "prescription_id",
            "medicine_name",
            "strength",
            "units_per_dose",
            "scheduled_at",
            "status",
            "marked_at",
        ]


class DoseMarkSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=["taken", "missed"],
        error_messages={
            "required": "حالة الجرعة غير صحيحة",
            "null": "حالة الجرعة غير صحيحة",
            "invalid_choice": "حالة الجرعة غير صحيحة",
        },
    )


class PrescriptionStopSerializer(serializers.Serializer):
    reason = serializers.CharField(
        error_messages={"required": "سبب الإيقاف مطلوب", "null": "سبب الإيقاف مطلوب", "blank": "سبب الإيقاف مطلوب"},
    )


class CheckResultCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = CheckResult
        fields = ["check_type", "value", "value_secondary", "unit", "measured_at", "notes", "corrects"]

    def validate_measured_at(self, value):
        if value > timezone.now():
            raise serializers.ValidationError("لا يمكن أن يكون وقت القياس في المستقبل")
        return value

    def validate_corrects(self, value):
        if value is not None and value.patient_id != self.context["patient"].pk:
            raise serializers.ValidationError("النتيجة المصححة لا تخص هذا المريض")
        return value

    def validate(self, attrs):
        value_secondary = attrs.get("value_secondary")
        if attrs["check_type"] == "blood_pressure":
            if value_secondary is None:
                raise serializers.ValidationError(
                    {"value_secondary": "قيمة الضغط الانبساطي مطلوبة لقياس ضغط الدم"}
                )
        elif value_secondary is not None:
            raise serializers.ValidationError({"value_secondary": "هذا النوع من الفحوصات لا يقبل قيمة ثانية"})
        return attrs


class ScheduledCheckCreateSerializer(serializers.ModelSerializer):
    repeat_every_days = serializers.IntegerField(min_value=1, max_value=365, required=False, allow_null=True)

    class Meta:
        model = ScheduledCheck
        fields = ["check_type", "due_date", "repeat_every_days"]

    def validate_due_date(self, value):
        if value < timezone.localdate():
            raise serializers.ValidationError("لا يمكن أن يكون موعد الفحص في الماضي")
        return value


class CheckDoneSerializer(serializers.Serializer):
    linked_result = serializers.PrimaryKeyRelatedField(
        queryset=CheckResult.objects.all(), required=False, allow_null=True
    )

    def validate_linked_result(self, value):
        if value is not None and value.patient_id != self.context["patient"].pk:
            raise serializers.ValidationError("النتيجة المرتبطة لا تخص هذا المريض")
        return value


ALLOWED_DOCUMENT_EXTENSIONS = (".jpg", ".jpeg", ".png", ".pdf")
MAX_DOCUMENT_SIZE = 5 * 1024 * 1024


class DocumentCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Document
        fields = ["file", "title", "document_type", "document_date"]

    def validate_file(self, value):
        if not value.name.lower().endswith(ALLOWED_DOCUMENT_EXTENSIONS):
            raise serializers.ValidationError("يسمح فقط بملفات JPG أو PNG أو PDF")
        if value.size > MAX_DOCUMENT_SIZE:
            raise serializers.ValidationError("يجب ألا يتجاوز حجم الملف 5 ميغابايت")
        return value


class DoctorDocumentCreateSerializer(DocumentCreateSerializer):
    class Meta(DocumentCreateSerializer.Meta):
        fields = [*DocumentCreateSerializer.Meta.fields, "linked_result"]

    def validate_linked_result(self, value):
        if value is not None and value.patient_id != self.context["patient"].pk:
            raise serializers.ValidationError("النتيجة المرتبطة لا تخص هذا المريض")
        return value
