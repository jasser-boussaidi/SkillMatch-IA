from django.test import TestCase
from django.core.files.uploadedfile import SimpleUploadedFile
from datetime import timedelta
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework import status
from types import SimpleNamespace
from unittest.mock import patch
from .models import User, OffreEmploi, Candidature, AnalyseCV, Notification, Log
from .services.analyse_cv import analyser_cv


# ======================================================
#  SETUP COMMUN
# ======================================================

class BaseTestCase(TestCase):
    def setUp(self):
        self.client = APIClient()

        # Créer un admin
        self.admin = User.objects.create_user(
            email        = 'admin@test.com',
            password     = 'admin123',
            first_name   = 'Admin',
            last_name    = 'Test',
            role         = User.Role.ADMIN,
            is_staff     = True,
            is_superuser = True,
        )

        # Créer un recruteur
        self.recruteur = User.objects.create_user(
            email      = 'recruteur@test.com',
            password   = 'recruteur123',
            first_name = 'Alice',
            last_name  = 'Martin',
            role       = User.Role.RECRUTEUR,
        )

        # Créer un candidat
        self.candidat = User.objects.create_user(
            email      = 'candidat@test.com',
            password   = 'candidat123',
            first_name = 'Bob',
            last_name  = 'Dupont',
            role       = User.Role.CANDIDAT,
        )

    # ── Helpers tokens ────────────────────────────────
    def get_token(self, user_or_email, password=None):
        if hasattr(user_or_email, 'email'):
            email = user_or_email.email
            
            if password is None:
                if user_or_email.role == User.Role.ADMIN: password = 'admin123'
                elif user_or_email.role == User.Role.RECRUTEUR: password = 'recruteur123'
                else: password = 'candidat123'
        else:
            email = user_or_email
            
        response = self.client.post('/api/login/', {
            'email': email, 'password': password
        })
        return response.data.get('access')

    def auth_as_admin(self):
        token = self.get_token('admin@test.com', 'admin123')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def auth_as_recruteur(self):
        token = self.get_token('recruteur@test.com', 'recruteur123')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

    def auth_as_candidat(self):
        token = self.get_token('candidat@test.com', 'candidat123')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')

   
    def creer_offre(self, titre='Dev Django', statut='brouillon', date_expiration=None, recruteur=None):
        if recruteur is None:
            recruteur = self.recruteur
        return OffreEmploi.objects.create(
            recruteur            = recruteur,
            titre                = titre,
            description          = 'Poste backend Python',
            competences_requises = ['Python', 'Django'],
            statut               = statut,
            date_expiration      = date_expiration,
        )

    def creer_candidature(self, offre, candidat=None):
        if candidat is None:
            candidat = self.candidat
        cv = self.faux_pdf()
        return Candidature.objects.create(
            candidat = candidat,
            offre = offre,
            cv = cv,
        )

    def faux_pdf(self, nom='cv.pdf'):
        return SimpleUploadedFile(nom, b"%PDF-1.4 contenu test", content_type="application/pdf")


# ======================================================
#  SPRINT 1 — REGISTER
# ======================================================

