

from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver
from django.template.defaultfilters import filesizeformat
from .models import Candidature, AnalyseCV, Notification
from django_q.tasks import async_task
import logging

logger = logging.getLogger(__name__)


@receiver(pre_save, sender=Candidature)
def track_cv_change(sender, instance, **kwargs):
    """Track whether the CV file actually changed for robust update handling."""
    if not instance.pk:
        instance._cv_changed = bool(instance.cv)
        if not getattr(instance, 'cv_version', None):
            instance.cv_version = 1
        return

    previous = sender.objects.filter(pk=instance.pk).values('cv', 'cv_version').first() or {}
    previous_cv = previous.get('cv') or ''
    previous_version = previous.get('cv_version') or 1
    current_cv = getattr(instance.cv, 'name', '') or ''
    instance._cv_changed = previous_cv != current_cv

    if instance._cv_changed and (instance.cv_version is None or instance.cv_version <= previous_version):
        instance.cv_version = previous_version + 1


@receiver(post_save, sender=Candidature)
def trigger_cv_analysis(sender, instance, created, **kwargs):
    """
    Signal déclenché après la sauvegarde d'une Candidature.
    
    Logique :
    - Si CRÉÉE : Crée un AnalyseCV et déclenche l'analyse
    - Si MODIFIÉE (CV re-uploadé) : Réinitialise l'analyse
    
    Args:
        sender: Candidature model
        instance: L'instance Candidature sauvegardée
        created: Boolean indiquant si c'est une création
    """
    
    # Éviter récursion sur simples updates de statut
    update_fields = kwargs.get('update_fields')
    if update_fields and set(update_fields).issubset({'statut'}):
        return

    # Vérifier que le CV est présent
    if not instance.cv:
        logger.warning(f"Candidature {instance.id} créée sans CV")
        return
    
    # Validation basique du fichier
    if not _validate_cv_file(instance.cv):
        instance.statut = Candidature.Statut.EN_ATTENTE
        instance.save(update_fields=['statut'])
        return
    
    try:
        if created:
            # CRÉATION : Créer un nouveau AnalyseCV
            logger.info(f"Signal: Créer analyse pour candidature {instance.id}")
            analyse, created_flag = AnalyseCV.objects.get_or_create(
                candidature=instance,
                defaults={'statut': AnalyseCV.Statut.EN_ATTENTE}
            )
            
            # Marquer EN_ANALYSE sans retrigger le signal
            if instance.statut == Candidature.Statut.EN_ATTENTE:
                Candidature.objects.filter(id=instance.id).update(statut=Candidature.Statut.EN_ANALYSE)

            # Lancer l'analyse en arrière-plan via Django-Q2 (Broker ORM)
            candidature_id  = instance.id
            expected_version = instance.cv_version
            analyse_id      = analyse.id
            
            async_task(
                'recruitment.signals._run_analysis_in_thread',
                candidature_id,
                analyse_id,
                expected_version
            )
            
        else:
            
            cv_changed = bool(getattr(instance, '_cv_changed', False)) or bool(update_fields and 'cv' in update_fields)
            if not cv_changed or not instance.cv:
                return

            analyse, _ = AnalyseCV.objects.get_or_create(
                candidature=instance,
                defaults={'statut': AnalyseCV.Statut.EN_ATTENTE}
            )

            logger.info(f"Signal: Réinitialiser analyse pour candidature {instance.id}")
            analyse.statut = AnalyseCV.Statut.EN_ATTENTE
            analyse.score_global = None
            analyse.score_competences = None
            analyse.score_experience = None
            analyse.annees_experience = None
            analyse.competences = []
            analyse.competences_matchees = []
            analyse.experiences = []
            analyse.formations = []
            analyse.texte_brut = ''
            analyse.recommandation = ''
            analyse.indice_credibilite = None
            analyse.incoherences_detectees = []
            analyse.credibilite_cv_version = None
            analyse.credibilite_regles_version = 0
            analyse.save()

            # Re-déclencher l'analyse en arrière-plan (CV modifié) via Django-Q2
            Candidature.objects.filter(id=instance.id).update(statut=Candidature.Statut.EN_ANALYSE)
            
            async_task(
                'recruitment.signals._run_analysis_in_thread',
                instance.id,
                analyse.id,
                instance.cv_version
            )
    
    except Exception as e:
        logger.error(f"Erreur signal AnalyseCV pour candidature {instance.id}: {e}")
        analyse = getattr(instance, 'analyse', None)
        if analyse is not None:
            analyse.statut = AnalyseCV.Statut.ECHEC
            analyse.save(update_fields=['statut'])


