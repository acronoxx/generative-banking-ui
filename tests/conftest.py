import os

from dotenv import load_dotenv

# database.py exige DB_PASSWORD dès l'import. On lit d'abord le vrai .env (s'il existe),
# puis on met une valeur factice seulement si rien n'est défini : le moteur SQLAlchemy
# est créé mais ne se connecte jamais pendant les tests de seed_database.
load_dotenv()
os.environ.setdefault("DB_PASSWORD", "test")
