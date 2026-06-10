from __future__ import annotations

import json
import random
from dataclasses import dataclass
from datetime import date, timedelta
from pathlib import Path
from typing import Any

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

FIRST_NAMES = ["Adam", "Amine", "Yassine", "Sami", "Nour", "Ines", "Meriem", "Aya", "Sarra", "Rania", "Mehdi", "Khalil"]
LAST_NAMES = ["Ben Salah", "Trabelsi", "Mansouri", "Cherif", "Haddad", "Zouari", "Jaziri", "Bouzid", "Slama", "Dahmen"]
CITIES = ["Tunis", "Sfax", "Sousse", "Nabeul", "Monastir", "Ariana", "Bizerte", "Gabes"]

# French Data
ROLES_FR = [
    "Développeur Fullstack",
    "Développeur Backend",
    "Data Analyst",
    "UI/UX Designer",
    "DevOps Engineer",
    "QA Tester",
    "Product Owner",
]
DEGREES_FR = [
    "Licence en informatique",
    "Master en génie logiciel",
    "Master en data science",
    "Ingénierie informatique",
    "Licence en systèmes d'information",
]
PROJECTS_FR = [
    "Plateforme de recrutement intelligente",
    "Dashboard d'analyse RH",
    "Application de suivi des candidatures",
    "Outil de scoring CV",
    "Mini ERP pour PME",
]

# English Data
ROLES_EN = [
    "Fullstack Developer",
    "Backend Developer",
    "Data Analyst",
    "UI/UX Designer",
    "DevOps Engineer",
    "QA Tester",
    "Product Owner",
]
DEGREES_EN = [
    "Bachelor of Science in Computer Science",
    "Master of Science in Software Engineering",
    "Master in Data Science",
    "Computer Engineering Degree",
    "Bachelor in Information Systems",
]
PROJECTS_EN = [
    "Intelligent recruitment platform",
    "HR analysis dashboard",
    "Candidate tracking application",
    "CV scoring tool",
    "Mini ERP for SME",
]

COMPANIES = [
    "TechFlow Tunisia",
    "Digital Core",
    "BlueWave Labs",
    "SoftMind",
    "DataNest",
    "Nova Systems",
    "AlgoWorks",
]
SKILLS = [
    "Python", "Django", "REST API", "JavaScript", "React", "SQL", "PostgreSQL",
    "Git", "Linux", "Docker", "Figma", "Power BI", "Excel", "Node.js", "FastAPI",
]
SCHOOLS = [
    "ENSI", "ESPRIT", "ISIMS", "ISET Rades", "Faculté des sciences de Tunis", "Université de Sfax",
]
CERTIFICATIONS = [
    "AWS Cloud Practitioner",
    "Scrum Master",
    "Python for Data Analysis",
    "Google UX Design",
    "Docker Essentials",
]


@dataclass
class CVProfile:
    full_name: str
    email: str
    phone: str
    city: str
    headline: str
    summary: str
    education: list[dict[str, str]]
    experience: list[dict[str, str]]
    skills: list[str]
    certifications: list[str]
    projects: list[str]
    credibility_score: int
    flags: list[str]
    kind: str
    language: str = "fr"

    def to_dict(self) -> dict[str, Any]:
        return {
            "full_name": self.full_name,
            "email": self.email,
            "phone": self.phone,
            "city": self.city,
            "headline": self.headline,
            "summary": self.summary,
            "education": self.education,
            "experience": self.experience,
            "skills": self.skills,
            "certifications": self.certifications,
            "projects": self.projects,
            "credibility_score": self.credibility_score,
            "flags": self.flags,
            "kind": self.kind,
            "language": self.language,
        }

    @classmethod
    def from_dict(cls, d: dict[str, Any]) -> CVProfile:
        return cls(
            full_name=d["full_name"],
            email=d["email"],
            phone=d["phone"],
            city=d["city"],
            headline=d["headline"],
            summary=d["summary"],
            education=d["education"],
            experience=d["experience"],
            skills=d["skills"],
            certifications=d["certifications"],
            projects=d["projects"],
            credibility_score=d["credibility_score"],
            flags=d["flags"],
            kind=d["kind"],
            language=d.get("language", "fr"),
        )


