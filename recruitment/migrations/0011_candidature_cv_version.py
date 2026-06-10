from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('recruitment', '0010_candidature_cv_update_count'),
    ]

    operations = [
        migrations.AddField(
            model_name='candidature',
            name='cv_version',
            field=models.PositiveIntegerField(default=1, verbose_name='Version du CV'),
        ),
    ]
