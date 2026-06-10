from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('recruitment', '0003_alter_candidature_options_alter_offreemploi_options_and_more'),
    ]

    operations = [
        migrations.AddField(
            model_name='offreemploi',
            name='experience',
            field=models.PositiveIntegerField(blank=True, null=True, verbose_name='Expérience (années)'),
        ),
        migrations.AddField(
            model_name='offreemploi',
            name='localisation',
            field=models.CharField(blank=True, default='', max_length=255, verbose_name='Localisation'),
        ),
        migrations.AddField(
            model_name='offreemploi',
            name='salaire_max',
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True, verbose_name='Salaire maximum'),
        ),
        migrations.AddField(
            model_name='offreemploi',
            name='salaire_min',
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=10, null=True, verbose_name='Salaire minimum'),
        ),
    ]
