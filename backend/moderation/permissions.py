from django.conf import settings
from rest_framework.permissions import BasePermission


def is_moderator(user):
    return user.is_authenticated and user.is_active and str(user.pk) == settings.OPENNOTE_ADMIN_ID


class Moderator(BasePermission):
    def has_permission(self, request, view):
        return is_moderator(request.user)
