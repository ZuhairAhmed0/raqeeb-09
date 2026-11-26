from rest_framework import serializers

from accounts.serializers import DoctorProfileSerializer

from .models import AccessLog, AccessRequest


class AccessRequestSerializer(serializers.ModelSerializer):
    doctor = DoctorProfileSerializer(read_only=True)
    status = serializers.CharField(source="current_status", read_only=True)

    class Meta:
        model = AccessRequest
        fields = ["id", "doctor", "requested_days", "status", "created_at", "decided_at", "expires_at", "revoked_at"]


class AccessLogSerializer(serializers.ModelSerializer):
    doctor = DoctorProfileSerializer(read_only=True)

    class Meta:
        model = AccessLog
        fields = ["id", "doctor", "action", "created_at"]


class AccessRequestCreateSerializer(serializers.Serializer):
    identifier = serializers.CharField(max_length=20)
    days = serializers.IntegerField(min_value=1, max_value=90)
