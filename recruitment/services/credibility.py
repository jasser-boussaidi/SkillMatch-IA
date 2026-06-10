from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass
from datetime import date
from typing import Any

CORE_SKILLS = {
    'python', 'django', 'flask', 'fastapi', 'rest api', 'javascript', 'typescript',
    'react', 'angular', 'vue', 'node.js', 'sql', 'postgresql', 'mysql', 'mongodb',
    'docker', 'kubernetes', 'linux', 'aws', 'azure', 'gcp', 'git', 'ci/cd',
    'power bi', 'tableau', 'spring boot', 'spring', 'dotnet', '.net',
}

DATE_RANGE_PATTERN = re.compile(
    r'(?P<start>(?:19|20)\d{2})\s*[-–/]\s*(?P<end>(?:19|20)\d{2}|present|présent|actuel|aujourd\'hui|حاليا)',
    re.IGNORECASE,
)
YEAR_PATTERN = re.compile(r'(?<!\d)((?:19|20)\d{2})(?!\d)')
PRESENT_KEYWORDS = {'present', 'presente', 'présent', 'actuel', 'aujourd\'hui', 'حاليا'}
EXPERIENCE_MARKERS = ('expérience', 'experience', 'stage', 'internship', 'work experience', 'emploi', 'poste')
FORMATION_MARKERS = ('formation', 'formations', 'education', 'academic background', 'diplôme', 'diplome', 'master', 'licence', 'bachelor')
MAX_REASONABLE_CAREER_SPAN = 45
MAX_REASONABLE_GAP_YEARS = 3
GAP_PENALTY_START_YEARS = 5
SCORE_PENALTY_MULTIPLIER = 0.85
PENALITE_IDENTITE = 50
PLAFOND_CREDIBILITE_IDENTITE = 35.0

CREDIBILITE_RULES_VERSION = 2
FLEXIBLE_OVERLAP_KEYWORDS = {
    'freelance', 'part-time', 'part time', 'contract', 'contractor', 'consultant',
    'consulting', 'mission', 'stage', 'internship', 'alternance', 'apprenticeship',
}

ROLE_KEYWORD_TO_EXPECTED_SKILLS = {
    'ai engineer': {'python', 'sql'},
    'ml engineer': {'python', 'sql'},
    'data scientist': {'python', 'sql'},
    'data analyst': {'sql', 'power bi', 'tableau'},
    'devops': {'docker', 'kubernetes', 'linux', 'ci/cd', 'aws', 'azure', 'gcp'},
    'backend': {'python', 'django', 'fastapi', 'rest api', 'sql'},
    'fullstack': {'javascript', 'typescript', 'react', 'node.js', 'sql'},
    'frontend': {'javascript', 'typescript', 'react', 'angular', 'vue'},
    'software engineer': {'python', 'javascript', 'sql'},
    'qa tester': {'python', 'javascript', 'sql', 'git'},
}

FORMATION_DOMAIN_KEYWORDS = {
    'software': {'informatique', 'computer', 'software', 'genie logiciel', 'logiciel', 'systemes d information'},
    'data': {'data', 'intelligence artificielle', 'ai', 'machine learning', 'statistique'},
    'design': {'design', 'ui', 'ux', 'multimedia'},
    'finance': {'finance', 'comptabilite', 'economie', 'gestion'},
}

ROLE_DOMAIN_KEYWORDS = {
    'software': {'developer', 'developpeur', 'software engineer', 'backend', 'fullstack', 'frontend', 'devops', 'qa'},
    'data': {'data analyst', 'data scientist', 'ai engineer', 'ml engineer', 'business intelligence'},
    'design': {'designer', 'ui', 'ux'},
}


@dataclass
class DateRange:
    start: int
    end: int
    source: str
    section: str = 'unknown'


def _normalize_text(value: str) -> str:
    normalized = unicodedata.normalize('NFD', value.lower())
    normalized = ''.join(ch for ch in normalized if unicodedata.category(ch) != 'Mn')
    return re.sub(r'\s+', ' ', normalized).strip()


def _extract_text_lines(analyse_cv) -> list[str]:
    texte = getattr(analyse_cv, 'texte_brut', '') or ''
    lines = [line.strip() for line in texte.splitlines() if line.strip()]
    if lines:
        return lines

    fallback_lines = []
    for item in getattr(analyse_cv, 'experiences', []) or []:
        if isinstance(item, dict):
            fallback_lines.append(' '.join(str(value) for value in item.values() if value))
        else:
            fallback_lines.append(str(item))
    for item in getattr(analyse_cv, 'formations', []) or []:
        if isinstance(item, dict):
            fallback_lines.append(' '.join(str(value) for value in item.values() if value))
        else:
            fallback_lines.append(str(item))
    return fallback_lines


