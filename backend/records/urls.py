from django.urls import path

from . import views

urlpatterns = [
    path("patient/records/", views.patient_records),
    path("patient/today/", views.patient_today),
    path("patient/prescriptions/", views.patient_prescriptions),
    path("patient/doses/<int:dose_id>/mark/", views.patient_dose_mark),
    path("doctor/patients/<int:patient_id>/summary/", views.doctor_patient_summary),
    path("doctor/patients/<int:patient_id>/prescriptions/", views.doctor_prescription_create),
    path("patient/checks/", views.patient_checks),
    path("patient/checks/<int:check_id>/done/", views.patient_check_done),
    path("doctor/patients/<int:patient_id>/results/", views.doctor_result_create),
    path("doctor/patients/<int:patient_id>/checks/", views.doctor_check_create),
    path("patient/documents/", views.patient_document_create),
    path("doctor/patients/<int:patient_id>/documents/", views.doctor_document_create),
    path("documents/<int:document_id>/file/", views.document_file, name="document-file"),
    path("doctor/prescriptions/<int:prescription_id>/stop/", views.doctor_prescription_stop),
]
