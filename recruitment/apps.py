from django.apps import AppConfig


class RecruitmentConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'recruitment'
    verbose_name = 'Recruitment'

    def ready(self):
        """Enregistre les signaux Django lors du démarrage de l'app"""
        import recruitment.signals  
