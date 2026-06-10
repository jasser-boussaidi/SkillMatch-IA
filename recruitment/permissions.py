from rest_framework.permissions import BasePermission


class EstRecruteur(BasePermission):
    """Autorise uniquement les recruteurs."""
    message = "Seuls les recruteurs peuvent effectuer cette action."

    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_recruteur


class EstCandidat(BasePermission):
    """Autorise uniquement les candidats."""
    message = "Seuls les candidats peuvent effectuer cette action."

    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.is_candidat


class EstProprietaireOffre(BasePermission):
    """Autorise uniquement le recruteur propriétaire de l'offre."""
    message = "Vous n'êtes pas le propriétaire de cette offre."

    def has_object_permission(self, request, view, obj):
        return obj.recruteur == request.user