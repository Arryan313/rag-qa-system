import numpy as np
import PyPDF2
import io
from typing import List, Tuple
from sentence_transformers import SentenceTransformer

# Load model once at startup
print("🔄 Loading embedding model...")
embedding_model = SentenceTransformer("all-MiniLM-L6-v2")
print("✅ Embedding model loaded")

CHUNK_SIZE = 500       # characters per chunk
CHUNK_OVERLAP = 100    # overlap between chunks
TOP_K = 4              # number of chunks to retrieve


def extract_text_from_pdf(file_bytes: bytes) -> str:
    reader = PyPDF2.PdfReader(io.BytesIO(file_bytes))
    text = ""
    for page in reader.pages:
        text += page.extract_text() or ""
    return text


def extract_text_from_txt(file_bytes: bytes) -> str:
    return file_bytes.decode("utf-8", errors="ignore")


def chunk_text(text: str) -> List[str]:
    """Split text into overlapping chunks."""
    text = " ".join(text.split())  # normalize whitespace
    chunks = []
    start = 0
    while start < len(text):
        end = start + CHUNK_SIZE
        chunk = text[start:end]
        if chunk.strip():
            chunks.append(chunk.strip())
        start += CHUNK_SIZE - CHUNK_OVERLAP
    return chunks


def embed_texts(texts: List[str]) -> List[List[float]]:
    """Generate embeddings for a list of texts."""
    embeddings = embedding_model.encode(texts, convert_to_numpy=True)
    return embeddings.tolist()


def embed_query(query: str) -> List[float]:
    """Embed a single query string."""
    return embedding_model.encode([query], convert_to_numpy=True)[0].tolist()


def cosine_similarity(a: List[float], b: List[float]) -> float:
    """Compute cosine similarity between two vectors."""
    a = np.array(a)
    b = np.array(b)
    norm_a = np.linalg.norm(a)
    norm_b = np.linalg.norm(b)
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return float(np.dot(a, b) / (norm_a * norm_b))


def retrieve_relevant_chunks(
    query_embedding: List[float],
    all_chunks: List[dict],
    top_k: int = TOP_K,
    document_id: int = None
) -> List[Tuple[dict, float]]:
    """Retrieve the top-k most relevant chunks by cosine similarity."""
    if document_id is not None:
        candidates = [c for c in all_chunks if c["document_id"] == document_id]
    else:
        candidates = all_chunks

    scored = []
    for chunk in candidates:
        score = cosine_similarity(query_embedding, chunk["embedding"])
        scored.append((chunk, score))

    scored.sort(key=lambda x: x[1], reverse=True)
    return scored[:top_k]


def build_context(chunks_with_scores: List[Tuple[dict, float]]) -> str:
    """Format retrieved chunks as context for the prompt."""
    parts = []
    for i, (chunk, score) in enumerate(chunks_with_scores, 1):
        parts.append(
            f"[Source {i} | File: {chunk.get('filename', 'unknown')} | "
            f"Chunk #{chunk['chunk_index']+1} | Relevance: {score:.2f}]\n{chunk['content']}"
        )
    return "\n\n---\n\n".join(parts)


def build_prompt(question: str, context: str) -> str:
    return f"""You are a helpful assistant that answers questions based on the provided document excerpts.

Use ONLY the information from the context below to answer the question. 
If the answer is not found in the context, say "I couldn't find relevant information in the uploaded documents."
Be concise, accurate, and cite which source(s) you used.

CONTEXT:
{context}

QUESTION: {question}

ANSWER:"""
