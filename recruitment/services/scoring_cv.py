import re

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

from .credibility import _collect_all_date_ranges, _extract_text_lines

SEMANTIC_SKILL_MAP = {

    # ── Python & Frameworks Web ────────────────────────────────────────────────
    'django':              {'python', 'rest api', 'backend', 'orm', 'sql'},
    'flask':               {'python', 'rest api', 'backend', 'microservices'},
    'fastapi':             {'python', 'rest api', 'backend', 'async', 'microservices'},
    'tornado':             {'python', 'async', 'backend'},
    'celery':              {'python', 'backend', 'async', 'redis'},
    'aiohttp':             {'python', 'async', 'backend'},

    # ── Python Data Science & Machine Learning ──────────────────────────────────
    'pandas':              {'python', 'data', 'data analysis', 'data science'},
    'numpy':               {'python', 'data', 'data science', 'mathematics'},
    'scipy':               {'python', 'data', 'data science', 'mathematics'},
    'matplotlib':          {'python', 'data visualization', 'data science'},
    'seaborn':             {'python', 'data visualization', 'data analysis'},
    'plotly':              {'python', 'data visualization', 'dashboard'},
    'scikit-learn':        {'python', 'machine learning', 'data science', 'ml'},
    'xgboost':             {'python', 'machine learning', 'data science', 'ml'},
    'lightgbm':            {'python', 'machine learning', 'data science', 'ml'},
    'tensorflow':          {'python', 'machine learning', 'deep learning', 'neural networks', 'ai'},
    'keras':               {'python', 'deep learning', 'neural networks', 'tensorflow', 'ai'},
    'pytorch':             {'python', 'machine learning', 'deep learning', 'neural networks', 'ai'},
    'transformers':        {'python', 'nlp', 'deep learning', 'ai', 'bert'},
    'hugging face':        {'python', 'nlp', 'ai', 'machine learning'},
    'spacy':               {'python', 'nlp', 'text mining', 'ai'},
    'nltk':                {'python', 'nlp', 'text mining'},
    'opencv':              {'python', 'computer vision', 'image processing', 'ai'},
    'langchain':           {'python', 'llm', 'ai', 'nlp', 'generative ai'},
    'mlflow':              {'python', 'machine learning', 'mlops', 'data science'},
    'airflow':             {'python', 'data engineering', 'etl', 'pipeline'},

    # ── Big Data & Data Engineering ──────────────────────────────────────────────
    'apache spark':        {'python', 'scala', 'big data', 'data engineering'},
    'spark':               {'python', 'scala', 'big data', 'data engineering'},
    'hadoop':              {'java', 'big data', 'data engineering'},
    'kafka':               {'data engineering', 'streaming', 'backend', 'microservices'},
    'hive':                {'sql', 'big data', 'data engineering'},
    'dbt':                 {'sql', 'data engineering', 'data modeling'},
    'flink':               {'java', 'big data', 'streaming', 'data engineering'},

    # ── Business Intelligence & Reporting ────────────────────────────────────────
    'power bi':            {'data', 'reporting', 'sql', 'data visualization', 'business intelligence'},
    'tableau':             {'data', 'reporting', 'data visualization', 'business intelligence'},
    'looker':              {'data', 'reporting', 'business intelligence', 'sql'},
    'qlikview':            {'data', 'reporting', 'business intelligence'},
    'qlik sense':          {'data', 'reporting', 'business intelligence'},
    'ssrs':                {'sql', 'reporting', 'business intelligence', 'microsoft'},
    'ssis':                {'sql', 'etl', 'data engineering', 'microsoft'},
    'excel':               {'data analysis', 'reporting', 'office', 'vba'},
    'vba':                 {'excel', 'office', 'automation'},
    'google analytics':    {'data analysis', 'marketing', 'seo'},

    # ── JavaScript Frontend ──────────────────────────────────────────────────────
    'react':               {'javascript', 'frontend', 'html', 'css', 'jsx', 'component-based'},
    'next.js':             {'javascript', 'react', 'frontend', 'ssr', 'typescript'},
    'vue':                 {'javascript', 'frontend', 'html', 'css'},
    'nuxt.js':             {'javascript', 'vue', 'frontend', 'ssr'},
    'angular':             {'javascript', 'typescript', 'frontend', 'html', 'css'},
    'svelte':              {'javascript', 'frontend', 'html', 'css'},
    'ember.js':            {'javascript', 'frontend'},
    'jquery':              {'javascript', 'frontend', 'html', 'css'},
    'bootstrap':           {'css', 'html', 'frontend', 'responsive design'},
    'tailwind':            {'css', 'html', 'frontend', 'responsive design'},
    'tailwind css':        {'css', 'html', 'frontend', 'responsive design'},
    'sass':                {'css', 'frontend'},
    'less':                {'css', 'frontend'},
    'webpack':             {'javascript', 'frontend', 'build tools'},
    'vite':                {'javascript', 'frontend', 'build tools'},
    'redux':               {'javascript', 'react', 'state management'},
    'graphql':             {'api', 'backend', 'frontend', 'javascript'},
    'typescript':          {'javascript', 'frontend', 'backend'},

    # ── JavaScript Backend ────────────────────────────────────────────────────────
    'node.js':             {'javascript', 'backend', 'rest api', 'server-side'},
    'express':             {'javascript', 'node.js', 'backend', 'rest api'},
    'nest.js':             {'javascript', 'typescript', 'node.js', 'backend', 'rest api'},
    'fastify':             {'javascript', 'node.js', 'backend', 'rest api'},
    'socket.io':           {'javascript', 'node.js', 'websocket', 'real-time'},

    # ── Java ────────────────────────────────────────────────────────────────────
    'spring boot':         {'java', 'backend', 'rest api', 'microservices'},
    'spring':              {'java', 'backend', 'dependency injection'},
    'spring security':     {'java', 'backend', 'security', 'authentication'},
    'hibernate':           {'java', 'sql', 'orm', 'database'},
    'maven':               {'java', 'build tools'},
    'gradle':              {'java', 'kotlin', 'android', 'build tools'},
    'jakarta ee':          {'java', 'backend', 'enterprise'},
    'j2ee':                {'java', 'backend', 'enterprise'},
    'junit':               {'java', 'testing', 'unit testing'},
    'mockito':             {'java', 'testing', 'unit testing'},

    # ── .NET / C# ────────────────────────────────────────────────────────────────
    'asp.net':             {'c#', '.net', 'backend', 'rest api', 'microsoft'},
    'asp.net core':        {'c#', '.net', 'backend', 'rest api', 'microsoft'},
    'dotnet':              {'.net', 'c#', 'backend', 'microsoft'},
    '.net':                {'c#', 'backend', 'microsoft'},
    '.net core':           {'c#', '.net', 'backend', 'microsoft'},
    'blazor':              {'c#', '.net', 'frontend', 'microsoft'},
    'entity framework':    {'c#', '.net', 'orm', 'sql', 'database'},
    'wpf':                 {'c#', '.net', 'desktop', 'microsoft'},
    'xamarin':             {'c#', '.net', 'mobile'},
    'maui':                {'c#', '.net', 'mobile', 'cross-platform'},
    'azure devops':        {'devops', 'ci/cd', 'microsoft', 'azure'},
    'signalr':             {'c#', '.net', 'websocket', 'real-time'},

    # ── PHP ──────────────────────────────────────────────────────────────────────
    'laravel':             {'php', 'backend', 'rest api', 'orm', 'sql'},
    'symfony':             {'php', 'backend', 'rest api'},
    'wordpress':           {'php', 'cms', 'html', 'css'},
    'drupal':              {'php', 'cms', 'backend'},
    'codeigniter':         {'php', 'backend', 'rest api'},

    # ── Ruby ────────────────────────────────────────────────────────────────────
    'ruby on rails':       {'ruby', 'backend', 'rest api', 'orm', 'sql'},
    'rails':               {'ruby', 'backend', 'rest api'},
    'sinatra':             {'ruby', 'backend'},

    # ── Go / Rust / Scala ────────────────────────────────────────────────────────
    'gin':                 {'go', 'golang', 'backend', 'rest api', 'microservices'},
    'fiber':               {'go', 'golang', 'backend', 'rest api'},
    'actix':               {'rust', 'backend', 'rest api'},
    'play framework':      {'scala', 'java', 'backend', 'rest api'},
    'akka':                {'scala', 'java', 'backend', 'distributed systems'},

    # ── Mobile ──────────────────────────────────────────────────────────────────
    'react native':        {'javascript', 'react', 'mobile', 'ios', 'android', 'cross-platform'},
    'flutter':             {'dart', 'mobile', 'ios', 'android', 'cross-platform'},
    'swift':               {'ios', 'mobile', 'xcode', 'apple'},
    'swiftui':             {'swift', 'ios', 'mobile'},
    'objective-c':         {'ios', 'mobile', 'apple'},
    'kotlin':              {'android', 'java', 'mobile'},
    'jetpack compose':     {'kotlin', 'android', 'mobile'},
    'ionic':               {'javascript', 'mobile', 'hybrid', 'cross-platform'},
    'cordova':             {'javascript', 'mobile', 'hybrid'},
    'android studio':      {'android', 'mobile', 'java', 'kotlin'},
    'xcode':               {'ios', 'mobile', 'swift'},

    # ── Bases de Données Relationnelles ──────────────────────────────────────────
    'postgresql':          {'sql', 'database', 'relational database'},
    'mysql':               {'sql', 'database', 'relational database'},
    'mariadb':             {'sql', 'database', 'mysql', 'relational database'},
    'sqlite':              {'sql', 'database', 'relational database'},
    'oracle':              {'sql', 'database', 'relational database', 'enterprise'},
    'sql server':          {'sql', 'database', 'microsoft', 'relational database'},
    'mssql':               {'sql', 'database', 'microsoft', 'relational database'},
    'db2':                 {'sql', 'database', 'ibm', 'relational database'},

    # ── Bases de Données NoSQL ────────────────────────────────────────────────────
    'mongodb':             {'nosql', 'database', 'document database'},
    'redis':               {'nosql', 'database', 'cache', 'in-memory'},
    'cassandra':           {'nosql', 'database', 'distributed database', 'big data'},
    'elasticsearch':       {'nosql', 'database', 'search engine', 'data analysis'},
    'neo4j':               {'nosql', 'database', 'graph database'},
    'dynamodb':            {'nosql', 'database', 'aws', 'cloud'},
    'couchdb':             {'nosql', 'database', 'document database'},
    'firebase':            {'nosql', 'database', 'google', 'cloud', 'mobile'},
    'firestore':           {'nosql', 'database', 'firebase', 'google', 'cloud'},

    # ── DevOps & CI/CD ───────────────────────────────────────────────────────────
    'docker':              {'devops', 'linux', 'containerization'},
    'kubernetes':          {'docker', 'devops', 'linux', 'orchestration', 'containerization'},
    'helm':                {'kubernetes', 'devops', 'cloud'},
    'istio':               {'kubernetes', 'microservices', 'devops'},
    'terraform':           {'devops', 'cloud', 'infrastructure as code', 'iac'},
    'ansible':             {'devops', 'linux', 'automation', 'infrastructure as code'},
    'puppet':              {'devops', 'linux', 'automation'},
    'chef':                {'devops', 'linux', 'automation'},
    'jenkins':             {'ci/cd', 'devops', 'automation'},
    'github actions':      {'ci/cd', 'git', 'devops', 'automation'},
    'gitlab ci':           {'ci/cd', 'git', 'devops', 'automation'},
    'circleci':            {'ci/cd', 'devops', 'automation'},
    'travis ci':           {'ci/cd', 'devops', 'automation'},
    'argo cd':             {'ci/cd', 'kubernetes', 'devops', 'gitops'},
    'prometheus':          {'devops', 'monitoring', 'observability'},
    'grafana':             {'devops', 'monitoring', 'data visualization', 'observability'},
    'elk stack':           {'elasticsearch', 'devops', 'logging', 'monitoring'},
    'datadog':             {'devops', 'monitoring', 'observability', 'cloud'},
    'nginx':               {'devops', 'linux', 'backend', 'web server'},
    'apache':              {'devops', 'linux', 'backend', 'web server'},
    'linux':               {'bash', 'shell', 'devops', 'system administration'},
    'bash':                {'linux', 'shell', 'scripting', 'automation'},
    'powershell':          {'windows', 'scripting', 'automation', 'microsoft'},

    # ── Cloud ────────────────────────────────────────────────────────────────────
    'aws':                 {'cloud', 'devops', 'infrastructure'},
    'ec2':                 {'aws', 'cloud', 'linux'},
    'lambda':              {'aws', 'cloud', 'serverless'},
    's3':                  {'aws', 'cloud', 'storage'},
    'rds':                 {'aws', 'cloud', 'sql', 'database'},
    'azure':               {'cloud', 'devops', 'microsoft', 'infrastructure'},
    'gcp':                 {'cloud', 'devops', 'google', 'infrastructure'},
    'google cloud':        {'cloud', 'devops', 'google', 'infrastructure'},
    'cloudformation':      {'aws', 'cloud', 'infrastructure as code', 'devops'},
    'serverless':          {'cloud', 'backend', 'functions'},
    'vercel':              {'cloud', 'frontend', 'javascript', 'deployment'},
    'netlify':             {'cloud', 'frontend', 'javascript', 'deployment'},
    'heroku':              {'cloud', 'backend', 'deployment', 'paas'},

    # ── Sécurité Informatique ─────────────────────────────────────────────────────
    'oauth':               {'security', 'authentication', 'authorization', 'api'},
    'oauth2':              {'security', 'authentication', 'authorization', 'api'},
    'jwt':                 {'security', 'authentication', 'api', 'rest api'},
    'ssl/tls':             {'security', 'networking', 'encryption'},
    'penetration testing': {'security', 'ethical hacking', 'cybersecurity'},
    'kali linux':          {'linux', 'security', 'ethical hacking', 'cybersecurity'},
    'burp suite':          {'security', 'web security', 'penetration testing'},
    'metasploit':          {'security', 'penetration testing', 'ethical hacking'},
    'nmap':                {'security', 'networking', 'penetration testing'},
    'wireshark':           {'security', 'networking', 'protocol analysis'},
    'owasp':               {'security', 'web security', 'best practices'},
    'splunk':              {'security', 'siem', 'monitoring', 'logging'},
    'soc':                 {'security', 'monitoring', 'incident response'},

    # ── Testing & QA ─────────────────────────────────────────────────────────────
    'jest':                {'javascript', 'testing', 'unit testing'},
    'cypress':             {'javascript', 'testing', 'e2e testing', 'frontend'},
    'selenium':            {'testing', 'e2e testing', 'automation', 'python', 'java'},
    'pytest':              {'python', 'testing', 'unit testing'},
    'unittest':            {'python', 'testing', 'unit testing'},
    'postman':             {'api', 'testing', 'rest api'},
    'jmeter':              {'testing', 'performance testing', 'java'},
    'cucumber':            {'testing', 'bdd', 'agile'},
    'sonarqube':           {'code quality', 'devops', 'ci/cd'},
    'playwright':          {'javascript', 'testing', 'e2e testing'},
    'appium':              {'mobile', 'testing', 'automation'},

    # ── Gestion de Projet & Agile ─────────────────────────────────────────────────
    'scrum':               {'agile', 'project management', 'sprint', 'team work'},
    'kanban':              {'agile', 'project management', 'workflow'},
    'jira':                {'project management', 'agile', 'atlassian'},
    'confluence':          {'project management', 'documentation', 'atlassian'},
    'trello':              {'project management', 'agile', 'kanban'},
    'notion':              {'project management', 'documentation', 'productivity'},
    'asana':               {'project management', 'team work'},
    'safe':                {'agile', 'project management', 'scaling'},

    # ── Versioning & Collaboration ────────────────────────────────────────────────
    'git':                 {'version control', 'collaboration', 'devops'},
    'github':              {'git', 'version control', 'collaboration', 'devops'},
    'gitlab':              {'git', 'version control', 'ci/cd', 'devops'},
    'bitbucket':           {'git', 'version control', 'atlassian', 'collaboration'},

    # ── ERP & CRM ────────────────────────────────────────────────────────────────
    'sap':                 {'erp', 'enterprise', 'business process'},
    'sap hana':            {'sap', 'erp', 'database', 'in-memory'},
    'sap s/4hana':         {'sap', 'erp', 'enterprise'},
    'abap':                {'sap', 'erp', 'programming'},
    'oracle erp':          {'oracle', 'erp', 'enterprise'},
    'odoo':                {'erp', 'python', 'crm', 'enterprise'},
    'salesforce':          {'crm', 'cloud', 'enterprise', 'sales'},
    'hubspot':             {'crm', 'marketing', 'sales'},
    'dynamics 365':        {'microsoft', 'crm', 'erp', 'cloud'},
    'microsoft dynamics':  {'microsoft', 'crm', 'erp'},

    # ── Design & UX/UI ────────────────────────────────────────────────────────────
    'figma':               {'ui/ux', 'design', 'prototyping', 'user interface'},
    'adobe xd':            {'ui/ux', 'design', 'prototyping', 'user interface'},
    'sketch':              {'ui/ux', 'design', 'prototyping', 'mac'},
    'invision':            {'ui/ux', 'design', 'prototyping'},
    'zeplin':              {'ui/ux', 'design', 'developer handoff'},
    'photoshop':           {'design', 'image editing', 'adobe'},
    'illustrator':         {'design', 'vector graphics', 'adobe'},
    'after effects':       {'design', 'animation', 'adobe', 'video'},
    'premiere pro':        {'video editing', 'adobe', 'multimedia'},
    'blender':             {'3d modeling', 'animation', 'design'},

    # ── Réseaux & Systèmes ────────────────────────────────────────────────────────
    'cisco':               {'networking', 'ccna', 'network administration'},
    'ccna':                {'networking', 'cisco', 'network administration'},
    'ccnp':                {'networking', 'cisco', 'network administration'},
    'tcp/ip':              {'networking', 'protocols'},
    'vpn':                 {'networking', 'security', 'network administration'},
    'active directory':    {'windows server', 'microsoft', 'network administration', 'sysadmin'},
    'windows server':      {'microsoft', 'sysadmin', 'network administration'},
    'vmware':              {'virtualization', 'infrastructure', 'sysadmin'},
    'hyper-v':             {'virtualization', 'microsoft', 'windows server', 'infrastructure'},
    'virtualization':      {'vmware', 'hyper-v', 'infrastructure'},

    # ── Systèmes Embarqués & IoT ──────────────────────────────────────────────────
    'arduino':             {'embedded systems', 'iot', 'c', 'electronics'},
    'raspberry pi':        {'embedded systems', 'iot', 'linux', 'python'},
    'stm32':               {'embedded systems', 'c', 'microcontroller', 'electronics'},
    'rtos':                {'embedded systems', 'c', 'real-time systems'},
    'mqtt':                {'iot', 'embedded systems', 'networking', 'protocol'},
    'can bus':             {'embedded systems', 'automotive', 'electronics', 'protocol'},
    'vhdl':                {'fpga', 'hardware', 'electronics'},
    'verilog':             {'fpga', 'hardware', 'electronics'},
    'fpga':                {'hardware', 'vhdl', 'verilog', 'electronics'},

    # ── Architecture Logicielle ────────────────────────────────────────────────────
    'microservices':       {'backend', 'docker', 'api', 'distributed systems'},
    'rest api':            {'backend', 'api', 'http', 'json'},
    'graphql':             {'api', 'backend', 'frontend'},
    'grpc':                {'api', 'backend', 'microservices', 'protocol'},
    'rabbitmq':            {'backend', 'messaging', 'microservices', 'async'},
    'message queue':       {'backend', 'async', 'microservices'},
    'design patterns':     {'software architecture', 'oop', 'best practices'},
    'solid':               {'software architecture', 'oop', 'best practices'},
    'clean architecture':  {'software architecture', 'backend', 'best practices'},
    'ddd':                 {'software architecture', 'backend', 'domain driven design'},
    'tdd':                 {'testing', 'software architecture', 'best practices'},
    'cqrs':                {'software architecture', 'backend', 'distributed systems'},

    # ── Génie Électrique & Électronique ──────────────────────────────────────────
    'matlab':              {'simulation', 'mathematics', 'engineering', 'signal processing'},
    'simulink':            {'matlab', 'simulation', 'control systems', 'engineering'},
    'labview':             {'instrumentation', 'automation', 'engineering', 'electronics'},
    'autocad electrical':  {'autocad', 'electrical engineering', 'cad', 'design'},
    'pspice':              {'simulation', 'electronics', 'circuit design'},
    'multisim':            {'simulation', 'electronics', 'circuit design'},
    'plc':                 {'automation', 'industrial', 'scada', 'engineering'},
    'scada':               {'plc', 'automation', 'industrial', 'monitoring'},
    'hmi':                 {'scada', 'automation', 'industrial', 'plc'},
    'ladder logic':        {'plc', 'automation', 'industrial'},
    'siemens step 7':      {'plc', 'siemens', 'automation', 'industrial'},
    'tia portal':          {'plc', 'siemens', 'automation', 'industrial'},
    'allen bradley':       {'plc', 'automation', 'industrial'},
    'eplan':               {'electrical engineering', 'cad', 'design', 'automation'},
    'etap':                {'electrical engineering', 'power systems', 'simulation'},
    'proteus':             {'electronics', 'simulation', 'embedded systems', 'circuit design'},
    'kicad':               {'electronics', 'pcb design', 'circuit design'},
    'altium designer':     {'electronics', 'pcb design', 'circuit design'},
    'eagle':               {'electronics', 'pcb design', 'circuit design'},
    'power electronics':   {'electrical engineering', 'electronics', 'energy'},
    'renewable energy':    {'electrical engineering', 'energy', 'photovoltaic', 'wind'},
    'photovoltaic':        {'renewable energy', 'electrical engineering', 'energy'},
    'electrical engineering': {'electronics', 'power systems', 'automation', 'engineering'},

    # ── Génie Mécanique & Industriel ─────────────────────────────────────────────
    'autocad':             {'cad', 'design', 'mechanical engineering', 'technical drawing'},
    'solidworks':          {'cad', 'mechanical engineering', '3d modeling', 'simulation'},
    'catia':               {'cad', 'mechanical engineering', '3d modeling', 'automotive', 'aerospace'},
    'inventor':            {'cad', 'mechanical engineering', '3d modeling', 'autodesk'},
    'fusion 360':          {'cad', 'mechanical engineering', '3d modeling', 'autodesk'},
    'ansys':               {'simulation', 'fea', 'mechanical engineering', 'cfd'},
    'abaqus':              {'simulation', 'fea', 'mechanical engineering', 'structural analysis'},
    'comsol':              {'simulation', 'fea', 'mechanical engineering', 'multiphysics'},
    'pro/engineer':        {'cad', 'mechanical engineering', '3d modeling'},
    'creo':                {'cad', 'mechanical engineering', '3d modeling', 'ptc'},
    'nx':                  {'cad', 'mechanical engineering', '3d modeling', 'siemens'},
    'lean manufacturing':  {'industrial engineering', 'process improvement', 'quality', 'manufacturing'},
    'six sigma':           {'quality', 'process improvement', 'statistical analysis', 'manufacturing'},
    'iso 9001':            {'quality management', 'quality', 'audit', 'certification'},
    'kaizen':              {'lean manufacturing', 'process improvement', 'quality'},
    '5s':                  {'lean manufacturing', 'industrial engineering', 'quality'},
    'smed':                {'lean manufacturing', 'industrial engineering', 'manufacturing'},
    'amdec':               {'quality', 'risk analysis', 'maintenance', 'industrial engineering'},
    'gmao':                {'maintenance', 'industrial', 'asset management'},
    'maintenance':         {'industrial engineering', 'gmao', 'reliability'},
    'mechanical engineering': {'cad', 'simulation', 'thermodynamics', 'materials science'},
    'thermodynamics':      {'mechanical engineering', 'physics', 'engineering'},
    'hydraulics':          {'mechanical engineering', 'fluid mechanics', 'engineering'},
    'pneumatics':          {'mechanical engineering', 'automation', 'industrial'},

    # ── Gestion, Management & RH ─────────────────────────────────────────────────
    'gestion de projet':   {'project management', 'planning', 'team management', 'leadership'},
    'management':          {'leadership', 'team management', 'communication', 'strategy'},
    'leadership':          {'management', 'team management', 'communication'},
    'ressources humaines': {'rh', 'recruitment', 'hr', 'payroll', 'talent management'},
    'rh':                  {'ressources humaines', 'hr', 'recruitment', 'talent management'},
    'recrutement':         {'hr', 'rh', 'talent management', 'sourcing'},
    'paie':                {'hr', 'rh', 'payroll', 'accounting'},
    'formation':           {'hr', 'rh', 'e-learning', 'talent management'},
    'sirh':                {'hr', 'rh', 'erp', 'payroll', 'software'},
    'gpec':                {'hr', 'rh', 'talent management', 'strategic planning'},
    'marketing':           {'communication', 'seo', 'social media', 'strategy', 'analytics'},
    'seo':                 {'marketing', 'google analytics', 'web', 'content'},
    'sem':                 {'marketing', 'google ads', 'paid advertising', 'analytics'},
    'google ads':          {'marketing', 'sem', 'paid advertising'},
    'social media':        {'marketing', 'communication', 'content'},
    'content marketing':   {'marketing', 'seo', 'communication', 'writing'},
    'crm':                 {'marketing', 'sales', 'customer management'},
    'supply chain':        {'logistics', 'procurement', 'inventory management', 'operations'},
    'logistique':          {'supply chain', 'logistics', 'transport', 'warehouse'},
    'procurement':         {'supply chain', 'purchasing', 'negotiation'},
    'lean':                {'process improvement', 'quality', 'supply chain', 'operations'},

    # ── Finance, Économie & Comptabilité ─────────────────────────────────────────
    'comptabilité':        {'accounting', 'finance', 'audit', 'gestion financière'},
    'accounting':          {'comptabilité', 'finance', 'audit', 'financial reporting'},
    'audit':               {'accounting', 'comptabilité', 'finance', 'risk management'},
    'finance':             {'accounting', 'financial analysis', 'budget', 'economics'},
    'contrôle de gestion': {'finance', 'accounting', 'budget', 'reporting', 'kpi'},
    'budget':              {'finance', 'accounting', 'planning', 'contrôle de gestion'},
    'trésorerie':          {'finance', 'cash management', 'accounting'},
    'fiscalité':           {'accounting', 'finance', 'tax', 'audit'},
    'analyse financière':  {'finance', 'accounting', 'financial modeling', 'reporting'},
    'financial modeling':  {'finance', 'excel', 'accounting', 'analysis'},
    'bloomberg':           {'finance', 'financial markets', 'trading', 'analytics'},
    'reuters':             {'finance', 'financial markets', 'trading'},
    'swift':               {'finance', 'banking', 'payment systems'},
    'bâle iii':            {'banking', 'finance', 'risk management', 'compliance'},
    'ifrs':                {'accounting', 'finance', 'audit', 'financial reporting'},
    'économétrie':         {'economics', 'statistics', 'data analysis', 'mathematics'},
    'statistiques':        {'data analysis', 'mathematics', 'economics', 'research'},
    'r':                   {'statistics', 'data analysis', 'data science', 'economics'},
    'spss':                {'statistics', 'data analysis', 'social sciences', 'research'},
    'stata':               {'statistics', 'economics', 'data analysis', 'research'},
    'actuariat':           {'mathematics', 'statistics', 'finance', 'insurance'},
    'risk management':     {'finance', 'audit', 'compliance', 'banking'},
    'compliance':          {'risk management', 'finance', 'banking', 'audit', 'legal'},
}