def _as_text(item: Any) -> str:
    if isinstance(item, dict):
        return ' '.join(str(value) for value in item.values() if value)
    return str(item)


def _year_is_reasonable(year: int, current_year: int) -> bool:
    return 1950 <= year <= current_year + 1


def _dedupe_ranges(ranges: list[DateRange]) -> list[DateRange]:
    seen: set[tuple[int, int, str, str]] = set()
    unique: list[DateRange] = []
    for item in ranges:
        key = (item.start, item.end, item.section, _normalize_text(item.source))
        if key not in seen:
            seen.add(key)
            unique.append(item)
    return unique


def _extract_date_ranges(text_lines: list[str]) -> list[DateRange]:
    ranges: list[DateRange] = []
    current_year = date.today().year

    for line in text_lines:
        normalized = _normalize_text(line)
        has_exp_marker = any(token in normalized for token in EXPERIENCE_MARKERS)
        has_form_marker = any(token in normalized for token in FORMATION_MARKERS)
        if has_exp_marker and has_form_marker:
            section = 'unknown'
        elif has_exp_marker:
            section = 'experience'
        elif has_form_marker:
            section = 'formation'
        else:
            section = 'unknown'

        for match in DATE_RANGE_PATTERN.finditer(normalized):
            start_year = int(match.group('start'))
            end_raw = match.group('end').lower()
            if end_raw in PRESENT_KEYWORDS:
                end_year = current_year
            else:
                end_year = int(end_raw)
            if _year_is_reasonable(start_year, current_year) and _year_is_reasonable(end_year, current_year):
                ranges.append(DateRange(start=start_year, end=end_year, source=line, section=section))

        # Single year mentions inside formation/experience lines.
        years = [int(year) for year in YEAR_PATTERN.findall(normalized)]
        if len(years) == 1 and not any(existing.source == line for existing in ranges):
            year = years[0]
            if _year_is_reasonable(year, current_year):
                ranges.append(DateRange(start=year, end=year, source=line, section=section))

    return _dedupe_ranges(ranges)


def _extract_date_ranges_from_items(items: list[Any], section: str) -> list[DateRange]:
    ranges: list[DateRange] = []
    current_year = date.today().year

    for item in items:
        text = _as_text(item)
        normalized = _normalize_text(text)
        for match in DATE_RANGE_PATTERN.finditer(normalized):
            start_year = int(match.group('start'))
            end_raw = match.group('end').lower()
            end_year = current_year if end_raw in PRESENT_KEYWORDS else int(end_raw)
            if _year_is_reasonable(start_year, current_year) and _year_is_reasonable(end_year, current_year):
                ranges.append(DateRange(start=start_year, end=end_year, source=text, section=section))

        years = [int(year) for year in YEAR_PATTERN.findall(normalized)]
        if len(years) == 1:
            year = years[0]
            if _year_is_reasonable(year, current_year):
                ranges.append(DateRange(start=year, end=year, source=text, section=section))

    return _dedupe_ranges(ranges)


def _formation_years(analyse_cv) -> list[int]:
    years: list[int] = []
    for item in getattr(analyse_cv, 'formations', []) or []:
        text = _as_text(item)
        for year in YEAR_PATTERN.findall(text):
            years.append(int(year))
    return years


def _experience_years(analyse_cv, text_lines: list[str]) -> list[int]:
    years: list[int] = []

    for item in getattr(analyse_cv, 'experiences', []) or []:
        if isinstance(item, dict):
            for key in ('periode', 'period', 'duree', 'duration'):
                value = str(item.get(key, ''))
                for year in YEAR_PATTERN.findall(value):
                    years.append(int(year))
        else:
            for year in YEAR_PATTERN.findall(str(item)):
                years.append(int(year))

    for line in text_lines:
        normalized = _normalize_text(line)
        if any(token in normalized for token in FORMATION_MARKERS) and not any(token in normalized for token in EXPERIENCE_MARKERS):
            continue

        if any(token in normalized for token in EXPERIENCE_MARKERS):
            line_to_scan = line
            if any(token in normalized for token in FORMATION_MARKERS):
                # Si la ligne contient formation + expérience, ne garder que la partie après le mot-clé expérience.
                for token in EXPERIENCE_MARKERS:
                    token_index = normalized.find(token)
                    if token_index != -1:
                        line_to_scan = line[token_index:]
                        break

            for year in YEAR_PATTERN.findall(line_to_scan):
                years.append(int(year))

    return years