def _random_date_range(years_back: int, min_months: int = 4, max_months: int = 24) -> tuple[str, str]:
    end_year = date.today().year - random.randint(0, max(1, years_back - 1))
    start_year = end_year - random.randint(0, 2)
    duration_months = random.randint(min_months, max_months)
    return f"{start_year}", f"{duration_months} mois"


def _experience_period_text(index: int) -> str:
    """Generate a readable, parser-friendly period string for the synthetic CVs."""
    current_year = date.today().year
    end_year = current_year - index
    start_year = end_year - random.randint(1, 3)
    if start_year < 2010:
        start_year = 2010 + random.randint(0, 4)
        end_year = max(start_year + 1, end_year)
    return f"{start_year} - {end_year}"


def _build_good_profile(index: int, first_name: str, last_name: str, language: str = "fr") -> CVProfile:
    full_name = f"{first_name} {last_name}"
    role = random.choice(ROLES_FR if language == "fr" else ROLES_EN)
    city = random.choice(CITIES)
    headline = f"{role} | {random.choice(['Python', 'JavaScript', 'SQL', 'Data'])}"
    skills = random.sample(SKILLS, k=5)
    education = [
        {
            "degree": random.choice(DEGREES_FR if language == "fr" else DEGREES_EN),
            "school": random.choice(SCHOOLS),
            "year": str(random.randint(2018, 2025)),
        }
    ]
    experience = [
        {
            "company": random.choice(COMPANIES),
            "role": role,
            "period": _experience_period_text(index),
            "description": f"Participation à un projet {random.choice(PROJECTS_FR).lower()} avec {', '.join(skills[:3])}." if language == "fr" else f"Participation in a {random.choice(PROJECTS_EN).lower()} project using {', '.join(skills[:3])}.",
        },
        {
            "company": random.choice(COMPANIES),
            "role": f"Junior {role}",
            "period": _experience_period_text(index + 1),
            "description": f"Développement d'API et amélioration de la qualité des livrables." if language == "fr" else "API development and quality enhancement of deliverables.",
        },
    ]
    certifications = random.sample(CERTIFICATIONS, k=2)
    projects = random.sample(PROJECTS_FR if language == "fr" else PROJECTS_EN, k=3)
    
    if language == "fr":
        summary = f"Profil cohérent orienté {role.lower()}, avec une progression logique entre formation, expériences et compétences techniques."
    else:
        summary = f"Consistent profile focused on {role.lower()}, showing logical career progression across education, experiences, and technical skills."
        
    credibility_score = random.randint(78, 96)
    flags = []

    return CVProfile(
        full_name=full_name,
        email=f"{first_name.lower()}.{last_name.lower().replace(' ', '.')}{index}@example.com",
        phone=f"+216 {random.randint(20, 99)} {random.randint(100, 999)} {random.randint(100, 999)}",
        city=city,
        headline=headline,
        summary=summary,
        education=education,
        experience=experience,
        skills=skills,
        certifications=certifications,
        projects=projects,
        credibility_score=credibility_score,
        flags=flags,
        kind="good",
        language=language,
    )


