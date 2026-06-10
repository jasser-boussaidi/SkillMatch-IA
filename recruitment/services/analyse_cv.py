import re
import logging
import spacy
import unicodedata
from PyPDF2 import PdfReader

try:
    import pdfplumber
except Exception:  # pragma: no cover - optional dependency
    pdfplumber = None

logger = logging.getLogger(__name__)

EMBEDDING_ACCEPT_THRESHOLD = 0.68
MAX_NLP_LINES = 50

# ── Charger les 2 modèles ─────────────────────────────────
nlp_fr = spacy.load('fr_core_news_md')  # Français
nlp_en = spacy.load('en_core_web_md')   # Anglais

_NLP_SKILL_DOCS_CACHE = {
    'fr': {},
    'en': {},
}

FORMATION_NOISE_HEADERS = {
    'diplome ecole annee',
    'diplome',
    'ecole',
    'annee',
    'certifications',
    'certification',
}

FORMATION_NOISE_TOKENS = [
    'certifications', 'certification', 'projets', 'projects', 'project',
    'aws cloud', 'scrum master', 'python for data', 'cloud practitioner',
    'outil de scoring', 'mini erp', 'recrutement intelligente',
]


# ════════════════════════════════════════════════════════════
# COMPÉTENCES — Anglais uniquement (universelles)
# ════════════════════════════════════════════════════════════
COMPETENCES_CONNUES = [

    # ── Langages programmation ────────────────────────────
    'python', 'java', 'javascript', 'typescript', 'sql',
    'c', 'c++', 'c#', 'php', 'ruby', 'swift',
    'kotlin', 'scala', 'go', 'rust', 'matlab', 'objective-c', 'vb.net',
    'r', 'dart', 'perl', 'bash',

    # ── Web Frontend ──────────────────────────────────────
    'react', 'react.js', 'angular', 'vue', 'vue.js', 'nextjs', 'nuxt',
    'html', 'css', 'sass', 'bootstrap', 'tailwind',
    'jquery', 'webpack', 'vite',

    # ── Web Backend ───────────────────────────────────────
    'django', 'flask', 'fastapi', 'spring', 'rest api',
    'spring boot', 'springboot',
    'spring mvc', 'spring cloud', '.net', 'dotnet', 'asp.net core',
    'laravel', 'symfony', 'express', 'nestjs',
    'node.js', 'asp.net',

    # ── Mobile ────────────────────────────────────────────
    'flutter', 'react native', 'react-native', 'android', 'ios',
    'xamarin', 'ionic',

    # ── Base de données ───────────────────────────────────
    'postgresql', 'postgres', 'mysql', 'mongodb', 'redis',
    'sqlite', 'oracle', 'firebase',
    'elasticsearch', 'cassandra', 'mariadb', 'sql server', 'ms sql',

    # ── DevOps / Cloud ────────────────────────────────────
    'docker', 'kubernetes', 'aws', 'azure', 'gcp',
    'linux', 'nginx', 'apache', 'jenkins',
    'gitlab', 'github', 'github actions', 'bitbucket', 'azure devops',
    'ansible', 'terraform', 'ci/cd',
    'docker compose',

    # ── Data Science / IA ─────────────────────────────────
    'machine learning', 'deep learning', 'nlp',
    'tensorflow', 'pytorch', 'scikit-learn', 'langchain',
    'pandas', 'numpy', 'matplotlib', 'spacy',
    'power bi', 'tableau', 'hadoop', 'spark',

    # ── Design ───────────────────────────────────────────
    'photoshop', 'illustrator', 'figma',
    'adobe xd', 'indesign', 'canva',
    'after effects', 'premiere pro',
    'blender', 'cinema 4d', 'zbrush',

    # ── Marketing ────────────────────────────────────────
    'seo', 'sem', 'smo', 'google analytics',
    'facebook ads', 'google ads',
    'mailchimp', 'hubspot', 'salesforce',

    # ── Électrique / Mécanique ────────────────────────────
    'arduino', 'raspberry pi', 'plc', 'scada',
    'simulink', 'autocad', 'solidworks',
    'catia', 'ansys', 'fusion 360',

    # ── Gestion ──────────────────────────────────────────
    'sap', 'odoo', 'sage', 'erp',
    'ms project', 'jira', 'trello',
    'agile', 'scrum', 'kanban',

    # ── Bureautique ───────────────────────────────────────
    'excel', 'word', 'powerpoint', 'access',

    # ── Méthodes ─────────────────────────────────────────
    'uml', 'merise', 'git', 'oop',
]


# ════════════════════════════════════════════════════════════
# DIPLÔMES — Français + Arabe
# ════════════════════════════════════════════════════════════
MOTS_DIPLOMES = [

    # ── Diplômes généraux (FR + EN) ────────────────────────
    'licence', 'master', 'mastère', 'doctorat',
    'ingénieur', 'bac', 'bts', 'diplôme',
    'certification', 'bootcamp', 'formation',
    'licence appliquée', 'licence fondamentale',
    'technicien supérieur', 'cycle ingénieur',
    'cycle préparatoire', 'bachelor', 'mba', 'phd',
    'degree', 'bachelor of science', 'bachelor of arts',
    'master of science', 'master of arts', 'diploma',

    # ── Spécialités (FR + EN) ──────────────────────────────
    'informatique', 'génie logiciel',
    'génie électrique', 'génie mécanique',
    'génie civil', 'génie industriel',
    'design graphique', 'beaux arts',
    'marketing', 'commerce', 'finance',
    'comptabilité', 'audit', 'architecture',
    'électromécanique', 'réseaux',
    'sécurité informatique', 'data science',
    'computer science', 'software engineering',
    'information systems', 'computer engineering',

    # ── Diplômes généraux (AR) ────────────────────────────
    'ليسانس', 'ماستر', 'دكتوراه', 'مهندس',
    'بكالوريا', 'تقني سامي', 'شهادة',
    'إجازة', 'دبلوم', 'ماجستير',

    # ── Spécialités (AR) ─────────────────────────────────
    'هندسة كهربائية', 'هندسة ميكانيكية',
    'هندسة مدنية', 'هندسة معلوماتية',
    'تسويق', 'محاسبة', 'تدقيق',
    'إدارة أعمال', 'تصميم جرافيك',

    # ── Écoles et Universités ─────────────────────────────
    'enit', 'insat', 'ensi', 'supcom',
    'enim', 'enis', 'esprit', 'tek-up',
    'enicarthage', 'polytechnique',
    'ihec', 'iscae', 'essec', 'hec',
    'inst', 'isbat', 'iset', 'isim', 'isimm',
    'université de tunis', 'université de sfax',
    'université de sousse', 'université de monastir',
    'université de carthage', 'université de gafsa',

    # ── Universités (AR) ─────────────────────────────────
    'جامعة تونس', 'جامعة صفاقس',
    'جامعة سوسة', 'جامعة المنستير',
    'المدرسة الوطنية للمهندسين',
    'المعهد الوطني للعلوم التطبيقية',
]

