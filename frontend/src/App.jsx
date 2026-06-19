import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Upload, Trash2, FileText, Send, ChevronDown, ChevronUp,
  BookOpen, MessageSquare, Loader2, X, Globe, File, Clock,
  Sparkles, AlertCircle, CheckCircle2, Database
} from 'lucide-react'
import { api } from './api'

// ── Helpers ──────────────────────────────────────────────────────────
const fmt = (ts) => new Date(ts).toLocaleString('en-US', {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
})

const scoreColor = (s) => s >= 0.6 ? '#4ade80' : s >= 0.35 ? '#fbbf24' : '#f87171'

// ── Sub-components ────────────────────────────────────────────────────
function Toast({ msg, type, onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t) }, [onClose])
  const colors = { success: '#4ade80', error: '#f87171', info: '#6c8fff' }
  const Icon = type === 'success' ? CheckCircle2 : type === 'error' ? AlertCircle : Sparkles
  return (
    <div style={{
      position: 'fixed', bottom: 24, right: 24, zIndex: 999,
      background: 'var(--surface2)', border: `1px solid ${colors[type]}44`,
      borderLeft: `3px solid ${colors[type]}`,
      borderRadius: 'var(--radius)', padding: '12px 16px',
      display: 'flex', alignItems: 'center', gap: 10,
      boxShadow: '0 8px 32px rgba(0,0,0,0.4)', maxWidth: 360,
      animation: 'slideIn .2s ease'
    }}>
      <Icon size={16} color={colors[type]} />
      <span style={{ color: 'var(--text)', fontSize: 13 }}>{msg}</span>
      <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text3)', marginLeft: 'auto' }}>
        <X size={14} />
      </button>
    </div>
  )
}

function UploadZone({ onUpload, loading }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef()

  const handle = (files) => { if (files[0]) onUpload(files[0]) }

  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={e => { e.preventDefault(); setDragging(false); handle(e.dataTransfer.files) }}
      onClick={() => !loading && inputRef.current.click()}
      style={{
        border: `2px dashed ${dragging ? 'var(--accent)' : 'var(--border2)'}`,
        borderRadius: 'var(--radius-lg)', padding: '32px 24px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10,
        cursor: loading ? 'not-allowed' : 'pointer',
        background: dragging ? 'var(--accent-glow)' : 'transparent',
        transition: 'all .2s', textAlign: 'center',
      }}
    >
      {loading
        ? <Loader2 size={28} color="var(--accent)" style={{ animation: 'spin 1s linear infinite' }} />
        : <Upload size={28} color={dragging ? 'var(--accent)' : 'var(--text3)'} />}
      <div>
        <div style={{ color: 'var(--text)', fontWeight: 500, fontSize: 14 }}>
          {loading ? 'Indexing document…' : 'Drop a file here'}
        </div>
        <div style={{ color: 'var(--text3)', fontSize: 12, marginTop: 4 }}>
          PDF or TXT · click to browse
        </div>
      </div>
      <input ref={inputRef} type="file" accept=".pdf,.txt" style={{ display: 'none' }}
        onChange={e => handle(e.target.files)} />
    </div>
  )
}