def _run_analysis_in_thread(candidature_id, analyse_id, expected_version):
  
    import django
    from django.db import connection

    try:
        # Récupérer les objets depuis la BD dans le contexte du thread
        candidature = Candidature.objects.select_related('offre', 'candidat').get(id=candidature_id)
        analyse = AnalyseCV.objects.get(id=analyse_id)
        _perform_cv_analysis(candidature, analyse, expected_version=expected_version)
    except Candidature.DoesNotExist:
        logger.error(f"Thread: Candidature {candidature_id} introuvable")
    except AnalyseCV.DoesNotExist:
        logger.error(f"Thread: AnalyseCV {analyse_id} introuvable")
    except Exception as e:
        logger.error(f"Thread: Erreur analyse candidature {candidature_id}: {e}", exc_info=True)
        try:
            AnalyseCV.objects.filter(id=analyse_id).update(statut=AnalyseCV.Statut.ECHEC)
        except Exception:
            pass
    finally:
       
        connection.close()


def _validate_cv_file(cv_file):
   
    if not cv_file:
        return False
    
  
    if not cv_file.name.lower().endswith('.pdf'):
        logger.warning(f"CV {cv_file.name} n'est pas un PDF")
        return False
    
    
    MAX_SIZE = 10 * 1024 * 1024
    if cv_file.size > MAX_SIZE:
        logger.warning(f"CV {cv_file.name} trop volumineux: {filesizeformat(cv_file.size)}")
        return False
    
    return True


def _perform_cv_analysis(candidature, analyse, expected_version=None):
    
    from recruitment.services.analyse_cv import analyser_cv
    from recruitment.services.credibility import calculer_credibilite
    from recruitment.services.scoring_cv import calculer_score
    from types import SimpleNamespace

    expected_version = expected_version or candidature.cv_version
    current_version = Candidature.objects.filter(id=candidature.id).values_list('cv_version', flat=True).first()
    if current_version != expected_version:
        logger.info(f"Analyse ignorée pour candidature {candidature.id}: version={current_version}, attendue={expected_version}")
        return


    try:
        # Étape 1 : Vérifier que l'analyse n'est pas déjà en cours via la BD
        current_statut = AnalyseCV.objects.filter(id=analyse.id).values_list('statut', flat=True).first()
        if current_statut == AnalyseCV.Statut.EN_COURS:
            logger.info(f"Analyse déjà EN_COURS pour candidature {candidature.id}, exécution ignorée")
            return

        # Marquer EN_COURS en BD (via update SQL direct, sans déclencher le signal post_save)
        AnalyseCV.objects.filter(id=analyse.id).update(statut=AnalyseCV.Statut.EN_COURS)

        # Étape 2 : Analyser le CV et calculer les scores
        analyse_data = analyser_cv(candidature)
        scores = calculer_score(SimpleNamespace(**analyse_data), candidature.offre)

        # Vérifier que le CV n'a pas changé entre-temps
        latest_version = Candidature.objects.filter(id=candidature.id).values_list('cv_version', flat=True).first()
        if latest_version != expected_version:
            logger.info(f"Résultat obsolète ignoré pour candidature {candidature.id}")
            return

        # Étape 3 : Préparer tous les champs sur l'objet en mémoire
        analyse.score_global        = scores.get('score_global', 0)
        analyse.score_competences   = scores.get('score_competences', 0)
        analyse.score_experience    = scores.get('score_experience', 0)
        analyse.annees_experience   = scores.get('annees_experience', 0)
        analyse.competences         = analyse_data.get('competences', [])
        analyse.experiences         = analyse_data.get('experiences', [])
        analyse.formations          = analyse_data.get('formations', [])
        analyse.competences_matchees = scores.get('competences_matchees', [])
        analyse.recommandation      = scores.get('recommandation', '')
        analyse.texte_brut          = analyse_data.get('texte_brut', '')

        # Étape 4 : Calculer la crédibilité sur l'objet en mémoire (texte_brut déjà rempli)
        from recruitment.services.credibility import actualiser_credibilite
        actualiser_credibilite(analyse, cv_version=expected_version)

        logger.info(
            f"Candidature {candidature.id} → score={analyse.score_global}, "
            f"credibilite={analyse.indice_credibilite}, "
            f"incoherences={analyse.incoherences_detectees}"
        )

        # Étape 5 : UNE SEULE sauvegarde finale avec statut=TERMINEE
        # C'est ICI que le signal post_save est déclenché, avec toutes les données prêtes
        analyse.statut = AnalyseCV.Statut.TERMINEE
        analyse.save()

        # Mettre à jour le statut de la candidature
        Candidature.objects.filter(id=candidature.id).update(statut=Candidature.Statut.EN_ANALYSE)
        logger.info(f" Analyse terminée pour candidature {candidature.id}")

    except FileNotFoundError as e:
        logger.error(f"CV non trouvé pour candidature {candidature.id}: {e}")
        AnalyseCV.objects.filter(id=analyse.id).update(statut=AnalyseCV.Statut.ECHEC)
        Candidature.objects.filter(id=candidature.id).update(statut=Candidature.Statut.EN_ATTENTE)

    except Exception as e:
        logger.error(f"Erreur analyse CV candidature {candidature.id}: {e}", exc_info=True)
        AnalyseCV.objects.filter(id=analyse.id).update(statut=AnalyseCV.Statut.ECHEC)
        Candidature.objects.filter(id=candidature.id).update(statut=Candidature.Statut.EN_ATTENTE)