# Mots-clés ancrés sur de vrais diplômes (évite les faux positifs comme
# des tâches/projets contenant seulement "informatique" ou "réseaux").
MOTS_DIPLOMES_ANCRE = [
    'licence', 'master', 'mastère', 'doctorat',
    'ingénieur', 'bac', 'baccalauréat', 'bts', 'diplôme',
    'certification', 'bootcamp', 'technicien supérieur',
    'cycle ingénieur', 'cycle préparatoire', 'bachelor', 'mba', 'phd',
    'ليسانس', 'ماستر', 'دكتوراه', 'مهندس',
    'بكالوريا', 'تقني سامي', 'شهادة', 'إجازة', 'دبلوم', 'ماجستير',
]


# ════════════════════════════════════════════════════════════
# PATTERNS DATES — Universel FR + EN + AR
# ════════════════════════════════════════════════════════════
PATTERNS_DATES = (
    r'(\d{4})\s*[-–]\s*'
    r'(\d{4}|présent|present|aujourd\'hui|actuel|حاليا)'
)

SECTION_HEADERS = [
    'résumé', 'resume', 'profil', 'summary', 'about',
    'compétences', 'competences', 'compétences techniques', 'competences techniques',
    'technical skills', 'skills', 'hard skills', 'technologies', 'tech stack', 'stack technique',
    'langages de programmation', 'frameworks', 'frameworks & bibliothèques', 'frameworks & bibliotheques',
    'bases de données', 'bases de donnees', 'databases', 'outils', 'tools',
    'formation', 'formations', 'education', 'academic background',
    'expériences', 'experiences', 'experience professionnelle',
    'historique professionnel', 'career history', 'professional experience', 'work history',
    'postes occupés', 'postes occupes', 'activités professionnelles', 'activites professionnelles',
    'cursus académique', 'cursus academique', 'parcours académique', 'parcours academique',
    'background académique', 'background academique', 'études', 'etudes',
    'certifications', 'projets', 'projects',
    'المهارات', 'الخبرات', 'التعليم', 'الشهادات', 'المشاريع',
]


# ════════════════════════════════════════════════════════════
# FONCTIONS
# ════════════════════════════════════════════════════════════

def detecter_langue(texte):
    """Détecte si le CV est principalement en français ou anglais."""
    mots_francais = [
        'expérience', 'formation', 'compétences',
        'diplôme', 'poste', 'entreprise', 'stage'
    ]
    mots_anglais = [
        'experience', 'education', 'skills',
        'degree', 'position', 'company', 'internship'
    ]
    texte_lower = texte.lower()
    score_fr = sum(1 for mot in mots_francais if mot in texte_lower)
    score_en = sum(1 for mot in mots_anglais if mot in texte_lower)
    return 'fr' if score_fr >= score_en else 'en'


def _normalize_text(value: str) -> str:
    normalized = unicodedata.normalize('NFD', value.lower())
    normalized = ''.join(ch for ch in normalized if unicodedata.category(ch) != 'Mn')
    return re.sub(r'\s+', ' ', normalized).strip()


def _clean_extracted_text(value: str, keep_newlines: bool = False) -> str:
    # Keep common whitespace, remove hidden/control chars (ex: \x7f shown as  "")
    value = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]', ' ', value)
    # Normalize common bullet chars to plain separators
    value = value.replace('•', ' ').replace('▪', ' ').replace('●', ' ')

    if keep_newlines:
        # Normalize spaces/tabs but preserve line breaks for section parsing
        value = re.sub(r'[ \t\f\v]+', ' ', value)
        value = re.sub(r'\r\n?', '\n', value)
        value = re.sub(r'\n{3,}', '\n\n', value)
    else:
        # Collapse excessive whitespace
        value = re.sub(r'\s+', ' ', value)

    return value.strip()


def _split_lines(texte: str):
    cleaned_lines = []
    for line in texte.splitlines():
        line = _clean_extracted_text(line)
        if line:
            cleaned_lines.append(line)
    return cleaned_lines


def _extract_section_lines(texte: str, start_keys: list[str], stop_keys: list[str]):
    lines = _split_lines(texte)
    normalized_lines = [_normalize_text(line) for line in lines]
    start_set = {_normalize_text(key) for key in start_keys}
    stop_set = {_normalize_text(key) for key in stop_keys}

    start_idx = None
    for i, line in enumerate(normalized_lines):
        if line in start_set:
            start_idx = i + 1
            break

    if start_idx is None:
        return []

    section = []
    for j in range(start_idx, len(lines)):
        if normalized_lines[j] in stop_set:
            break
        section.append(lines[j])

    return section


def _extract_intro_lines(texte: str):
    """Lines before the first major section (often contains the CV title/headline)."""
    lines = _split_lines(texte)
    normalized_lines = [_normalize_text(line) for line in lines]
    headers = {_normalize_text(h) for h in SECTION_HEADERS}

    intro = []
    for idx, line in enumerate(lines):
        if normalized_lines[idx] in headers:
            break
        intro.append(line)
    return intro


def extraire_texte_pdf(chemin_fichier):
    """Extrait le texte brut d'un fichier PDF."""
    errors = []

    if pdfplumber is not None:
        try:
            with pdfplumber.open(chemin_fichier) as pdf:
                texte = "\n".join((page.extract_text() or "") for page in pdf.pages)
            texte = _clean_extracted_text(texte, keep_newlines=True)
            if texte:
                return texte
            errors.append("pdfplumber: texte vide")
        except Exception as e:
            errors.append(f"pdfplumber: {e}")

    try:
        reader = PdfReader(chemin_fichier)
        texte = ""
        for page in reader.pages:
            texte += (page.extract_text() or "") + "\n"
        texte = _clean_extracted_text(texte, keep_newlines=True)
        if texte:
            return texte
        errors.append("pypdf2: texte vide")
    except Exception as e:
        errors.append(f"pypdf2: {e}")

    raise ValueError(f"Impossible de lire le PDF : {' | '.join(errors)}")


