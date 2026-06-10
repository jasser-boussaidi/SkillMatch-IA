from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.permissions import IsAuthenticated, AllowAny, BasePermission
from rest_framework.pagination import PageNumberPagination
from rest_framework_simplejwt.tokens import RefreshToken
from django.core.exceptions import PermissionDenied, ValidationError
from django.shortcuts import get_object_or_404
from django.http import HttpResponse
from django.db.models import Q, Avg, Count, Value, FloatField
from django.db.models.functions import Coalesce
from django.db.models.functions import TruncDay, Concat
from django.db import transaction
from django.utils import timezone
from datetime import timedelta
from django.contrib.auth.tokens import PasswordResetTokenGenerator
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from django.core.mail import send_mail
from django.contrib.auth import get_user_model
from rest_framework import generics, status, permissions, viewsets
from rest_framework.decorators import action
from types import SimpleNamespace
from io import StringIO, BytesIO
import csv
import logging
import os
from django.conf import settings

logger = logging.getLogger(__name__)
from django.template.loader import render_to_string
from xhtml2pdf import pisa
import openpyxl
from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
from openpyxl.utils import get_column_letter

from .models import User, OffreEmploi, Candidature, AnalyseCV,Notification,Log
from .serializers import (
    RegisterSerializer,
    LoginSerializer,
    UserSerializer,
    AdminCreateUserSerializer,
    UpdateUserSerializer,
    UserProfileUpdateSerializer,
    OffreEmploiSerializer,
    OffreStatutSerializer,
    CandidatureSerializer,
    UploadCVSerializer,
    OffrePublieeSelectSerializer,
    CandidatureTableauSerializer,
    NotificationSerializer,
    LogSerializer,
)
from .permissions import EstRecruteur, EstCandidat, EstProprietaireOffre
from .services.analyse_cv import analyser_cv
from .services.credibility import obtenir_credibilite
from .services.scoring_cv import calculer_score


# ======================================================
#  PERMISSION CUSTOM — Admin seulement
# ======================================================

class IsAdmin(BasePermission):
    def has_permission(self, request, view):
        return (
            request.user and
            request.user.is_authenticated and
            request.user.role == 'admin'
        )


# ======================================================
#  SPRINT 1 — AUTHENTIFICATION
# ======================================================