def calculer_annees_experience(analyse_cv) -> float:
    """Estime le nombre d'années d'expérience professionnelle à partir du CV analysé."""
    text_lines = _extract_text_lines(analyse_cv)
    date_ranges = _collect_all_date_ranges(analyse_cv, text_lines)
    exp_ranges = [item for item in date_ranges if item.section == 'experience']

    if exp_ranges:
        total_years = sum(max(0, item.end - item.start) for item in exp_ranges)
        return float(min(total_years, 45))

    years_found: list[int] = []
    for item in getattr(analyse_cv, 'experiences', []) or []:
        if isinstance(item, dict):
            for key in ('duree', 'description', 'poste', 'periode'):
                value = str(item.get(key, '')).lower()
                years_found.extend(int(y) for y in re.findall(r'(\d+)\s*ans?', value))
        else:
            years_found.extend(int(y) for y in re.findall(r'(\d+)\s*ans?', str(item).lower()))

    if years_found:
        return float(min(max(years_found), 45))

    return 0.0


def _calculer_score_experience(annees_candidat: float, offre) -> float:
    """Score expérience 0-100, comparé à l'exigence de l'offre si disponible."""
    required = getattr(offre, 'experience', None)
    if required and required > 0:
        ratio = annees_candidat / float(required)
        return round(min(ratio * 100, 100.0), 2)
    if annees_candidat <= 0:
        return 0.0
    return round(min(annees_candidat / 10.0 * 100, 100.0), 2)


