import unicodedata
from functools import wraps

from allauth.headless.socialaccount.views import RedirectToProviderView
from django.conf import settings
from django.contrib.auth import logout
from django.db import DatabaseError, IntegrityError, connection, transaction
from django.db.models import Value
from django.db.models.functions import Lower
from django.shortcuts import get_object_or_404
from django.http import HttpResponseRedirect, JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_GET, require_POST
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from common.api import AuthorSerializer
from accounts.models import User
from moderation.permissions import is_moderator


def user_payload(user):
    data = {'id': str(user.pk), 'displayName': user.display_name,
            'needsDisplayName': not bool(user.display_name)}
    if is_moderator(user):
        data['isModerator'] = True
    return data


@require_GET
def health(request):
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
    except DatabaseError:
        return JsonResponse({'status': 'unavailable'}, status=503)
    return JsonResponse({'status': 'ok'})


@require_GET
def session(request):
    return JsonResponse({
        'user': user_payload(request.user) if request.user.is_authenticated else None,
        'csrfToken': get_token(request),
        'providers': [{'id': p, 'name': name, 'enabled': bool(settings.SOCIALACCOUNT_PROVIDERS[p].get('APP'))}
                      for p, name in [('google', 'Google'), ('github', 'GitHub')]],
    })


@require_POST
@csrf_protect
def sign_out(request):
    logout(request)
    return JsonResponse({'user': None, 'csrfToken': get_token(request)})


@api_view(['POST'])
def delete_account(request):
    # Bind confirmation to the account shown before a possible tab/session switch.
    if request.data != {'confirmAccountId': str(request.user.pk)}:
        return Response({'error': 'Åpne Min konto på nytt og bekreft slettingen.'}, status=400)
    with transaction.atomic():
        user = User.objects.select_for_update().filter(pk=request.user.pk).first()
        logout(request)
        if user is not None:
            user.delete()
    return Response({'user': None, 'csrfToken': get_token(request)})


class ProfileSerializer(serializers.Serializer):
    displayName = serializers.CharField(min_length=2, max_length=40, trim_whitespace=True)

    def to_internal_value(self, data):
        if isinstance(data, dict) and set(data) - {'displayName'}:
            raise serializers.ValidationError({'non_field_errors': ['Bare brukernavn kan velges.']})
        return super().to_internal_value(data)

    def validate_displayName(self, value):
        if any(unicodedata.category(c).startswith('C') for c in value):
            raise serializers.ValidationError('Navnet kan ikke inneholde kontrolltegn.')
        return value


@api_view(['POST'])
def profile(request):
    serializer = ProfileSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    name = serializer.validated_data['displayName']
    try:
        with transaction.atomic():
            user = User.objects.select_for_update().get(pk=request.user.pk)
            if user.display_name:
                if user.display_name != name:
                    return Response({'error': 'Brukernavnet er permanent og kan ikke endres.'}, status=409)
            else:
                user.display_name = name
                user.save(update_fields=['display_name'])
    except IntegrityError as error:
        if getattr(getattr(error.__cause__, 'diag', None), 'constraint_name', None) != 'accounts_username_unique':
            raise
        return Response({'error': 'Brukernavnet er opptatt. Velg et annet.'}, status=409)
    return Response({'user': user_payload(user)})


class LoginRedirectView(RedirectToProviderView):
    def post(self, request, *args, **kwargs):
        if (request.POST.get('process') != 'login'
                or request.POST.get('callback_url') != '/login'
                or request.POST.get('provider') not in ('google', 'github')):
            return JsonResponse({'error': 'Ugyldig innlogging.'}, status=400)
        if not settings.SOCIALACCOUNT_PROVIDERS[request.POST['provider']].get('APP'):
            return JsonResponse({'error': 'Innlogging er ikke konfigurert.'}, status=503)
        return super().post(request, *args, **kwargs)


def configured_callback(provider, callback):
    @wraps(callback)
    def view(request, *args, **kwargs):
        if not settings.SOCIALACCOUNT_PROVIDERS[provider].get('APP'):
            return HttpResponseRedirect('/login?error=provider')
        return callback(request, *args, **kwargs)
    return view


@api_view(['GET'])
@permission_classes([AllowAny])
def public_profile(request):
    users = User.objects.filter(is_active=True).exclude(display_name='')
    if 'id' in request.query_params:
        pk = serializers.UUIDField().run_validation(request.query_params['id'])
        user = get_object_or_404(users, pk=pk)
    else:
        name = serializers.CharField(max_length=40).run_validation(request.query_params.get('name'))
        user = get_object_or_404(users.alias(username_key=Lower('display_name')),
                                 username_key=Lower(Value(name)))
    return Response(AuthorSerializer(user).data)
