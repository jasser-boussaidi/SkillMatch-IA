"""
middleware.py
Enregistre les actions métier des utilisateurs authentifiés dans le modèle Log.
Auth (login, inscription, logout, reset password) : volontairement exclus.
"""
import logging
from django.utils.deprecation import MiddlewareMixin

logger = logging.getLogger(__name__)


_AUTH_PATH_PREFIXES = (
    '/api/login',
    '/api/logout',
    '/api/register',
    '/api/password-reset',
)


def _is_auth_path(path):
    normalized = path.rstrip('/')
    return any(
        normalized == prefix.rstrip('/') or normalized.startswith(f"{prefix.rstrip('/')}/")
        for prefix in _AUTH_PATH_PREFIXES
    )


_ACTION_MAP = [
    ('POST',  '/api/upload/',            'candidature_depot'),
    ('POST',  '/api/offres/',            'offre_creation'),
    ('PUT',   '/api/offres/',            'offre_modification'),
    ('PATCH', '/api/offres/',            'offre_modification'),
    ('POST',  '/api/candidatures/',      'candidature_create'),
    ('PATCH', '/api/candidatures/',      'candidature_update'),
    ('PATCH', '/api/notifications/',     'notification_read'),
    ('GET',   '/api/offres/export/',     'export'),
]


def _resolve_action(method, path):
    normalized_path = path.rstrip('/')

    if method == 'PATCH':
        if normalized_path.endswith('/status') and '/offres/' in path:
            return 'offre_statut_change'
        if normalized_path.endswith('/status') and '/candidatures/' in path:
            return 'statut_change'

    for m, prefix, action in _ACTION_MAP:
        if method == m and path.startswith(prefix):
            return action
    return 'api_request'


def _get_client_ip(request):
    x_forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded:
        return x_forwarded.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


class RequestLoggingMiddleware(MiddlewareMixin):
  

    EXCLUDED_PATHS = ('/static/', '/media/', '/admin/', '/favicon')

    def process_response(self, request, response):
        path = request.path

        
        if not path.startswith('/api/'):
            return response
        if any(path.startswith(p) for p in self.EXCLUDED_PATHS):
            return response
        if _is_auth_path(path):
            return response

        user = getattr(request, 'user', None)
        if user is None or not user.is_authenticated:
            return response

        
        from recruitment.models import Log

        action = _resolve_action(request.method, path)

        
        if request.method == 'GET' and action == 'api_request':
            return response

        try:
            Log.objects.create(
                user=user,
                action=action,
                ip=_get_client_ip(request),
                details={
                    'method':      request.method,
                    'path':        path,
                    'status_code': response.status_code,
                    'query':       dict(request.GET),
                }
            )
        except Exception as e:
            logger.error(f"RequestLoggingMiddleware error: {e}")

        return response
