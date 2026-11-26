from django.contrib import admin

from .models import AccessLog, AccessRequest

admin.site.register(AccessRequest)
admin.site.register(AccessLog)