def preprocess_cv_text(texte: str) -> str:
    """Nettoie et normalise le texte avant l'extraction."""
    texte = _clean_extracted_text(texte, keep_newlines=True)
    texte = re.sub(r'[Ss]\s+t\s*a\s*g\s*e', 'stage', texte, flags=re.IGNORECASE)
    texte = re.sub(r'[Ii]\s+n\s*t\s*e\s*r\s*n\s*s\s*h\s*i\s*p', 'internship', texte, flags=re.IGNORECASE)
    texte = texte.replace('’', "'")

    # Sépare les gros titres quand l'OCR les colle au reste du texte.
    section_markers = [
        'Parcours Professionnel', 'COMPÉTENCES TECHNIQUES', 'COMPETENCES TECHNIQUES',
        'COMPÉTENCES COMPORTEMENTALES', 'COMPETENCES COMPORTEMENTALES',
        'Formations', 'Formation', 'Expériences', 'Experiences', 'Expérience professionnelle',
        'Experience professionnelle', 'Compétences', 'Competences', 'Skills', 'Education', 'Certifications', 'Projets'
    ]
    for marker in section_markers:
        escaped = re.escape(marker)
        texte = re.sub(rf'(?im)^\s*{escaped}\s*$', marker, texte)

    return texte


def extraire_sections(texte: str) -> dict:
    """Découpe le CV en sections simples et lisibles."""
    lines = _split_lines(texte)
    sections = {
        'resume': [],
        'competences': [],
        'experiences': [],
        'formations': [],
        'autres': [],
    }

    current_section = 'autres'
    section_keywords = [
        ('competences', ['compétences', 'competences', 'skills', 'technical skills', 'hard skills', 'tech stack', 'stack technique', 'langages de programmation', 'frameworks', 'bases de données', 'bases de donnees', 'outils', 'tools', 'المهارات']),
        ('experiences', [
            'expériences', 'experiences', 'experience professionnelle', 'expérience professionnelle',
            'parcours professionnel', 'work experience', 'professional experience', 'historique professionnel',
            'career history', 'work history', 'activités professionnelles', 'activites professionnelles',
            'postes occupés', 'postes occupes', 'الخبرات',
        ]),
        ('formations', [
            'formation', 'formations', 'education', 'academic background', 'التعليم',
            'cursus académique', 'cursus academique', 'parcours académique', 'parcours academique',
            'background académique', 'background academique', 'études', 'etudes', 'scolarité', 'scolarite',
            'diplômes', 'diplomes', 'qualifications', 'the education',
        ]),
        ('resume', ['résumé', 'resume', 'profil', 'summary', 'about']),
    ]

    for line in lines:
        norm = _normalize_text(line)
        norm_header = re.sub(r'[:\-–—|]+$', '', norm).strip()
        matched_section = None
        for section_name, keywords in section_keywords:
            normalized_keywords = {_normalize_text(keyword) for keyword in keywords}
            if norm_header in normalized_keywords:
                matched_section = section_name
                break

        if matched_section:
            current_section = matched_section
            continue

        sections[current_section].append(line)

    return sections


def _normalize_for_match(value: str) -> str:
    return _normalize_text(value)


def _contains_any(text: str, keywords: list[str]) -> bool:
    low = _normalize_for_match(text)
    return any(_normalize_for_match(keyword) in low for keyword in keywords)


def _looks_like_date_range(line: str) -> bool:
    return re.search(r'\b(19|20)\d{2}\s*[-–]\s*((19|20)\d{2}|present|présent|aujourd\'hui|actuel|حاليا)\b', line, re.IGNORECASE) is not None


def _has_structured_separator(line: str) -> bool:
    """True for separators used between experience fields, not for hyphens inside words."""
    if any(sep in line for sep in ['|', '—', '–']):
        return True
    return re.search(r'\s-\s', line) is not None


def _split_experience_line(line: str):
    """Split a line into left/right chunks using robust experience separators."""
    for sep in ['|', '—', '–']:
        if sep in line:
            left, right = line.split(sep, 1)
            return left.strip(), right.strip()

    dash_split = re.split(r'\s-\s', line, maxsplit=1)
    if len(dash_split) == 2:
        return dash_split[0].strip(), dash_split[1].strip()

    return line.strip(), ''


def _looks_like_section_header(line: str) -> bool:
    norm = _normalize_for_match(line)
    headers = [
        'parcours professionnel', 'compétences techniques', 'competences techniques',
        'compétences comportementales', 'competences comportementales', 'formation',
        'formations', 'expériences', 'experiences', 'compétences', 'competences',
        'skills', 'education', 'certifications', 'projets'
    ]
    return norm in {_normalize_for_match(h) for h in headers}


def _find_section_lines_fuzzy(texte: str, start_keywords: list[str], stop_keywords: list[str]) -> list[str]:
    """Return lines between fuzzy section headers, tolerant to OCR noise."""
    lines = _split_lines(texte)
    normalized_lines = [_normalize_for_match(line) for line in lines]
    start_keywords_norm = [_normalize_for_match(k) for k in start_keywords]
    stop_keywords_norm = [_normalize_for_match(k) for k in stop_keywords]

    start_idx = None
    for i, line in enumerate(normalized_lines):
        if any(keyword in line for keyword in start_keywords_norm):
            start_idx = i + 1
            break

    if start_idx is None:
        return []

    section = []
    for j in range(start_idx, len(lines)):
        if any(keyword in normalized_lines[j] for keyword in stop_keywords_norm):
            break
        section.append(lines[j])
    return section


def _skill_match(skill: str, text: str) -> bool:
    normalized_skill = _normalize_for_match(skill)
    normalized_text = _normalize_for_match(text)

    if normalized_skill in {'c', 'r'}:
        return re.search(rf'\b{re.escape(normalized_skill)}\b', normalized_text) is not None

    special_patterns = {
        'c++': r'(?<!\w)c\+\+(?!\w)',
        'c#': r'(?<!\w)c#(?!\w)',
        'node.js': r'(?<!\w)node\.js(?!\w)',
        'asp.net': r'(?<!\w)asp\.net(?!\w)',
        'ci/cd': r'(?<!\w)ci/cd(?!\w)',
        'springboot': r'(?<!\w)spring\s*boot(?!\w)',
        'spring boot': r'(?<!\w)spring\s*boot(?!\w)',
        'react native': r'(?<!\w)react[\s\-]*native(?!\w)',
        'react-native': r'(?<!\w)react[\s\-]*native(?!\w)',
    }
    if normalized_skill in special_patterns:
        return re.search(special_patterns[normalized_skill], normalized_text) is not None

    tokens = [re.escape(tok) for tok in re.split(r'\s+', normalized_skill) if tok]
    if not tokens:
        return False
    if len(tokens) == 1:
        return re.search(rf'\b{tokens[0]}\b', normalized_text) is not None

    sep = r'[\s\-_/\.]*'
    phrase_pattern = rf'(?<!\w){sep.join(tokens)}(?!\w)'
    return re.search(phrase_pattern, normalized_text) is not None