def _expand_competences(competences_set):
    """
    Enrichit un ensemble de compétences avec les compétences implicitement liées.
    Exemple : {'django'} → {'django', 'python', 'rest api', 'backend'}
    """
    expanded = set(competences_set)
    for skill in competences_set:
        related = SEMANTIC_SKILL_MAP.get(skill.lower(), set())
        expanded.update(related)
    return expanded


def calculer_score(analyse_cv, offre):
    

   
    competences_cv = ' '.join(analyse_cv.competences).lower()
    texte_cv = f"{competences_cv} {analyse_cv.texte_brut[:1000]}".lower()

   
    competences_offre = ' '.join(offre.competences_requises).lower()
    texte_offre = f"{offre.titre} {offre.description} {competences_offre}".lower()

    # ── 2. Vectorisation TF-IDF ───────────────────────────
    vectorizer = TfidfVectorizer()
    try:
        tfidf_matrix = vectorizer.fit_transform([texte_cv, texte_offre])
    except Exception:
        return _score_vide()

    # ── 3. Similarité cosinus ─────────────────────────────
    similarite = cosine_similarity(tfidf_matrix[0:1], tfidf_matrix[1:2])
    score_tfidf = float(similarite[0][0]) * 100  # convertir en %

    # ── 4. Score compétences avec enrichissement sémantique ───────────────────
    competences_cv_set    = set(c.lower() for c in analyse_cv.competences)
    competences_offre_set = set(c.lower() for c in offre.competences_requises)

  
    competences_cv_expanded    = _expand_competences(competences_cv_set)
    competences_offre_expanded = _expand_competences(competences_offre_set)

    # Compétences qui matchent EXACTEMENT (pour info)
    competences_matchees_exact = competences_cv_set & competences_offre_set

    # Compétences qui matchent SÉMANTIQUEMENT (pour le calcul du score)
    # Exemple : Django (CV) ↔ Python (offre) → match sémantique comptabilisé
    competences_matchees_semantiques = competences_cv_expanded & competences_offre_expanded

    # Score compétences sémantique = % de compétences de l'offre (enrichies) couvertes par le CV (enrichi)
    if competences_offre_expanded:
        score_competences = (len(competences_matchees_semantiques) / len(competences_offre_expanded)) * 100
        score_competences = min(score_competences, 100.0)
    else:
        score_competences = 0.0

    # ── 5. Score expérience ───────────────────────────────
    annees_experience = calculer_annees_experience(analyse_cv)
    score_experience = _calculer_score_experience(annees_experience, offre)

    # ── 6. Score global pondéré ───────────────────────────
    # Pondération métier: 55% compétences + 25% TF-IDF + 20% expérience
    score_global = (score_tfidf * 0.25) + (score_competences * 0.55) + (score_experience * 0.20)
    score_global = round(min(score_global, 100), 2)  # max 100%

    # ── 7. Générer recommandation textuelle ───────────────
    # IMPORTANT: On utilise les compétences SÉMANTIQUES pour le calcul,
    # mais pour le texte des manquantes on se base sur ce que l'offre demande vraiment.
    recommandation = generer_recommandation(
        score_global,
        competences_matchees_semantiques,
        competences_offre_set,
    )

    # Pour l'UI, on renvoie les compétences de l'offre qui ont été validées sémantiquement
    competences_validees_pour_ui = competences_offre_set & competences_matchees_semantiques

    return {
        "score_global":          score_global,
        "score_competences":     round(score_competences, 2),
        "score_experience":      score_experience,
        "annees_experience":     annees_experience,
        "competences_matchees":  sorted(competences_validees_pour_ui),
        "recommandation":        recommandation,
    }


