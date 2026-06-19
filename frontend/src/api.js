const BASE = '/api'

async function request(path, options = {}) {
  const res = await fetch(`${BASE}${path}`, options)
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || 'Request failed')
  }
  return res.json()
}

export const api = {
  getDocuments: () => request('/documents'),

  uploadDocument: (file) => {
    const form = new FormData()
    form.append('file', file)
    return request('/documents/upload', { method: 'POST', body: form })
  },

  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),

  ask: (question, document_id = null) =>
    request('/ask', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, document_id }),
    }),

  getHistory: (document_id = null, limit = 50) => {
    const q = document_id ? `?document_id=${document_id}&limit=${limit}` : `?limit=${limit}`
    return request(`/history${q}`)
  },

  clearHistory: () => request('/history', { method: 'DELETE' }),
}