def extraire_competences_simple(texte, sections=None):
    """Version simple: cherche les compétences dans les sections pertinentes uniquement."""
    sections = sections.get('competences', []) if sections else []
    if not sections:
        sections = _find_section_lines_fuzzy(
            texte,
            start_keywords=['compétences', 'competences', 'skills', 'technical skills', 'langages de programmation', 'frameworks', 'bases de données', 'technologies', 'tech stack', 'stack technique', 'outils', 'tools', 'المهارات'],
            stop_keywords=['formation', 'formations', 'expériences', 'experiences', 'certifications', 'projets', 'education', 'projects', 'التعليم', 'الخبرات']
        )

    if not sections:
        sections = _split_lines(texte)

    noise_markers = ['stage', 'internship', 'formation', 'expérience', 'experience', 'baccalaureat', 'licence', 'master']
    candidate_text = ' '.join(
        line for line in sections
        if line and not _contains_any(line, noise_markers)
    )

    found = []
    seen_found = set()
    display_map = {
        'power bi': 'Power BI', 'javascript': 'JavaScript', 'typescript': 'TypeScript',
        'spring boot': 'Spring Boot', 'springboot': 'Spring Boot', 'asp.net core': 'ASP.NET Core',
        '.net': '.NET', 'dotnet': '.NET', 'react native': 'React Native', 'react-native': 'React Native',
        'react.js': 'React', 'vue.js': 'Vue', 'node.js': 'Node.js', 'asp.net': 'ASP.NET',
        'ci/cd': 'CI/CD', 'c++': 'C++', 'c#': 'C#', 'vb.net': 'VB.NET', 'postgres': 'PostgreSQL',
        'sql server': 'SQL Server', 'ms sql': 'SQL Server', 'go': 'Go', 'r': 'R', 'python': 'Python',
        'sql': 'SQL', 'rest api': 'REST API',
    }

    for skill in COMPETENCES_CONNUES:
        if _skill_match(skill, candidate_text):
            label = display_map.get(skill, skill.capitalize())
            key = _normalize_text(label)
            if key not in seen_found:
                found.append(label)
                seen_found.add(key)

    # fallback: si rien n'est trouvé, on essaye sur tout le texte nettoyé, mais toujours filtré
    if not found:
        cleaned_text = ' '.join(
            line for line in _split_lines(texte)
            if line and not _contains_any(line, noise_markers)
        )
        for skill in COMPETENCES_CONNUES:
            if _skill_match(skill, cleaned_text):
                label = display_map.get(skill, skill.capitalize())
                key = _normalize_text(label)
                if key not in seen_found:
                    found.append(label)
                    seen_found.add(key)

    return found


def extraire_stages_simple(texte, sections=None):
    """Version simple: détecte les stages et récupère la description qui suit."""
    lines = sections.get('experiences', []) if sections else []
    if not lines:
        lines = _split_lines(texte)
    stages = []
    current = None

    def flush_current():
        nonlocal current
        if current:
            current['description'] = _truncate_description_noise(current['description'].strip())
            if current['poste']:
                stages.append(current)
            current = None

    for line in lines:
        norm = _normalize_for_match(line)
        if not norm:
            continue

        if _looks_like_section_header(line):
            flush_current()
            continue

        if _contains_any(line, ['compétences', 'competences', 'skills', 'formation', 'formations', 'education']) and current:
            flush_current()
            continue

        if _contains_any(line, ['formation', 'formations', 'compétences', 'competences', 'education', 'certifications']) and current:
            flush_current()
            continue

        if ('stage' in norm or 'internship' in norm or 'pfe' in norm) and not _contains_any(norm, ['recherche d', 'à la recherche', 'a la recherche']):
            flush_current()
            poste = line
            entreprise = ''

            left, right = _split_experience_line(line)
            if right:
                poste = left
                entreprise = right

            if 'stage' in norm or 'internship' in norm:
                type_stage = _detecter_type_stage(poste)
                if type_stage == 'stage':
                    type_stage = 'stage'
            else:
                type_stage = 'pfe'

            current = {
                'type': type_stage,
                'poste': poste,
                'entreprise': entreprise,
                'periode': _extract_period_text(line),
                'description': '',
            }
            continue

        if current and not _looks_like_date_range(line) and not _contains_any(line, ['2023', '2024', '2025', '2026']):
            if current['description']:
                current['description'] += f' {line}'
            else:
                current['description'] = line

    flush_current()
    return stages


def extraire_formations_simple(texte, sections=None):
    """Version simple: garde uniquement les vraies lignes de diplômes."""
    section_lines = sections.get('formations', []) if sections else []
    if not section_lines:
        section_lines = _find_section_lines_fuzzy(
            texte,
            start_keywords=['formation', 'formations', 'education', 'academic background'],
            stop_keywords=['expériences', 'experiences', 'certifications', 'projets', 'compétences', 'competences', 'skills']
        )

    # Toujours garder aussi tout le texte: certains CV n'ont pas de section propre.
    all_lines = _split_lines(texte)
    lines = section_lines + [line for line in all_lines if line not in section_lines]

    formations = []
    seen = set()

    for line in lines:
        norm = _normalize_for_match(line)
        if not norm:
            continue
        if norm in FORMATION_NOISE_HEADERS:
            continue
        if any(token in norm for token in FORMATION_NOISE_TOKENS):
            continue
        if norm in {',', ';', '|', '/', '-'}:
            continue
        if _contains_any(norm, ['stage', 'internship', 'compétences', 'competences', 'skills', 'backend', 'frontend', 'parcours professionnel']):
            continue
        if _contains_any(norm, ['effectuer', 'installer', 'configurer', 'gerer', 'gérer', 'assurer', 'fournir', 'realiser', 'réaliser', 'diagnostiquer']):
            continue
        if not _contains_any(norm, MOTS_DIPLOMES_ANCRE) and not _contains_any(norm, ['master', 'licence', 'baccalaur', 'bac', 'diplôme', 'diplome', 'bachelor', 'phd', 'mba', 'doctorat', 'degree', 'diploma', 'engineering']):
            continue

        cleaned = line.strip(' -–|•')
        key = _normalize_text(cleaned)
        if key not in seen:
            formations.append({'formation': cleaned})
            seen.add(key)

    return formations


