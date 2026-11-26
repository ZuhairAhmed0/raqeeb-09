from django.contrib.auth.models import User
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class PatientProfile(models.Model):
    SEX_CHOICES = [("male", "ذكر"), ("female", "أنثى")]
    BLOOD_GROUP_CHOICES = [
        ("A+", "A+"),
        ("A-", "A-"),
        ("B+", "B+"),
        ("B-", "B-"),
        ("AB+", "AB+"),
        ("AB-", "AB-"),
        ("O+", "O+"),
        ("O-", "O-"),
        ("unknown", "غير معروف"),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="patient_profile")
    full_name = models.CharField(max_length=120)
    national_id = models.CharField(max_length=20, unique=True)
    date_of_birth = models.DateField()
    sex = models.CharField(max_length=10, choices=SEX_CHOICES)
    blood_group = models.CharField(max_length=10, choices=BLOOD_GROUP_CHOICES)
    weight_kg = models.DecimalField(
        max_digits=5,
        decimal_places=1,
        validators=[MinValueValidator(1), MaxValueValidator(400)],
    )
    height_cm = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(30), MaxValueValidator(250)],
    )
    allergies = models.JSONField(default=list, blank=True)
    chronic_conditions = models.JSONField(default=list, blank=True)
    city = models.CharField(max_length=80, blank=True)

    def __str__(self):
        return self.full_name

    @property
    def age(self):
        today = timezone.localdate()
        birthday_not_reached = (today.month, today.day) < (self.date_of_birth.month, self.date_of_birth.day)
        return today.year - self.date_of_birth.year - birthday_not_reached


class DoctorProfile(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="doctor_profile")
    full_name = models.CharField(max_length=120)
    specialty = models.CharField(max_length=80)
    hospital = models.CharField(max_length=120)
    verified = models.BooleanField(default=False)

    def __str__(self):
        return self.full_name
