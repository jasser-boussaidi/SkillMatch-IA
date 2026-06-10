from django.db import migrations, models


def backfill_annees_experience(apps, schema_editor):
    AnalyseCV = apps.get_model('recruitment', 'AnalyseCV')
    from recruitment.services.scoring_cv import calculer_annees_experience

    for analyse in AnalyseCV.objects.all().iterator():
        try:
            years = calculer_annees_experience(analyse)
            AnalyseCV.objects.filter(pk=analyse.pk).update(
                annees_experience=years if years > 0 else None
            )
        except Exception:
            continue


class Migration(migrations.Migration):

    dependencies = [
        ('recruitment', '0019_log_action_offre_statut_change'),
    ]

    operations = [
        migrations.AddField(
            model_name='analysecv',
            name='annees_experience',
            field=models.FloatField(
                blank=True,
                null=True,
                verbose_name="Années d'expérience estimées",
            ),
        ),
        migrations.RunPython(backfill_annees_experience, migrations.RunPython.noop),
    ]