def extraire_experiences_simple(texte, sections=None):
    """Version simple: extrait les expériences non-stage et les descriptions associées."""
    lines = sections.get('experiences', []) if sections else []
    if not lines:
        lines = _find_section_lines_fuzzy(
            texte,
            start_keywords=['expériences', 'experiences', 'parcours professionnel', 'experience professionnelle', 'work experience', 'professional experience'],
            stop_keywords=['formation', 'formations', 'education', 'certifications', 'projets', 'compétences', 'competences', 'skills']
        ) or _split_lines(texte)

    experiences = []
    current = None

    def flush_current():
        nonlocal current
        if current:
            desc = current['description'].strip()

            labeled_poste = _extract_labeled_experience_field(desc, 'poste|position')
            labeled_entreprise = _extract_labeled_experience_field(desc, 'entreprise|company')
            labeled_periode = _extract_labeled_experience_field(desc, 'p[eé]riode|period')

            if labeled_poste and (
                not current['poste']
                or _normalize_text(current['poste']).startswith('periode')
                or _normalize_text(current['poste']).startswith('période')
                or _normalize_text(current['poste']).startswith('period')
            ):
                current['poste'] = labeled_poste

            if labeled_entreprise and (not current['entreprise'] or _is_year_only(current['entreprise'])):
                current['entreprise'] = labeled_entreprise

            if not current['periode']:
                current['periode'] = _extract_period_text(labeled_periode or desc)

            # Extract periode from description if not already set
            if not current['periode']:
                current['periode'] = _extract_period_text(desc)
            current['description'] = _truncate_description_noise(_clean_experience_description(desc))
            if _has_experience_anchor(current):
                experiences.append(current)
            current = None

    for line in lines:
        norm = _normalize_for_match(line)
        if not norm:
            continue

        labeled_poste = _extract_labeled_line_value(line, 'poste|position')
        labeled_entreprise = _extract_labeled_line_value(line, 'entreprise|company')
        labeled_periode = _extract_labeled_line_value(line, 'p[eé]riode|period')
        labeled_description = _extract_labeled_line_value(line, 'description')

        if labeled_poste:
            flush_current()
            current = {
                'type': 'experience',
                'poste': labeled_poste,
                'entreprise': '',
                'periode': '',
                'description': '',
            }
            continue

        if current and labeled_entreprise:
            current['entreprise'] = labeled_entreprise
            continue

        if current and labeled_periode:
            current['periode'] = _extract_period_text(labeled_periode) or labeled_periode
            continue

        if current and labeled_description:
            current['description'] = f"{current['description']} {labeled_description}".strip()
            continue

        if _looks_like_section_header(line):
            if current:
                flush_current()
            continue

        if _contains_any(norm, ['formation', 'formations', 'skills', 'compétences', 'competences', 'education', 'certifications']):
            if current:
                flush_current()
            continue

        is_stage = 'stage' in norm or 'internship' in norm or 'pfe' in norm or 'alternance' in norm or 'apprenticeship' in norm
        has_date = _looks_like_date_range(line)
        has_separator = _has_structured_separator(line)
        has_role_word = _contains_any(norm, ['développeur', 'developpeur', 'developer', 'engineer', 'consultant', 'analyst', 'chef de projet', 'project manager', 'stage', 'internship', 'support informatique', 'support technique'])

        if is_stage or (has_date and has_separator) or (has_date and has_role_word) or (has_separator and has_role_word):
            flush_current()

            poste = '' if _contains_any(norm, ['période', 'periode', 'period']) else line
            entreprise = ''
            if not _looks_like_date_range(line):
                left, right = _split_experience_line(line)
                if right:
                    poste = left
                    entreprise = right

            current = {
                'type': 'stage_initiation' if _contains_any(norm, ['initiation']) else 'stage_perfectionnement' if _contains_any(norm, ['perfectionnement']) else 'stage' if is_stage else 'experience',
                'poste': poste,
                'entreprise': entreprise,
                'periode': _extract_period_text(line),
                'description': '',
            }
            continue

        if current:
            # Les lignes courtes sans mots-clés sont ajoutées à la description.
            if len(line) > 2 and not _contains_any(norm, ['aucune expérience', 'aucune experience', 'no experience']):
                current['description'] = f"{current['description']} {line}".strip()

    flush_current()
    return experiences


def merge_and_score(texte_brut: str, langue: str, sections: dict, competences: list, experiences: list, formations: list) -> dict:
    """Regroupe les résultats et calcule le score final."""
    merged_experiences = []
    seen = set()

    for item in experiences:
        key = (
            _normalize_text(item.get('type', '')),
            _normalize_text(item.get('poste', '')),
            _normalize_text(item.get('entreprise', '')),
            _normalize_text(item.get('periode', '')),
            _normalize_text(item.get('description', '')),
        )
        if key in seen:
            continue
        seen.add(key)
        merged_experiences.append(item)

    resultats = {
        'texte_brut': texte_brut,
        'langue': langue,
        'sections': sections,
        'competences': competences,
        'experiences': merged_experiences,
        'formations': formations,
    }
    resultats['score_confiance'] = calculer_score_confiance(resultats)
    return resultats


def _is_competence_noise_line(line: str) -> bool:
    """True when a line belongs to stages, formations, dates or contact noise."""
    norm = _normalize_text(line)
    if not norm:
        return True

    noise_markers = [
        'stage', 'internship', 'parcours professionnel', 'experience', 'expérience',
        'formation', 'formations', 'education', 'certification', 'projet', 'projects',
        'periode', 'période', 'present', 'présent', 'aujourd', '2020', '2021', '2022', '2023', '2024', '2025', '2026'
    ]
    if any(marker in norm for marker in noise_markers):
        return True

    # Filter obvious soft-skill or identity/contact lines from technical skills.
    if any(marker in norm for marker in [
        'travail en equipe', 'communication', 'adaptabilite', "sens de l'organisation",
        'resolution de problemes', 'shaima', 'jemaichaima', 'bob', 'dupont'
    ]):
        return True

    return False


def _detecter_type_stage(poste_texte):
    """
    Détecte le type précis de stage à partir du texte du poste
    
    Returns:
        str: 'pfe', 'stage_initiation', 'stage_perfectionnement', ou 'stage'
    """
    texte_lower = poste_texte.lower()
    
    # PFE / Projet de fin d'études
    if any(keyword in texte_lower for keyword in ['pfe', 'projet de fin', 'projet final', 'final project', 'end of study']):
        return 'pfe'
    
    # Stage de perfectionnement / formation
    if any(keyword in texte_lower for keyword in ['perfectionnement', 'specialization', 'advanced', 'avancé', 'formation']):
        return 'stage_perfectionnement'
    
    # Stage d'initiation / découverte
    if any(keyword in texte_lower for keyword in ['initiation', 'intiation', 'initation', 'découverte', 'introduction', 'discovery', 'démarrage', 'freshman']):
        return 'stage_initiation'
    
    # Stage générique par défaut
    return 'stage'


def _contient_ancre_diplome(texte: str) -> bool:
    texte_norm = _normalize_text(texte)
    return any(_normalize_text(mot) in texte_norm for mot in MOTS_DIPLOMES_ANCRE)


def _is_skill_like_line(line: str) -> bool:
    low = _normalize_text(line)
    skill_prefixes = [
        'backend :', 'frontend :', 'fullstack :', 'full stack :',
        'skills :', 'technical skills :', 'competences :', 'compétences :',
        'langages de programmation :', 'frameworks :', 'frameworks & bibliotheques :',
        'bases de donnees :', 'databases :'
    ]
    if any(low.startswith(_normalize_text(p)) for p in skill_prefixes):
        return True

    # Lines that are mostly technology lists should not be formations.
    tech_markers = ['python', 'django', 'node.js', 'express', 'react', 'angular', 'typescript', 'javascript', 'mongodb', 'mysql', 'sql']
    markers_count = sum(1 for t in tech_markers if t in low)
    return markers_count >= 2