def _skill_mentions_in_experience_text(analyse_cv, skills: list[str]) -> tuple[list[str], str]:
    experience_text_parts: list[str] = []
    for item in getattr(analyse_cv, 'experiences', []) or []:
        if isinstance(item, dict):
            experience_text_parts.append(' '.join(str(value) for value in item.values() if value))
        else:
            experience_text_parts.append(str(item))
    experience_text = _normalize_text(' '.join(experience_text_parts))

    normalized_whole_cv = _normalize_text(getattr(analyse_cv, 'texte_brut', '') or '')
    missing: list[str] = []
    for skill in skills:
        normalized_skill = _normalize_text(skill)
        if normalized_skill not in CORE_SKILLS:
            continue
        if normalized_skill not in experience_text and normalized_skill not in normalized_whole_cv:
            missing.append(skill)
    return missing, experience_text


def _collect_all_date_ranges(analyse_cv, text_lines: list[str]) -> list[DateRange]:
    date_ranges = _extract_date_ranges(text_lines)
    date_ranges.extend(_extract_date_ranges_from_items(getattr(analyse_cv, 'experiences', []) or [], 'experience'))
    date_ranges.extend(_extract_date_ranges_from_items(getattr(analyse_cv, 'formations', []) or [], 'formation'))
    return sorted(_dedupe_ranges(date_ranges), key=lambda item: (item.start, item.end))


def _extract_roles(analyse_cv) -> list[str]:
    roles: list[str] = []
    for item in getattr(analyse_cv, 'experiences', []) or []:
        if isinstance(item, dict):
            role = item.get('poste') or item.get('role') or item.get('title') or ''
            if role:
                roles.append(_normalize_text(str(role)))
        else:
            text = _normalize_text(str(item))
            if text:
                roles.append(text)
    return roles


def _extract_formation_text(analyse_cv) -> str:
    formations = getattr(analyse_cv, 'formations', []) or []
    return _normalize_text(' '.join(_as_text(item) for item in formations))


def _domains_from_text(text: str, keywords_map: dict[str, set[str]]) -> set[str]:
    domains: set[str] = set()
    normalized = _normalize_text(text)
    for domain, keywords in keywords_map.items():
        if any(keyword in normalized for keyword in keywords):
            domains.add(domain)
    return domains


def _is_flexible_overlap_source(source: str) -> bool:
    normalized = _normalize_text(source)
    return any(keyword in normalized for keyword in FLEXIBLE_OVERLAP_KEYWORDS)


def verifier_dates(date_ranges_sorted: list[DateRange], current_year: int) -> tuple[int, list[str]]:
    incoherences: list[str] = []
    penalty = 0

    for item in date_ranges_sorted:
        if item.end > current_year:
            incoherences.append(f"Date future detectee dans la carriere: {item.source.strip()}")
            penalty += 25
            break
        if item.start > item.end:
            incoherences.append(f"Dates inversees detectees: {item.source.strip()}")
            penalty += 25
            break
        if item.start < 1950:
            incoherences.append(f"Date trop ancienne ou invalide detectee: {item.source.strip()}")
            penalty += 15
            break

    for previous, current in zip(date_ranges_sorted, date_ranges_sorted[1:]):
        if previous.section != current.section:
            continue
        if current.start == previous.start and current.end == previous.end:
            continue
        if current.start < previous.end and current.source != previous.source:
            previous_is_flexible = _is_flexible_overlap_source(previous.source)
            current_is_flexible = _is_flexible_overlap_source(current.source)
            if previous_is_flexible or current_is_flexible:
                incoherences.append(
                    f"Chevauchement potentiellement legitime ({current.section}) a verifier (freelance/part-time/contract/stage): '{previous.source.strip()}' et '{current.source.strip()}'"
                )
                penalty += 5
            else:
                incoherences.append(
                    f"Chevauchement de periodes detecte ({current.section}) entre: '{previous.source.strip()}' et '{current.source.strip()}'"
                )
                penalty += 18
            break

    return penalty, incoherences


