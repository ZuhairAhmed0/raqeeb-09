from django.urls import path

from . import views

urlpatterns = [
    path("doctor/access-requests/", views.doctor_access_request_create),
    path("doctor/patients/", views.doctor_patients),
    path("patient/access/", views.patient_access_list),
    path("patient/access/<int:request_id>/approve/", views.patient_access_approve),
    path("patient/access/<int:request_id>/reject/", views.patient_access_reject),
    path("patient/access/<int:request_id>/revoke/", views.patient_access_revoke),
    path("patient/access-log/", views.patient_access_log),
]