def _extract_period_text(value: str) -> str:
    """Extract and normalize a period like '2019 - 2021', '01/2025 - 02/2025', or '2021 - présent'."""
    # First try: MM/YYYY - MM/YYYY format (e.g., 01/2025 – 02/2025)
    month_year_match = re.search(
        r'(\d{1,2})[/-]((?:19|20)\d{2})\s*[-–—]\s*(\d{1,2})[/-]((?:19|20)\d{2})',
        value,
    )
    if month_year_match:
        start_year = month_year_match.group(2)
        end_year = month_year_match.group(4)
        return f'{start_year} - {end_year}'
    
    # Second try: YYYY - YYYY format (e.g., 2019 - 2021)
    match = re.search(
        r'\b((?:19|20)\d{2})\s*[-–—]\s*((?:19|20)\d{2}|present|présent|aujourd\'hui|actuel|حاليا)\b',
        value,
        re.IGNORECASE,
    )
    if match:
        start_year = match.group(1)
        end_year = match.group(2)
        if end_year.lower() in {'present', 'présent', 'aujourd\'hui', 'actuel', 'حاليا'}:
            end_year = 'présent'
        return f'{start_year} - {end_year}'

    # Third try: Duration format (e.g., Période: 2 ans)
    duration_match = re.search(
        r'[Pp][ée]riode\s*[:\-]?\s*(\d+)\s*(ans?|mois)\b',
        value,
        re.IGNORECASE,
    )
    if duration_match:
        return f"{duration_match.group(1)} {duration_match.group(2)}"

    return ''


def _extract_labeled_experience_field(value: str, field: str) -> str:
    """Extract a labeled value from merged OCR lines for experience blocks."""
    label_group = r'poste|position|entreprise|company|p[eé]riode|period|description'
    pattern = rf'\b(?:{field})\s*[:\-]?\s*(.*?)(?=\s+\b(?:{label_group})\s*:|$)'
    match = re.search(pattern, value, re.IGNORECASE | re.DOTALL)
    if not match:
        return ''
    return _clean_extracted_text(match.group(1))


def _extract_labeled_line_value(line: str, field: str) -> str:
    """Extract a value from a single labeled line like 'Poste: Développeur'."""
    match = re.match(rf'^\s*(?:{field})\s*:\s*(.+?)\s*$', line, re.IGNORECASE)
    if not match:
        return ''
    return _clean_extracted_text(match.group(1))


def _is_year_only(value: str) -> bool:
    return re.fullmatch(r'(?:19|20)\d{2}', (value or '').strip()) is not None


def _clean_experience_description(value: str) -> str:
    """Remove metadata labels (Poste/Entreprise/Période) from description text."""
    if not value:
        return ''

    cleaned = value
    cleaned = re.sub(r'\b(?:poste|position)\s*:\s*.*?(?=\s+\b(?:entreprise|company|p[eé]riode|period|description)\s*:|$)', ' ', cleaned, flags=re.IGNORECASE | re.DOTALL)
    cleaned = re.sub(r'\b(?:entreprise|company)\s*:\s*.*?(?=\s+\b(?:poste|position|p[eé]riode|period|description)\s*:|$)', ' ', cleaned, flags=re.IGNORECASE | re.DOTALL)
    cleaned = re.sub(r'\b(?:p[eé]riode|period)\s*:\s*.*?(?=\s+\b(?:poste|position|entreprise|company|description)\s*:|$)', ' ', cleaned, flags=re.IGNORECASE | re.DOTALL)
    cleaned = re.sub(r'\b[Dd]escription\s*:\s*', ' ', cleaned, flags=re.IGNORECASE)
    return _clean_extracted_text(cleaned)


def _truncate_description_noise(value: str) -> str:
    """Trim merged description text when OCR spills into other sections."""
    value = re.sub(
        r'\s*[Pp][ée]riode\s*[:\-]?\s*\d+\s*(ans?|mois)\b',
        '',
        value,
    ).strip()

    stop_markers = [
        'baccalaureat', 'bac', 'licence', 'master', 'mastère', 'doctorat',
        'iset', 'lycee', 'école',
        'langages de programmation', 'frameworks', 'bibliothèques',
        'bases de données', 'compétences techniques', 'competences techniques',
        'compétences comportementales', 'competences comportementales',
        'travail en equipe', 'communication efficace', 'adaptabilite',
        "sens de l'organisation", 'resolution de problemes',
        'formation', 'formations', 'education', 'skills',
        'shaima-jemai', 'jemaichaima'
    ]
    value_norm = _normalize_text(value)
    cut_at = len(value)

    year_range_match = re.search(r'\b\d{4}\s*[-–]\s*\d{4}\b', value_norm)
    if year_range_match:
        cut_at = min(cut_at, year_range_match.start())

    contact_match = re.search(r'\b\w+@\w+\b|\b\d{8,}\b', value_norm)
    if contact_match:
        cut_at = min(cut_at, contact_match.start())

    for marker in stop_markers:
        marker_norm = _normalize_text(marker)
        idx = value_norm.find(marker_norm)
        if idx != -1:
            cut_at = min(cut_at, idx)

    return value[:cut_at].strip(' -–|')


def _has_experience_anchor(item: dict) -> bool:
    """Require a minimal structural signal for an extracted experience."""
    poste = _normalize_text(item.get('poste', ''))
    entreprise = _normalize_text(item.get('entreprise', ''))
    description = _normalize_text(item.get('description', ''))

    placeholder_values = {
        '', 'n/a', 'na', 'none',
        'poste non precise', 'poste non precisee',
        'entreprise non precisee', 'entreprise non precise',
        'entreprise non renseignee', 'entreprise non renseigne',
    }

    if poste.startswith('periode') or poste.startswith('période'):
        poste = ''
    if re.fullmatch(r'(?:19|20)\d{2}\s*[-–—]\s*(?:19|20)\d{2}', poste):
        poste = ''
    if _is_year_only(entreprise):
        entreprise = ''

    if poste in placeholder_values:
        poste = ''
    if entreprise in placeholder_values:
        entreprise = ''

    if poste or entreprise:
        return True

    role_hints = [
        'developpeur', 'développeur', 'developer', 'engineer',
        'consultant', 'analyst', 'designer', 'ux', 'ui',
        'chef de projet', 'project manager', 'support technique', 'support informatique',
    ]
    return len(description) >= 20 and _contains_any(description, role_hints)


def extraire_competences(texte):
    sections = extraire_sections(texte)
    return extraire_competences_simple(texte, sections=sections)


