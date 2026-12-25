"""Legacy helper: import a SQLite ``students`` table into MongoDB.

Run from anywhere with ``python scripts/migrate_sqlite_to_mongo.py`` after
starting MongoDB and ensuring requirements are installed. The application's
canonical, repeatable importer is ``scripts/import_students.py``.
"""
import sqlite3
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from database import get_collection

def migrate(sqlite_db_path='college.db'):
    conn = sqlite3.connect(sqlite_db_path)
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM students")
    rows = cursor.fetchall()
    columns = [desc[0] for desc in cursor.description]

    docs = []
    for row in rows:
        doc = dict(zip(columns, row))
        # Remove SQLite 'id' if present
        doc.pop('id', None)
        docs.append(doc)

    coll = get_collection()
    for d in docs:
        # Use upsert to avoid duplicates
        coll.update_one({'student_id': d['student_id']}, {'$set': d}, upsert=True)

    conn.close()
    print(f"Migrated {len(docs)} students to MongoDB")

if __name__ == '__main__':
    migrate()