def generer_recommandation(score, competences_matchees_semantiques, competences_requises_brutes):
    """Génère une recommandation textuelle selon le score sémantique."""
    
    # Les manquantes = ce que l'offre demande EXACTEMENT - ce que le candidat maîtrise SÉMANTIQUEMENT
    manquantes = competences_requises_brutes - competences_matchees_semantiques

    if score >= 70:
        msg = " Profil très compatible avec l'offre."
    elif score >= 40:
        msg = " Profil moyennement compatible."
    else:
        msg = " Profil peu compatible avec l'offre."

    if manquantes:
        # On affiche max 4 compétences pour ne pas polluer l'UI
        msg += f" Compétences manquantes : {', '.join(list(manquantes)[:4])}."
    else:
        msg += " Toutes les compétences requises sont présentes."

    return msg


def _score_vide():
    """Retourne un score vide en cas d'erreur."""
    return {
        "score_global":         0.0,
        "score_competences":    0.0,
        "score_experience":     0.0,
        "competences_matchees": [],
        "recommandation":       " Impossible de calculer le score.",
    }


def batch_scoring(offre):
    """
    Calcule le score pour TOUTES les candidatures d'une offre.
    Retourne une liste triée par score décroissant.
    """
    from ..models import AnalyseCV

    # Récupérer toutes les candidatures avec une analyse terminée
    analyses = AnalyseCV.objects.filter(
        candidature__offre=offre,
        statut='terminee'
    ).select_related('candidature__candidat')

    resultats = []
    for analyse in analyses:
        scores = calculer_score(analyse, offre)

        # Sauvegarder les scores dans la base
        analyse.score_global         = scores['score_global']
        analyse.score_competences    = scores['score_competences']
        analyse.score_experience     = scores.get('score_experience', 0)
        analyse.annees_experience    = scores.get('annees_experience', 0)
        analyse.competences_matchees = scores['competences_matchees']
        analyse.recommandation       = scores['recommandation']
        analyse.save()

        resultats.append({
            "candidature_id": analyse.candidature.id,
            "candidat":       f"{analyse.candidature.candidat.first_name} {analyse.candidature.candidat.last_name}",
            "score_global":   scores['score_global'],
            "recommandation": scores['recommandation'],
        })

    # Trier par score décroissant
    return sorted(resultats, key=lambda x: x['score_global'], reverse=True)