from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('recruitment', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='OffreEmploi',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True)),
                ('titre', models.CharField(max_length=255)),
                ('description', models.TextField()),
                ('competences_requises', models.JSONField(default=list)),
                ('statut', models.CharField(
                    choices=[('brouillon', 'Brouillon'), ('publie', 'Publié'), ('archive', 'Archivé')],
                    default='brouillon',
                    max_length=20,
                )),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('updated_at', models.DateTimeField(auto_now=True)),
                ('recruteur', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='offres',
                    to='recruitment.user',
                    limit_choices_to={'role': 'recruteur'},
                )),
            ],
            options={
                'db_table': 'offres_emploi',
                'ordering': ['-created_at'],
            },
        ),
        migrations.CreateModel(
            name='Candidature',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True)),
                ('cv_fichier', models.FileField(upload_to='cvs/')),
                ('cv_nom', models.CharField(max_length=255)),
                ('cv_taille', models.PositiveIntegerField()),
                ('statut', models.CharField(
                    choices=[('recue', 'Reçue'), ('en_cours', "En cours d'analyse"), ('acceptee', 'Acceptée'), ('rejetee', 'Rejetée')],
                    default='recue',
                    max_length=20,
                )),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('candidat', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='candidatures',
                    to='recruitment.user',
                    limit_choices_to={'role': 'candidat'},
                )),
                ('offre', models.ForeignKey(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='candidatures',
                    to='recruitment.offreemploi',
                )),
            ],
            options={
                'db_table': 'candidatures',
                'ordering': ['-created_at'],
            },
        ),
        migrations.AlterUniqueTogether(
            name='candidature',
            unique_together={('candidat', 'offre')},
        ),
    ]