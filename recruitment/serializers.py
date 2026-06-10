import re
import datetime
from django.utils import timezone
from django.db.models import Q
from rest_framework import serializers
from django.contrib.auth import authenticate
from .models import User
from .models import OffreEmploi, Candidature, Notification, Log



class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    password_confirm = serializers.CharField(write_only=True, min_length=6)
    entreprise = serializers.CharField(required=False, allow_blank=True, max_length=120)

    class Meta:
        model  = User
        fields = ['first_name', 'last_name', 'email', 'password', 'password_confirm', 'role', 'entreprise']

    def validate_role(self, value):
        
        if value == User.Role.ADMIN:
            raise serializers.ValidationError(
                "Impossible de s'inscrire en tant qu'administrateur."
            )
        return value

    def validate(self, attrs):
        password = attrs.get('password')
        password_confirm = attrs.get('password_confirm')
        role = attrs.get('role', User.Role.CANDIDAT)
        entreprise = (attrs.get('entreprise') or '').strip()

        if password != password_confirm:
            raise serializers.ValidationError({
                'password_confirm': "La confirmation du mot de passe ne correspond pas."
            })

        if role == User.Role.RECRUTEUR and not entreprise:
            raise serializers.ValidationError({
                'entreprise': "Le nom de l'entreprise est obligatoire pour un recruteur."
            })

        attrs['entreprise'] = entreprise if role == User.Role.RECRUTEUR else ''
        attrs.pop('password_confirm', None)
        return attrs

    def create(self, validated_data):
        user = User.objects.create_user(
            email      = validated_data['email'],
            password   = validated_data['password'],
            first_name = validated_data['first_name'],
            last_name  = validated_data['last_name'],
            role       = validated_data.get('role', User.Role.CANDIDAT),
            entreprise = validated_data.get('entreprise', ''),
        )
        return user


class LoginSerializer(serializers.Serializer):
    email    = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, data):
        # authenticate vérifie email + password dans la BD
        user = authenticate(email=data['email'], password=data['password'])
        if not user:
            raise serializers.ValidationError("Email ou mot de passe incorrect")
        if not user.is_active:
            raise serializers.ValidationError("Compte désactivé")
        data['user'] = user
        return data


# ---- User (lecture) ----
class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = [
            'id', 'first_name', 'last_name', 'email', 'role', 'entreprise', 
            'telephone', 'adresse', 'date_naissance', 'secteur_activite', 'poste',
            'is_active', 'created_at'
        ]
        read_only_fields = ['id', 'created_at']


class AdminCreateUserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)
    entreprise = serializers.CharField(required=False, allow_blank=True, max_length=120)

    class Meta:
        model = User
        fields = ['first_name', 'last_name', 'email', 'password', 'role', 'entreprise']

    def validate_role(self, value):
        if value == User.Role.ADMIN:
            raise serializers.ValidationError(
                "Impossible de créer un autre administrateur via cette action."
            )
        return value

    def validate(self, attrs):
        role = attrs.get('role', User.Role.CANDIDAT)
        entreprise = (attrs.get('entreprise') or '').strip()

        if role == User.Role.RECRUTEUR and not entreprise:
            raise serializers.ValidationError({
                'entreprise': "Le nom de l'entreprise est obligatoire pour un recruteur."
            })

        attrs['entreprise'] = entreprise if role == User.Role.RECRUTEUR else ''
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            email=validated_data['email'],
            password=validated_data['password'],
            first_name=validated_data['first_name'],
            last_name=validated_data['last_name'],
            role=validated_data.get('role', User.Role.CANDIDAT),
            entreprise=validated_data.get('entreprise', ''),
            is_active=True,
        )


# ---- Update User (admin) ----
class UpdateUserSerializer(serializers.ModelSerializer):
    class Meta:
        model  = User
        fields = ['first_name', 'last_name', 'email', 'is_active']


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            'first_name', 'last_name', 'email', 'entreprise',
            'telephone', 'adresse', 'date_naissance', 'secteur_activite', 'poste'
        ]

    def validate(self, attrs):
        user = self.instance
        first_name = attrs.get('first_name', user.first_name)
        last_name = attrs.get('last_name', user.last_name)
        email = attrs.get('email', user.email)
        entreprise = attrs.get('entreprise', user.entreprise)

        if user.role == User.Role.RECRUTEUR and not str(entreprise or '').strip():
            raise serializers.ValidationError({
                'entreprise': "Le nom de l'entreprise est obligatoire pour un recruteur."
            })

        attrs['first_name'] = str(first_name).strip()
        attrs['last_name'] = str(last_name).strip()
        attrs['email'] = str(email).strip().lower()
        attrs['entreprise'] = str(entreprise or '').strip()
        attrs['telephone'] = str(attrs.get('telephone') or '').strip()
        attrs['adresse'] = str(attrs.get('adresse') or '').strip()
        attrs['secteur_activite'] = str(attrs.get('secteur_activite') or '').strip()
        attrs['poste'] = str(attrs.get('poste') or '').strip()
        
        
        return attrs
