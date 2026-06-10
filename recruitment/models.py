from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.core.exceptions import ValidationError
import os


class UserManager(BaseUserManager):
    
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError("L'adresse email est obligatoire")
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)  
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('role', 'admin')
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):

    class Role(models.TextChoices):
        CANDIDAT   = 'candidat',   'Candidat'
        RECRUTEUR  = 'recruteur',  'Recruteur'
        ADMIN      = 'admin',      'Admin'

    
    email      = models.EmailField(unique=True, verbose_name="Adresse e-mail")
    first_name = models.CharField(max_length=50, verbose_name="Prénom")
    last_name  = models.CharField(max_length=50, verbose_name="Nom")
    entreprise = models.CharField(max_length=120, blank=True, default='', verbose_name="Entreprise")
    role       = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.CANDIDAT,
        verbose_name="Rôle"
    )

    telephone = models.CharField(max_length=20, blank=True, null=True, verbose_name="Téléphone")
    adresse = models.TextField(blank=True, null=True, verbose_name="Adresse")
    date_naissance = models.DateField(blank=True, null=True, verbose_name="Date de naissance")
    secteur_activite = models.CharField(max_length=100, blank=True, null=True, verbose_name="Secteur d'activité")
    poste = models.CharField(max_length=100, blank=True, null=True, verbose_name="Poste")

    
    is_active  = models.BooleanField(default=True)
    is_staff   = models.BooleanField(default=False)  

    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD  = 'email'       
    REQUIRED_FIELDS = ['first_name', 'last_name', 'role']

    class Meta:
        db_table  = 'users'
        verbose_name = 'Utilisateur'
        verbose_name_plural = 'Utilisateurs'

    def __str__(self):
        return f"{self.first_name} {self.last_name} ({self.role})"

    
    @property
    def is_admin(self):
        return self.role == self.Role.ADMIN

    @property
    def is_recruteur(self):
        return self.role == self.Role.RECRUTEUR

    @property
    def is_candidat(self):
        return self.role == self.Role.CANDIDAT
class OffreEmploi(models.Model):
 
    class Statut(models.TextChoices):
        BROUILLON = 'brouillon', 'Brouillon'
        PUBLIEE   = 'publiee',   'Publiée'
        EXPIREE   = 'expiree',   'Expirée'
        ARCHIVEE  = 'archivee',  'Archivée'
 
    recruteur            = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='offres',
        limit_choices_to={'role': 'recruteur'},
        verbose_name="Recruteur"
    )
    titre                = models.CharField(max_length=200, verbose_name="Titre du poste")
    description          = models.TextField(verbose_name="Description du poste")
    localisation         = models.CharField(max_length=255, blank=True, default='', verbose_name="Localisation")
    salaire_min          = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, verbose_name="Salaire minimum")
    salaire_max          = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, verbose_name="Salaire maximum")
    experience           = models.PositiveIntegerField(null=True, blank=True, verbose_name="Expérience (années)")
    date_expiration      = models.DateField(null=True, blank=True, verbose_name="Date d'expiration")
    competences_requises = models.JSONField(
        default=list,
        verbose_name="Compétences requises"
    )
    statut               = models.CharField(
        max_length=20,
        choices=Statut.choices,
        default=Statut.BROUILLON,
        verbose_name="Statut"
    )
    created_at           = models.DateTimeField(auto_now_add=True)
    updated_at           = models.DateTimeField(auto_now=True)
 
    class Meta:
        db_table         = 'offres_emploi'
        verbose_name     = "Offre d'emploi"
        verbose_name_plural = "Offres d'emploi"
        ordering         = ['-created_at']
 
    def __str__(self):
        return f"{self.titre} ({self.statut})"

    def delete(self, *args, **kwargs):
        if self.statut != self.Statut.BROUILLON:
            raise ValidationError("Impossible de supprimer une offre publiée ou archivée !")
        super().delete(*args, **kwargs)
def cv_upload_path(instance, filename):
    """Génère le chemin de stockage : cvs/user_<id>/<filename>"""
    return os.path.join('cvs', f'user_{instance.candidat.id}', filename)
 
 
