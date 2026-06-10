#  SkillMatch IA - Système de Recrutement Intelligent

**SkillMatch IA** est une plateforme de recrutement intelligente qui utilise le Traitement du Langage Naturel (NLP) pour analyser, scorer et vérifier la crédibilité des candidatures, tout en laissant la décision finale au recruteur humain.

---



### Backend
```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

### Django-Q2 Cluster (Indispensable pour l'analyse IA)
```bash
python manage.py qcluster
```

---



##  Comptes de Test

| Rôle | Email | Mot de passe |
|---|---|---|
| **Recruteur** | recruteur@test.com | test123 |
| **Candidat** | candidat@test.com | test123 |

---

##  Flux de l'Application

1. **Publication** : Le recruteur crée une offre avec les compétences requises.
2. **Candidature** : Le candidat postule et télécharge son CV (PDF).
3. **Analyse IA** : Extraction NLP via **Spacy** + calcul de score **TF-IDF**.
4. **Vérification** : Détection automatique des incohérences et fraudes d'identité.
5. **Alerte** : Notification du recruteur via **Simple Polling**.
6. **Décision** : Le recruteur consulte le tableau comparatif et valide le profil.

---

##  Pipeline IA

- **Extraction** : PyPDF2 → Texte brut.
- **NLP** : Spacy → Extraction des compétences, expériences et formations.
- **Matching** : TF-IDF + Similarité Cosinus → Score de pertinence 0-100%.
- **Crédibilité** : 5 niveaux de vérification automatique :
  -  Cohérence temporelle des dates.
  -  Justification des compétences par l'expérience.
  -  Adéquation Formation vs Expérience.
  -  Analyse de la durée de carrière.
  -  Vérification d'identité (Nom CV vs Profil).

---

##  Architecture & Performance

### Traitement Asynchrone (Django-Q2 + Broker ORM)
- L'upload du CV déclenche une tâche en file d'attente.
- Le cluster Django-Q2 traite l'analyse lourde en arrière-plan.
- L'utilisation du broker ORM de Django-Q2 évite d'installer un service Redis externe, simplifiant grandement le déploiement local (Windows) et cloud.
- Le serveur principal reste disponible et réactif immédiatement.

### Notifications (Simple Polling)
- Le Frontend interroge l'API toutes les 5 secondes.
- **Choix technique** : Robustesse et simplicité de mise en œuvre pour ce cas d'usage.

---

##  Stack Technologique

| Couche | Technologies |
|---|---|
| **Frontend** | React (Vite), Bootstrap, Axios |
| **Backend** | Django REST Framework (Python) |
| **Base de données** | PostgreSQL (Neon Cloud) |
| **Asynchrone** | Django-Q2 (Broker ORM) |
| **IA & NLP** | Spacy, Scikit-learn, PyPDF2 |
| **Déploiement** | Render, Neon |
| **Versioning** | Git, GitHub |

---

##  Structure du Projet

*   **/backend** : Configuration globale du serveur Django.
*   **/recruitment** : Application principale (Modèles, API, Logiciels IA).
*   **/frontend** : Source React (Composants, Pages, Contextes).
*   **/media** : Stockage des CV téléchargés et rapports générés.