# ── Offre ──────────────────────────────────────────────────
class OffreEmploiSerializer(serializers.ModelSerializer):
    recruteur_nom = serializers.SerializerMethodField()
    recruteur_entreprise = serializers.SerializerMethodField()
 
    class Meta:
        model  = OffreEmploi
        fields = [
            'id', 'titre', 'description',
            'localisation', 'salaire_min', 'salaire_max', 'experience',
            'date_expiration',
            'competences_requises', 'statut',
            'recruteur', 'recruteur_nom', 'recruteur_entreprise',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['recruteur', 'statut', 'created_at', 'updated_at']
 
    def get_recruteur_nom(self, obj):
        return f"{obj.recruteur.first_name} {obj.recruteur.last_name}"

    def get_recruteur_entreprise(self, obj):
        return (obj.recruteur.entreprise or '').strip()

    def validate_date_expiration(self, value):
        if value and value < timezone.localdate():
            raise serializers.ValidationError("La date d'expiration ne peut pas être dans le passé.")
        return value
 
 
class OffreStatutSerializer(serializers.ModelSerializer):
    """Utilisé uniquement pour changer le statut (publier/archiver)."""
    class Meta:
        model  = OffreEmploi
        fields = ['statut']
 
    def validate_statut(self, value):
        # brouillon → publiee → archivee, avec expiration automatique en lecture
        instance = self.instance
        transitions_autorisees = {
            'brouillon': ['publiee'],
            'publiee':   ['archivee'],
            'expiree':   ['archivee'],
            'archivee':  [],
        }
        if value not in transitions_autorisees.get(instance.statut, []):
            raise serializers.ValidationError(
                f"Transition '{instance.statut}' → '{value}' non autorisée."
            )
        return value
 
 
# ── Candidature ────────────────────────────────────────────
class CandidatureSerializer(serializers.ModelSerializer):
    candidat_nom = serializers.SerializerMethodField()
    offre_titre  = serializers.SerializerMethodField()
    offre_entreprise = serializers.SerializerMethodField()
    offre_statut = serializers.SerializerMethodField()
    analyse_statut = serializers.SerializerMethodField()
    score_ia = serializers.SerializerMethodField()
    indice_credibilite = serializers.SerializerMethodField()

    class Meta:
        model  = Candidature
        fields = [
            'id', 'offre', 'offre_titre', 'offre_statut',
            'offre_entreprise',
            'candidat', 'candidat_nom',
            'cv_update_count',
            'cv',
            'statut', 'analyse_statut', 'score_ia', 'indice_credibilite',
            'created_at',
        ]
        read_only_fields = ['candidat', 'statut', 'created_at']

    def get_candidat_nom(self, obj):
        return f"{obj.candidat.first_name} {obj.candidat.last_name}"

    def get_offre_titre(self, obj):
        return obj.offre.titre
        
    def get_offre_statut(self, obj):
        return obj.offre.statut

    def get_offre_entreprise(self, obj):
        return (obj.offre.recruteur.entreprise or '').strip()

    def get_analyse_statut(self, obj):
        try:
            return obj.analyse.statut if hasattr(obj, 'analyse') else None
        except Exception:
            return None

    def get_score_ia(self, obj):
        analyse = getattr(obj, 'analyse', None)
        if analyse and analyse.score_global is not None:
            return float(analyse.score_global)
        return None

    def get_indice_credibilite(self, obj):
        analyse = getattr(obj, 'analyse', None)
        if not analyse or analyse.statut != 'terminee' or analyse.indice_credibilite is None:
            return None
        return float(analyse.indice_credibilite)
 
 
# ── Upload CV ──────────────────────────────────────────────
class UploadCVSerializer(serializers.Serializer):
    cv       = serializers.FileField()
    offre_id = serializers.IntegerField()
 
    def validate_cv(self, fichier):
        
        if not fichier.name.endswith('.pdf'):
            raise serializers.ValidationError("Seuls les fichiers PDF sont acceptés.")
       
        if fichier.size > 5 * 1024 * 1024:
            raise serializers.ValidationError("Le fichier ne doit pas dépasser 5 Mo.")
        return fichier
 
    def validate_offre_id(self, value):
        today = timezone.localdate()
        if not OffreEmploi.objects.filter(
            id=value,
            statut=OffreEmploi.Statut.PUBLIEE,
        ).filter(
            Q(date_expiration__isnull=True) | Q(date_expiration__gte=today)
        ).exists():
            raise serializers.ValidationError("Cette offre n'existe pas, n'est pas publiée ou a expiré.")
        return value


class OffrePublieeSelectSerializer(serializers.ModelSerializer):
    class Meta:
        model = OffreEmploi
        fields = ['id', 'titre', 'created_at']


class CandidatureTableauSerializer(serializers.ModelSerializer):
    candidat_nom = serializers.SerializerMethodField()
    candidat_code = serializers.SerializerMethodField()
    score_ia = serializers.SerializerMethodField()
    experience = serializers.SerializerMethodField()
    indice_credibilite = serializers.SerializerMethodField()
    alerte_identite = serializers.SerializerMethodField()
    competences_detectees = serializers.SerializerMethodField()
    analyse_statut = serializers.SerializerMethodField()

    class Meta:
        model = Candidature
        fields = [
            'id',
            'candidat_nom',
            'candidat_code',
            'score_ia',
            'experience',
            'indice_credibilite',
            'alerte_identite',
            'competences_detectees',
            'analyse_statut',
            'statut',
            'created_at',
        ]

    def _credibilite_pour(self, obj):
        cache = self.context.setdefault('_credibilite_cache', {})
        if obj.id not in cache:
            analyse = getattr(obj, 'analyse', None)
            if not analyse or analyse.statut != 'terminee':
                cache[obj.id] = None
            else:
                from recruitment.services.credibility import (
                    a_alerte_identite,
                    credibilite_est_a_jour,
                    obtenir_credibilite,
                )
                try:
                    if credibilite_est_a_jour(analyse, obj.cv_version):
                        incoherences = analyse.incoherences_detectees or []
                        cache[obj.id] = {
                            'indice_credibilite': float(analyse.indice_credibilite),
                            'incoherences_detectees': incoherences,
                            'alerte_identite': a_alerte_identite(incoherences),
                        }
                    else:
                        cache[obj.id] = obtenir_credibilite(analyse, cv_version=obj.cv_version)
                except Exception:
                    if analyse.indice_credibilite is not None:
                        incoherences = analyse.incoherences_detectees or []
                        cache[obj.id] = {
                            'indice_credibilite': float(analyse.indice_credibilite),
                            'incoherences_detectees': incoherences,
                            'alerte_identite': a_alerte_identite(incoherences),
                        }
                    else:
                        cache[obj.id] = None
        return cache[obj.id]

    def get_candidat_nom(self, obj):
        return f"{obj.candidat.first_name} {obj.candidat.last_name}".strip()

    def get_candidat_code(self, obj):
        return f"ID-{obj.candidat_id}"

    def get_score_ia(self, obj):
        analyse = getattr(obj, 'analyse', None)
        return float(analyse.score_global) if analyse and analyse.score_global is not None else 0.0

    def get_experience(self, obj):
        analyse = getattr(obj, 'analyse', None)
        if not analyse:
            return "N/A"

        if analyse.annees_experience is not None and analyse.annees_experience > 0:
            years = int(round(float(analyse.annees_experience)))
            return f"{years} ans" if years > 0 else "N/A"

        if not isinstance(analyse.experiences, list):
            return "N/A"

        # 1) Prefer explicit duration when available (e.g. "3 ans").
        for experience in analyse.experiences:
            if not isinstance(experience, dict):
                continue
            duree = str(experience.get('duree', '')).strip()
            if duree:
                return duree

        # 2) Derive total years from period ranges (e.g. 2019 - 2021).
        total_years = 0
        for experience in analyse.experiences:
            if not isinstance(experience, dict):
                continue
            periode = str(experience.get('periode', '')).strip()
            if not periode:
                continue

            match = re.search(r'\b((?:19|20)\d{2})\s*[-–—]\s*((?:19|20)\d{2}|present|présent|aujourd\'hui|actuel)\b', periode, re.IGNORECASE)
            if not match:
                continue

            start_year = int(match.group(1))
            end_raw = match.group(2).lower()
            if end_raw in {'present', 'présent', 'aujourd\'hui', 'actuel'}:
                end_year = datetime.date.today().year
            else:
                end_year = int(match.group(2))

            if end_year >= start_year:
                total_years += max(1, end_year - start_year)

        if total_years > 0:
            return f"{total_years} ans"

        
        years_detected = []
        for experience in analyse.experiences:
            if not isinstance(experience, dict):
                continue
            for key in ('description', 'poste', 'periode'):
                value = str(experience.get(key, ''))
                years_detected.extend(re.findall(r'(\d+)\s*ans?', value.lower()))

        if years_detected:
            return f"{max(int(y) for y in years_detected)} ans"

        return "N/A"

    def get_indice_credibilite(self, obj):
        cred = self._credibilite_pour(obj)
        if not cred:
            return None
        return float(cred['indice_credibilite'])

    def get_alerte_identite(self, obj):
        cred = self._credibilite_pour(obj)
        return bool(cred and cred.get('alerte_identite'))

    def get_competences_detectees(self, obj):
        analyse = getattr(obj, 'analyse', None)
        if not analyse:
            return []

        competences = analyse.competences_matchees or analyse.competences or []
        if not isinstance(competences, list):
            return []
        return [str(c) for c in competences[:8]]

    def get_analyse_statut(self, obj):
        analyse = getattr(obj, 'analyse', None)
        if not analyse:
            return 'EN ATTENTE'

        status_map = {
            'en_attente': 'EN ATTENTE',
            'en_cours': 'EN COURS',
            'terminee': 'ANALYSEE',
            'echec': 'ECHEC',
        }
        return status_map.get(analyse.statut, str(analyse.statut).upper())



class ProfilCandidatSerializer(serializers.ModelSerializer):
    """
    Profil détaillé d'un candidat pour le recruteur.
    Agrège : Candidature + AnalyseCV + User
    """
    candidat_nom = serializers.SerializerMethodField()
    candidat_email = serializers.SerializerMethodField()
    offre_titre = serializers.SerializerMethodField()
    offre_statut = serializers.SerializerMethodField()

    # Données d'analyse
    score_global = serializers.SerializerMethodField()
    score_competences = serializers.SerializerMethodField()
    score_experience = serializers.SerializerMethodField()
    indice_credibilite = serializers.SerializerMethodField()
    alerte_identite = serializers.SerializerMethodField()
    incoherences_detectees = serializers.SerializerMethodField()
    competences = serializers.SerializerMethodField()
    competences_matchees = serializers.SerializerMethodField()
    experiences = serializers.SerializerMethodField()
    formations = serializers.SerializerMethodField()
    recommandation = serializers.SerializerMethodField()
    analyse_statut = serializers.SerializerMethodField()
    cv = serializers.SerializerMethodField()

    def _credibilite_pour_profil(self, obj):
        cache = self.context.setdefault('_credibilite_cache', {})
        if obj.id not in cache:
            analyse = getattr(obj, 'analyse', None)
            if not analyse or analyse.statut != 'terminee':
                cache[obj.id] = None
            else:
                from recruitment.services.credibility import (
                    a_alerte_identite,
                    credibilite_est_a_jour,
                    obtenir_credibilite,
                )
                try:
                    if credibilite_est_a_jour(analyse, obj.cv_version):
                        incoherences = analyse.incoherences_detectees or []
                        cache[obj.id] = {
                            'indice_credibilite': float(analyse.indice_credibilite),
                            'incoherences_detectees': incoherences,
                            'alerte_identite': a_alerte_identite(incoherences),
                        }
                    else:
                        cache[obj.id] = obtenir_credibilite(analyse, cv_version=obj.cv_version)
                except Exception:
                    if analyse.indice_credibilite is not None:
                        incoherences = analyse.incoherences_detectees or []
                        cache[obj.id] = {
                            'indice_credibilite': float(analyse.indice_credibilite),
                            'incoherences_detectees': incoherences,
                            'alerte_identite': a_alerte_identite(incoherences),
                        }
                    else:
                        cache[obj.id] = None
        return cache[obj.id]
    
    class Meta:
        model = Candidature
        fields = [
            'id',
            'candidat',
            'offre',
            'candidat_nom',
            'candidat_email',
            'offre_titre',
            'offre_statut',
            'statut',
            'analyse_statut',
            'created_at',
            'score_global',
            'score_competences',
            'score_experience',
            'indice_credibilite',
            'alerte_identite',
            'incoherences_detectees',
            'competences',
            'competences_matchees',
            'recommandation',
            'experiences',
            'formations',
            'cv',
        ]
        read_only_fields = fields

    def get_candidat_nom(self, obj):
        return f"{obj.candidat.first_name} {obj.candidat.last_name}".strip()

    def get_candidat_email(self, obj):
        return obj.candidat.email

    def get_offre_titre(self, obj):
        return obj.offre.titre

    def get_offre_statut(self, obj):
        return obj.offre.statut

    def get_cv(self, obj):
        if not obj.cv:
            return None
        return obj.cv.url

    def get_analyse_statut(self, obj):
        analyse = getattr(obj, 'analyse', None)
        return analyse.statut if analyse else None

    def get_score_global(self, obj):
        analyse = getattr(obj, 'analyse', None)
        return float(analyse.score_global) if analyse and analyse.score_global is not None else None

    def get_score_competences(self, obj):
        analyse = getattr(obj, 'analyse', None)
        return float(analyse.score_competences) if analyse and analyse.score_competences is not None else None

    def get_score_experience(self, obj):
        analyse = getattr(obj, 'analyse', None)
        return float(analyse.score_experience) if analyse and analyse.score_experience is not None else None

    def get_indice_credibilite(self, obj):
        cred = self._credibilite_pour_profil(obj)
        if not cred or cred.get('indice_credibilite') is None:
            return None
        return float(cred['indice_credibilite'])

    def get_alerte_identite(self, obj):
        cred = self._credibilite_pour_profil(obj)
        return bool(cred and cred.get('alerte_identite'))

    def get_incoherences_detectees(self, obj):
        cred = self._credibilite_pour_profil(obj)
        if not cred:
            return []
        return cred['incoherences_detectees']

    def get_competences(self, obj):
        analyse = getattr(obj, 'analyse', None)
        return analyse.competences if analyse else []

    def get_competences_matchees(self, obj):
        analyse = getattr(obj, 'analyse', None)
        return analyse.competences_matchees if analyse else []

    def get_recommandation(self, obj):
        analyse = getattr(obj, 'analyse', None)
        if not analyse:
            return ""
        return (analyse.recommandation or "").strip()

    def get_experiences(self, obj):
        analyse = getattr(obj, 'analyse', None)
        return analyse.experiences if analyse else []

    def get_formations(self, obj):
        analyse = getattr(obj, 'analyse', None)
        return analyse.formations if analyse else []


class CandidatureStatutSerializer(serializers.ModelSerializer):
   
    class Meta:
        model = Candidature
        fields = ['statut']

    def validate_statut(self, value):
        instance = self.instance
        
        # Transitions autorisées
        transitions_autorisees = {
            Candidature.Statut.EN_ATTENTE: [
                Candidature.Statut.EN_ANALYSE,
                Candidature.Statut.PRESELECTIONNEE,
                Candidature.Statut.ACCEPTEE,
                Candidature.Statut.REFUSEE,
            ],
            Candidature.Statut.EN_ANALYSE: [
                Candidature.Statut.PRESELECTIONNEE,
                Candidature.Statut.ACCEPTEE,
                Candidature.Statut.REFUSEE,
                Candidature.Statut.EN_ATTENTE,
            ],
            Candidature.Statut.PRESELECTIONNEE: [
                Candidature.Statut.ACCEPTEE,
                Candidature.Statut.REFUSEE,
                Candidature.Statut.EN_ATTENTE,
            ],
            Candidature.Statut.ACCEPTEE: [],
            Candidature.Statut.REFUSEE: [],
        }
        
        statut_actuel = instance.statut
        statuts_autorises = transitions_autorisees.get(statut_actuel, [])
        
        if value not in statuts_autorises:
            raise serializers.ValidationError(
                f"Transition '{statut_actuel}' → '{value}' non autorisée. "
                f"Transitions autorisées : {', '.join(statuts_autorises)}"
            )
        return value
    
class NotificationSerializer(serializers.ModelSerializer):
    class Meta:
        model  = Notification
        fields = ['id', 'type', 'message', 'lu', 'metadata', 'created_at']
        read_only_fields = ['id', 'type', 'message', 'metadata', 'created_at']


class LogSerializer(serializers.ModelSerializer):
    user_email = serializers.SerializerMethodField()
    user_role  = serializers.SerializerMethodField()
    user_full_name = serializers.SerializerMethodField()

    class Meta:
        model  = Log
        fields = ['id', 'user_email', 'user_role', 'user_full_name', 'action', 'timestamp', 'ip', 'details']

    def get_user_email(self, obj):
        return obj.user.email if obj.user else 'Système'

    def get_user_role(self, obj):
        return obj.user.role if obj.user else 'Système'

    def get_user_full_name(self, obj):
        if not obj.user:
            return 'Système'
        return f"{obj.user.first_name} {obj.user.last_name}".strip() or obj.user.email
