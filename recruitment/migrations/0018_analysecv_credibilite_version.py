from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('recruitment', '0017_candidature_preselectionnee_status'),
    ]

    operations = [
        migrations.AddField(
            model_name='analysecv',
            name='credibilite_cv_version',
            field=models.PositiveIntegerField(
                blank=True,
                null=True,
                verbose_name='Version CV utilisée pour la crédibilité',
            ),
        ),
        migrations.AddField(
            model_name='analysecv',
            name='credibilite_regles_version',
            field=models.PositiveSmallIntegerField(
                default=0,
                verbose_name='Version des règles de crédibilité appliquées',
            ),
        ),
    ]