class Candidature(models.Model):
 
    class Statut(models.TextChoices):
        EN_ATTENTE      = 'en_attente',      'En attente'
        EN_ANALYSE      = 'en_analyse',      'En analyse'
        PRESELECTIONNEE = 'preselectionnee', 'Présélectionnée'
        ACCEPTEE        = 'acceptee',        'Acceptée'
        REFUSEE         = 'refusee',         'Refusée'
 
    candidat   = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='candidatures',
        limit_choices_to={'role': 'candidat'},
        verbose_name="Candidat"
    )
    offre      = models.ForeignKey(
        OffreEmploi,
        on_delete=models.CASCADE,
        related_name='candidatures',
        verbose_name="Offre d'emploi"
    )
    cv         = models.FileField(
        upload_to=cv_upload_path,
        verbose_name="CV (PDF)"
    )
    cv_update_count = models.PositiveSmallIntegerField(
        default=0,
        verbose_name="Nombre de mises à jour CV"
    )
    cv_version = models.PositiveIntegerField(
        default=1,
        verbose_name="Version du CV"
    )
    statut     = models.CharField(
        max_length=20,
        choices=Statut.choices,
        default=Statut.EN_ATTENTE,
        verbose_name="Statut"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
 
    class Meta:
        db_table         = 'candidatures'
        verbose_name     = 'Candidature'
        verbose_name_plural = 'Candidatures'
        ordering         = ['-created_at']
        # Un candidat ne peut postuler qu'une seule fois à la même offre
        unique_together  = ('candidat', 'offre')
 
    def __str__(self):
        return f"{self.candidat} → {self.offre.titre}"
    

class AnalyseCV(models.Model):

    class Statut(models.TextChoices):
        EN_ATTENTE = 'en_attente', 'En attente'
        EN_COURS   = 'en_cours',   'En cours'
        TERMINEE   = 'terminee',   'Terminée'
        ECHEC      = 'echec',      'Échec'

    candidature         = models.OneToOneField(
        Candidature,
        on_delete=models.CASCADE,
        related_name='analyse',
        verbose_name="Candidature"
    )
    statut              = models.CharField(
        max_length=20,
        choices=Statut.choices,
        default=Statut.EN_ATTENTE,
        verbose_name="Statut analyse"
    )
    score_global        = models.FloatField(
        null=True, blank=True,
        verbose_name="Score global (0-100)"
    )
    score_competences   = models.FloatField(
        null=True, blank=True,
        verbose_name="Score compétences (0-100)"
    )
    score_experience    = models.FloatField(
        null=True, blank=True,
        verbose_name="Score expérience (0-100)"
    )
    annees_experience   = models.FloatField(
        null=True, blank=True,
        verbose_name="Années d'expérience estimées"
    )
    competences_matchees = models.JSONField(
        default=list,
        verbose_name="Compétences matchées avec l'offre"
    )
    indice_credibilite  = models.FloatField(
        null=True, blank=True,
        verbose_name="Indice crédibilité (0-100)"
    )
    incoherences_detectees = models.JSONField(
        default=list,
        blank=True,
        verbose_name="Incohérences détectées"
    )
    credibilite_cv_version = models.PositiveIntegerField(
        null=True,
        blank=True,
        verbose_name="Version CV utilisée pour la crédibilité",
    )
    credibilite_regles_version = models.PositiveSmallIntegerField(
        default=0,
        verbose_name="Version des règles de crédibilité appliquées",
    )
    recommandation      = models.TextField(
        blank=True,
        verbose_name="Recommandation textuelle"
    )
    competences         = models.JSONField(default=list)   
    experiences         = models.JSONField(default=list)   
    formations          = models.JSONField(default=list)   
    texte_brut          = models.TextField(blank=True)     
    created_at          = models.DateTimeField(auto_now_add=True)
    updated_at          = models.DateTimeField(auto_now=True)

    class Meta:
        db_table     = 'analyses_cv'
        verbose_name = 'Analyse CV'

    def __str__(self):
        return f"Analyse de {self.candidature}"
class Notification(models.Model):

    class Type(models.TextChoices):
        ANALYSE_TERMINEE  = 'analyse_terminee',  'Analyse terminée'
        CANDIDATURE_RECUE = 'candidature_recue', 'Candidature reçue'
        STATUT_CHANGE     = 'statut_change',     'Statut changé'
        ALERTE_SYSTEME    = 'alerte_systeme',    'Alerte système'

    destinataire = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='notifications',
        verbose_name="Destinataire"
    )
    type    = models.CharField(max_length=30, choices=Type.choices, verbose_name="Type")
    message = models.TextField(verbose_name="Message")
    lu      = models.BooleanField(default=False, verbose_name="Lu")
   
    metadata = models.JSONField(default=dict, blank=True, verbose_name="Métadonnées")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table  = 'notifications'
        verbose_name = 'Notification'
        ordering  = ['-created_at']

    def __str__(self):
        return f"[{self.type}] → {self.destinataire} ({'lu' if self.lu else 'non lu'})"


class Log(models.Model):

    class Action(models.TextChoices):
        LOGIN             = 'login',              'Connexion'
        LOGOUT            = 'logout',             'Déconnexion'
        CANDIDATURE_DEPOT = 'candidature_depot',  'Dépôt candidature'
        OFFRE_CREATION    = 'offre_creation',     'Création offre'
        OFFRE_MODIFICATION= 'offre_modification', 'Modification offre'
        OFFRE_STATUT_CHANGE = 'offre_statut_change', 'Changement statut offre'
        ANALYSE_LANCEE    = 'analyse_lancee',     'Analyse lancée'
        ANALYSE_TERMINEE  = 'analyse_terminee',   'Analyse terminée'
        STATUT_CHANGE     = 'statut_change',      'Changement statut'
        EXPORT            = 'export',             'Export données'
        API_REQUEST       = 'api_request',        'Requête API'

    user      = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True, blank=True,
        related_name='logs',
        verbose_name="Utilisateur"
    )
    action    = models.CharField(max_length=30, choices=Action.choices, verbose_name="Action")
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)
    ip        = models.GenericIPAddressField(null=True, blank=True, verbose_name="Adresse IP")
    details   = models.JSONField(default=dict, blank=True, verbose_name="Détails")

    class Meta:
        db_table  = 'logs'
        verbose_name = 'Log'
        ordering  = ['-timestamp']
        indexes   = [
            models.Index(fields=['action', 'timestamp']),
            models.Index(fields=['user', 'timestamp']),
        ]

    def __str__(self):
        return f"[{self.timestamp:%Y-%m-%d %H:%M}] {self.action} - {self.user}"