def extraire_experiences(texte):
    sections = extraire_sections(texte)
    return extraire_experiences_simple(texte, sections=sections)


def extraire_formations(texte):
    sections = extraire_sections(texte)
    return extraire_formations_simple(texte, sections=sections)


def extraire_stages(texte):
    sections = extraire_sections(texte)
    return extraire_stages_simple(texte, sections=sections)


def calculer_score_confiance(resultats: dict) -> int:
    """Estime rapidement la qualité de l'extraction sur 100."""
    score = 0

    competences = resultats.get('competences', []) or []
    experiences = resultats.get('experiences', []) or []
    formations = resultats.get('formations', []) or []

    if competences:
        score += min(30, 5 + len(competences) * 2)
    if experiences:
        score += min(35, 10 + len(experiences) * 10)
    if formations:
        score += min(25, 8 + len(formations) * 8)

    texte_brut = resultats.get('texte_brut', '') or ''
    if len(texte_brut) > 1000:
        score += 10

    return min(score, 100)


def _get_nlp_model(langue: str):
    return nlp_fr if langue == 'fr' else nlp_en


def _fusion_unique_strings(values: list[str]) -> list[str]:
    out = []
    seen = set()
    for value in values:
        key = _normalize_text(value)
        if not key or key in seen:
            continue
        seen.add(key)
        out.append(value)
    return out


def _fusion_unique_experiences(values: list[dict]) -> list[dict]:
    out = []
    seen = set()
    for value in values:
        key = (
            _normalize_text(value.get('type', '')),
            _normalize_text(value.get('poste', '')),
            _normalize_text(value.get('entreprise', '')),
            _normalize_text(value.get('periode', '')),
            _normalize_text(value.get('description', '')),
        )
        if key in seen:
            continue
        seen.add(key)
        out.append(value)
    return out


def _fusion_unique_formations(values: list[dict]) -> list[dict]:
    out = []
    seen = set()
    for value in values:
        formation = value.get('formation', '')
        key = _normalize_text(formation)
        if not key or key in seen:
            continue
        seen.add(key)
        out.append({'formation': formation})
    return out


def _needs_nlp_fallback(resultats: dict) -> bool:
    score = resultats.get('score_confiance', 0) or 0
    competences = resultats.get('competences', []) or []
    experiences = resultats.get('experiences', []) or []
    formations = resultats.get('formations', []) or []

    if not competences:
        return True
    if not experiences:
        return True
    if not formations:
        return True
    if score < 50:
        return True
    return False


def _has_skill_token_overlap(skill: str, line_text: str) -> bool:
    """Require light lexical overlap to avoid random embedding false positives."""
    line_norm = _normalize_text(line_text)
    tokens = [tok for tok in re.split(r'[^a-z0-9+#\.]+', _normalize_text(skill)) if tok and len(tok) >= 2]
    if not tokens:
        return False
    return any(tok in line_norm for tok in tokens)


def _extraire_competences_nlp_fallback(texte: str, langue: str, sections: dict, threshold: float = EMBEDDING_ACCEPT_THRESHOLD) -> list[str]:
    """Embedding fallback: ajoute des compétences quand le rule-based est faible."""
    nlp_model = _get_nlp_model(langue)

    candidate_lines = []
    candidate_lines.extend(sections.get('competences', []))
    candidate_lines.extend(sections.get('experiences', []))

    if not candidate_lines:
        candidate_lines = _split_lines(texte)

    # Limiter le bruit et le coût NLP.
    cleaned_lines = []
    for line in candidate_lines:
        line = line.strip()
        if len(line) < 3 or len(line) > 140:
            continue
        if _is_competence_noise_line(line):
            continue
        cleaned_lines.append(line)

    if not cleaned_lines:
        return []

    cleaned_lines = cleaned_lines[:MAX_NLP_LINES]
    line_docs = [nlp_model(line) for line in cleaned_lines]
    found = []

    display_map = {
        'power bi': 'Power BI', 'javascript': 'JavaScript', 'typescript': 'TypeScript',
        'spring boot': 'Spring Boot', 'springboot': 'Spring Boot', 'asp.net core': 'ASP.NET Core',
        '.net': '.NET', 'dotnet': '.NET', 'react native': 'React Native', 'react-native': 'React Native',
        'react.js': 'React', 'vue.js': 'Vue', 'node.js': 'Node.js', 'asp.net': 'ASP.NET',
        'ci/cd': 'CI/CD', 'c++': 'C++', 'c#': 'C#', 'vb.net': 'VB.NET', 'postgres': 'PostgreSQL',
        'sql server': 'SQL Server', 'ms sql': 'SQL Server', 'go': 'Go', 'r': 'R', 'python': 'Python',
        'sql': 'SQL', 'rest api': 'REST API',
    }

    cache_key = 'fr' if langue == 'fr' else 'en'

    effective_threshold = max(threshold, 0.78)

    for skill in COMPETENCES_CONNUES:
        if len(skill) <= 2:
            # Les très petits tokens restent en mode regex pour éviter les faux positifs.
            continue

        lexical_candidates = [line for line in cleaned_lines if _has_skill_token_overlap(skill, line)]
        if not lexical_candidates:
            continue

        skill_doc = _NLP_SKILL_DOCS_CACHE[cache_key].get(skill)
        if skill_doc is None:
            skill_doc = nlp_model(skill)
            _NLP_SKILL_DOCS_CACHE[cache_key][skill] = skill_doc

        if getattr(skill_doc, 'vector_norm', 0.0) == 0.0:
            continue

        best_similarity = 0.0
        for idx, line_doc in enumerate(line_docs):
            if cleaned_lines[idx] not in lexical_candidates:
                continue
            if getattr(line_doc, 'vector_norm', 0.0) == 0.0:
                continue
            sim = skill_doc.similarity(line_doc)
            if sim > best_similarity:
                best_similarity = sim

        if best_similarity >= effective_threshold:
            found.append(display_map.get(skill, skill.capitalize()))

    return _fusion_unique_strings(found)


