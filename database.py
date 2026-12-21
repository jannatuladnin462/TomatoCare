
import sqlite3
from pathlib import Path


# Database location
BASE_DIR = Path(__file__).resolve().parent

DB_PATH = BASE_DIR / "tomatocare.db"


# Connect to database
def get_connection():

    connection = sqlite3.connect(DB_PATH)

    connection.row_factory = sqlite3.Row

    return connection


# Initialize database
def init_db():

    connection = get_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS plant_history (

            id INTEGER PRIMARY KEY AUTOINCREMENT,

            plant_id TEXT NOT NULL,

            disease TEXT NOT NULL,

            confidence REAL NOT NULL,

            model TEXT NOT NULL,

            detection_date TEXT NOT NULL

        )
    """)

    connection.commit()

    connection.close()

    print("Database initialized successfully.")



# Save detection record
def save_record(plant_id, disease, confidence,
                model, detection_date):

    connection = get_connection()

    cursor = connection.execute("""
        INSERT INTO plant_history (
            plant_id,
            disease,
            confidence,
            model,
            detection_date
        )
        VALUES (?, ?, ?, ?, ?)
    """, (
        plant_id,
        disease,
        confidence,
        model,
        detection_date
    ))

    record_id = cursor.lastrowid

    connection.commit()
    connection.close()

    return record_id


# Retrieve detection history
def get_history(plant_id=None):

    connection = get_connection()

    if plant_id:

        records = connection.execute("""
            SELECT * FROM plant_history
            WHERE plant_id = ?
            ORDER BY detection_date DESC, id DESC
        """, (plant_id,)).fetchall()

    else:

        records = connection.execute("""
            SELECT * FROM plant_history
            ORDER BY detection_date DESC, id DESC
        """).fetchall()

    connection.close()

    return [dict(record) for record in records]


# Delete detection record
def delete_record(record_id):

    connection = get_connection()

    cursor = connection.execute("""
        DELETE FROM plant_history
        WHERE id = ?
    """, (record_id,))

    deleted = cursor.rowcount > 0

    connection.commit()
    connection.close()

    return deleted


def save_multiple_records(plant_id, results, detection_date):

    connection = get_connection()

    try:

        with connection:

            connection.executemany("""
                INSERT INTO plant_history (
                    plant_id,
                    disease,
                    confidence,
                    model,
                    detection_date
                )
                VALUES (?, ?, ?, ?, ?)
            """, [
                (
                    plant_id,
                    result["disease"],
                    result["confidence"],
                    result["model"],
                    detection_date
                )
                for result in results
            ])

        return len(results)

    finally:

        connection.close()


if __name__ == "__main__":

    init_db()