def verifier_competences(analyse_cv, roles: list[str]) -> tuple[int, list[str], str]:
    incoherences: list[str] = []
    penalty = 0
    competences = getattr(analyse_cv, 'competences', []) or []
    missing_skills, experience_text = _skill_mentions_in_experience_text(analyse_cv, competences)

    if missing_skills:
        sample = ', '.join(missing_skills[:3])
        incoherences.append(f"Competences non retrouvees dans les experiences: {sample}.")
        penalty += 10

    normalized_skills = {_normalize_text(skill) for skill in competences if skill}
    for role in roles:
        expected: set[str] = set()
        for keyword, expected_skills in ROLE_KEYWORD_TO_EXPECTED_SKILLS.items():
            if keyword in role:
                expected.update(expected_skills)

        if expected and not (normalized_skills & expected):
            top_expected = ', '.join(sorted(expected)[:3])
            incoherences.append(
                f"Competences possiblement incoherentes avec le poste '{role}': attentes minimales {top_expected}."
            )
            penalty += 12
            break

    if len(experience_text.strip()) < 30 and (getattr(analyse_cv, 'experiences', []) or []):
        incoherences.append("Experiences trop peu detaillees pour valider la credibilite.")
        penalty += 5

    if not (getattr(analyse_cv, 'experiences', []) or []):
        incoherences.append("Aucune experience exploitable detectee.")
        penalty += 8

    return penalty, incoherences, experience_text


def verifier_formation(analyse_cv, roles: list[str], text_lines: list[str]) -> tuple[int, list[str]]:
    incoherences: list[str] = []
    penalty = 0

    formation_years = _formation_years(analyse_cv)
    experience_years = _experience_years(analyse_cv, text_lines)
    if formation_years and experience_years:
        latest_formation_year = max(formation_years)
        earliest_experience_year = min(experience_years)
        if earliest_experience_year + 1 < latest_formation_year:
            incoherences.append(
                f"Experience professionnelle anterieure au diplome detectee ({earliest_experience_year} < {latest_formation_year})."
            )
            penalty += 10

    formation_text = _extract_formation_text(analyse_cv)
    formation_domains = _domains_from_text(formation_text, FORMATION_DOMAIN_KEYWORDS)
    role_domains = _domains_from_text(' '.join(roles), ROLE_DOMAIN_KEYWORDS)

    if role_domains and formation_domains and role_domains.isdisjoint(formation_domains):
        if 'finance' in formation_domains and ('software' in role_domains or 'data' in role_domains):
            incoherences.append("Formation possiblement incoherente avec le domaine du poste cible.")
            penalty += 10

    return penalty, incoherences


def verifier_duree(analyse_cv, date_ranges_sorted: list[DateRange]) -> tuple[int, list[str]]:
    incoherences: list[str] = []
    penalty = 0

    if date_ranges_sorted:
        min_year = min(item.start for item in date_ranges_sorted)
        max_year = max(item.end for item in date_ranges_sorted)
        if max_year - min_year > MAX_REASONABLE_CAREER_SPAN:
            incoherences.append(f"Amplitude temporelle inhabituelle detectee ({min_year}-{max_year}).")
            penalty += 10

    exp_ranges = [r for r in date_ranges_sorted if r.section == 'experience']
    exp_ranges = sorted(exp_ranges, key=lambda item: (item.start, item.end))
    for previous, current in zip(exp_ranges, exp_ranges[1:]):
        gap = current.start - previous.end
        if gap > MAX_REASONABLE_GAP_YEARS:
            if gap <= GAP_PENALTY_START_YEARS:
                incoherences.append(
                    f"Gap de carriere a verifier entre {previous.end} et {current.start} ({gap} ans)."
                )
            else:
                incoherences.append(
                    f"Gap de carriere detecte entre {previous.end} et {current.start} ({gap} ans)."
                )
                penalty += min(12, max(4, (gap - GAP_PENALTY_START_YEARS) * 2))
            break

    raw_experiences = getattr(analyse_cv, 'experiences', []) or []
    has_raw_experiences = any(_as_text(item).strip() for item in raw_experiences)
    if has_raw_experiences and not exp_ranges:
        incoherences.append("Periodes temporelles absentes ou illisibles dans le CV.")
        penalty += 10

    return penalty, incoherences