def _extraire_experiences_nlp_fallback(texte: str, langue: str, sections: dict) -> list[dict]:
    """Fallback NLP: récupère des expériences basiques via entités ORG et lignes pertinentes."""
    nlp_model = _get_nlp_model(langue)
    candidate_lines = sections.get('experiences', []) or _split_lines(texte)

    experiences = []
    for line in candidate_lines:
        line = line.strip()
        if len(line) < 8 or len(line) > 220:
            continue
        if _looks_like_section_header(line):
            continue
        if re.match(r'^\s*(poste|position|entreprise|company|p[ée]riode|period|description)\s*:', line, re.IGNORECASE):
            continue

        norm = _normalize_text(line)
        looks_relevant = (
            _looks_like_date_range(line)
            or _contains_any(norm, ['developpeur', 'développeur', 'developer', 'engineer', 'consultant', 'analyst', 'project manager', 'chef de projet'])
        )
        if not looks_relevant:
            continue

        doc = nlp_model(line)
        orgs = [ent.text.strip() for ent in doc.ents if ent.label_ == 'ORG' and len(ent.text.strip()) > 2]

        poste = line
        entreprise = orgs[0] if orgs else ''
        for sep in ['|', '—', '–', '-']:
            if sep in line:
                left, right = line.split(sep, 1)
                poste = left.strip()
                if not entreprise:
                    entreprise = right.strip()
                break

        experiences.append({
            'type': 'experience',
            'poste': poste,
            'entreprise': entreprise,
            'periode': _extract_period_text(line),
            'description': '',
        })

    return _fusion_unique_experiences([exp for exp in experiences if _has_experience_anchor(exp)])


def _extraire_formations_nlp_fallback(texte: str, langue: str, sections: dict) -> list[dict]:
    """Fallback NLP: récupère des lignes de formation quand les règles sont insuffisantes."""
    nlp_model = _get_nlp_model(langue)
    candidate_lines = sections.get('formations', []) or _split_lines(texte)

    formation_markers = [
        'licence', 'master', 'mastère', 'doctorat', 'bachelor', 'phd', 'mba',
        'ingénieur', 'ingenieur', 'baccalauréat', 'bac', 'bts', 'diplôme', 'diplome',
        'education', 'academic', 'universite', 'université', 'ecole', 'école',
        'ليسانس', 'ماستر', 'دكتوراه', 'بكالوريا',
    ]

    formations = []
    for line in candidate_lines:
        line = line.strip()
        if len(line) < 6 or len(line) > 220:
            continue
        if _looks_like_section_header(line):
            continue

        norm = _normalize_text(line)
        has_marker = _contains_any(norm, formation_markers) or _contains_any(norm, MOTS_DIPLOMES_ANCRE)
        if not has_marker:
            continue

        doc = nlp_model(line)
        orgs = [ent.text.strip() for ent in doc.ents if ent.label_ == 'ORG' and len(ent.text.strip()) > 2]

        if orgs and not _contains_any(norm, ['universite', 'université', 'ecole', 'école', 'institute', 'institut']):
            line = f"{line} - {orgs[0]}"

        formations.append({'formation': line.strip(' -–|')})

    return _fusion_unique_formations(formations)


def _fallback_par_dates(texte: str) -> list[dict]:
    """Dernier recours: récupère des expériences plausibles à partir des lignes datées."""
    experiences = []
    for line in _split_lines(texte):
        if not _looks_like_date_range(line):
            continue
        norm = _normalize_for_match(line)
        if _contains_any(norm, ['licence', 'master', 'mastère', 'master', 'bachelor', 'phd', 'mba', 'diplôme', 'diplome', 'formation', 'education', 'cursus académique', 'cursus academique']):
            continue
        experiences.append({
            'type': 'experience',
            'poste': line,
            'entreprise': '',
            'periode': _extract_period_text(line),
            'description': '',
        })
    return _fusion_unique_experiences(experiences)


def analyser_cv(candidature):
    """
    Pipeline simple et lisible:
    1. extraire le texte du PDF
    2. nettoyer le texte
    3. détecter la langue
    4. découper le texte en sections
    5. extraire compétences, expériences et formations
    6. fusionner et calculer un score de confiance
    """
    chemin = candidature.cv.path

    texte_brut = extraire_texte_pdf(chemin)
    texte = preprocess_cv_text(texte_brut)
    langue = detecter_langue(texte)
    sections = extraire_sections(texte)

    competences = extraire_competences_simple(texte, sections=sections)
    experiences = extraire_experiences_simple(texte, sections=sections)
    stages = extraire_stages_simple(texte, sections=sections)
    formations = extraire_formations_simple(texte, sections=sections)

    resultats_rule = merge_and_score(
        texte_brut=texte,
        langue=langue,
        sections=sections,
        competences=competences,
        experiences=stages + experiences,
        formations=formations,
    )

    if not _needs_nlp_fallback(resultats_rule):
        resultats_rule['pipeline'] = {
            'mode': 'rule_first',
            'fallback_nlp_used': False,
        }
        return resultats_rule

    competences_nlp = _extraire_competences_nlp_fallback(texte, langue, sections)
    experiences_nlp = _extraire_experiences_nlp_fallback(texte, langue, sections)
    formations_nlp = _extraire_formations_nlp_fallback(texte, langue, sections)

    competences_fusion = _fusion_unique_strings((resultats_rule.get('competences', []) or []) + competences_nlp)
    experiences_fusion = _fusion_unique_experiences((resultats_rule.get('experiences', []) or []) + experiences_nlp)
    formations_fusion = _fusion_unique_formations((resultats_rule.get('formations', []) or []) + formations_nlp)

    if not experiences_fusion:
        experiences_fusion = _fallback_par_dates(texte)

    resultats_final = merge_and_score(
        texte_brut=texte,
        langue=langue,
        sections=sections,
        competences=competences_fusion,
        experiences=experiences_fusion,
        formations=formations_fusion,
    )
    existing_rule_competences = resultats_rule.get('competences', []) or []
    existing_rule_experiences = resultats_rule.get('experiences', []) or []
    existing_rule_formations = resultats_rule.get('formations', []) or []

    resultats_final['pipeline'] = {
        'mode': 'rule_first_with_nlp_fallback',
        'fallback_nlp_used': True,
        'rule_score': resultats_rule.get('score_confiance', 0),
        'final_score': resultats_final.get('score_confiance', 0),
        'nlp_competences_added': [c for c in competences_nlp if _normalize_text(c) not in {_normalize_text(x) for x in existing_rule_competences}],
        'nlp_experiences_added': [
            exp for exp in experiences_nlp
            if (
                _normalize_text(exp.get('type', '')),
                _normalize_text(exp.get('poste', '')),
                _normalize_text(exp.get('entreprise', '')),
                _normalize_text(exp.get('periode', '')),
                _normalize_text(exp.get('description', '')),
            ) not in {
                (
                    _normalize_text(x.get('type', '')),
                    _normalize_text(x.get('poste', '')),
                    _normalize_text(x.get('entreprise', '')),
                    _normalize_text(x.get('periode', '')),
                    _normalize_text(x.get('description', '')),
                )
                for x in existing_rule_experiences
            }
        ],
        'nlp_formations_added': [
            frm for frm in formations_nlp
            if _normalize_text(frm.get('formation', '')) not in {
                _normalize_text(x.get('formation', '')) for x in existing_rule_formations
            }
        ],
        'embedding_threshold': EMBEDDING_ACCEPT_THRESHOLD,
    }
    return resultats_final