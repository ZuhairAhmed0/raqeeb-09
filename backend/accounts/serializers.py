from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import (
    validate_password as run_password_validators,
)
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.authtoken.models import Token

from .models import DoctorProfile, PatientProfile
from .phone import normalize_phone, phone_forms, strip_separators

PHONE_TAKEN_MESSAGE = "رقم الهاتف مسجل مسبقا"
NATIONAL_ID_TAKEN_MESSAGE = "الرقم الوطني مسجل مسبقا"
NATIONAL_ID_IS_PHONE_MESSAGE = "الرقم الوطني لا يمكن أن يكون رقم هاتف"
NO_PROFILE_MESSAGE = "هذا الحساب ليس حساب مريض أو طبيب"
WRONG_LOGIN_MESSAGE = "رقم الهاتف أو الرقم الوطني أو كلمة المرور غير صحيحة"


class DoctorProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = DoctorProfile
        fields = ["id", "full_name", "specialty", "hospital", "verified"]
        read_only_fields = ["id", "verified"]


class PatientProfileSerializer(serializers.ModelSerializer):
    age = serializers.IntegerField(read_only=True)
    allergies = serializers.ListField(child=serializers.CharField(max_length=80), required=False)
    chronic_conditions = serializers.ListField(child=serializers.CharField(max_length=80), required=False)

    class Meta:
        model = PatientProfile
        fields = [
            "id",
            "full_name",
            "national_id",
            "date_of_birth",
            "age",
            "sex",
            "blood_group",
            "weight_kg",
            "height_cm",
            "allergies",
            "chronic_conditions",
            "city",
        ]
        read_only_fields = ["id"]
        extra_kwargs = {"national_id": {"validators": []}}

    def validate_national_id(self, value):
        national_id = strip_separators(value)
        if not national_id.isdigit():
            raise serializers.ValidationError("الرقم الوطني يجب أن يتكون من أرقام فقط")
        if User.objects.filter(username=normalize_phone(national_id)).exists():
            raise serializers.ValidationError(NATIONAL_ID_IS_PHONE_MESSAGE)
        others = PatientProfile.objects.filter(national_id=national_id)
        if self.instance is not None:
            others = others.exclude(pk=self.instance.pk)
        if others.exists():
            raise serializers.ValidationError(NATIONAL_ID_TAKEN_MESSAGE)
        return national_id

    def validate_date_of_birth(self, value):
        if value > timezone.localdate():
            raise serializers.ValidationError("تاريخ الميلاد لا يمكن أن يكون في المستقبل")
        return value


class AccountRegisterSerializer(serializers.Serializer):
    phone = serializers.CharField(write_only=True, max_length=20)
    password = serializers.CharField(
        write_only=True,
        min_length=8,
        error_messages={"min_length": "كلمة المرور يجب أن تتكون من 8 أحرف على الأقل"},
    )

    def validate_phone(self, value):
        phone = normalize_phone(value)
        taken = User.objects.filter(username=phone).exists()
        if taken or PatientProfile.objects.filter(national_id__in=phone_forms(phone)).exists():
            raise serializers.ValidationError(PHONE_TAKEN_MESSAGE)
        return phone

    def validate_password(self, value):
        try:
            run_password_validators(value)
        except DjangoValidationError as error:
            raise serializers.ValidationError(list(error.messages)) from None
        return value

    def create(self, validated_data):
        phone = validated_data.pop("phone")
        password = validated_data.pop("password")
        try:
            with transaction.atomic():
                user = User.objects.create_user(username=phone, password=password)
                profile = self.Meta.model.objects.create(user=user, **validated_data)
                Token.objects.create(user=user)
        except IntegrityError:
            if User.objects.filter(username=phone).exists():
                raise serializers.ValidationError({"phone": [PHONE_TAKEN_MESSAGE]}) from None
            raise serializers.ValidationError({"national_id": [NATIONAL_ID_TAKEN_MESSAGE]}) from None
        return profile


class PatientRegisterSerializer(AccountRegisterSerializer, PatientProfileSerializer):
    class Meta(PatientProfileSerializer.Meta):
        fields = ["phone", "password"] + PatientProfileSerializer.Meta.fields

    def validate(self, attrs):
        if normalize_phone(attrs["national_id"]) == attrs["phone"]:
            raise serializers.ValidationError({"national_id": [NATIONAL_ID_IS_PHONE_MESSAGE]})
        return super().validate(attrs)


class DoctorRegisterSerializer(AccountRegisterSerializer, DoctorProfileSerializer):
    class Meta(DoctorProfileSerializer.Meta):
        fields = ["phone", "password"] + DoctorProfileSerializer.Meta.fields


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField()

    def validate(self, attrs):
        identifier = attrs["identifier"]
        username = normalize_phone(identifier)
        if not User.objects.filter(username=username).exists():
            patient = PatientProfile.objects.filter(national_id=strip_separators(identifier)).select_related("user").first()
            if patient is not None:
                username = patient.user.username
        user = authenticate(username=username, password=attrs["password"])
        if user is None:
            raise serializers.ValidationError(WRONG_LOGIN_MESSAGE)
        if not (hasattr(user, "patient_profile") or hasattr(user, "doctor_profile")):
            raise serializers.ValidationError(NO_PROFILE_MESSAGE)
        attrs["user"] = user
        return attrs
