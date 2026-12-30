"""A dedicated provider round trip never signs up or switches accounts."""
import secrets
from time import time

from allauth.socialaccount.adapter import get_adapter
from allauth.socialaccount.models import SocialAccount
from django.conf import settings
from django.http import HttpResponseForbidden, HttpResponseRedirect
from django.views.decorators.csrf import csrf_protect
from django.views.decorators.http import require_POST

WINDOW = 300
PENDING = 'delete_pending'
VERIFIED = 'delete_verified'
FAILED = '/account?delete=failed'


def verified(request):
    proof = request.session.get(VERIFIED)
    return bool(proof and proof['user'] == str(request.user.pk)
                and 0 <= time() - proof['at'] < WINDOW)


@require_POST
@csrf_protect
def verify(request):
    user_id = str(request.user.pk)
    if not request.user.is_authenticated or request.POST.get('confirmAccountId') != user_id:
        return HttpResponseForbidden()
    request.session.pop(PENDING, None)
    request.session.pop(VERIFIED, None)
    if request.POST.get('cancel'):
        return HttpResponseRedirect('/account')
    account = SocialAccount.objects.filter(user=request.user).first()
    if not account or not settings.SOCIALACCOUNT_PROVIDERS.get(account.provider, {}).get('APP'):
        return HttpResponseRedirect(FAILED)
    provider = get_adapter(request).get_provider(request, account.provider)
    challenge = secrets.token_urlsafe()
    request.session[PENDING] = {'id': challenge, 'user': user_id, 'account': account.pk, 'at': time()}
    return provider.redirect(request, process='delete', data=challenge,
                             auth_params={**provider.get_auth_params(), 'prompt': 'select_account'})


def finish(request, login):
    pending = request.session.get(PENDING)
    if not pending or pending['id'] != login.state.get('data'):
        return HttpResponseRedirect(FAILED)
    del request.session[PENDING]
    if (not request.user.is_authenticated or str(request.user.pk) != pending['user']
            or not 0 <= time() - pending['at'] < WINDOW
            or login.account.pk != pending['account'] or login.account.user_id != request.user.pk):
        return HttpResponseRedirect(FAILED)
    request.session.cycle_key()
    request.session[VERIFIED] = {'user': pending['user'], 'at': time()}
    return HttpResponseRedirect('/account?delete=confirm')