class RegisterTest(BaseTestCase):

    def test_register_succes(self):
        """Inscription avec données valides → 201"""
        res = self.client.post('/api/register/', {
            'email': 'nouveau@test.com', 'password': 'pass1234', 'password_confirm': 'pass1234',
            'first_name': 'Nouveau', 'last_name': 'User', 'role': 'candidat'
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertIn('user', res.data)

    def test_register_email_existant(self):
        """Email déjà utilisé → 400"""
        res = self.client.post('/api/register/', {
            'email': 'candidat@test.com', 'password': 'pass1234', 'password_confirm': 'pass1234',
            'first_name': 'Test', 'last_name': 'Test', 'role': 'candidat'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_password_court(self):
        """Password moins de 6 caractères → 400"""
        res = self.client.post('/api/register/', {
            'email': 'test2@test.com', 'password': '123', 'password_confirm': '123',
            'first_name': 'Test', 'last_name': 'Test', 'role': 'candidat'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_email_invalide(self):
        """Email invalide → 400"""
        res = self.client.post('/api/register/', {
            'email': 'pasunemail', 'password': 'pass1234', 'password_confirm': 'pass1234',
            'first_name': 'Test', 'last_name': 'Test', 'role': 'candidat'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_recruteur_sans_entreprise(self):
        """Recruteur sans entreprise → 400"""
        res = self.client.post('/api/register/', {
            'email': 'recruteur_sans_entreprise@test.com', 'password': 'pass1234', 'password_confirm': 'pass1234',
            'first_name': 'Rec', 'last_name': 'NoCompany', 'role': 'recruteur'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('entreprise', res.data)

    def test_register_recruteur_avec_entreprise(self):
        """Recruteur avec entreprise → 201"""
        res = self.client.post('/api/register/', {
            'email': 'recruteur_entreprise@test.com', 'password': 'pass1234', 'password_confirm': 'pass1234',
            'first_name': 'Rec', 'last_name': 'WithCompany', 'role': 'recruteur',
            'entreprise': 'SkillMatch'
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['user']['entreprise'], 'SkillMatch')

    def test_register_password_confirm_mismatch(self):
        """Password et confirmation différents → 400"""
        res = self.client.post('/api/register/', {
            'email': 'mismatch@test.com',
            'password': 'pass1234',
            'password_confirm': 'pass12345',
            'first_name': 'Mismatch',
            'last_name': 'User',
            'role': 'candidat'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password_confirm', res.data)


# ======================================================
#  SPRINT 1 — LOGIN
# ======================================================

class LoginTest(BaseTestCase):

    def test_login_succes(self):
        """Login correct → 200 + tokens"""
        res = self.client.post('/api/login/', {
            'email': 'candidat@test.com', 'password': 'candidat123'
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('access', res.data)
        self.assertIn('refresh', res.data)

    def test_login_mauvais_password(self):
        """Mauvais mot de passe → 400"""
        res = self.client.post('/api/login/', {
            'email': 'candidat@test.com', 'password': 'mauvaispass'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_login_email_inexistant(self):
        """Email inexistant → 400"""
        res = self.client.post('/api/login/', {
            'email': 'inexistant@test.com', 'password': 'pass1234'
        })
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)


class MeEndpointTest(BaseTestCase):

    def test_me_returns_real_user_profile(self):
        """L'API /me/ renvoie le profil réel issu du serveur."""
        self.auth_as_candidat()
        res = self.client.get('/api/me/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['email'], 'candidat@test.com')
        self.assertEqual(res.data['role'], User.Role.CANDIDAT)

    def test_me_requires_authentication(self):
        """L'API /me/ refuse l'accès sans token."""
        self.client.credentials()
        res = self.client.get('/api/me/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_me_patch_updates_profile(self):
        """L'API /me/ accepte PATCH pour mettre à jour le profil connecté."""
        self.auth_as_recruteur()
        res = self.client.patch('/api/me/', {
            'first_name': 'Alice2',
            'entreprise': 'TechFlow 2',
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['first_name'], 'Alice2')
        self.assertEqual(res.data['entreprise'], 'TechFlow 2')


# ======================================================
#  SPRINT 1 — LOGOUT
# ======================================================

class LogoutTest(BaseTestCase):

    def test_logout_succes(self):
        """Logout avec refresh token valide → 200"""
        login = self.client.post('/api/login/', {
            'email': 'candidat@test.com', 'password': 'candidat123'
        })
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {login.data["access"]}')
        res = self.client.post('/api/logout/', {'refresh': login.data['refresh']})
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_logout_sans_token(self):
        """Logout sans être connecté → 401"""
        res = self.client.post('/api/logout/', {'refresh': 'faketoken'})
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)


# ======================================================
#  SPRINT 1 — CRUD UTILISATEURS (Admin)
# ======================================================

class UserCRUDTest(BaseTestCase):

    def test_liste_users_admin(self):
        """Admin peut voir la liste → 200"""
        self.auth_as_admin()
        res = self.client.get('/api/users/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('results', res.data)
        self.assertIn('stats', res.data)

    def test_liste_users_pagination_et_filtre(self):
        """Pagination + recherche sur la liste utilisateurs admin."""
        self.auth_as_admin()
        res = self.client.get('/api/users/?page=1&page_size=1&role=candidat')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(res.data['count'], 1)
        self.assertEqual(len(res.data['results']), 1)
        self.assertEqual(res.data['results'][0]['role'], 'candidat')
        self.assertIn('total', res.data['stats'])

    def test_liste_users_candidat_refuse(self):
        """Candidat ne peut pas voir la liste → 403"""
        self.auth_as_candidat()
        res = self.client.get('/api/users/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_ajouter_user_admin(self):
        """Admin peut ajouter un user → 201"""
        self.auth_as_admin()
        res = self.client.post('/api/users/', {
            'email': 'nouveau2@test.com', 'password': 'pass1234',
            'first_name': 'Nouveau', 'last_name': 'User', 'role': 'recruteur',
            'entreprise': 'SkillMatch'
        })
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

    def test_modifier_user_admin(self):
        """Admin peut modifier un user → 200"""
        self.auth_as_admin()
        res = self.client.put(f'/api/users/{self.candidat.id}/', {
            'first_name': 'NouveauPrenom'
        })
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_supprimer_user_admin(self):
        """Admin peut supprimer un user → 200"""
        self.auth_as_admin()
        res = self.client.delete(f'/api/users/{self.candidat.id}/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_supprimer_user_inexistant(self):
        """Supprimer un user inexistant → 404"""
        self.auth_as_admin()
        res = self.client.delete('/api/users/9999/')
        self.assertEqual(res.status_code, status.HTTP_404_NOT_FOUND)


# ======================================================
#  SPRINT 2 — OFFRES D'EMPLOI
# ======================================================

class OffreTest(BaseTestCase):

    def test_creer_offre_brouillon(self):
        """Recruteur crée une offre → statut brouillon par défaut"""
        self.auth_as_recruteur()
        res = self.client.post('/api/offres/', {
            'titre': 'Dev Python',
            'description': 'Backend Django',
            'competences_requises': ['Python'],
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data['statut'], 'brouillon')

    def test_candidat_ne_peut_pas_creer_offre(self):
        """Candidat ne peut pas créer d'offre → 403"""
        self.auth_as_candidat()
        res = self.client.post('/api/offres/', {
            'titre': 'Test', 'description': 'x', 'competences_requises': []
        }, format='json')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_publier_offre(self):
        """Recruteur peut publier son offre brouillon → statut publiee"""
        self.auth_as_recruteur()
        offre = self.creer_offre()
        res = self.client.patch(
            f'/api/offres/{offre.id}/status/',
            {'statut': 'publiee'}, format='json'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['statut'], 'publiee')

    def test_archiver_offre_publiee(self):
        """Recruteur peut archiver une offre publiée"""
        self.auth_as_recruteur()
        offre = self.creer_offre(statut='publiee')
        res = self.client.patch(
            f'/api/offres/{offre.id}/status/',
            {'statut': 'archivee'}, format='json'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_transition_invalide(self):
        """Transition archivee → publiee non autorisée → 400"""
        self.auth_as_recruteur()
        offre = self.creer_offre(statut='archivee')
        res = self.client.patch(
            f'/api/offres/{offre.id}/status/',
            {'statut': 'publiee'}, format='json'
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_offres_publiques_sans_login(self):
        """Offres publiées accessibles sans authentification"""
        self.creer_offre(statut='publiee')
        self.client.credentials()  # reset auth
        res = self.client.get('/api/offres/public/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)

    def test_offre_expiree_devient_invisible_publiquement(self):
        """Une offre arrivée à expiration devient expirée et n'apparaît plus publiquement."""
        offre = self.creer_offre(
            statut='publiee',
            date_expiration=timezone.localdate() - timedelta(days=1),
        )
        self.client.credentials()
        res = self.client.get('/api/offres/public/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 0)

        offre.refresh_from_db()
        self.assertEqual(offre.statut, OffreEmploi.Statut.EXPIREE)

    def test_recruteur_voit_seulement_ses_offres(self):
        """Un recruteur ne voit pas les offres d'un autre recruteur"""
        autre_recruteur = User.objects.create_user(
            email='autre@test.com', password='pass123',
            first_name='Autre', last_name='Rec', role='recruteur'
        )
        OffreEmploi.objects.create(
            recruteur=autre_recruteur, titre='Offre autre',
            description='...', competences_requises=[]
        )
        self.auth_as_recruteur()
        res = self.client.get('/api/offres/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 0)  # aucune offre pour ce recruteur


# ======================================================
#  SPRINT 2 — UPLOAD CV + CANDIDATURES
# ======================================================

class UploadCVTest(BaseTestCase):

    def setUp(self):
        super().setUp()
        self.offre_publie = self.creer_offre(statut='publiee')

    def test_upload_pdf_valide(self):
        """Candidat uploade un PDF valide → 201"""
        self.auth_as_candidat()
        res = self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': self.offre_publie.id
        }, format='multipart')
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)

    def test_upload_fichier_non_pdf(self):
        """Fichier non-PDF refusé → 400"""
        self.auth_as_candidat()
        fichier = SimpleUploadedFile("cv.docx", b"contenu", content_type="application/msword")
        res = self.client.post('/api/upload/', {
            'cv': fichier, 'offre_id': self.offre_publie.id
        }, format='multipart')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_upload_offre_non_publiee(self):
        """Candidature sur offre brouillon refusée → 400"""
        self.auth_as_candidat()
        offre_brouillon = self.creer_offre(statut='brouillon')
        res = self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': offre_brouillon.id
        }, format='multipart')
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_cv_update_allowed_until_limit(self):
        """Candidat peut mettre à jour son CV deux fois pour la même offre."""
        self.auth_as_candidat()
        res1 = self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': self.offre_publie.id
        }, format='multipart')
        res2 = self.client.post('/api/upload/', {
            'cv': self.faux_pdf('cv2.pdf'), 'offre_id': self.offre_publie.id
        }, format='multipart')

        self.assertEqual(res1.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res2.status_code, status.HTTP_200_OK)

        candidature = Candidature.objects.get(candidat=self.candidat, offre=self.offre_publie)
        # Limite = 1 dépôt + 1 update = 2 au total (cv_update_count = 1)
        self.assertEqual(candidature.cv_update_count, 1)

    def test_cv_update_refused_when_limit_reached(self):
        """La 3e mise à jour (au-delà de la limite) est refusée."""
        self.auth_as_candidat()
        self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': self.offre_publie.id
        }, format='multipart')
        self.client.post('/api/upload/', {
            'cv': self.faux_pdf('cv2.pdf'), 'offre_id': self.offre_publie.id
        }, format='multipart')
        self.client.post('/api/upload/', {
            'cv': self.faux_pdf('cv3.pdf'), 'offre_id': self.offre_publie.id
        }, format='multipart')

        # Le 3ème upload doit être refusé (400)
        res = self.client.post('/api/upload/', {
            'cv': self.faux_pdf('cv4.pdf'), 'offre_id': self.offre_publie.id
        }, format='multipart')

        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_recruteur_consulte_candidatures(self):
        """Recruteur voit les candidatures reçues pour ses offres → 200"""
        self.auth_as_candidat()
        self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': self.offre_publie.id
        }, format='multipart')
        self.auth_as_recruteur()
        res = self.client.get('/api/candidatures/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(len(res.data['results']), 1)

    def test_recruteur_recherche_candidatures(self):
        """Recruteur peut filtrer les candidatures par nom ou poste"""
        self.auth_as_candidat()
        self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': self.offre_publie.id
        }, format='multipart')
        self.auth_as_recruteur()

        res = self.client.get('/api/candidatures/?search=Bob')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 1)
        self.assertIn('Bob', res.data['results'][0]['candidat_nom'])

        res = self.client.get('/api/candidatures/?search=inexistant')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 0)

    def test_candidat_ne_peut_pas_voir_candidatures(self):
        """Candidat ne peut pas accéder à /api/candidatures/ → 403"""
        self.auth_as_candidat()
        res = self.client.get('/api/candidatures/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_recruteur_ne_peut_pas_uploader(self):
        """Recruteur ne peut pas uploader un CV → 403"""
        self.auth_as_recruteur()
        res = self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': self.offre_publie.id
        }, format='multipart')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)


# ======================================================
#  SPRINT 3 — SERVICE ANALYSE CV (PIPELINE)
# ======================================================

class AnalyseCvServiceTest(TestCase):

    def _fake_candidature(self):
        return SimpleNamespace(cv=SimpleNamespace(path='fake_cv.pdf'))

    def test_pipeline_structured_cv_rule_first(self):
        """CV structuré: extraction rule-based suffisante, sans fallback NLP."""
        texte = """
        Compétences
        Python Django REST API PostgreSQL Docker Kubernetes Git CI/CD React TypeScript SQL
        Parcours Professionnel
        2022 - 2024 | Développeur Backend | ACME
        Développement API et microservices
        2020 - 2022 | Software Engineer | BetaTech
        Conception services cloud et pipelines CI/CD
        Formations
        Master en Data Science - Université de Tunis
        Licence en Informatique - ISET
        """

        with patch('recruitment.services.analyse_cv.extraire_texte_pdf', return_value=texte):
            result = analyser_cv(self._fake_candidature())

        self.assertEqual(result.get('pipeline', {}).get('mode'), 'rule_first')
        self.assertIn('Python', result.get('competences', []))
        self.assertGreaterEqual(len(result.get('experiences', [])), 1)
        self.assertGreaterEqual(len(result.get('formations', [])), 1)

    def test_pipeline_noisy_ocr_uses_nlp_fallback(self):
        """CV bruité/OCR: fallback NLP activé si l'extraction initiale est faible."""
        texte = """
        Profil
        devloper backend and cloud platforms
        skils
        pyhton djngo node
        expreince
        worked on enterprise systems and apis
        """

        with patch('recruitment.services.analyse_cv.extraire_texte_pdf', return_value=texte):
            result = analyser_cv(self._fake_candidature())

        self.assertTrue(result.get('pipeline', {}).get('fallback_nlp_used'))
        self.assertEqual(result.get('pipeline', {}).get('mode'), 'rule_first_with_nlp_fallback')
        self.assertIn('nlp_competences_added', result.get('pipeline', {}))

    def test_pipeline_mixed_fr_en_keeps_formations(self):
        """CV mix FR/EN: doit garder les formations et compétences clés."""
        texte = """
        Skills
        Python, SQL, React
        Experience
        2021 - 2023 | Software Engineer | TechCorp
        Built APIs and dashboards
        Formation
        Licence en Informatique
        Master in Computer Science
        """

        with patch('recruitment.services.analyse_cv.extraire_texte_pdf', return_value=texte):
            result = analyser_cv(self._fake_candidature())

        competences = result.get('competences', [])
        formations = result.get('formations', [])
        self.assertTrue(any('Python' == c for c in competences))
        self.assertGreaterEqual(len(formations), 1)

    def test_pipeline_alternate_headers_are_detected(self):
        """CV avec headers alternatifs: career history et cursus académique doivent être détectés."""
        texte = """
        Career History
        2021 - 2024 | Software Engineer | TechCorp
        Built APIs and dashboards
        Cursus Académique
        Master en Informatique - ESPRIT
        Skills
        Python, Django, SQL
        """

        with patch('recruitment.services.analyse_cv.extraire_texte_pdf', return_value=texte):
            result = analyser_cv(self._fake_candidature())

        self.assertGreaterEqual(len(result.get('experiences', [])), 1)
        self.assertGreaterEqual(len(result.get('formations', [])), 1)
        self.assertIn(
            result.get('pipeline', {}).get('mode'),
            ['rule_first', 'rule_first_with_nlp_fallback'],
        )

    def test_pipeline_date_only_fallback_recovers_experience(self):
        """CV sparse: si on a seulement des lignes datées, le fallback doit reconstruire au moins une expérience."""
        texte = """
        Skills
        Python SQL
        2019 - 2021 | Developer | Alpha
        2022 - 2024 | Engineer | Beta
        """

        with patch('recruitment.services.analyse_cv.extraire_texte_pdf', return_value=texte):
            result = analyser_cv(self._fake_candidature())

        self.assertGreaterEqual(len(result.get('experiences', [])), 1)
        self.assertTrue(result.get('pipeline', {}).get('fallback_nlp_used'))

    def test_pipeline_filters_period_only_placeholder_experience(self):
        """Ne doit pas garder une expérience vide de type 'Poste/Entreprise non précisés' avec seulement une période."""
        texte = """
        Expériences
        2022 - 2024 | Développeur Senior | ACME
        Conception d'API et maintenance applicative.
        Période: 2024 - 2024 Description: Changement rapide entre missions courtes.
        Formations
        Licence en Informatique
        Skills
        Python Django
        """

        with patch('recruitment.services.analyse_cv.extraire_texte_pdf', return_value=texte):
            result = analyser_cv(self._fake_candidature())

        experiences = result.get('experiences', [])
        self.assertTrue(any('développeur senior' in str(exp.get('poste', '')).lower() for exp in experiences))

        malformed = [
            exp for exp in experiences
            if not str(exp.get('poste', '')).strip()
            and not str(exp.get('entreprise', '')).strip()
            and str(exp.get('periode', '')).strip() == '2024 - 2024'
        ]
        self.assertEqual(malformed, [])

    def test_pipeline_parses_labeled_experience_blocks(self):
        """Les blocs explicites Poste/Entreprise/Période/Description doivent rester structurés."""
        texte = """
        Expériences
        Poste: Développeur Senior
        Entreprise: BlueWave Labs
        Période: 2024 - 2024
        Description: Changement rapide de carrière sans rapport clair entre missions et compétences.
        Poste: Chef de projet
        Entreprise: BlueWave Labs
        Période: 2025 - 2025
        Description: Expérience mentionnée sans outils ni livrables précis.
        Formations
        Licence en Informatique
        Skills
        Python Django
        """

        with patch('recruitment.services.analyse_cv.extraire_texte_pdf', return_value=texte):
            result = analyser_cv(self._fake_candidature())

        experiences = result.get('experiences', [])
        self.assertTrue(any('développeur senior' in str(exp.get('poste', '')).lower() for exp in experiences))
        self.assertTrue(any('chef de projet' in str(exp.get('poste', '')).lower() for exp in experiences))
        self.assertTrue(any('bluewave labs' in str(exp.get('entreprise', '')).lower() for exp in experiences))
        self.assertTrue(any(str(exp.get('periode', '')).strip() == '2024 - 2024' for exp in experiences))
        self.assertTrue(any(str(exp.get('periode', '')).strip() == '2025 - 2025' for exp in experiences))


class TableauComparatifApiTest(BaseTestCase):

    def setUp(self):
        super().setUp()
        self.auth_as_recruteur()
        self.offre_ia = OffreEmploi.objects.create(
            recruteur=self.recruteur,
            titre='Ingénieur IA (H/F)',
            description='ML et data',
            competences_requises=['Python', 'Docker', 'PostgreSQL'],
            statut='publiee',
        )
        self.offre_django = OffreEmploi.objects.create(
            recruteur=self.recruteur,
            titre='Développeur Django',
            description='Backend Django',
            competences_requises=['Django', 'REST'],
            statut='publiee',
        )

        self._create_candidature_with_analysis(
            first_name='Ahmed',
            last_name='Ben Ali',
            offre=self.offre_ia,
            score=79.0,
            competences=['Python', 'Docker'],
            experience='3 ans',
        )
        self._create_candidature_with_analysis(
            first_name='Jasser',
            last_name='Boussaidi',
            offre=self.offre_ia,
            score=82.0,
            competences=['PostgreSQL', 'Docker', 'Python'],
            experience='3 ans',
        )
        self._create_candidature_with_analysis(
            first_name='Alice',
            last_name='Test',
            offre=self.offre_ia,
            score=55.0,
            competences=['SQL'],
            experience='8 ans',
        )

    def _create_candidature_with_analysis(self, first_name, last_name, offre, score, competences, experience):
        import re
        years_match = re.search(r'(\d+)', str(experience or ''))
        annees_experience = float(years_match.group(1)) if years_match else 0.0

        candidate = User.objects.create_user(
            email=f"{first_name.lower()}.{last_name.lower().replace(' ', '')}@test.com",
            password='test12345',
            first_name=first_name,
            last_name=last_name,
            role=User.Role.CANDIDAT,
        )
        candidature = Candidature.objects.create(
            candidat=candidate,
            offre=offre,
            cv=self.faux_pdf(f"{first_name.lower()}_{last_name.lower().replace(' ', '_')}.pdf"),
            statut=Candidature.Statut.EN_ANALYSE,
        )
        AnalyseCV.objects.update_or_create(
            candidature=candidature,
            defaults={
                'statut': AnalyseCV.Statut.TERMINEE,
                'score_global': score,
                'score_competences': score,
                'score_experience': score,
                'annees_experience': annees_experience,
                'competences': competences,
                'competences_matchees': competences,
                'experiences': [{'poste': 'Dev', 'duree': experience}],
                'formations': ['Master IA'],
            }
        )
        return candidature

    def test_offres_publiees_recruteur(self):
        res = self.client.get('/api/offres/recruteur/publiees/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 2)

    def test_tableau_pagination_and_sort(self):
        res = self.client.get(
            f'/api/offres/{self.offre_ia.id}/candidatures/tableau/?page=1&page_size=2&sort_by=score&order=desc'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 3)
        self.assertEqual(len(res.data['results']), 2)
        self.assertGreaterEqual(res.data['results'][0]['score_ia'], res.data['results'][1]['score_ia'])

    def test_tableau_sort_experience(self):
        res = self.client.get(
            f'/api/offres/{self.offre_ia.id}/candidatures/tableau/?page=1&page_size=10&sort_by=experience&order=desc'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        experiences = [row['experience'] for row in res.data['results']]
        self.assertEqual(experiences[0], '8 ans')
        self.assertIn(experiences[-1], {'3 ans', 'N/A'})

    def test_tableau_filter_query(self):
        res = self.client.get(
            f'/api/offres/{self.offre_ia.id}/candidatures/filter/?q=Jasser'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 1)
        self.assertIn('Jasser', res.data['results'][0]['candidat_nom'])

    def test_tableau_filter_competence(self):
        res = self.client.get(
            f'/api/offres/{self.offre_ia.id}/candidatures/filter/?competence=PostgreSQL'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 1)
        self.assertIn('Jasser', res.data['results'][0]['candidat_nom'])

    def test_competences_disponibles_par_offre(self):
        res = self.client.get(
            f'/api/offres/{self.offre_ia.id}/candidatures/competences/'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['offre_id'], self.offre_ia.id)
        self.assertGreaterEqual(res.data['count'], 1)
        self.assertIn('Python', res.data['competences'])

    def test_export_csv(self):
        res = self.client.get(
            f'/api/offres/{self.offre_ia.id}/candidatures/export/?export_format=csv'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('text/csv', res['Content-Type'])
        self.assertIn('offre_', res['Content-Disposition'])

    def test_export_pdf(self):
        res = self.client.get(
            f'/api/offres/{self.offre_ia.id}/candidatures/export/?export_format=pdf'
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn('application/pdf', res['Content-Type'])


class CredibiliteApiTest(BaseTestCase):

    def setUp(self):
        super().setUp()
        self.auth_as_recruteur()
        self.offre = OffreEmploi.objects.create(
            recruteur=self.recruteur,
            titre='Développeur Django',
            description='Backend Python',
            competences_requises=['Python', 'Django'],
            statut='publiee',
        )

    def _create_candidature_with_analysis(self, email_suffix, texte_brut, competences, experiences, formations):
        candidate = User.objects.create_user(
            email=f'cred-{email_suffix}@test.com',
            password='test12345',
            first_name='Cred',
            last_name=email_suffix.title(),
            role=User.Role.CANDIDAT,
        )

        from unittest.mock import patch as _patch
        with _patch('recruitment.signals._perform_cv_analysis', return_value=None):
            candidature = Candidature.objects.create(
                candidat=candidate,
                offre=self.offre,
                cv=self.faux_pdf(f'cred_{email_suffix}.pdf'),
            )

        analyse = candidature.analyse
        analyse.statut = AnalyseCV.Statut.TERMINEE
        analyse.texte_brut = texte_brut
        analyse.competences = competences
        analyse.experiences = experiences
        analyse.formations = formations
        analyse.score_global = 72.0
        analyse.save()
        return candidature

    def test_credibilite_cv_coherent(self):
        candidature = self._create_candidature_with_analysis(
            'coherent',
            texte_brut='Nom: Cred Coherent. Formation 2018-2020 Master en informatique. Experience 2020-2023 Developer Python Django.',
            competences=['Python', 'Django'],
            experiences=[{'poste': 'Developer Python Django', 'periode': '2020 - 2023', 'description': 'API Django et Python'}],
            formations=[{'formation': 'Master en informatique 2018 - 2020'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(res.data['indice_credibilite'], 80)
        self.assertEqual(res.data['incoherences_detectees'], [])

    def test_credibilite_recalcule_si_cv_version_change(self):
        """Nouveau CV : l'indice doit être recalculé, pas réutiliser l'ancien."""
        candidature = self._create_candidature_with_analysis(
            'cvversion',
            texte_brut='Nom: Cred Cvversion. Formation 2018-2020 Master. Experience 2020-2023 Developer Python Django.',
            competences=['Python', 'Django'],
            experiences=[{'poste': 'Developer', 'periode': '2020 - 2023', 'description': 'Python Django'}],
            formations=[{'formation': 'Master 2018 - 2020'}],
        )
        analyse = candidature.analyse
        analyse.credibilite_cv_version = 1
        analyse.credibilite_regles_version = 2
        analyse.indice_credibilite = 99.0
        analyse.incoherences_detectees = []
        analyse.save(update_fields=[
            'credibilite_cv_version', 'credibilite_regles_version',
            'indice_credibilite', 'incoherences_detectees',
        ])

        candidature.cv_version = 2
        candidature.save(update_fields=['cv_version'])

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        analyse.refresh_from_db()
        self.assertEqual(analyse.credibilite_cv_version, 2)
        self.assertNotEqual(analyse.indice_credibilite, 99.0)

    def test_credibilite_identite_plafond_strict(self):
        """Alerte identité : crédibilité fortement pénalisée et plafonnée."""
        candidature = self._create_candidature_with_analysis(
            'identityfail',
            texte_brut=(
                'Jean Martin. Formation 2018-2020 Master en informatique. '
                'Experience 2020-2023 Developer Python Django avec API REST.'
            ),
            competences=['Python', 'Django'],
            experiences=[{'poste': 'Developer Python Django', 'periode': '2020 - 2023', 'description': 'API Django'}],
            formations=[{'formation': 'Master en informatique 2018 - 2020'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertLessEqual(res.data['indice_credibilite'], 35)
        self.assertTrue(res.data.get('alerte_identite'))
        incoherences = ' '.join(res.data['incoherences_detectees'])
        self.assertIn('Alerte Identité', incoherences)

    def test_credibilite_dates_inverses(self):
        candidature = self._create_candidature_with_analysis(
            'incoherent',
            texte_brut='Experience 2024-2022 puis Formation 2021-2020 et stage 2026-2025.',
            competences=['Python', 'Docker'],
            experiences=[{'poste': 'Developer', 'periode': '2024 - 2022', 'description': 'Projet Python'}],
            formations=[{'formation': 'Licence en informatique 2021 - 2020'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertLess(res.data['indice_credibilite'], 100)
        self.assertTrue(len(res.data['incoherences_detectees']) >= 1)

    def test_credibilite_persisted_in_analysis(self):
        candidature = self._create_candidature_with_analysis(
            'persisted',
            texte_brut='Formation 2017-2019. Experience 2019-2023.',
            competences=['Python'],
            experiences=[{'poste': 'Dev', 'periode': '2019 - 2023', 'description': 'Python Django'}],
            formations=[{'formation': 'Licence 2017 - 2019'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        analyse = Candidature.objects.get(pk=candidature.id).analyse
        self.assertIsNotNone(analyse.indice_credibilite)
        self.assertIsInstance(analyse.incoherences_detectees, list)

    def test_credibilite_allows_stage_before_graduation_without_false_positive(self):
        candidature = self._create_candidature_with_analysis(
            'stage-ok',
            texte_brut='Formation 2019-2023 Master. Experience stage 2022-2022 puis Experience 2023-2025.',
            competences=['Python', 'Django'],
            experiences=[
                {'poste': 'Stage développeur', 'periode': '2022 - 2022', 'description': 'Python Django'},
                {'poste': 'Développeur backend', 'periode': '2023 - 2025', 'description': 'API Django Python'},
            ],
            formations=[{'formation': 'Master informatique 2019 - 2023'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        incoherences = ' '.join(res.data['incoherences_detectees'])
        self.assertNotIn('Expérience professionnelle antérieure au diplôme', incoherences)

    def test_credibilite_detects_missing_declared_skill(self):
        candidature = self._create_candidature_with_analysis(
            'skill-mismatch',
            texte_brut='Formation 2018-2020. Experience 2021-2025 développeur backend Python.',
            competences=['Python', 'Kubernetes'],
            experiences=[{'poste': 'Développeur backend', 'periode': '2021 - 2025', 'description': 'Python Django REST API'}],
            formations=[{'formation': 'Master informatique 2018 - 2020'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        incoherences = ' '.join(res.data['incoherences_detectees'])
        self.assertIn('Competences non retrouvees dans les experiences', incoherences)

    def test_credibilite_detects_career_gap(self):
        candidature = self._create_candidature_with_analysis(
            'career-gap',
            texte_brut='Experience 2015-2017 puis Experience 2023-2024 avec longue interruption.',
            competences=['Python', 'Django'],
            experiences=[
                {'poste': 'Développeur backend', 'periode': '2015 - 2017', 'description': 'Python Django'},
                {'poste': 'Développeur backend', 'periode': '2023 - 2024', 'description': 'API Django Python'},
            ],
            formations=[{'formation': 'Licence informatique 2011 - 2014'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        incoherences = ' '.join(res.data['incoherences_detectees'])
        self.assertIn('Gap de carriere detecte', incoherences)

    def test_credibilite_detects_role_skill_incoherence(self):
        candidature = self._create_candidature_with_analysis(
            'role-skills',
            texte_brut='Experience 2020-2024 AI Engineer orienté front sans stack data.',
            competences=['HTML', 'CSS', 'Figma'],
            experiences=[
                {'poste': 'AI Engineer', 'periode': '2020 - 2024', 'description': 'Conception interfaces HTML CSS Figma'}
            ],
            formations=[{'formation': 'Master informatique 2018 - 2020'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        incoherences = ' '.join(res.data['incoherences_detectees'])
        self.assertIn('Competences possiblement incoherentes avec le poste', incoherences)

    def test_credibilite_detects_unreadable_experience_periods(self):
        candidature = self._create_candidature_with_analysis(
            'period-unreadable',
            texte_brut='Experience developpeur backend avec periode non precisee.',
            competences=['Python', 'Django'],
            experiences=[
                {'poste': 'Developpeur backend', 'periode': 'depuis longtemps', 'description': 'API Django Python'}
            ],
            formations=[{'formation': 'Licence informatique 2018 - 2021'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        incoherences = ' '.join(res.data['incoherences_detectees'])
        self.assertIn('Periodes temporelles absentes ou illisibles dans le CV', incoherences)

    def test_credibilite_overlap_flexible_role_is_lower_severity(self):
        candidature = self._create_candidature_with_analysis(
            'overlap-flexible',
            texte_brut='Experience 2021-2023 Developpeur backend full-time. Experience 2022-2023 Freelance API Python.',
            competences=['Python', 'Django'],
            experiences=[
                {'poste': 'Developpeur backend', 'periode': '2021 - 2023', 'description': 'Python Django REST API'},
                {'poste': 'Freelance consultant', 'periode': '2022 - 2023', 'description': 'Mission Python Django API'},
            ],
            formations=[{'formation': 'Licence informatique 2017 - 2020'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        incoherences = ' '.join(res.data['incoherences_detectees'])
        self.assertIn('Chevauchement potentiellement legitime', incoherences)

    def test_credibilite_overlap_full_time_stays_strict(self):
        candidature = self._create_candidature_with_analysis(
            'overlap-strict',
            texte_brut='Experience 2021-2023 Developpeur backend. Experience 2022-2024 Lead backend.',
            competences=['Python', 'Django'],
            experiences=[
                {'poste': 'Developpeur backend', 'periode': '2021 - 2023', 'description': 'Python Django REST API'},
                {'poste': 'Lead backend engineer', 'periode': '2022 - 2024', 'description': 'Architecture backend Python Django'},
            ],
            formations=[{'formation': 'Licence informatique 2016 - 2020'}],
        )

        res = self.client.get(f'/api/candidatures/{candidature.id}/credibilite/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        incoherences = ' '.join(res.data['incoherences_detectees'])
        self.assertIn('Chevauchement de periodes detecte', incoherences)


# ======================================================
#  SPRINT 7 — PROFIL DÉTAILLÉ & DÉCISION
# ======================================================

class ProfilCandidatApiTest(BaseTestCase):
    """Tests API pour profil détaillé et mise à jour statut candidature"""

    def test_profil_candidat_recruteur_auth_required(self):
        """ Accès refusé sans authentification"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)

        res = self.client.get(f'/api/candidatures/{candidature.id}/profil/')
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_profil_candidat_recruteur_only(self):
        """ Candidat ne peut pas voir le profil"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        
        # Candidat essaie d'accéder
        token = self.get_token(self.candidat)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        
        res = self.client.get(f'/api/candidatures/{candidature.id}/profil/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_profil_candidat_recruteur_autre_offre(self):
        """ Recruteur ne voit le profil que pour ses candidatures"""
        recruteur2 = User.objects.create_user(
            email='recruteur2@test.com', password='test123',
            first_name='Charlie', last_name='Durand', role=User.Role.RECRUTEUR
        )
        
        offre = self.creer_offre('Développeur Python')  # Offre du recruteur 1
        offre_recruteur2 = self.creer_offre('Développeur Java', recruteur=recruteur2)
        candidature = self.creer_candidature(offre_recruteur2)
        
        # Recruteur 1 essaie d'accéder à la candidature de recruteur 2
        token = self.get_token(self.recruteur)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        
        res = self.client.get(f'/api/candidatures/{candidature.id}/profil/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_profil_candidat_affiche_donnees_completes(self):
        """ Récupère profil avec analyse complète"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        
        # Mettre à jour l'analyse déjà créée par le signal
        analyse = candidature.analyse
        analyse.score_global=85.5
        analyse.score_competences=90
        analyse.score_experience=80
        analyse.indice_credibilite=88
        analyse.incoherences_detectees=['Gap de carrière > 1 an']
        analyse.competences_matchees=['Python', 'Django']
        analyse.competences=['Python', 'Django', 'SQL']
        analyse.experiences=[
            {'poste': 'Développeur backend', 'periode': '2022-2024', 'duree': '2 ans'},
            {'poste': 'Développeur frontend', 'periode': '2020-2022', 'duree': '2 ans'}
        ]
        analyse.formations=[
            {'diplome': 'Master Informatique', 'école': 'Université Paris', 'année': '2020'}
        ]
        analyse.save()
        
        token = self.get_token(self.recruteur)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        
        res = self.client.get(f'/api/candidatures/{candidature.id}/profil/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        
        data = res.data
        self.assertEqual(data['candidat_nom'], 'Bob Dupont')
        self.assertEqual(data['candidat_email'], 'candidat@test.com')
        self.assertEqual(data['score_global'], 85.5)
        self.assertEqual(data['score_competences'], 90.0)
        self.assertEqual(data['score_experience'], 80.0)
        self.assertEqual(data['indice_credibilite'], 88.0)
        self.assertEqual(data['incoherences_detectees'], ['Gap de carrière > 1 an'])
        self.assertEqual(len(data['competences_matchees']), 2)
        self.assertEqual(len(data['experiences']), 2)
        self.assertEqual(len(data['formations']), 1)

    def test_profil_candidat_sans_analyse(self):
        """ Profil fonctionne même sans analyse"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        # Aucune analyse créée
        
        token = self.get_token(self.recruteur)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        
        res = self.client.get(f'/api/candidatures/{candidature.id}/profil/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        
        data = res.data
        self.assertEqual(data['candidat_nom'], 'Bob Dupont')
        self.assertIsNone(data['score_global'])
        self.assertEqual(data['competences_matchees'], [])

    def test_statut_candidature_authentification_required(self):
        """ Mise à jour statut require authentification"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        
        res = self.client.patch(f'/api/candidatures/{candidature.id}/status/', {'statut': 'acceptee'})
        self.assertEqual(res.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_statut_candidature_recruteur_only(self):
        """ Candidat ne peut pas modifier le statut"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        
        token = self.get_token(self.candidat)
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {token}')
        
        res = self.client.patch(f'/api/candidatures/{candidature.id}/status/', {'statut': 'acceptee'})
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)


# ======================================================
#  RELEASE 4 — NOTIFICATIONS & LOGS & METRICS
# ======================================================

class NotificationTest(BaseTestCase):
    def test_notification_created_on_candidature(self):
        """Un dépôt de candidature doit créer une notification pour le recruteur."""
        offre = self.creer_offre(statut='publiee')
        self.auth_as_candidat()
        
        # Simuler un upload
        self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': offre.id
        }, format='multipart')
        
        # On simule manuellement le succès de l'analyse pour déclencher le signal de notification
        analyse = Candidature.objects.get(offre=offre).analyse
        analyse.statut = AnalyseCV.Statut.TERMINEE
        analyse.score_global = 75.0
        analyse.save()
        
        # Vérifier qu'une notification de type ANALYSE_TERMINEE existe
        notif = Notification.objects.filter(
            destinataire=self.recruteur,
            type=Notification.Type.ANALYSE_TERMINEE
        ).exists()
        self.assertTrue(notif, "La notification d'analyse terminée n'a pas été créée.")

    def test_notification_pas_de_renotification_recalcul_score(self):
        """Un recalcul de score sur analyse déjà terminée ne doit pas recréer de notification."""
        offre = self.creer_offre(statut='publiee')
        self.auth_as_candidat()
        self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': offre.id
        }, format='multipart')

        analyse = Candidature.objects.get(offre=offre).analyse
        analyse.statut = AnalyseCV.Statut.TERMINEE
        analyse.score_global = 70.0
        analyse.score_competences = 70.0
        analyse.score_experience = 60.0
        analyse.save()

        count_before = Notification.objects.filter(
            destinataire=self.recruteur,
            metadata__candidature_id=analyse.candidature_id,
        ).count()

        analyse.score_global = 72.0
        analyse.score_experience = 65.0
        analyse.save(update_fields=['score_global', 'score_experience'])

        count_after = Notification.objects.filter(
            destinataire=self.recruteur,
            metadata__candidature_id=analyse.candidature_id,
        ).count()
        self.assertEqual(count_before, count_after)

    def test_notification_pas_de_doublon_meme_analyse(self):
        """Une seconde sauvegarde TERMINEE ne doit pas créer de doublon."""
        offre = self.creer_offre(statut='publiee')
        self.auth_as_candidat()
        self.client.post('/api/upload/', {
            'cv': self.faux_pdf(), 'offre_id': offre.id
        }, format='multipart')

        analyse = Candidature.objects.get(offre=offre).analyse
        analyse.statut = AnalyseCV.Statut.TERMINEE
        analyse.score_global = 75.0
        analyse.save()

        analyse.score_global = 75.0
        analyse.save()

        count = Notification.objects.filter(
            destinataire=self.recruteur,
            type=Notification.Type.ANALYSE_TERMINEE,
            metadata__candidature_id=analyse.candidature_id,
        ).count()
        self.assertEqual(count, 1)

    def test_notification_api_list(self):
        """Le recruteur peut lister ses notifications."""
        offre = self.creer_offre(statut='publiee')
        Notification.objects.create(
            destinataire=self.recruteur,
            message="Test notification",
            type="info"
        )
        self.auth_as_recruteur()
        res = self.client.get('/api/notifications/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)

    def test_notification_list_dedupe_et_mark_read_groupe(self):
        """Doublons historiques : liste fusionnée, marquer lu affecte tout le groupe."""
        meta = {'candidature_id': 42, 'cv_version': 1}
        n1 = Notification.objects.create(
            destinataire=self.recruteur,
            message="Analyse v1",
            type=Notification.Type.ANALYSE_TERMINEE,
            lu=False,
            metadata=meta,
        )
        Notification.objects.create(
            destinataire=self.recruteur,
            message="Analyse v1 doublon",
            type=Notification.Type.ANALYSE_TERMINEE,
            lu=True,
            metadata=meta,
        )
        self.auth_as_recruteur()

        res = self.client.get('/api/notifications/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertFalse(res.data[0]['lu'])

        res_read = self.client.patch(f'/api/notifications/{n1.id}/read/')
        self.assertEqual(res_read.status_code, status.HTTP_200_OK)

        self.assertEqual(
            Notification.objects.filter(
                destinataire=self.recruteur,
                metadata__candidature_id=42,
                lu=False,
            ).count(),
            0,
        )

        res_after = self.client.get('/api/notifications/')
        self.assertEqual(len(res_after.data), 1)
        self.assertTrue(res_after.data[0]['lu'])

class MiddlewareLoggingTest(BaseTestCase):
    def test_middleware_records_api_request(self):
        """Le middleware doit enregistrer les requêtes API authentifiées dans la table Log."""
        self.auth_as_recruteur()
        # Faire une requête de type POST (qui doit être loggée)
        self.client.post('/api/offres/', {
            'titre': 'Test Log', 'description': '...', 'competences_requises': []
        }, format='json')
        
        # Vérifier qu'un log est créé avec le bon chemin
        log = Log.objects.filter(user=self.recruteur).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.details['path'], '/api/offres/')

    def test_resolve_action_offre_status_vs_modification(self):
        from recruitment.middleware import _resolve_action

        self.assertEqual(
            _resolve_action('PATCH', '/api/offres/12/status/'),
            'offre_statut_change',
        )
        self.assertEqual(
            _resolve_action('PUT', '/api/offres/12/'),
            'offre_modification',
        )
        self.assertEqual(
            _resolve_action('PATCH', '/api/candidatures/5/status/'),
            'statut_change',
        )

    def test_auth_paths_are_not_logged(self):
        from recruitment.middleware import _is_auth_path

        self.assertTrue(_is_auth_path('/api/logout/'))
        self.assertTrue(_is_auth_path('/api/logout'))
        self.assertTrue(_is_auth_path('/api/login/'))
        self.assertFalse(_is_auth_path('/api/offres/'))

        self.auth_as_recruteur()
        Log.objects.all().delete()
        self.client.post('/api/logout/', {'refresh': 'invalid-token'})
        self.assertEqual(Log.objects.count(), 0)

    def test_logs_exclut_actions_auth(self):
        self.auth_as_admin()
        Log.objects.create(user=self.candidat, action='logout')
        Log.objects.create(user=self.candidat, action='login')
        Log.objects.create(user=self.candidat, action='candidature_depot')

        res = self.client.get('/api/logs/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(res.data['results'][0]['action'], 'candidature_depot')


class LogListViewTest(BaseTestCase):
    def setUp(self):
        super().setUp()
        Log.objects.create(user=self.candidat, action='candidature_depot')
        Log.objects.create(user=self.recruteur, action='offre_creation')
        Log.objects.create(user=self.recruteur, action='api_request')

    def test_logs_reserves_aux_admins(self):
        self.auth_as_recruteur()
        res = self.client.get('/api/logs/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)

    def test_logs_liste_paginee_sans_api_request(self):
        self.auth_as_admin()
        res = self.client.get('/api/logs/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 2)
        actions = [row['action'] for row in res.data['results']]
        self.assertNotIn('api_request', actions)

    def test_logs_recherche_par_nom(self):
        self.auth_as_admin()
        res = self.client.get('/api/logs/?search=Bob')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(res.data['results'][0]['user_role'], 'candidat')

    def test_logs_filtre_role_et_action(self):
        self.auth_as_admin()
        res = self.client.get('/api/logs/?role=recruteur&action=offre_creation')
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data['count'], 1)
        self.assertEqual(res.data['results'][0]['action'], 'offre_creation')


class AdminMetricsTest(BaseTestCase):
    def test_metrics_api_admin_only(self):
        """Seul l'admin peut accéder aux métriques IA."""
        self.auth_as_recruteur()
        res = self.client.get('/api/metrics/ia/')
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        
        self.auth_as_admin()
        res = self.client.get('/api/metrics/ia/')
        self.assertEqual(res.status_code, status.HTTP_200_OK)

    def test_metrics_calculation(self):
        """Vérifie que les calculs de métriques (avg score, counts) sont corrects."""
        offre = self.creer_offre()
        c1 = self.creer_candidature(offre)
        # L'objet AnalyseCV est déjà créé par le signal post_save de Candidature
        # On le récupère et on le met à jour pour simuler une analyse terminée
        analyse = c1.analyse
        analyse.statut = AnalyseCV.Statut.TERMINEE
        analyse.score_global = 80.0
        analyse.indice_credibilite = 90.0
        analyse.incoherences_detectees = []
        analyse.save()
        
        self.auth_as_admin()
        res = self.client.get('/api/metrics/ia/')
        self.assertEqual(res.data['total_analyses'], 1)
        self.assertEqual(res.data['score_matching_moyen'], 80.0)
        self.assertIn('performance_data', res.data)

    def test_statut_candidature_transition_valide(self):
        """ Transition EN_ATTENTE → ACCEPTEE autorisée"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        self.assertEqual(candidature.statut, Candidature.Statut.EN_ATTENTE)
        
        self.auth_as_recruteur()
        
        res = self.client.patch(f'/api/candidatures/{candidature.id}/status/', {'statut': 'acceptee'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        
        candidature.refresh_from_db()
        self.assertEqual(candidature.statut, Candidature.Statut.ACCEPTEE)

    def test_statut_candidature_transition_en_analyse(self):
        """ Transition EN_ATTENTE → EN_ANALYSE autorisée"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        
        self.auth_as_recruteur()
        
        res = self.client.patch(f'/api/candidatures/{candidature.id}/status/', {'statut': 'en_analyse'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        
        candidature.refresh_from_db()
        self.assertEqual(candidature.statut, Candidature.Statut.EN_ANALYSE)

    def test_statut_candidature_transition_refusee(self):
        """ Transition EN_ATTENTE → REFUSEE autorisée"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        
        self.auth_as_recruteur()
        
        res = self.client.patch(f'/api/candidatures/{candidature.id}/status/', {'statut': 'refusee'})
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        
        candidature.refresh_from_db()
        self.assertEqual(candidature.statut, Candidature.Statut.REFUSEE)

    def test_statut_candidature_pas_retour_arriere(self):
        """ Pas de retour arrière : ACCEPTEE → REFUSEE interdite"""
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        candidature.statut = Candidature.Statut.ACCEPTEE
        candidature.save()
        
        self.auth_as_recruteur()
        
        res = self.client.patch(f'/api/candidatures/{candidature.id}/status/', {'statut': 'refusee'})
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        
        candidature.refresh_from_db()
        self.assertEqual(candidature.statut, Candidature.Statut.ACCEPTEE)

    def test_statut_candidature_acces_refuse_autre_recruteur(self):
        """ Recruteur ne peut modifier que ses candidatures"""
        recruteur2 = User.objects.create_user(
            email='recruteur2@test.com', password='test123',
            first_name='Charlie', last_name='Durand', role=User.Role.RECRUTEUR
        )
        
        offre_recruteur2 = self.creer_offre('Développeur Java', recruteur=recruteur2)
        candidature = self.creer_candidature(offre_recruteur2)
        
        # Recruteur 1 essaie de modifier le statut
        self.auth_as_recruteur()
        
        res = self.client.patch(f'/api/candidatures/{candidature.id}/status/', {'statut': 'acceptee'})
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)


# ======================================================
#  SCORE EXPÉRIENCE & SHORTLIST
# ======================================================

class ScoringExperienceTest(BaseTestCase):
    def test_score_experience_avec_exigence_offre(self):
        from types import SimpleNamespace
        from .services.scoring_cv import calculer_score

        offre = self.creer_offre('Dev Python')
        offre.experience = 5
        offre.save(update_fields=['experience'])

        analyse = SimpleNamespace(
            competences=['Python', 'Django'],
            texte_brut='Developpeur Python avec 6 ans d experience',
            experiences=[{'poste': 'Dev Python', 'periode': '2018-2024', 'description': '6 ans'}],
        )

        scores = calculer_score(analyse, offre)

        self.assertGreater(scores['score_experience'], 0)
        self.assertLessEqual(scores['score_experience'], 100)
        self.assertGreater(scores['score_global'], 0)

    def test_score_experience_sans_exigence_offre(self):
        from types import SimpleNamespace
        from .services.scoring_cv import calculer_score

        offre = self.creer_offre('Dev Python')
        analyse = SimpleNamespace(
            competences=['Python'],
            texte_brut='Developpeur Python',
            experiences=[{'poste': 'Dev', 'description': '3 ans d experience'}],
        )

        scores = calculer_score(analyse, offre)
        self.assertEqual(scores['score_experience'], 30.0)


class PreselectionStatutTest(BaseTestCase):
    def test_transition_en_analyse_vers_preselectionnee(self):
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        candidature.statut = Candidature.Statut.EN_ANALYSE
        candidature.save(update_fields=['statut'])

        self.auth_as_recruteur()

        res = self.client.patch(
            f'/api/candidatures/{candidature.id}/status/',
            {'statut': 'preselectionnee'},
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        candidature.refresh_from_db()
        self.assertEqual(candidature.statut, Candidature.Statut.PRESELECTIONNEE)

    def test_transition_preselectionnee_vers_acceptee(self):
        offre = self.creer_offre('Développeur Python')
        candidature = self.creer_candidature(offre)
        candidature.statut = Candidature.Statut.PRESELECTIONNEE
        candidature.save(update_fields=['statut'])

        self.auth_as_recruteur()

        res = self.client.patch(
            f'/api/candidatures/{candidature.id}/status/',
            {'statut': 'acceptee'},
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        candidature.refresh_from_db()
        self.assertEqual(candidature.statut, Candidature.Statut.ACCEPTEE)