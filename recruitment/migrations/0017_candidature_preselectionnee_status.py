from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('recruitment', '0016_user_adresse_user_date_naissance_user_poste_and_more'),
    ]

    operations = [
        migrations.AlterField(
            model_name='candidature',
            name='statut',
            field=models.CharField(
                choices=[
                    ('en_attente', 'En attente'),
                    ('en_analyse', 'En analyse'),
                    ('preselectionnee', 'Présélectionnée'),
                    ('acceptee', 'Acceptée'),
                    ('refusee', 'Refusée'),
                ],
                default='en_attente',
                max_length=20,
                verbose_name='Statut',
            ),
        ),
    ]
