from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('recruitment', '0009_analysecv_credibility_fields'),
    ]

    operations = [
        migrations.AddField(
            model_name='candidature',
            name='cv_update_count',
            field=models.PositiveSmallIntegerField(default=0, verbose_name='Nombre de mises à jour CV'),
        ),
    ]
