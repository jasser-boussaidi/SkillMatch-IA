from __future__ import annotations

import shutil
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError

from recruitment.services.cv_synthesizer import generate_dataset


class Command(BaseCommand):
    help = "Generate synthetic CV PDFs and a JSON manifest without inserting anything into the database."

    def add_arguments(self, parser):
        parser.add_argument(
            "--count",
            type=int,
            default=50,
            help="Number of CVs to generate.",
        )
        parser.add_argument(
            "--bad-ratio",
            type=float,
            default=0.4,
            help="Ratio of intentionally bad/inconsistent CVs (0.0 to 1.0).",
        )
        parser.add_argument(
            "--seed",
            type=int,
            default=None,
            help="Optional random seed for reproducible outputs.",
        )
        parser.add_argument(
            "--output-dir",
            type=str,
            default="generated_cvs",
            help="Directory where PDFs and JSON manifest will be written.",
        )
        parser.add_argument(
            "--clean",
            action="store_true",
            help="Delete existing output directory before generation.",
        )

    def handle(self, *args, **options):
        count = options["count"]
        bad_ratio = options["bad_ratio"]
        seed = options["seed"]
        output_dir = Path(options["output_dir"])
        clean = options["clean"]

        if count <= 0:
            raise CommandError("--count must be greater than 0.")

        if not 0 <= bad_ratio <= 1:
            raise CommandError("--bad-ratio must be between 0 and 1.")

        if clean and output_dir.exists():
            shutil.rmtree(output_dir)

        result = generate_dataset(count=count, output_dir=output_dir, bad_ratio=bad_ratio, seed=seed)

        self.stdout.write(self.style.SUCCESS("Synthetic CV dataset generated successfully."))
        self.stdout.write(f"Manifest: {result['manifest_path']}")
        self.stdout.write(f"PDF folder: {output_dir / 'pdf'}")
        self.stdout.write(f"Generated files: {len(result['pdf_paths'])}")