@receiver(post_save, sender=Candidature)
def creer_analyse_cv(sender, instance, created, **kwargs):
    """Crée automatiquement un objet AnalyseCV vide lors d'une nouvelle candidature."""
    from .models import AnalyseCV
    if created:
        AnalyseCV.objects.get_or_create(candidature=instance)



@receiver(pre_save, sender=AnalyseCV)
def memoriser_statut_analyse_precedent(sender, instance, **kwargs):
    """Mémorise le statut avant sauvegarde pour détecter une vraie fin d'analyse."""
    if not instance.pk:
        instance._previous_statut = None
        return
    instance._previous_statut = (
        sender.objects.filter(pk=instance.pk).values_list('statut', flat=True).first()
    )


@receiver(post_save, sender=AnalyseCV)
def notifier_recruteur_analyse_terminee(sender, instance, **kwargs):
    """
    Crée une Notification pour le recruteur quand l'analyse CV passe à TERMINEE.
    """
    if instance.statut != AnalyseCV.Statut.TERMINEE:
        return

    # Ne pas re-notifier lors d'un recalcul (tableau comparatif, score expérience, etc.)
    if getattr(instance, '_previous_statut', None) == AnalyseCV.Statut.TERMINEE:
        return

    # Si score_global n'est pas encore calculé, on attend la prochaine sauvegarde
    if instance.score_global is None:
        return

    # Ignorer les mises à jour partielles (ex: recalcul crédibilité ou scores seuls)
    update_fields = kwargs.get('update_fields')
    if update_fields is not None:
        update_fields_set = set(update_fields)
        champs_secondaires = {
            'indice_credibilite', 'incoherences_detectees', 'updated_at',
            'score_global', 'score_competences', 'score_experience',
            'competences_matchees', 'recommandation',
            'competences', 'experiences', 'formations', 'statut',
        }
        if update_fields_set.issubset(champs_secondaires):
            return

    try:
        candidature = instance.candidature
        recruteur   = candidature.offre.recruteur
        candidat    = candidature.candidat

        # Lire les incohérences directement depuis l'instance sauvegardée
        incoherences = instance.incoherences_detectees or []
        
        # Détection plus robuste (insensible aux accents et à la casse)
        def contains_identity_alert(text):
            t = str(text).lower()
            return "identit" in t or "nom" in t or "prenom" in t or "identity" in t

        alerte_identite = any(contains_identity_alert(inc) for inc in incoherences)
        cv_version = candidature.cv_version

        logger.info(
            f"Signal notification: candidature={candidature.id}, "
            f"score={instance.score_global}, "
            f"cv_version={cv_version}, "
            f"alerte_identite={alerte_identite}, "
            f"incoherences={incoherences}"
        )

        # ANTI-DOUBLON : une seule notification par candidature + version de CV
        notif_deja_envoyee = Notification.objects.filter(
            destinataire=recruteur,
            type=Notification.Type.ANALYSE_TERMINEE,
            metadata__candidature_id=candidature.id,
            metadata__cv_version=cv_version,
        ).exists()

        if notif_deja_envoyee:
            logger.info(
                f"Notification déjà existante pour candidature {candidature.id} "
                f"(cv_version={cv_version}). Ignorée."
            )
            return

        # Construire le message
        message_texte = (
            f"L'analyse du CV de {candidat.first_name} {candidat.last_name} "
            f"pour le poste « {candidature.offre.titre} » est terminée. "
            f"Score global : {instance.score_global:.1f}/100."
        )
        if alerte_identite:
            message_texte += " ⚠️ Attention : Incohérence d'identité détectée."

        Notification.objects.create(
            destinataire=recruteur,
            type=Notification.Type.ANALYSE_TERMINEE,
            message=message_texte,
            metadata={
                'analyse_id':      instance.id,
                'candidature_id':  candidature.id,
                'offre_id':        candidature.offre.id,
                'cv_version':      cv_version,
                'score_global':    instance.score_global,
                'alerte_identite': alerte_identite,
            }
        )
        logger.info(f" Notification créée pour candidature {candidature.id} (alerte={alerte_identite})")

    except Exception as e:
        logger.error(f"Erreur création notification: {e}", exc_info=True)