def verifier_identite(analyse_cv) -> tuple[int, list[str]]:
    incoherences: list[str] = []
    penalty = 0

    try:
        candidature = analyse_cv.candidature
        candidat = candidature.candidat
        
        # Normalisation poussée
        first_name = _normalize_text(candidat.first_name)
        last_name = _normalize_text(candidat.last_name)
        texte_brut = _normalize_text(getattr(analyse_cv, 'texte_brut', '') or '')

        if not texte_brut or len(texte_brut) < 50:
            # Si le texte est vide ou trop court, l'extraction a échoué, on ne peut pas accuser de fraude
            return 0, []

        if first_name and last_name:
            # On vérifie si AU MOINS une partie du nom ou du prénom est présente
            # On split par espace au cas où il y a des prénoms composés
            name_parts = first_name.split() + last_name.split()
            found = False
            for part in name_parts:
                if len(part) > 2 and part in texte_brut:
                    found = True
                    break
            
            # Sécurité supplémentaire : si le prénom est court ou si on ne trouve que l'initiale + nom
            if not found and first_name and last_name:
                initial = first_name[0]
                if f"{initial} {last_name}" in texte_brut or f"{last_name} {initial}" in texte_brut:
                    found = True

            if not found:
                incoherences.append(
                    "Alerte Identité : Le nom/prénom du profil ({} {}) ne semble pas figurer dans le texte extrait du CV.".format(
                        candidat.first_name, candidat.last_name
                    )
                )
                penalty = PENALITE_IDENTITE
    except Exception as e:
        import logging
        logging.getLogger(__name__).error(f"Erreur verifier_identite: {e}")
        pass

    return penalty, incoherences

def a_alerte_identite(incoherences: list | None) -> bool:
    """True si une incohérence d'identité (nom/prénom absent du CV) est détectée."""
    for inc in incoherences or []:
        texte = _normalize_text(str(inc))
        if 'alerte identite' in texte:
            return True
    return False


def calcul_score(total_penalty: int) -> float:
    weighted_penalty = min(100, int(round(total_penalty * SCORE_PENALTY_MULTIPLIER)))
    return float(max(0, 100 - weighted_penalty))


def calculer_credibilite(analyse_cv) -> dict[str, Any]:
    """Calcule un indice de credibilite modularise et des incoherences lisibles."""
    current_year = date.today().year
    text_lines = _extract_text_lines(analyse_cv)
    roles = _extract_roles(analyse_cv)
    date_ranges_sorted = _collect_all_date_ranges(analyse_cv, text_lines)

    p_dates, i_dates = verifier_dates(date_ranges_sorted, current_year)
    p_skills, i_skills, _ = verifier_competences(analyse_cv, roles)
    p_formation, i_formation = verifier_formation(analyse_cv, roles, text_lines)
    p_duree, i_duree = verifier_duree(analyse_cv, date_ranges_sorted)
    p_identite, i_identite = verifier_identite(analyse_cv)

    incoherences = list(dict.fromkeys(i_dates + i_skills + i_formation + i_duree + i_identite))
    total_penalty = p_dates + p_skills + p_formation + p_duree + p_identite
    score = calcul_score(total_penalty)

    if p_identite > 0:
        score = min(score, PLAFOND_CREDIBILITE_IDENTITE)

    return {
        'indice_credibilite': float(score),
        'incoherences_detectees': incoherences,
        'alerte_identite': a_alerte_identite(i_identite),
    }


def credibilite_est_a_jour(analyse_cv, cv_version: int) -> bool:
    """True si l'indice stocké correspond au CV actuel et aux règles en vigueur."""
    if analyse_cv.indice_credibilite is None:
        return False
    if getattr(analyse_cv, 'credibilite_cv_version', None) != cv_version:
        return False
    if getattr(analyse_cv, 'credibilite_regles_version', 0) < CREDIBILITE_RULES_VERSION:
        return False
    return True


def actualiser_credibilite(analyse_cv, cv_version: int | None = None) -> dict[str, Any]:
    """Recalcule et persiste la crédibilité pour la version de CV donnée."""
    if cv_version is None:
        cv_version = analyse_cv.candidature.cv_version

    resultat = calculer_credibilite(analyse_cv)
    analyse_cv.indice_credibilite = resultat['indice_credibilite']
    analyse_cv.incoherences_detectees = resultat['incoherences_detectees']
    analyse_cv.credibilite_cv_version = cv_version
    analyse_cv.credibilite_regles_version = CREDIBILITE_RULES_VERSION
    analyse_cv.save(update_fields=[
        'indice_credibilite',
        'incoherences_detectees',
        'credibilite_cv_version',
        'credibilite_regles_version',
        'updated_at',
    ])
    return resultat


def obtenir_credibilite(analyse_cv, cv_version: int | None = None) -> dict[str, Any]:
    """Retourne la crédibilité à jour (recalcul si CV ou règles ont changé)."""
    if cv_version is None:
        cv_version = analyse_cv.candidature.cv_version
    if credibilite_est_a_jour(analyse_cv, cv_version):
        incoherences = analyse_cv.incoherences_detectees or []
        return {
            'indice_credibilite': float(analyse_cv.indice_credibilite),
            'incoherences_detectees': incoherences,
            'alerte_identite': a_alerte_identite(incoherences),
        }
    return actualiser_credibilite(analyse_cv, cv_version)
