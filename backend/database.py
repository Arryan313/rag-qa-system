import sqlite3
import json
import os
from typing import Optional

DB_PATH = "rag_system.db"


def get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_connection()
    cursor = conn.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS documents (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT NOT NULL,
            file_type TEXT NOT NULL,
            total_chunks INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS chunks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            document_id INTEGER NOT NULL,
            chunk_index INTEGER NOT NULL,
            content TEXT NOT NULL,
            embedding TEXT NOT NULL,
            FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
        )
    """)

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS chat_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            document_id INTEGER,
            question TEXT NOT NULL,
            answer TEXT NOT NULL,
            sources TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL
        )
    """)

    conn.commit()
    conn.close()
    print("✅ Database initialized")


def insert_document(filename: str, file_type: str) -> int:
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO documents (filename, file_type) VALUES (?, ?)",
        (filename, file_type)
    )
    doc_id = cursor.lastrowid
    conn.commit()
    conn.close()
    return doc_id


def update_document_chunks(doc_id: int, total_chunks: int):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "UPDATE documents SET total_chunks = ? WHERE id = ?",
        (total_chunks, doc_id)
    )
    conn.commit()
    conn.close()


def insert_chunk(document_id: int, chunk_index: int, content: str, embedding: list):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO chunks (document_id, chunk_index, content, embedding) VALUES (?, ?, ?, ?)",
        (document_id, chunk_index, content, json.dumps(embedding))
    )
    conn.commit()
    conn.close()


def get_all_documents():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM documents ORDER BY created_at DESC")
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_document_by_id(doc_id: int):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM documents WHERE id = ?", (doc_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None


def get_chunks_for_document(doc_id: int):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "SELECT * FROM chunks WHERE document_id = ? ORDER BY chunk_index",
        (doc_id,)
    )
    rows = cursor.fetchall()
    conn.close()
    chunks = []
    for r in rows:
        d = dict(r)
        d["embedding"] = json.loads(d["embedding"])
        chunks.append(d)
    return chunks


def get_all_chunks():
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("""
        SELECT c.*, d.filename FROM chunks c
        JOIN documents d ON c.document_id = d.id
    """)
    rows = cursor.fetchall()
    conn.close()
    chunks = []
    for r in rows:
        d = dict(r)
        d["embedding"] = json.loads(d["embedding"])
        chunks.append(d)
    return chunks


def delete_document(doc_id: int):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute("DELETE FROM documents WHERE id = ?", (doc_id,))
    conn.commit()
    conn.close()


def insert_chat(document_id: Optional[int], question: str, answer: str, sources: list):
    conn = get_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO chat_history (document_id, question, answer, sources) VALUES (?, ?, ?, ?)",
        (document_id, question, answer, json.dumps(sources))
    )
    conn.commit()
    conn.close()


def get_chat_history(document_id: Optional[int] = None, limit: int = 50):
    conn = get_connection()
    cursor = conn.cursor()
    if document_id:
        cursor.execute(
            "SELECT * FROM chat_history WHERE document_id = ? ORDER BY created_at DESC LIMIT ?",
            (document_id, limit)
        )
    else:
        cursor.execute(
            "SELECT * FROM chat_history ORDER BY created_at DESC LIMIT ?",
            (limit,)
        )
    rows = cursor.fetchall()
    conn.close()
    history = []
    for r in rows:
        d = dict(r)
        d["sources"] = json.loads(d["sources"]) if d["sources"] else []
        history.append(d)
    return history
