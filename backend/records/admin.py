from django.contrib import admin

from .models import CheckResult, Document, Dose, Prescription, ScheduledCheck

admin.site.register(CheckResult)
admin.site.register(Document)
admin.site.register(Prescription)
admin.site.register(Dose)
admin.site.register(ScheduledCheck)
