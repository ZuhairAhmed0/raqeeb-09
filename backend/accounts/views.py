from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from .serializers import (
    NO_PROFILE_MESSAGE,
    DoctorProfileSerializer,
    DoctorRegisterSerializer,
    LoginSerializer,
    PatientProfileSerializer,
    PatientRegisterSerializer,
)


def user_role(user):
    if hasattr(user, "patient_profile"):
        return "patient"
    if hasattr(user, "doctor_profile"):
        return "doctor"
    return None


def register(request, serializer_class, role):
    serializer = serializer_class(data=request.data)
    serializer.is_valid(raise_exception=True)
    profile = serializer.save()
    body = {"token": profile.user.auth_token.key, "role": role, "profile": serializer.data}
    return Response(body, status=status.HTTP_201_CREATED)


@api_view(["POST"])
@permission_classes([AllowAny])
def register_patient(request):
    return register(request, PatientRegisterSerializer, "patient")


@api_view(["POST"])
@permission_classes([AllowAny])
def register_doctor(request):
    return register(request, DoctorRegisterSerializer, "doctor")


@api_view(["POST"])
@permission_classes([AllowAny])
def login(request):
    serializer = LoginSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.validated_data["user"]
    token = Token.objects.get_or_create(user=user)[0]
    return Response({"token": token.key, "role": user_role(user)})


@api_view(["GET", "PATCH"])
def me_profile(request):
    user = request.user
    role = user_role(user)
    if role == "patient":
        serializer_class, profile = PatientProfileSerializer, user.patient_profile
    elif role == "doctor":
        serializer_class, profile = DoctorProfileSerializer, user.doctor_profile
    else:
        return Response({"detail": NO_PROFILE_MESSAGE}, status=status.HTTP_403_FORBIDDEN)
    if request.method == "PATCH":
        serializer = serializer_class(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
    else:
        serializer = serializer_class(profile)
    return Response({"role": role, "phone": user.username, "profile": serializer.data})