class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            return Response({
                "message": "Compte créé avec succès",
                "user": UserSerializer(user).data
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data['user']
            refresh = RefreshToken.for_user(user)
            return Response({
                "message": "Connexion réussie",
                "user": UserSerializer(user).data,
                "access":  str(refresh.access_token),
                "refresh": str(refresh),
            }, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            refresh_token = request.data["refresh"]
            token = RefreshToken(refresh_token)
            token.blacklist()
            return Response({"message": "Déconnexion réussie"}, status=status.HTTP_200_OK)
        except Exception:
            return Response({"error": "Token invalide"}, status=status.HTTP_400_BAD_REQUEST)


# --- Vues pour la réinitialisation de mot de passe ---

class PasswordResetRequestView(generics.GenericAPIView):
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email')
        User = get_user_model()
        user = User.objects.filter(email=email).first()

        if user:
            token_generator = PasswordResetTokenGenerator()
            token = token_generator.make_token(user)
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            
            # Utilise FRONTEND_URL défini dans settings
            reset_url = f"{settings.FRONTEND_URL}/reset-password-confirm/{uid}/{token}"
            
            # Version HTML du message pour un aspect Premium
            html_message = f"""
            <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 16px;">
                <div style="text-align: center; margin-bottom: 30px;">
                    <h2 style="color: #137fec; margin: 0;">SkillMatch</h2>
                    <p style="color: #64748b; font-size: 14px;">Plateforme de Recrutement IA</p>
                </div>
                
                <h3 style="color: #0f172a;">Réinitialisation de votre mot de passe</h3>
                <p style="color: #475569; line-height: 1.6;">Bonjour <strong>{user.first_name}</strong>,</p>
                <p style="color: #475569; line-height: 1.6;">
                    Nous avons reçu une demande de réinitialisation de mot de passe pour votre compte SkillMatch. 
                    Cliquez sur le bouton ci-dessous pour choisir un nouveau mot de passe sécurisé :
                </p>
                
                <div style="text-align: center; margin: 35px 0;">
                    <a href="{reset_url}" style="background-color: #137fec; color: white; padding: 14px 28px; text-decoration: none; border-radius: 10px; font-weight: bold; display: inline-block; box-shadow: 0 4px 12px rgba(19, 127, 236, 0.25);">
                        Réinitialiser mon mot de passe
                    </a>
                </div>
                
                <p style="color: #94a3b8; font-size: 13px; line-height: 1.6; border-top: 1px solid #f1f5f9; padding-top: 20px;">
                    <strong>Note de sécurité :</strong> Si vous n'avez pas demandé ce changement, vous pouvez ignorer cet email en toute sécurité. 
                    Votre mot de passe actuel restera inchangé et votre compte reste protégé.
                </p>
                
                <p style="color: #94a3b8; font-size: 12px; text-align: center; margin-top: 30px;">
                    &copy; 2026 SkillMatch - Tous droits réservés.
                </p>
            </div>
            """
            
            # --- SOLUTION DE SECOURS : ENVOI DIRECT VIA SMTPLIB ---
            import smtplib
            from email.mime.text import MIMEText
            from email.mime.multipart import MIMEMultipart

            try:
                # Création du message
                msg = MIMEMultipart('alternative')
                msg['Subject'] = 'Réinitialisation de votre mot de passe - SkillMatch'
                msg['From'] = settings.DEFAULT_FROM_EMAIL
                msg['To'] = email
                
                # Attachement du contenu HTML
                msg.attach(MIMEText(html_message, 'html'))

                # Connexion directe au serveur Gmail
                # On utilise une connexion non sécurisée au début puis on force le TLS sans vérifier le certificat
                import ssl
                server = smtplib.SMTP(settings.EMAIL_HOST, settings.EMAIL_PORT)
                server.set_debuglevel(1) # Pour voir les logs dans le terminal
                server.starttls(context=ssl._create_unverified_context()) 
                server.login(settings.EMAIL_HOST_USER, settings.EMAIL_HOST_PASSWORD)
                server.sendmail(settings.EMAIL_HOST_USER, email, msg.as_string())
                server.quit()
                
            except Exception as e:
                print(f"Erreur d'envoi direct : {e}")
                # Si même l'envoi direct échoue, on peut logger l'erreur
                return Response({"error": "Erreur lors de l'envoi de l'email. Vérifiez votre connexion."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
            # -------------------------------------------------------
            
        return Response({"message": "Si l'adresse email existe, un lien de réinitialisation a été envoyé."}, status=status.HTTP_200_OK)


class PasswordResetConfirmView(generics.GenericAPIView):
    permission_classes = [AllowAny]

    def post(self, request, uidb64, token):
        try:
            uid = force_str(urlsafe_base64_decode(uidb64))
            User = get_user_model()
            user = User.objects.get(pk=uid)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            user = None

        token_generator = PasswordResetTokenGenerator()
        if user is not None and token_generator.check_token(user, token):
            new_password = request.data.get('password')
            if new_password:
                user.set_password(new_password)
                user.save()
                return Response({"message": "Votre mot de passe a été réinitialisé avec succès."}, status=status.HTTP_200_OK)
            return Response({"error": "Veuillez fournir un mot de passe."}, status=status.HTTP_400_BAD_REQUEST)
        
        return Response({"error": "Le lien de réinitialisation est invalide ou a expiré."}, status=status.HTTP_400_BAD_REQUEST)




class UserProfileView(APIView):
    """
    GET /api/me/ → renvoie le profil réel de l'utilisateur authentifié.
    Source de vérité côté serveur pour corriger un rôle potentiellement falsifié côté client.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data, status=status.HTTP_200_OK)

    def patch(self, request):
        serializer = UserProfileUpdateSerializer(request.user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response(UserSerializer(request.user).data, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class TableauPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = 'page_size'
    max_page_size = 500


# ======================================================
#  SPRINT 1 — CRUD UTILISATEURS (Admin seulement)
# ======================================================

class UserListView(APIView):
    permission_classes = [IsAdmin]
    pagination_class = TableauPagination

    def _users_stats(self):
        stats_base = User.objects.exclude(role=User.Role.ADMIN)
        return {
            'total': stats_base.count(),
            'recruteurs': stats_base.filter(role=User.Role.RECRUTEUR).count(),
            'candidats': stats_base.filter(role=User.Role.CANDIDAT).count(),
            'actifs': stats_base.filter(is_active=True).count(),
        }

    def get(self, request):
        queryset = User.objects.exclude(role=User.Role.ADMIN).order_by('-created_at', '-id')

        query = (request.query_params.get('q') or '').strip()
        if query:
            queryset = queryset.filter(
                Q(first_name__icontains=query)
                | Q(last_name__icontains=query)
                | Q(email__icontains=query)
                | Q(entreprise__icontains=query)
            )

        role = (request.query_params.get('role') or '').strip()
        if role and role != 'all':
            queryset = queryset.filter(role=role)

        paginator = self.pagination_class()
        page = paginator.paginate_queryset(queryset, request)
        serializer = UserSerializer(page, many=True)
        response = paginator.get_paginated_response(serializer.data)
        response.data['stats'] = self._users_stats()
        return response

    def post(self, request):
        serializer = AdminCreateUserSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.save()
            return Response({
                "message": "Utilisateur ajouté avec succès",
                "user": UserSerializer(user).data
            }, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserDetailView(APIView):
    permission_classes = [IsAdmin]

    def get_user(self, pk):
        try:
            return User.objects.get(pk=pk)
        except User.DoesNotExist:
            return None

    def get(self, request, pk):
        user = self.get_user(pk)
        if not user:
            return Response({"error": "Utilisateur introuvable"}, status=status.HTTP_404_NOT_FOUND)
        return Response(UserSerializer(user).data)

    def put(self, request, pk):
        user = self.get_user(pk)
        if not user:
            return Response({"error": "Utilisateur introuvable"}, status=status.HTTP_404_NOT_FOUND)
        serializer = UpdateUserSerializer(user, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response({
                "message": "Utilisateur modifié avec succès",
                "user": serializer.data
            })
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    def delete(self, request, pk):
        user = self.get_user(pk)
        if not user:
            return Response({"error": "Utilisateur introuvable"}, status=status.HTTP_404_NOT_FOUND)
        user.delete()
        return Response({"message": "Utilisateur supprimé avec succès"}, status=status.HTTP_200_OK)


# ======================================================
#  SPRINT 2 — OFFRES D'EMPLOI
# ======================================================

class OffreListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/offres/  → recruteur voit SES offres
    POST /api/offres/  → recruteur crée une offre (brouillon)
    """
    serializer_class   = OffreEmploiSerializer
    permission_classes = [EstRecruteur]

    def get_queryset(self):
        _expire_offres_en_retard()
        return OffreEmploi.objects.filter(recruteur=self.request.user)

    def perform_create(self, serializer):
        serializer.save(recruteur=self.request.user)


class OffreDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/offres/{id}/  → détail d'une offre
    PUT    /api/offres/{id}/  → modifier une offre
    DELETE /api/offres/{id}/  → supprimer une offre
    """
    serializer_class   = OffreEmploiSerializer
    permission_classes = [EstRecruteur, EstProprietaireOffre]

    def get_queryset(self):
        _expire_offres_en_retard()
        return OffreEmploi.objects.filter(recruteur=self.request.user)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        try:
            instance.delete()
            return Response(
                {"message": "Offre supprimée avec succès"},
                status=status.HTTP_200_OK
            )
        except ValidationError as e:
            return Response(
                {"detail": str(e.message)},
                status=status.HTTP_400_BAD_REQUEST
            )


class OffreStatutView(generics.UpdateAPIView):
    """
    PATCH /api/offres/{id}/status/  → publier ou archiver une offre
    """
    serializer_class   = OffreStatutSerializer
    permission_classes = [EstRecruteur, EstProprietaireOffre]
    http_method_names  = ['patch']

    def get_queryset(self):
        _expire_offres_en_retard()
        return OffreEmploi.objects.filter(recruteur=self.request.user)


class OffrePubliqueListView(generics.ListAPIView):
    """
    GET /api/offres/public/  → liste offres publiées (sans login)
    """
    serializer_class   = OffreEmploiSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        _expire_offres_en_retard()
        today = timezone.localdate()
        return OffreEmploi.objects.filter(
            statut=OffreEmploi.Statut.PUBLIEE,
        ).filter(
            Q(date_expiration__isnull=True) | Q(date_expiration__gte=today)
        )


def _expire_offres_en_retard():
    today = timezone.localdate()
    OffreEmploi.objects.filter(
        statut=OffreEmploi.Statut.PUBLIEE,
        date_expiration__isnull=False,
        date_expiration__lt=today,
    ).update(statut=OffreEmploi.Statut.EXPIREE)


# ======================================================
#  SPRINT 2 — UPLOAD CV + CANDIDATURES
# ======================================================

class UploadCVView(APIView):
    """
    POST /api/upload/  → candidat uploade son CV et postule à une offre
    """
    permission_classes = [EstCandidat]
    parser_classes     = [MultiPartParser, FormParser]
    # 2 envois total par offre: 1 soumission initiale + 1 mise à jour.
    MAX_CV_UPDATES = 1

    def post(self, request):
        _expire_offres_en_retard()
        serializer = UploadCVSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        fichier  = serializer.validated_data['cv']
        offre_id = serializer.validated_data['offre_id']
        offre    = get_object_or_404(OffreEmploi, id=offre_id)

        with transaction.atomic():
            candidature, created = Candidature.objects.select_for_update().get_or_create(
                candidat=request.user,
                offre=offre,
                defaults={'cv': fichier},
            )

            if created:
                return Response(
                    CandidatureSerializer(candidature).data,
                    status=status.HTTP_201_CREATED,
                )

            if candidature.cv_update_count >= self.MAX_CV_UPDATES:
                return Response(
                    {"detail": "Vous avez atteint la limite de 2 envois de CV pour cette offre (soumission initiale + 1 mise à jour)."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            candidature.cv = fichier
            candidature.cv_update_count += 1
            candidature.cv_version += 1
            candidature.statut = Candidature.Statut.EN_ATTENTE
            candidature.save(update_fields=['cv', 'cv_update_count', 'cv_version', 'statut', 'updated_at'])

            return Response(
                CandidatureSerializer(candidature).data,
                status=status.HTTP_200_OK,
            )


class CandidatureListView(generics.ListAPIView):
    """
    GET /api/candidatures/  → recruteur consulte les candidatures reçues
    """
    serializer_class = CandidatureSerializer
    permission_classes = [EstRecruteur]
    pagination_class = TableauPagination

    def get_queryset(self):
        queryset = Candidature.objects.filter(
            offre__recruteur=self.request.user
        ).select_related('candidat', 'offre', 'analyse')

        search = self.request.query_params.get('search', '').strip()

        if search:
            queryset = queryset.annotate(
                candidat_nom_complet=Concat(
                    'candidat__first_name',
                    Value(' '),
                    'candidat__last_name',
                )
            ).filter(
                Q(candidat__first_name__icontains=search) |
                Q(candidat__last_name__icontains=search) |
                Q(candidat_nom_complet__icontains=search) |
                Q(candidat__email__icontains=search) |
                Q(offre__titre__icontains=search)
            )

        return queryset.order_by('-created_at')


class MesCandidaturesView(generics.ListAPIView):
    """
    GET /api/candidatures/me/  → candidat consulte ses candidatures
    """
    serializer_class   = CandidatureSerializer
    permission_classes = [EstCandidat]

    def get_queryset(self):
        return Candidature.objects.filter(candidat=self.request.user)


class RecruteurOffresPublieesView(generics.ListAPIView):
    """
    GET /api/offres/recruteur/publiees/ → offres publiées du recruteur connecté
    """
    serializer_class = OffrePublieeSelectSerializer
    permission_classes = [EstRecruteur]

    def get_queryset(self):
        return OffreEmploi.objects.filter(
            recruteur=self.request.user,
            statut=OffreEmploi.Statut.PUBLIEE,
        ).order_by('-created_at')


def _tableau_filtered_queryset(offre, request):
    queryset = Candidature.objects.filter(offre=offre).select_related('candidat', 'analyse')

    query = (request.query_params.get('q') or '').strip()
    if query:
        queryset = queryset.filter(
            Q(candidat__first_name__icontains=query)
            | Q(candidat__last_name__icontains=query)
            | Q(analyse__competences__icontains=query)
            | Q(analyse__competences_matchees__icontains=query)
        )

    # Filtre métier explicite par compétence.
    # Supporte competence=python et competence=python,django
    competence_param = (request.query_params.get('competence') or '').strip()
    if competence_param:
        raw_values = [c.strip() for c in competence_param.split(',') if c.strip()]
        for competence in raw_values:
            queryset = queryset.filter(
                Q(analyse__competences__icontains=competence)
                | Q(analyse__competences_matchees__icontains=competence)
            )

    statut = (request.query_params.get('statut') or '').strip()
    if statut:
        queryset = queryset.filter(statut=statut)

    analyse_statut = (request.query_params.get('analyse_statut') or '').strip()
    if analyse_statut:
        queryset = queryset.filter(analyse__statut=analyse_statut)

    min_score = request.query_params.get('min_score')
    max_score = request.query_params.get('max_score')
    if min_score not in (None, ''):
        try:
            queryset = queryset.filter(analyse__score_global__gte=float(min_score))
        except ValueError:
            pass
    if max_score not in (None, ''):
        try:
            queryset = queryset.filter(analyse__score_global__lte=float(max_score))
        except ValueError:
            pass

    sort_by = request.query_params.get('sort_by', 'score')
    order = request.query_params.get('order', 'desc').lower()
    desc = order == 'desc'

    queryset = queryset.annotate(
        sort_score=Coalesce('analyse__score_global', Value(0.0), output_field=FloatField()),
        sort_experience=Coalesce('analyse__annees_experience', Value(0.0), output_field=FloatField()),
    )

    if sort_by == 'nom':
        queryset = queryset.order_by(
            '-candidat__last_name' if desc else 'candidat__last_name',
            '-candidat__first_name' if desc else 'candidat__first_name',
            '-id',
        )
    elif sort_by == 'date':
        queryset = queryset.order_by('-created_at' if desc else 'created_at', '-id')
    elif sort_by == 'experience':
        queryset = queryset.order_by(
            '-sort_experience' if desc else 'sort_experience',
            '-sort_score' if desc else 'sort_score',
            '-id',
        )
    else:  # score par défaut
        queryset = queryset.order_by(
            '-sort_score' if desc else 'sort_score',
            '-created_at' if desc else 'created_at',
            '-id',
        )

    return queryset


class OffreCandidaturesTableauView(APIView):
    """
    GET /api/offres/{id}/candidatures/tableau/
    Pagination serveur + tri + filtres
    """
    permission_classes = [EstRecruteur]
    pagination_class = TableauPagination

    def get(self, request, pk):
        offre = get_object_or_404(OffreEmploi, pk=pk)
        if offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        queryset = _tableau_filtered_queryset(offre, request)

        paginator = self.pagination_class()
        page = paginator.paginate_queryset(queryset, request)
        serializer = CandidatureTableauSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class OffreCandidaturesFilterView(APIView):
    """
    GET /api/offres/{id}/candidatures/filter/
    Endpoint dédié aux filtres/tri (même logique que tableau)
    """
    permission_classes = [EstRecruteur]
    pagination_class = TableauPagination

    def get(self, request, pk):
        offre = get_object_or_404(OffreEmploi, pk=pk)
        if offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        queryset = _tableau_filtered_queryset(offre, request)
        paginator = self.pagination_class()
        page = paginator.paginate_queryset(queryset, request)
        serializer = CandidatureTableauSerializer(page, many=True)
        return paginator.get_paginated_response(serializer.data)


class OffreCompetencesDisponiblesView(APIView):
    """
    GET /api/offres/{id}/candidatures/competences/
    Retourne les compétences détectées sur les candidatures d'une offre.
    """
    permission_classes = [EstRecruteur]

    def get(self, request, pk):
        offre = get_object_or_404(OffreEmploi, pk=pk)
        if offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        competences = set()
        candidatures = Candidature.objects.filter(offre=offre).select_related('analyse')
        for candidature in candidatures:
            analyse = getattr(candidature, 'analyse', None)
            if not analyse:
                continue
            for item in (analyse.competences or []):
                competence = str(item).strip()
                if competence:
                    competences.add(competence)
            for item in (analyse.competences_matchees or []):
                competence = str(item).strip()
                if competence:
                    competences.add(competence)

        ordered = sorted(competences, key=lambda value: value.lower())
        return Response({
            'offre_id': offre.id,
            'offre_titre': offre.titre,
            'competences': ordered,
            'count': len(ordered),
        }, status=status.HTTP_200_OK)


def _simple_pdf_from_lines(lines):
    escaped = []
    for raw in lines:
        safe = str(raw).replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
        escaped.append(safe[:160])

    y = 800
    content_lines = ['BT', '/F1 10 Tf', '50 820 Td']
    for idx, line in enumerate(escaped):
        if idx == 0:
            content_lines.append(f'({line}) Tj')
        else:
            y -= 14
            content_lines.append(f'1 0 0 1 50 {y} Tm ({line}) Tj')
        if y < 60:
            break
    content_lines.append('ET')
    content_stream = '\n'.join(content_lines).encode('latin-1', errors='ignore')

    objects = []
    objects.append(b'1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n')
    objects.append(b'2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n')
    objects.append(b'3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n')
    objects.append(b'4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n')
    objects.append(
        f'5 0 obj << /Length {len(content_stream)} >> stream\n'.encode('latin-1')
        + content_stream
        + b'\nendstream endobj\n'
    )

    result = bytearray(b'%PDF-1.4\n')
    xref = [0]
    for obj in objects:
        xref.append(len(result))
        result.extend(obj)

    xref_start = len(result)
    result.extend(f'xref\n0 {len(xref)}\n'.encode('latin-1'))
    result.extend(b'0000000000 65535 f \n')
    for offset in xref[1:]:
        result.extend(f'{offset:010d} 00000 n \n'.encode('latin-1'))

    result.extend(
        f'trailer << /Size {len(xref)} /Root 1 0 R >>\nstartxref\n{xref_start}\n%%EOF'.encode('latin-1')
    )
    return bytes(result)


class OffreCandidaturesExportView(APIView):
    """
    GET /api/offres/{id}/candidatures/export/?export_format=csv|excel|pdf
    """
    permission_classes = [EstRecruteur]

    def get(self, request, pk):
        offre = OffreEmploi.objects.filter(pk=pk).first()
        if not offre:
            return Response({"detail": "Offre introuvable."}, status=status.HTTP_404_NOT_FOUND)
        if offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        export_format = (request.query_params.get('export_format') or 'csv').lower()
        queryset = _tableau_filtered_queryset(offre, request)
        serializer = CandidatureTableauSerializer(queryset, many=True)
        rows = serializer.data

        # 1. EXPORT EXCEL (XLSX) - FORMAT PREMIUM
        if export_format in ('excel', 'xlsx'):
            wb = openpyxl.Workbook()
            ws = wb.active
            ws.title = f"Offre_{offre.id}"

            # Styles
            header_fill = PatternFill(start_color="137FEC", end_color="137FEC", fill_type="solid")
            header_font = Font(color="FFFFFF", bold=True)
            center_align = Alignment(horizontal="center", vertical="center")
            border = Border(left=Side(style='thin'), right=Side(style='thin'), 
                            top=Side(style='thin'), bottom=Side(style='thin'))

            columns = [
                ('A', 'ID', 10),
                ('B', 'Candidat', 25),
                ('C', 'Code', 15),
                ('D', 'Score IA', 15),
                ('E', 'Expérience', 20),
                ('F', 'Compétences', 40),
                ('G', 'Analyse Statut', 15),
                ('H', 'Décision', 15),
                ('I', 'Date de réception', 20),
            ]

            # Écriture En-têtes
            for col_letter, name, width in columns:
                cell = ws[f"{col_letter}1"]
                cell.value = name
                cell.fill = header_fill
                cell.font = header_font
                cell.alignment = center_align
                ws.column_dimensions[col_letter].width = width

            # Écriture Données
            for r_idx, row in enumerate(rows, start=2):
                data_row = [
                    row.get('id'),
                    row.get('candidat_nom', ''),
                    row.get('candidat_code', ''),
                    row.get('score_ia', 0),
                    row.get('experience', ''),
                    ', '.join(row.get('competences_detectees', [])),
                    row.get('analyse_statut', '').upper(),
                    row.get('statut', 'EN ATTENTE'),
                    row.get('created_at', ''),
                ]
                for c_idx, value in enumerate(data_row, start=1):
                    cell = ws.cell(row=r_idx, column=c_idx, value=value)
                    cell.border = border
                    if c_idx % 2 == 1:
                         cell.fill = PatternFill(start_color="F8FAFC", end_color="F8FAFC", fill_type="solid")
                    if c_idx == 4: # Score IA
                         cell.font = Font(bold=True, color="137FEC")
                    
            # Auto-filtre
            ws.auto_filter.ref = ws.dimensions

            output = BytesIO()
            wb.save(output)
            output.seek(0)
            
            response = HttpResponse(output.read(), content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
            response['Content-Disposition'] = f'attachment; filename="offre_{offre.id}_comparatif.xlsx"'
            return response

        # 2. EXPORT PDF PREMIUM (VIA HTML TEMPLATE)
        if export_format == 'pdf':
            # Chemin absolu du logo pour xhtml2pdf
            logo_path = os.path.join(settings.BASE_DIR, 'frontend', 'src', 'assets', 'icons', 'Logo1.png')
            
            context = {
                'offre': offre,
                'data': rows,
                'generation_date': timezone.now().strftime('%d/%m/%Y %H:%M'),
                'logo_path': logo_path if os.path.exists(logo_path) else None,
            }
            
            html_string = render_to_string('export/tableaucomprartif.html', context)
            output = BytesIO()
            
            # Conversion HTML en PDF
            pisa_status = pisa.CreatePDF(html_string, dest=output)
            
            if pisa_status.err:
                return Response({"detail": "Erreur lors de la génération du PDF."}, status=500)
            
            output.seek(0)
            response = HttpResponse(output.read(), content_type='application/pdf')
            response['Content-Disposition'] = f'attachment; filename="offre_{offre.id}_comparatif.pdf"'
            return response

        # 3. EXPORT CSV (FALLBACK / COMPATIBILITÉ)
        if export_format == 'csv':
            output = StringIO()
            writer = csv.writer(output)
            writer.writerow(['ID', 'Candidat', 'Code', 'Score IA', 'Experience', 'Compétences', 'Statut Analyse', 'Décision', 'Date'])
            for row in rows:
                writer.writerow([
                    row.get('id'),
                    row.get('candidat_nom', ''),
                    row.get('candidat_code', ''),
                    row.get('score_ia', 0),
                    row.get('experience', ''),
                    ', '.join(row.get('competences_detectees', [])),
                    row.get('analyse_statut', ''),
                    row.get('statut', ''),
                    row.get('created_at', ''),
                ])
            response = HttpResponse(output.getvalue(), content_type='text/csv')
            response['Content-Disposition'] = f'attachment; filename="offre_{offre.id}_comparatif.csv"'
            return response

        return Response(
            {"detail": "Format non supporté. Utilisez export_format=csv|excel|pdf."},
            status=status.HTTP_400_BAD_REQUEST,
        )


# ======================================================
#  SPRINT 3 — ANALYSE / SCORING IA
# ======================================================

class CandidatureAnalyseView(APIView):
    """
    GET /api/candidatures/{id}/analyse/  → analyse IA d'une candidature (recruteur propriétaire)
    """
    permission_classes = [EstRecruteur]

    def get(self, request, pk):
        candidature = get_object_or_404(Candidature, pk=pk)
        if candidature.offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        old_statut = candidature.statut
        if candidature.statut == Candidature.Statut.EN_ATTENTE:
            candidature.statut = Candidature.Statut.EN_ANALYSE
            candidature.save(update_fields=["statut", "updated_at"])

        try:
            analyse = analyser_cv(candidature)
        except Exception as e:
            if candidature.statut != old_statut:
                candidature.statut = old_statut
                candidature.save(update_fields=["statut", "updated_at"])
            return Response(
                {"detail": f"Impossible de lire/analyser le CV: {e}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            "candidature_id": candidature.id,
            "statut": "terminee",
            **analyse,
        }, status=status.HTTP_200_OK)


class CandidatureScoreView(APIView):
    """
    GET /api/candidatures/{id}/score/  → score IA d'une candidature (recruteur propriétaire)
    """
    permission_classes = [EstRecruteur]

    def get(self, request, pk):
        candidature = get_object_or_404(Candidature, pk=pk)
        if candidature.offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        old_statut = candidature.statut
        if candidature.statut == Candidature.Statut.EN_ATTENTE:
            candidature.statut = Candidature.Statut.EN_ANALYSE
            candidature.save(update_fields=["statut", "updated_at"])

        try:
            analyse = analyser_cv(candidature)
            scores = calculer_score(SimpleNamespace(**analyse), candidature.offre)

            # Keep persisted analysis aligned with on-demand scoring results.
            analyse_obj = getattr(candidature, 'analyse', None)
            if analyse_obj:
                deja_terminee = analyse_obj.statut == AnalyseCV.Statut.TERMINEE
                analyse_obj.statut = AnalyseCV.Statut.TERMINEE
                analyse_obj.score_global = scores.get('score_global', analyse_obj.score_global)
                analyse_obj.score_competences = scores.get('score_competences', analyse_obj.score_competences)
                analyse_obj.score_experience = scores.get('score_experience', analyse_obj.score_experience)
                analyse_obj.annees_experience = scores.get('annees_experience', analyse_obj.annees_experience)
                analyse_obj.competences_matchees = scores.get('competences_matchees', analyse_obj.competences_matchees)
                analyse_obj.recommandation = scores.get('recommandation', analyse_obj.recommandation)
                analyse_obj.competences = analyse.get('competences', analyse_obj.competences)
                analyse_obj.experiences = analyse.get('experiences', analyse_obj.experiences)
                analyse_obj.formations = analyse.get('formations', analyse_obj.formations)
                champs_score = [
                    'statut', 'score_global', 'score_competences', 'score_experience',
                    'annees_experience', 'competences_matchees', 'recommandation',
                    'competences', 'experiences', 'formations',
                ]
                if deja_terminee:
                    analyse_obj.save(update_fields=champs_score)
                else:
                    analyse_obj.save()
        except Exception as e:
            if candidature.statut != old_statut:
                candidature.statut = old_statut
                candidature.save(update_fields=["statut", "updated_at"])
            return Response(
                {"detail": f"Impossible de lire/analyser le CV: {e}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response({
            "candidature_id": candidature.id,
            **analyse,
            **scores,
        }, status=status.HTTP_200_OK)


class OffreScoringView(APIView):
    """
    GET /api/offres/{id}/scoring/  → scoring IA batch des candidatures d'une offre
    """
    permission_classes = [EstRecruteur]

    def get(self, request, pk):
        offre = get_object_or_404(OffreEmploi, pk=pk)
        if offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        candidatures = Candidature.objects.filter(offre=offre).select_related("candidat")
        resultats = []

        for candidature in candidatures:
            old_statut = candidature.statut
            if candidature.statut == Candidature.Statut.EN_ATTENTE:
                candidature.statut = Candidature.Statut.EN_ANALYSE
                candidature.save(update_fields=["statut", "updated_at"])

            try:
                analyse = analyser_cv(candidature)
                scores = calculer_score(SimpleNamespace(**analyse), offre)

                analyse_obj = getattr(candidature, 'analyse', None)
                if analyse_obj:
                    deja_terminee = analyse_obj.statut == AnalyseCV.Statut.TERMINEE
                    analyse_obj.statut = AnalyseCV.Statut.TERMINEE
                    analyse_obj.score_global = scores.get('score_global', analyse_obj.score_global)
                    analyse_obj.score_competences = scores.get('score_competences', analyse_obj.score_competences)
                    analyse_obj.score_experience = scores.get('score_experience', analyse_obj.score_experience)
                    analyse_obj.annees_experience = scores.get('annees_experience', analyse_obj.annees_experience)
                    analyse_obj.competences_matchees = scores.get('competences_matchees', analyse_obj.competences_matchees)
                    analyse_obj.recommandation = scores.get('recommandation', analyse_obj.recommandation)
                    analyse_obj.competences = analyse.get('competences', analyse_obj.competences)
                    analyse_obj.experiences = analyse.get('experiences', analyse_obj.experiences)
                    analyse_obj.formations = analyse.get('formations', analyse_obj.formations)
                    champs_score = [
                        'statut', 'score_global', 'score_competences', 'score_experience',
                        'annees_experience', 'competences_matchees', 'recommandation',
                        'competences', 'experiences', 'formations',
                    ]
                    if deja_terminee:
                        analyse_obj.save(update_fields=champs_score)
                    else:
                        analyse_obj.save()
            except Exception:
                if candidature.statut != old_statut:
                    candidature.statut = old_statut
                    candidature.save(update_fields=["statut", "updated_at"])
                continue

            resultats.append({
                "candidature_id": candidature.id,
                "candidat": f"{candidature.candidat.first_name} {candidature.candidat.last_name}",
                **scores,
            })

        resultats = sorted(resultats, key=lambda x: x.get("score_global", 0), reverse=True)
        return Response(resultats, status=status.HTTP_200_OK)


class CandidatureCredibiliteView(APIView):
    """
    GET /api/candidatures/{id}/credibilite/  → indice de crédibilité + incohérences.
    """
    permission_classes = [EstRecruteur]

    def get(self, request, pk):
        candidature = get_object_or_404(Candidature.objects.select_related('analyse', 'offre'), pk=pk)
        if candidature.offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        analyse = getattr(candidature, 'analyse', None)
        if not analyse:
            return Response({"detail": "Analyse introuvable pour cette candidature."}, status=status.HTTP_404_NOT_FOUND)

        credibilite = obtenir_credibilite(analyse, cv_version=candidature.cv_version)

        return Response({
            'candidature_id': candidature.id,
            'candidat': f"{candidature.candidat.first_name} {candidature.candidat.last_name}",
            'offre_id': candidature.offre_id,
            'indice_credibilite': credibilite['indice_credibilite'],
            'alerte_identite': credibilite.get('alerte_identite', False),
            'incoherences_detectees': credibilite['incoherences_detectees'],
            'score_global': analyse.score_global,
            'statut_analyse': analyse.statut,
        }, status=status.HTTP_200_OK)


# ======================================================
#  SPRINT 7 — PROFIL DÉTAILLÉ & DÉCISION
# ======================================================

class CandidatureProfilView(APIView):
    """
    GET /api/candidatures/{id}/profil/  → profil détaillé d'un candidat (recruteur propriétaire)
    Agrège : Candidature + AnalyseCV + User
    Utilisé pour afficher le profil complet dans une modal/page dédiée
    """
    permission_classes = [EstRecruteur]

    def get(self, request, pk):
        candidature = get_object_or_404(
            Candidature.objects.select_related('candidat', 'offre', 'analyse'),
            pk=pk,
        )
        if candidature.offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        from .serializers import ProfilCandidatSerializer
        try:
            serializer = ProfilCandidatSerializer(candidature)
            return Response(serializer.data, status=status.HTTP_200_OK)
        except Exception as exc:
            logger.exception("Erreur sérialisation profil candidature %s: %s", pk, exc)
            return Response(
                {"detail": "Impossible de construire le profil candidat."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class CandidatureStatutUpdateView(APIView):
    """
    PATCH /api/candidatures/{id}/status/  → mettre à jour le statut d'une candidature
    Accepter / Refuser / Mettre en analyse
    Utilisé pour la prise de décision du recruteur
    """
    permission_classes = [EstRecruteur]

    def patch(self, request, pk):
        candidature = get_object_or_404(Candidature, pk=pk)
        if candidature.offre.recruteur_id != request.user.id:
            return Response({"detail": "Accès refusé."}, status=status.HTTP_403_FORBIDDEN)

        from .serializers import CandidatureStatutSerializer
        serializer = CandidatureStatutSerializer(candidature, data=request.data, partial=True)
        if serializer.is_valid():
            serializer.save()
            return Response({
                "message": f"Statut candidature mis à jour en '{serializer.data['statut']}'",
                "statut": serializer.data['statut'],
                "candidature_id": candidature.id,
            }, status=status.HTTP_200_OK)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    


def _notification_group_key(notif):
    """Clé de regroupement : une entrée par candidature + version de CV."""
    meta = notif.metadata or {}
    candidature_id = meta.get('candidature_id')
    if candidature_id is not None:
        return f"{candidature_id}:{meta.get('cv_version', 'legacy')}"
    return f"id:{notif.id}"


def _dedupe_notifications(queryset):
    """
    Fusionne les doublons historiques : conserve la plus récente,
    lu=False si au moins une entrée du groupe est non lue.
    """
    groups = {}
    for notif in queryset:
        key = _notification_group_key(notif)
        groups.setdefault(key, []).append(notif)

    deduped = []
    for items in groups.values():
        latest = max(items, key=lambda n: n.created_at)
        latest.lu = all(n.lu for n in items)
        deduped.append(latest)

    deduped.sort(key=lambda n: (n.lu, -n.created_at.timestamp()))
    return deduped


def _mark_notification_group_read(notif):
    """Marque comme lues toutes les notifications du même groupe."""
    meta = notif.metadata or {}
    candidature_id = meta.get('candidature_id')
    if candidature_id is None:
        notif.lu = True
        notif.save(update_fields=['lu'])
        return

    siblings = Notification.objects.filter(
        destinataire=notif.destinataire,
        metadata__candidature_id=candidature_id,
    )
    cv_version = meta.get('cv_version')
    if cv_version is not None:
        siblings = siblings.filter(metadata__cv_version=cv_version)
    siblings.update(lu=True)


class NotificationListView(generics.ListAPIView):
    """
    GET /api/notifications/
    Retourne les notifications du recruteur connecté (non lues en premier).
    Supporte ?lu=false pour filtrer uniquement les non lues.
    """
    serializer_class = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs   = Notification.objects.filter(destinataire=user)
        lu   = self.request.query_params.get('lu')
        if lu is not None:
            qs = qs.filter(lu=(lu.lower() == 'true'))
        return qs.order_by('lu', '-created_at')  # non lues d'abord

    def list(self, request, *args, **kwargs):
        queryset = self.filter_queryset(self.get_queryset())
        deduped = _dedupe_notifications(queryset)
        serializer = self.get_serializer(deduped, many=True)
        return Response(serializer.data)


class NotificationMarkReadView(generics.UpdateAPIView):
    """
    PATCH /api/notifications/<id>/read/
    Marque une notification comme lue (et les doublons du même groupe).
    """
    serializer_class   = NotificationSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Notification.objects.filter(destinataire=self.request.user)

    def partial_update(self, request, *args, **kwargs):
        notif = self.get_object()
        _mark_notification_group_read(notif)
        notif.refresh_from_db()
        return Response(NotificationSerializer(notif).data)


class NotificationMarkAllReadView(generics.GenericAPIView):
    """
    POST /api/notifications/read-all/
    Marque toutes les notifications du user comme lues.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        count = Notification.objects.filter(
            destinataire=request.user, lu=False
        ).update(lu=True)
        return Response({'marked_read': count})


class LogListView(generics.ListAPIView):
    """
    GET /api/logs/
    Réservé aux admins.
    Filtres : ?search=&role=&action=&date_debut=&date_fin=
    """
    serializer_class = LogSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = TableauPagination

    def get_queryset(self):
        if not self.request.user.is_admin:
            raise PermissionDenied("Réservé aux administrateurs.")

        qs = Log.objects.select_related('user').exclude(
            user__role='admin'
        ).exclude(
            action=Log.Action.API_REQUEST
        ).exclude(
            action__in=[
                Log.Action.LOGIN,
                Log.Action.LOGOUT,
                'inscription',
            ]
        )

        search = self.request.query_params.get('search', '').strip()
        date_debut = self.request.query_params.get('date_debut')
        date_fin = self.request.query_params.get('date_fin')
        role = self.request.query_params.get('role', '').strip()
        action = self.request.query_params.get('action', '').strip()

        if search:
            qs = qs.annotate(
                user_nom_complet=Concat(
                    'user__first_name',
                    Value(' '),
                    'user__last_name',
                )
            ).filter(
                Q(user__first_name__icontains=search) |
                Q(user__last_name__icontains=search) |
                Q(user_nom_complet__icontains=search) |
                Q(user__email__icontains=search)
            )

        if role and role != 'all':
            qs = qs.filter(user__role=role)

        if date_debut:
            qs = qs.filter(timestamp__date__gte=date_debut)
        if date_fin:
            qs = qs.filter(timestamp__date__lte=date_fin)
        if action and action != 'all':
            qs = qs.filter(action=action)

        return qs.order_by('-timestamp')
class IAMetricsView(generics.GenericAPIView):
    """
    GET /api/metrics/ia/
    Métriques IA agrégées. Réservé aux admins.
    Retourne :
      - temps_moyen_analyse (secondes)
      - score_matching_moyen
      - score_credibilite_moyen
      - total_cv_analyses
      - total_incoherences_detectees
      - alertes (seuils dépassés)
    """
    permission_classes = [IsAuthenticated]
    # Seuils d'alerte configurables
    SEUIL_SCORE_MIN       = 40.0   # score global moyen minimum acceptable
    SEUIL_CREDIBILITE_MIN = 50.0   # indice crédibilité minimum acceptable
    def get(self, request):
        if not request.user.is_admin:
            raise PermissionDenied("Réservé aux administrateurs.")

        total_analyses = AnalyseCV.objects.count()
        analyses = AnalyseCV.objects.filter(statut=AnalyseCV.Statut.TERMINEE)
        total_reussies = analyses.count()
        total_echecs = AnalyseCV.objects.filter(statut=AnalyseCV.Statut.ECHEC).count()
        
        # Taux
        taux_reussite = round((total_reussies / total_analyses * 100), 1) if total_analyses > 0 else 0
        analysed_with_incoherences = analyses.exclude(incoherences_detectees=[]).count()
        taux_incoherences = round((analysed_with_incoherences / total_reussies * 100), 1) if total_reussies > 0 else 0

        agregats = analyses.aggregate(
            score_matching_moyen    = Avg('score_global'),
            score_credibilite_moyen = Avg('indice_credibilite'),
        )
        
        # Temps moyen d'analyse
        temps_moyens = []
        for a in analyses.only('created_at', 'updated_at'):
            delta = (a.updated_at - a.created_at).total_seconds()
            if delta > 0:
                temps_moyens.append(delta)
        temps_moyen = (
            round(sum(temps_moyens) / len(temps_moyens), 2)
            if temps_moyens else 0
        )

        # Distribution des scores
        score_distribution = [
            {'category': 'Excellent (>70)', 'value': analyses.filter(score_global__gte=70).count()},
            {'category': 'Moyen (40-70)', 'value': analyses.filter(score_global__gte=40, score_global__lt=70).count()},
            {'category': 'Faible (<40)', 'value': analyses.filter(score_global__lt=40).count()},
        ]

        # Top Compétences Détectées
        from collections import Counter
        all_comps = []
        for a in analyses.only('competences'):
            if isinstance(a.competences, list):
                all_comps.extend(a.competences)
        top_comps_data = Counter(all_comps).most_common(5)
        top_competences = [{'name': name, 'count': count} for name, count in top_comps_data]

        # Performance data (last 30 days)
        performance_data = list(analyses.filter(
            created_at__gte=timezone.now() - timedelta(days=30)
        ).annotate(
            date=TruncDay('created_at')
        ).values('date').annotate(
            analyses=Count('id'),
            avgScore=Avg('score_global')
        ).order_by('date'))

        for p in performance_data:
            if p['date']: p['date'] = p['date'].strftime('%Y-%m-%d')
            if p['avgScore']: p['avgScore'] = round(p['avgScore'], 1)

        # Alertes
        alertes = []
        score_moy = agregats.get('score_matching_moyen') or 0
        if score_moy < self.SEUIL_SCORE_MIN:
            alertes.append({
                'type': 'score_faible',
                'message': f"Score matching moyen ({score_moy:.1f}) sous le seuil.",
                'valeur': round(score_moy, 1)
            })
        if taux_incoherences > 20: # Alerte si > 20% d'incohérences
            alertes.append({
                'type': 'suspicious',
                'message': f"Taux d'incohérences élevé ({taux_incoherences}%). Risque de fraude détecté.",
                'valeur': taux_incoherences
            })

        return Response({
            'total_analyses': total_analyses,
            'total_reussies': total_reussies,
            'total_echecs':   total_echecs,
            'taux_reussite':  taux_reussite,
            'taux_incoherences': taux_incoherences,
            'temps_moyen_analyse': temps_moyen,
            'score_matching_moyen': round(score_moy, 1) if score_moy else 0,
            'score_credibilite_moyen': round(agregats['score_credibilite_moyen'], 1) if agregats['score_credibilite_moyen'] else 0,
            'score_distribution': score_distribution,
            'top_competences': top_competences,
            'performance_data': performance_data,
            'alertes': alertes,
        })

