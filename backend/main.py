import importlib
import os
from urllib import response
from fastapi import FastAPI, UploadFile, File, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

genai = importlib.import_module("google.generativeai")
import database as db
import rag

# ── Init ─────────────────────────────────────────────────────────────
app = FastAPI(title="RAG Document Q&A", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

db.init_db()

API_KEY = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
if API_KEY:
    genai.configure(api_key=API_KEY)
    gemini_model = genai.GenerativeModel("gemini-flash-latest")
else:
    gemini_model = None
    print("⚠️ GEMINI_API_KEY not set. Set backend/.env with GEMINI_API_KEY=YOUR_KEY or set GOOGLE_API_KEY env var.")

# ── Models ────────────────────────────────────────────────────────────
class QuestionRequest(BaseModel):
    question: str
    document_id: Optional[int] = None   # None = search across ALL docs


# ── Routes ───────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"message": "RAG Q&A API is running 🚀"}


@app.get("/health")
def health():
    return {"status": "ok"}


# ── Documents ─────────────────────────────────────────────────────────

@app.post("/documents/upload")
async def upload_document(file: UploadFile = File(...)):
    """Upload a PDF or TXT document and index it."""
    allowed = {
        "application/pdf": "pdf",
        "text/plain": "txt",
    }
    content_type = file.content_type or ""
    # Fallback: detect by extension
    if content_type not in allowed:
        ext = (file.filename or "").rsplit(".", 1)[-1].lower()
        if ext == "pdf":
            content_type = "application/pdf"
        elif ext == "txt":
            content_type = "text/plain"
        else:
            raise HTTPException(status_code=400, detail="Only PDF and TXT files are supported.")

    file_type = allowed[content_type]
    file_bytes = await file.read()

    # Extract text
    if file_type == "pdf":
        text = rag.extract_text_from_pdf(file_bytes)
    else:
        text = rag.extract_text_from_txt(file_bytes)

    if not text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from the file.")

    # Chunk text
    chunks = rag.chunk_text(text)
    if not chunks:
        raise HTTPException(status_code=400, detail="Document produced no usable text chunks.")

    # Save document record
    filename = file.filename or "uploaded_document"
    doc_id = db.insert_document(filename, file_type)

    # Embed chunks (batch)
    embeddings = rag.embed_texts(chunks)

    # Store chunks
    for i, (chunk, emb) in enumerate(zip(chunks, embeddings)):
        db.insert_chunk(doc_id, i, chunk, emb)

    db.update_document_chunks(doc_id, len(chunks))

    return {
        "id": doc_id,
        "filename": file.filename,
        "file_type": file_type,
        "total_chunks": len(chunks),
        "message": f"Indexed {len(chunks)} chunks successfully.",
    }


@app.get("/documents")
def list_documents():
    """List all uploaded documents."""
    return db.get_all_documents()


@app.get("/documents/{doc_id}")
def get_document(doc_id: int):
    doc = db.get_document_by_id(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    return doc


@app.delete("/documents/{doc_id}")
def delete_document(doc_id: int):
    doc = db.get_document_by_id(doc_id)
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found.")
    db.delete_document(doc_id)
    return {"message": f"Document '{doc['filename']}' deleted."}


# ── Q&A ───────────────────────────────────────────────────────────────

@app.post("/ask")
def ask_question(body: QuestionRequest):
    """Answer a question using RAG over uploaded documents."""
    question = body.question.strip()
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    # Validate document if specified
    if body.document_id is not None:
        doc = db.get_document_by_id(body.document_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Document not found.")

    # Embed query
    query_embedding = rag.embed_query(question)

    # Retrieve chunks
    all_chunks = db.get_all_chunks()
    if not all_chunks:
        raise HTTPException(status_code=400, detail="No documents indexed yet. Please upload a document first.")

    retrieve_kwargs = {}
    if body.document_id is not None:
        retrieve_kwargs["document_id"] = body.document_id

    relevant = rag.retrieve_relevant_chunks(
        query_embedding,
        all_chunks,
        **retrieve_kwargs,
    )

    if not relevant:
        raise HTTPException(status_code=404, detail="No relevant chunks found.")

    # Build context & prompt
    context = rag.build_context(relevant)
    prompt = rag.build_prompt(question, context)

    # Call Gemini
    if gemini_model is None:
        raise HTTPException(status_code=502, detail="Gemini API key not set. Create backend/.env with GEMINI_API_KEY=YOUR_KEY or set GOOGLE_API_KEY environment variable.")
    try:
        response = gemini_model.generate_content(prompt)
        answer = response.text
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"Gemini API error: {str(e)}")

    # Build sources list
    sources = [
        {
            "filename": chunk.get("filename", "unknown"),
            "chunk_index": chunk["chunk_index"],
            "document_id": chunk["document_id"],
            "score": round(score, 4),
            "preview": chunk["content"][:200] + ("…" if len(chunk["content"]) > 200 else ""),
        }
        for chunk, score in relevant
    ]

    # Persist to history
    db.insert_chat(body.document_id, question, answer, sources)

    return {
        "question": question,
        "answer": answer,
        "sources": sources,
        "document_id": body.document_id,
    }


# ── Chat History ──────────────────────────────────────────────────────

@app.get("/history")
def get_history(document_id: Optional[int] = Query(None), limit: int = Query(50)):
    """Retrieve chat history."""
    return db.get_chat_history(document_id=document_id, limit=limit)


@app.delete("/history")
def clear_history():
    """Clear all chat history (not documents)."""
    import sqlite3
    conn = db.get_connection()
    conn.execute("DELETE FROM chat_history")
    conn.commit()
    conn.close()
    return {"message": "Chat history cleared."}
