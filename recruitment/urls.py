from django.urls import path
from .views import (
    
    RegisterView,
    LoginView,
    LogoutView,
    UserProfileView,
    PasswordResetRequestView,
    PasswordResetConfirmView,
   
    UserListView,
    UserDetailView,
    
    OffreListCreateView,
    OffreDetailView,
    OffreStatutView,
    OffrePubliqueListView,
    
    UploadCVView,
    CandidatureListView,
    MesCandidaturesView,
    CandidatureAnalyseView,
    CandidatureScoreView,
    CandidatureCredibiliteView,
    CandidatureProfilView,
    CandidatureStatutUpdateView,
    OffreScoringView,
    RecruteurOffresPublieesView,
    OffreCandidaturesTableauView,
    OffreCandidaturesFilterView,
    OffreCandidaturesExportView,
    OffreCompetencesDisponiblesView,


    NotificationListView,
    NotificationMarkReadView,
    NotificationMarkAllReadView,

    LogListView,
    IAMetricsView,
)

urlpatterns = [
    
    path('register/',          RegisterView.as_view()),
    path('login/',             LoginView.as_view()),
    path('logout/',            LogoutView.as_view()),
    path('me/',                UserProfileView.as_view()),
    path('password-reset/', PasswordResetRequestView.as_view()),
    path('password-reset-confirm/<uidb64>/<token>/', PasswordResetConfirmView.as_view()),

   
    path('users/',             UserListView.as_view()),
    path('users/<int:pk>/',    UserDetailView.as_view()),

  
    path('offres/',                      OffreListCreateView.as_view()),   # GET / POST
    path('offres/public/',               OffrePubliqueListView.as_view()), # GET sans login
    path('offres/<int:pk>/',             OffreDetailView.as_view()),       # GET / PUT / DELETE
    path('offres/<int:pk>/status/',      OffreStatutView.as_view()),       # PATCH

   
    path('upload/',                      UploadCVView.as_view()),          # POST
    path('candidatures/',                CandidatureListView.as_view()),   # GET
    path('candidatures/me/',             MesCandidaturesView.as_view()),   # GET candidat
    path('candidatures/<int:pk>/analyse/', CandidatureAnalyseView.as_view()),  # GET
    path('candidatures/<int:pk>/score/',   CandidatureScoreView.as_view()),    # GET
    path('candidatures/<int:pk>/credibilite/', CandidatureCredibiliteView.as_view()),  # GET
    path('candidatures/<int:pk>/profil/', CandidatureProfilView.as_view()),  # GET - SPRINT 3
    path('candidatures/<int:pk>/status/', CandidatureStatutUpdateView.as_view()),  # PATCH - SPRINT 3
    path('offres/<int:pk>/scoring/',       OffreScoringView.as_view()),        # GET

    # Release 3 - Sprint 5 (tableau comparatif)
    path('offres/recruteur/publiees/',        RecruteurOffresPublieesView.as_view()),
    path('offres/<int:pk>/candidatures/tableau/', OffreCandidaturesTableauView.as_view()),
    path('offres/<int:pk>/candidatures/filter/',  OffreCandidaturesFilterView.as_view()),
    path('offres/<int:pk>/candidatures/competences/', OffreCompetencesDisponiblesView.as_view()),
    path('offres/<int:pk>/candidatures/export/',  OffreCandidaturesExportView.as_view()),



    # Release 4 - Sprint 8 : Notifications
    path('notifications/',                       NotificationListView.as_view()),       # GET
    path('notifications/<int:pk>/read/',         NotificationMarkReadView.as_view()),   # PATCH
    path('notifications/read-all/',              NotificationMarkAllReadView.as_view()), # POST


     # Release 4 - Sprint 9 : Supervision Admin
    path('logs/',                                 LogListView.as_view()),
    path('metrics/ia/',                           IAMetricsView.as_view()),
]