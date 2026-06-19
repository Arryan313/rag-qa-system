# 🧠 DocMind – RAG-Powered Document Q&A System

Ask questions about your PDFs and text files using AI + vector search.

## Stack
| Layer | Tech |
|-------|------|
| Backend | FastAPI + Uvicorn |
| AI | Google Gemini 1.5 Flash (free) or Claude (paid) |
| Embeddings | sentence-transformers (all-MiniLM-L6-v2) |
| Database | SQLite (no server needed) |
| Frontend | React 18 + Vite |

---

## Prerequisites

- **Python 3.9 – 3.13** (⚠️ Python 3.14 has compatibility issues — see Troubleshooting)
- **Node.js 18+**
- A **free Gemini API key** → https://aistudio.google.com/app/apikey

---

## 🔑 Getting Your API Key (Free)

This project uses **Google Gemini** which is **100% free**:

1. Go to https://aistudio.google.com/app/apikey
2. Sign in with your Google account
3. Click **"Create API Key"**
4. Copy the key — it starts with `AIza...`

---

## 🔐 Setting Your API Key (Recommended: .env file)

Create a file called `.env` inside the `backend/` folder:

```
GEMINI_API_KEY=AIza...your-key-here
```

This is **not hard coding** — the `.env` file is loaded at runtime and should never be committed to Git.

Also add to `backend/.gitignore`:
```
.env
venv/
__pycache__/
*.db
```

---

## 🚀 Quick Start (Windows PowerShell)

### Terminal 1 — Backend

```powershell
# You should already be inside the backend folder
# If not:  cd E:\VS Coding\rag-qa-system\backend

# Step 1 — Create virtual environment
python -m venv venv

# Step 2 — Activate it  (Windows PowerShell)
.\venv\Scripts\Activate.ps1
```

> ⚠️ If you get a permissions error on Activate.ps1, run this first:
> ```powershell
> Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
> ```

```powershell
# Step 3 — Upgrade pip
python -m pip install --upgrade pip

# Step 4 — Install compatible pydantic first (fixes Python 3.14 build errors)
pip install "pydantic>=2.10.0"

# Step 5 — Install everything else
pip install fastapi==0.115.0 uvicorn==0.30.6 python-multipart==0.0.12 PyPDF2==3.0.1 aiofiles==24.1.0 google-generativeai python-dotenv

# Step 6 — Install sentence-transformers (downloads ~90 MB model, be patient)
pip install sentence-transformers==3.1.1

# Step 7 — Start the server
uvicorn main:app --reload --port 8000
```

API live at: http://localhost:8000  
Swagger docs: http://localhost:8000/docs

---

### Terminal 2 — Frontend (open a new PowerShell terminal)

```powershell
cd E:\VS Coding\rag-qa-system\frontend
npm install
npm run dev
```

App opens at: http://localhost:5173

---

## 🚀 Quick Start (macOS / Linux)

### Terminal 1 — Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install "pydantic>=2.10.0"
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### Terminal 2 — Frontend

```bash
cd frontend
npm install
npm run dev
```

---

## 🛠️ VS Code Setup

After activating your venv, tell VS Code to use it:

1. Press **`Ctrl + Shift + P`**
2. Search: **`Python: Select Interpreter`**
3. Choose: **`.\venv\Scripts\python.exe`** (the one labeled `venv`)

This fixes all red underline warnings from Pylance. The warnings do **not** stop your app from running — they just mean VS Code was pointing at the wrong Python.

---

## How It Works

```
User uploads PDF/TXT
        ↓
Text extracted → split into 500-char chunks (100-char overlap)
        ↓
Each chunk embedded with all-MiniLM-L6-v2 → stored in SQLite
        ↓
User asks a question
        ↓
Question embedded → cosine similarity vs all chunks
        ↓
Top-4 most relevant chunks retrieved
        ↓
Gemini answers using only those chunks as context
        ↓
Answer + source citations displayed
```

---

## Features

- 📄 Upload multiple PDFs and TXT files
- 🔍 Search across all documents or one specific document
- 💬 Chat interface with expandable source citations
- 📊 Relevance scores per source (green ≥ 60%, yellow ≥ 35%, red < 35%)
- 🕒 Persistent chat history in SQLite
- 🗑️ Delete documents (cascades to chunks automatically)

---

## Project Structure

```
rag-qa-system/
├── backend/
│   ├── main.py          # FastAPI routes
│   ├── rag.py           # Chunking, embedding, retrieval, prompts
│   ├── database.py      # SQLite helpers
│   ├── requirements.txt
│   ├── .env             # ← your API key goes here (never commit this)
│   └── rag_system.db    # auto-created on first run
└── frontend/
    ├── src/
    │   ├── App.jsx       # Full UI
    │   ├── api.js        # API client
    │   ├── main.jsx
    │   └── index.css
    ├── index.html
    ├── package.json
    └── vite.config.js    # Proxies /api → localhost:8000
```

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /documents/upload | Upload + index a file |
| GET | /documents | List all documents |
| DELETE | /documents/{id} | Delete a document |
| POST | /ask | Ask a question |
| GET | /history | Get chat history |
| DELETE | /history | Clear chat history |

---

## Configuration

Edit `backend/rag.py` to tune:
- `CHUNK_SIZE` – characters per chunk (default 500)
- `CHUNK_OVERLAP` – overlap between chunks (default 100)
- `TOP_K` – number of chunks to retrieve (default 4)

---

## 🔄 AI Provider Options

| Provider | Cost | Quality | Get Key |
|----------|------|---------|---------|
| **Google Gemini** ✅ | Free forever | ⭐⭐⭐⭐ | https://aistudio.google.com/app/apikey |
| Groq (Llama 3) | Free tier | ⭐⭐⭐⭐ | https://console.groq.com |
| Anthropic Claude | Paid | ⭐⭐⭐⭐⭐ | https://console.anthropic.com |

---

## ❗ Troubleshooting

### "pydantic-core" build fails / metadata-generation-failed
**Cause:** Python 3.14 is too new for pinned old versions.  
**Fix:** `pip install "pydantic>=2.10.0"` before installing the rest.

### "source is not recognized" in PowerShell
**Cause:** `source` is a Linux/macOS command.  
**Fix:** Use `.\venv\Scripts\Activate.ps1` on Windows.

### "cannot find path backend\backend"
**Cause:** You ran `cd backend` while already inside the backend folder.  
**Fix:** Check your current directory with `pwd` and don't `cd` if you're already there.

### Pylance red underlines in VS Code
**Cause:** VS Code is using the global Python, not your venv.  
**Fix:** `Ctrl+Shift+P` → `Python: Select Interpreter` → pick `.\venv\Scripts\python.exe`.  
These warnings do **not** affect running your app.

### PowerShell Activate.ps1 permission denied
**Fix:**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```