def _build_bad_profile(index: int, first_name: str, last_name: str, language: str = "fr") -> CVProfile:
    full_name = f"{first_name} {last_name}"
    role = random.choice(ROLES_FR if language == "fr" else ROLES_EN)
    city = random.choice(CITIES)
    skills = random.sample(SKILLS, k=4)
    flagged_skill = random.choice(["Cobol", "Fortran", "Assembly", "Blockchain Expert"])
    education = [
        {
            "degree": "Master en intelligence artificielle" if language == "fr" else "Master in Artificial Intelligence",
            "school": random.choice(SCHOOLS),
            "year": str(random.randint(2010, 2014)),
        },
        {
            "degree": "Licence en informatique" if language == "fr" else "Bachelor of Science in Computer Science",
            "school": random.choice(SCHOOLS),
            "year": str(random.randint(2016, 2024)),
        },
    ]
    experience = [
        {
            "company": random.choice(COMPANIES),
            "role": "Développeur Senior" if language == "fr" else "Senior Developer",
            "period": "2024 - 2024",
            "description": "Changement rapide de carrière sans rapport clair entre missions et compétences." if language == "fr" else "Frequent job hopping with no clear path or logic.",
        },
        {
            "company": random.choice(COMPANIES),
            "role": "Chef de projet" if language == "fr" else "Project Manager",
            "period": "2025 - 2025",
            "description": "Expérience mentionnée sans outils ni livrables précis." if language == "fr" else "Unclear role profile without any detailed tooling or results.",
        },
    ]
    certifications = [random.choice(CERTIFICATIONS)]
    projects = [
        "Refonte d'un portail RH interne" if language == "fr" else "Internal HR Portal Redesign",
        "Dashboard de suivi des candidatures" if language == "fr" else "Application Tracking Dashboard",
    ]
    
    if language == "fr":
        summary = "Professionnel polyvalent avec des expériences variées en développement et coordination projet."
        flags = [
            "Vérifier la cohérence diplôme/chronologie de carrière",
            "Vérifier le niveau de détail des expériences",
            "Vérifier la correspondance des compétences avec les missions",
            f"Point d'attention compétence: {flagged_skill}",
        ]
    else:
        summary = "Versatile professional with wide experiences in software development and project management."
        flags = [
            "Verify degree consistency and chronological order of career",
            "Verify the detail level of work experiences",
            "Verify skill matches against the specified responsibilities",
            f"Alert skill flag: {flagged_skill}",
        ]
        
    credibility_score = random.randint(18, 45)

    return CVProfile(
        full_name=full_name,
        email=f"{first_name.lower()}.{last_name.lower().replace(' ', '.')}{index + 500}@example.com",
        phone=f"+216 {random.randint(40, 59)} {random.randint(100, 999)} {random.randint(100, 999)}",
        city=city,
        headline=f"{role} | {random.choice(['Python', 'JavaScript', 'SQL', 'Data'])}",
        summary=summary,
        education=education,
        experience=experience,
        skills=skills + [flagged_skill],
        certifications=certifications,
        projects=projects,
        credibility_score=credibility_score,
        flags=flags,
        kind="bad",
        language=language,
    )


def generate_profiles(count: int, bad_ratio: float = 0.4, seed: int | None = None, excluded_names: set[str] | None = None) -> list[CVProfile]:
    if seed is not None:
        random.seed(seed)
    if excluded_names is None:
        excluded_names = set()

    all_name_pairs = [(first, last) for first in FIRST_NAMES for last in LAST_NAMES]
    # Filter out name pairs that are already generated
    all_name_pairs = [(first, last) for (first, last) in all_name_pairs if f"{first} {last}" not in excluded_names]

    if count > len(all_name_pairs):
        raise ValueError(
            f"Impossible de générer {count} profils avec des noms uniques. "
            f"Noms disponibles restants: {len(all_name_pairs)}."
        )

    random.shuffle(all_name_pairs)

    profiles: list[CVProfile] = []
    bad_count = int(round(count * bad_ratio))
    good_count = max(0, count - bad_count)

    for index in range(good_count):
        first_name, last_name = all_name_pairs[index]
        # Choose language (60% French, 40% English)
        lang = "en" if random.random() < 0.4 else "fr"
        profiles.append(_build_good_profile(index + 1, first_name, last_name, language=lang))

    for index in range(bad_count):
        first_name, last_name = all_name_pairs[good_count + index]
        lang = "en" if random.random() < 0.4 else "fr"
        profiles.append(_build_bad_profile(index + 1, first_name, last_name, language=lang))

    random.shuffle(profiles)
    return profiles


