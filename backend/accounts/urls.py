from django.urls import path

from . import views

urlpatterns = [
    path("auth/register/patient/", views.register_patient),
    path("auth/register/doctor/", views.register_doctor),
    path("auth/login/", views.login),
    path("me/profile/", views.me_profile),
]