function DocCard({ doc, selected, onSelect, onDelete }) {
  return (
    <div
      onClick={() => onSelect(doc.id === selected ? null : doc.id)}
      style={{
        background: selected === doc.id ? 'var(--accent-glow)' : 'var(--surface2)',
        border: `1px solid ${selected === doc.id ? 'var(--accent)' : 'var(--border)'}`,
        borderRadius: 'var(--radius)', padding: '12px 14px',
        cursor: 'pointer', display: 'flex', alignItems: 'flex-start',
        gap: 10, transition: 'all .15s',
      }}
    >
      <File size={16} color={doc.file_type === 'pdf' ? '#f87171' : '#6c8fff'} style={{ marginTop: 2, flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ color: 'var(--text)', fontWeight: 500, fontSize: 13,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {doc.filename}
        </div>
        <div style={{ color: 'var(--text3)', fontSize: 11, marginTop: 3, display: 'flex', gap: 10 }}>
          <span>{doc.total_chunks} chunks</span>
          <span>{fmt(doc.created_at)}</span>
        </div>
      </div>
      <button
        onClick={e => { e.stopPropagation(); onDelete(doc.id) }}
        style={{ background: 'none', border: 'none', color: 'var(--text3)', padding: 2, borderRadius: 4,
          transition: 'color .15s' }}
        onMouseEnter={e => e.target.style.color = 'var(--red)'}
        onMouseLeave={e => e.target.style.color = 'var(--text3)'}
      >
        <Trash2 size={13} />
      </button>
    </div>
  )
}

function SourceCard({ source, index }) {
  const [open, setOpen] = useState(false)
  return (
    <div style={{
      background: 'var(--surface)', border: '1px solid var(--border)',
      borderRadius: 'var(--radius)', overflow: 'hidden', fontSize: 12,
    }}>
      <div
        onClick={() => setOpen(!open)}
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', cursor: 'pointer' }}
      >
        <span style={{
          background: 'var(--surface2)', borderRadius: 4, padding: '1px 6px',
          color: 'var(--accent)', fontFamily: "'JetBrains Mono', monospace", fontSize: 11
        }}>#{index + 1}</span>
        <span style={{ color: 'var(--text2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {source.filename} · chunk {source.chunk_index + 1}
        </span>
        <span style={{ color: scoreColor(source.score), fontFamily: "'JetBrains Mono', monospace" }}>
          {(source.score * 100).toFixed(0)}%
        </span>
        {open ? <ChevronUp size={12} color="var(--text3)" /> : <ChevronDown size={12} color="var(--text3)" />}
      </div>
      {open && (
        <div style={{ padding: '0 12px 10px', color: 'var(--text2)', lineHeight: 1.6, borderTop: '1px solid var(--border)' }}>
          <div style={{ paddingTop: 8 }}>{source.preview}</div>
        </div>
      )}
    </div>
  )
}

function ChatBubble({ item }) {
  const [showSrc, setShowSrc] = useState(false)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {/* Question */}
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <div style={{
          background: 'var(--accent2)', color: '#fff', borderRadius: '12px 12px 3px 12px',
          padding: '10px 14px', maxWidth: '75%', fontSize: 14, lineHeight: 1.6,
        }}>{item.question}</div>
      </div>
      {/* Answer */}
      <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
        <div style={{ maxWidth: '85%' }}>
          <div style={{
            background: 'var(--surface2)', border: '1px solid var(--border)',
            borderRadius: '12px 12px 12px 3px', padding: '12px 16px',
            fontSize: 14, lineHeight: 1.7, color: 'var(--text)', whiteSpace: 'pre-wrap',
          }}>{item.answer}</div>
          {item.sources && item.sources.length > 0 && (
            <div style={{ marginTop: 8 }}>
              <button
                onClick={() => setShowSrc(!showSrc)}
                style={{
                  background: 'none', border: 'none', color: 'var(--text3)',
                  fontSize: 11, display: 'flex', alignItems: 'center', gap: 4, padding: 0,
                }}
              >
                <BookOpen size={11} />
                {showSrc ? 'Hide' : 'Show'} {item.sources.length} source{item.sources.length > 1 ? 's' : ''}
                {showSrc ? <ChevronUp size={10} /> : <ChevronDown size={10} />}
              </button>
              {showSrc && (
                <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {item.sources.map((s, i) => <SourceCard key={i} source={s} index={i} />)}
                </div>
              )}
            </div>
          )}
          <div style={{ color: 'var(--text3)', fontSize: 11, marginTop: 4 }}>
            {fmt(item.created_at || new Date().toISOString())}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Main App ──────────────────────────────────────────────────────────
export default function App() {
  const [docs, setDocs] = useState([])
  const [selectedDoc, setSelectedDoc] = useState(null)   // null = all docs
  const [chat, setChat] = useState([])
  const [question, setQuestion] = useState('')
  const [uploading, setUploading] = useState(false)
  const [asking, setAsking] = useState(false)
  const [toast, setToast] = useState(null)
  const [tab, setTab] = useState('chat')                 // 'chat' | 'history'
  const [history, setHistory] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const chatEndRef = useRef()

  const notify = (msg, type = 'info') => setToast({ msg, type })

  const loadDocs = useCallback(async () => {
    try { setDocs(await api.getDocuments()) } catch { /* silent */ }
  }, [])

  useEffect(() => { loadDocs() }, [loadDocs])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [chat])

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true)
    try { setHistory(await api.getHistory(selectedDoc)) }
    catch (e) { notify(e.message, 'error') }
    finally { setHistoryLoading(false) }
  }, [selectedDoc])

  useEffect(() => { if (tab === 'history') loadHistory() }, [tab, loadHistory])

  const handleUpload = async (file) => {
    setUploading(true)
    try {
      const result = await api.uploadDocument(file)
      notify(`"${result.filename}" indexed — ${result.total_chunks} chunks`, 'success')
      await loadDocs()
    } catch (e) {
      notify(e.message, 'error')
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await api.deleteDocument(id)
      if (selectedDoc === id) setSelectedDoc(null)
      notify('Document deleted', 'success')
      await loadDocs()
    } catch (e) {
      notify(e.message, 'error')
    }
  }

  const handleAsk = async () => {
    if (!question.trim() || asking) return
    const q = question.trim()
    setQuestion('')
    setAsking(true)
    // Optimistic placeholder
    const placeholder = { id: Date.now(), question: q, answer: '…', sources: [], created_at: new Date().toISOString(), pending: true }
    setChat(prev => [...prev, placeholder])
    try {
      const res = await api.ask(q, selectedDoc)
      setChat(prev => prev.map(m => m.id === placeholder.id ? { ...res, id: placeholder.id, created_at: placeholder.created_at } : m))
    } catch (e) {
      setChat(prev => prev.map(m => m.id === placeholder.id ? { ...m, answer: `⚠ ${e.message}`, pending: false } : m))
    } finally {
      setAsking(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAsk() }
  }

  const scopeLabel = selectedDoc
    ? docs.find(d => d.id === selectedDoc)?.filename || `Doc #${selectedDoc}`
    : 'All documents'

  return (
    <>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg) } }
        @keyframes slideIn { from { transform: translateX(20px); opacity: 0 } to { transform: none; opacity: 1 } }
        @keyframes pulse { 0%,100% { opacity: 1 } 50% { opacity: .4 } }
      `}</style>

      <div style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>

        {/* ── Sidebar ────────────────────────────────────────── */}
        <aside style={{
          width: 280, flexShrink: 0, background: 'var(--surface)',
          borderRight: '1px solid var(--border)', display: 'flex',
          flexDirection: 'column', overflow: 'hidden',
        }}>
          {/* Logo */}
          <div style={{ padding: '20px 20px 16px', borderBottom: '1px solid var(--border)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Sparkles size={18} color="var(--accent)" />
              <span style={{ fontFamily: "'Sora', sans-serif", fontWeight: 700, fontSize: 16, color: 'var(--text)' }}>
                DocMind
              </span>
            </div>
            <div style={{ color: 'var(--text3)', fontSize: 11, marginTop: 4 }}>
              RAG-Powered Document Q&A
            </div>
          </div>

          {/* Upload */}
          <div style={{ padding: '16px 16px 12px' }}>
            <UploadZone onUpload={handleUpload} loading={uploading} />
          </div>

          {/* Doc list */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px 12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 4px 10px', color: 'var(--text3)', fontSize: 11, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase' }}>
              <Database size={11} />
              Documents ({docs.length})
            </div>

            {/* "All docs" option */}
            <div
              onClick={() => setSelectedDoc(null)}
              style={{
                background: selectedDoc === null ? 'var(--accent-glow)' : 'transparent',
                border: `1px solid ${selectedDoc === null ? 'var(--accent)' : 'transparent'}`,
                borderRadius: 'var(--radius)', padding: '9px 12px', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6,
              }}
            >
              <Globe size={14} color="var(--accent)" />
              <span style={{ color: 'var(--text)', fontSize: 13 }}>All documents</span>
            </div>

            {docs.length === 0 && (
              <div style={{ color: 'var(--text3)', fontSize: 12, textAlign: 'center', padding: '20px 0' }}>
                No documents yet
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              {docs.map(doc => (
                <DocCard key={doc.id} doc={doc}
                  selected={selectedDoc} onSelect={setSelectedDoc} onDelete={handleDelete} />
              ))}
            </div>
          </div>
        </aside>

        {/* ── Main panel ─────────────────────────────────────── */}
        <main style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

          {/* Header */}
          <header style={{
            padding: '14px 24px', borderBottom: '1px solid var(--border)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: 'var(--surface)',
          }}>
            <div>
              <div style={{ fontFamily: "'Sora', sans-serif", fontWeight: 600, fontSize: 15, color: 'var(--text)' }}>
                {tab === 'chat' ? 'Ask a Question' : 'Chat History'}
              </div>
              <div style={{ color: 'var(--text3)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <FileText size={11} />
                Scope: <span style={{ color: 'var(--accent)' }}>{scopeLabel}</span>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {['chat', 'history'].map(t => (
                <button key={t} onClick={() => setTab(t)} style={{
                  background: tab === t ? 'var(--accent)' : 'var(--surface2)',
                  color: tab === t ? '#fff' : 'var(--text2)',
                  border: '1px solid ' + (tab === t ? 'var(--accent)' : 'var(--border)'),
                  borderRadius: 7, padding: '6px 14px', fontSize: 13, fontWeight: 500,
                  display: 'flex', alignItems: 'center', gap: 6, transition: 'all .15s',
                }}>
                  {t === 'chat' ? <MessageSquare size={13} /> : <Clock size={13} />}
                  {t === 'chat' ? 'Chat' : 'History'}
                </button>
              ))}
            </div>
          </header>

          {/* Body */}
          {tab === 'chat' ? (
            <>
              <div style={{ flex: 1, overflowY: 'auto', padding: '24px' }}>
                {chat.length === 0 && (
                  <div style={{ textAlign: 'center', marginTop: 80, color: 'var(--text3)' }}>
                    <Sparkles size={40} color="var(--border2)" style={{ marginBottom: 16 }} />
                    <div style={{ fontSize: 18, fontFamily: "'Sora', sans-serif", fontWeight: 600, color: 'var(--text2)', marginBottom: 8 }}>
                      Ask anything about your docs
                    </div>
                    <div style={{ fontSize: 13 }}>
                      Upload PDFs or text files, then ask questions.<br />
                      Gemini will answer using only what's in your documents.
                    </div>
                  </div>
                )}
                <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 24 }}>
                  {chat.map((item) => (
                    <div key={item.id} style={{ opacity: item.pending ? 0.7 : 1, transition: 'opacity .3s' }}>
                      {item.pending
                        ? <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                              <div style={{ background: 'var(--accent2)', color: '#fff', borderRadius: '12px 12px 3px 12px', padding: '10px 14px', maxWidth: '75%', fontSize: 14 }}>
                                {item.question}
                              </div>
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text3)', fontSize: 13 }}>
                              <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} />
                              Thinking…
                            </div>
                          </div>
                        : <ChatBubble item={item} />
                      }
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>
              </div>

              {/* Input */}
              <div style={{ padding: '16px 24px', borderTop: '1px solid var(--border)', background: 'var(--surface)' }}>
                <div style={{ maxWidth: 760, margin: '0 auto', display: 'flex', gap: 10 }}>
                  <textarea
                    value={question}
                    onChange={e => setQuestion(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={docs.length === 0 ? 'Upload a document first…' : `Ask about ${scopeLabel}… (Enter to send)`}
                    disabled={docs.length === 0 || asking}
                    rows={1}
                    style={{
                      flex: 1, background: 'var(--surface2)', border: '1px solid var(--border2)',
                      borderRadius: 'var(--radius)', padding: '11px 14px', color: 'var(--text)',
                      fontSize: 14, resize: 'none', outline: 'none', lineHeight: 1.5,
                      transition: 'border-color .15s',
                    }}
                    onFocus={e => e.target.style.borderColor = 'var(--accent)'}
                    onBlur={e => e.target.style.borderColor = 'var(--border2)'}
                  />
                  <button
                    onClick={handleAsk}
                    disabled={!question.trim() || asking || docs.length === 0}
                    style={{
                      background: 'var(--accent)', border: 'none', borderRadius: 'var(--radius)',
                      padding: '0 18px', color: '#fff', display: 'flex', alignItems: 'center', gap: 6,
                      fontSize: 14, fontWeight: 500, transition: 'opacity .15s',
                      opacity: (!question.trim() || asking || docs.length === 0) ? 0.4 : 1,
                    }}
                  >
                    {asking
                      ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                      : <Send size={16} />}
                    Ask
                  </button>
                </div>
              </div>
            </>
          ) : (
            /* History tab */
            <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
              <div style={{ maxWidth: 760, margin: '0 auto' }}>
                {historyLoading
                  ? <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 60 }}>
                      <Loader2 size={24} style={{ animation: 'spin 1s linear infinite', margin: '0 auto 12px', display: 'block' }} />
                      Loading history…
                    </div>
                  : history.length === 0
                    ? <div style={{ textAlign: 'center', color: 'var(--text3)', padding: 60 }}>No chat history yet.</div>
                    : <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
                        {history.map((item) => <ChatBubble key={item.id} item={item} />)}
                      </div>
                }
              </div>
            </div>
          )}
        </main>
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </>
  )
}