def write_manifest(profiles: list[CVProfile], output_dir: Path) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = output_dir / "manifest.json"
    manifest_path.write_text(
        json.dumps([profile.to_dict() for profile in profiles], ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return manifest_path


def _build_story(profile: CVProfile) -> list[Any]:
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "CVTitle",
        parent=styles["Title"],
        alignment=TA_CENTER,
        textColor=colors.HexColor("#137fec"),
        spaceAfter=6,
    )
    subtitle_style = ParagraphStyle(
        "CVSubtitle",
        parent=styles["Heading2"],
        alignment=TA_CENTER,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=12,
    )
    section_style = ParagraphStyle(
        "CVSection",
        parent=styles["Heading3"],
        textColor=colors.HexColor("#137fec"),
        spaceBefore=10,
        spaceAfter=6,
    )
    body_style = styles["BodyText"]
    body_style.leading = 14

    is_fr = profile.language == "fr"

    story: list[Any] = [
        Paragraph(profile.full_name, title_style),
        Paragraph(profile.headline, subtitle_style),
        Paragraph(f"Email: {profile.email}", body_style),
        Paragraph(f"Téléphone: {profile.phone}" if is_fr else f"Phone: {profile.phone}", body_style),
        Paragraph(f"Ville: {profile.city}" if is_fr else f"City: {profile.city}", body_style),
        Spacer(1, 10),
        Paragraph("Résumé" if is_fr else "Summary", section_style),
        Paragraph(profile.summary, body_style),
        Spacer(1, 4),
        Paragraph("Compétences" if is_fr else "Skills", section_style),
        Paragraph(("Compétences techniques: " if is_fr else "Technical Skills: ") + ", ".join(profile.skills), body_style),
        Spacer(1, 4),
        Paragraph("Formation" if is_fr else "Education", section_style),
    ]
    for item in profile.education:
        degree_label = "Diplôme" if is_fr else "Degree"
        school_label = "École" if is_fr else "School"
        year_label = "Année" if is_fr else "Year"
        story.append(
            Paragraph(
                f"{degree_label}: {item['degree']} | {school_label}: {item['school']} | {year_label}: {item['year']}",
                body_style,
            )
        )

    story.append(Paragraph("Expériences" if is_fr else "Experiences", section_style))

    for item in profile.experience:
        story.append(Paragraph(f"Poste: {item['role']}" if is_fr else f"Position: {item['role']}", body_style))
        story.append(Paragraph(f"Entreprise: {item['company']}" if is_fr else f"Company: {item['company']}", body_style))
        story.append(Paragraph(f"Période: {item['period']}" if is_fr else f"Period: {item['period']}", body_style))
        story.append(Paragraph(f"Description: {item['description']}", body_style))
        story.append(Spacer(1, 4))

    story.append(Paragraph("Certifications", section_style))
    for certification in profile.certifications:
        story.append(Paragraph(f"Certification: {certification}", body_style))
    story.append(Paragraph("Projets" if is_fr else "Projects", section_style))
    for project in profile.projects:
        story.append(Paragraph(f"Projet: {project}" if is_fr else f"Project: {project}", body_style))

    return story


def write_pdf(profile: CVProfile, output_dir: Path) -> Path:
    output_dir.mkdir(parents=True, exist_ok=True)
    safe_name = profile.full_name.lower().replace(" ", "_")
    pdf_path = output_dir / f"{safe_name}.pdf"

    duplicate_index = 2
    while pdf_path.exists():
        pdf_path = output_dir / f"{safe_name}_{duplicate_index}.pdf"
        duplicate_index += 1

    doc = SimpleDocTemplate(
        str(pdf_path),
        pagesize=A4,
        rightMargin=1.5 * cm,
        leftMargin=1.5 * cm,
        topMargin=1.5 * cm,
        bottomMargin=1.5 * cm,
    )
    doc.build(_build_story(profile))
    return pdf_path


def generate_dataset(count: int, output_dir: Path, bad_ratio: float = 0.4, seed: int | None = None) -> dict[str, Any]:
    output_dir.mkdir(parents=True, exist_ok=True)
    manifest_path = output_dir / "manifest.json"
    
    existing_profiles = []
    excluded_names = set()
    if manifest_path.exists():
        try:
            with open(manifest_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                existing_profiles = [CVProfile.from_dict(d) for d in data]
                excluded_names = {p.full_name for p in existing_profiles}
                print(f"Loaded {len(existing_profiles)} existing CV profiles.")
        except Exception as e:
            print(f"Could not load existing manifest: {e}")

    # Generate new profiles (excluding existing ones)
    new_profiles = generate_profiles(count=count, bad_ratio=bad_ratio, seed=seed, excluded_names=excluded_names)
    
    # Write new PDFs
    pdf_dir = output_dir / "pdf"
    pdf_dir.mkdir(parents=True, exist_ok=True)
    pdf_paths = [write_pdf(profile, pdf_dir) for profile in new_profiles]
    
    # Merge existing and new profiles
    all_profiles = existing_profiles + new_profiles
    
    # Write new manifest with both
    manifest_path.write_text(
        json.dumps([p.to_dict() for p in all_profiles], ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    
    return {
        "count": count,
        "bad_ratio": bad_ratio,
        "manifest_path": manifest_path,
        "pdf_paths": pdf_paths,
        "profiles": new_profiles,
        "total_count": len(all_profiles),
    }
