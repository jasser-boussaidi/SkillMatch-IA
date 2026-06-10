from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('recruitment', '0011_candidature_cv_version'),
    ]

    operations = [
        migrations.AddField(
            model_name='offreemploi',
            name='date_expiration',
            field=models.DateField(blank=True, null=True, verbose_name="Date d'expiration"),
        ),
        migrations.AlterField(
            model_name='offreemploi',
            name='statut',
            field=models.CharField(
                choices=[
                    ('brouillon', 'Brouillon'),
                    ('publiee', 'Publiée'),
                    ('expiree', 'Expirée'),
                    ('archivee', 'Archivée'),
                ],
                default='brouillon',
                max_length=20,
                verbose_name='Statut',
            ),
        ),
    ]
