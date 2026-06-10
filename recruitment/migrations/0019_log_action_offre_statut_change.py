from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('recruitment', '0018_analysecv_credibilite_version'),
    ]

    operations = [
        migrations.AlterField(
            model_name='log',
            name='action',
            field=models.CharField(
                choices=[
                    ('login', 'Connexion'),
                    ('logout', 'Déconnexion'),
                    ('candidature_depot', 'Dépôt candidature'),
                    ('offre_creation', 'Création offre'),
                    ('offre_modification', 'Modification offre'),
                    ('offre_statut_change', 'Changement statut offre'),
                    ('analyse_lancee', 'Analyse lancée'),
                    ('analyse_terminee', 'Analyse terminée'),
                    ('statut_change', 'Changement statut'),
                    ('export', 'Export données'),
                    ('api_request', 'Requête API'),
                ],
                max_length=30,
                verbose_name='Action',
            ),
        ),
    ]
