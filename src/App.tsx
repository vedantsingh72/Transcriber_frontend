import { useCallback, useEffect, useState } from 'react'
import { keysPayload, loadApiKeys, saveApiKeys, type UserApiKeys } from './lib/apiKeys'
import './App.css'

type ProcessResponse = {
  session_id: string
  title: string
  transcript: string
  summary: string
  action_items: string
  key_decisions: string
  open_questions: string
}

const API_BASE = import.meta.env.VITE_API_BASE ?? ''

async function parseJsonSafe(res: Response): Promise<{ detail?: string; [k: string]: unknown }> {
  try {
    return (await res.json()) as { detail?: string }
  } catch {
    return {}
  }
}

function App() {
  const [keys, setKeys] = useState<UserApiKeys>(loadApiKeys)
  const [keysSaved, setKeysSaved] = useState(false)
  const [source, setSource] = useState('')
  const [language, setLanguage] = useState('english')
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<ProcessResponse | null>(null)
  const [chatQ, setChatQ] = useState('')
  const [chatA, setChatA] = useState('')
  const [chatBusy, setChatBusy] = useState(false)
  const [apiOk, setApiOk] = useState<boolean | null>(null)

  useEffect(() => {
    fetch(`${API_BASE}/api/health`)
      .then((r) => setApiOk(r.ok))
      .catch(() => setApiOk(false))
  }, [])

  const saveKeys = () => {
    saveApiKeys(keys)
    setKeysSaved(true)
    setTimeout(() => setKeysSaved(false), 2000)
  }

  const validateKeys = useCallback((): string | null => {
    if (!keys.mistralApiKey.trim()) {
      return 'Add your Mistral API key in Settings (required for summary & chat).'
    }
    if (language === 'hinglish' && !keys.sarvamApiKey.trim()) {
      return 'Add your Sarvam API key for hinglish transcription.'
    }
    return null
  }, [keys, language])

  const runUrl = useCallback(async () => {
    const keyErr = validateKeys()
    if (keyErr) {
      setError(keyErr)
      return
    }
    setError(null)
    setLoading(true)
    setResult(null)
    try {
      const res = await fetch(`${API_BASE}/api/process`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: source.trim(),
          language,
          ...keysPayload(keys),
        }),
      })
      const data = await parseJsonSafe(res)
      if (!res.ok) {
        const msg =
          typeof data.detail === 'string'
            ? data.detail
            : Array.isArray(data.detail)
              ? (data.detail as { msg?: string }[]).map((d) => d.msg).join('; ')
              : res.statusText
        throw new Error(msg || `Request failed (${res.status})`)
      }
      setResult(data as ProcessResponse)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [source, language, keys, validateKeys])

  const runUpload = useCallback(async () => {
    if (!file) {
      setError('Choose an audio or video file first.')
      return
    }
    const keyErr = validateKeys()
    if (keyErr) {
      setError(keyErr)
      return
    }
    setError(null)
    setLoading(true)
    setResult(null)
    const fd = new FormData()
    fd.append('file', file)
    fd.append('language', language)
    if (keys.mistralApiKey.trim()) fd.append('mistral_api_key', keys.mistralApiKey.trim())
    if (keys.sarvamApiKey.trim()) fd.append('sarvam_api_key', keys.sarvamApiKey.trim())
    try {
      const res = await fetch(`${API_BASE}/api/process/upload`, {
        method: 'POST',
        body: fd,
      })
      const data = await parseJsonSafe(res)
      if (!res.ok) {
        const msg = typeof data.detail === 'string' ? data.detail : res.statusText
        throw new Error(msg || `Upload failed (${res.status})`)
      }
      setResult(data as ProcessResponse)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
    }
  }, [file, language, keys, validateKeys])

  const sendChat = useCallback(async () => {
    if (!result?.session_id || !chatQ.trim()) return
    setChatBusy(true)
    setChatA('')
    setError(null)
    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: result.session_id, question: chatQ.trim() }),
      })
      const data = (await res.json()) as { answer?: string; detail?: string }
      if (!res.ok) {
        throw new Error(typeof data.detail === 'string' ? data.detail : res.statusText)
      }
      setChatA(data.answer ?? '')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setChatBusy(false)
    }
  }, [result, chatQ])

  return (
    <div className="app">
      <header className="header">
        <div className="brand">
          <span className="brand-mark" aria-hidden />
          <div>
            <h1>Transcriber</h1>
            <p className="tagline">Your keys · Your bill · No platform subscription</p>
          </div>
        </div>
        <div className={`status-pill ${apiOk ? 'online' : apiOk === false ? 'offline' : ''}`}>
          {apiOk === null ? '…' : apiOk ? 'API online' : 'API offline'}
        </div>
      </header>

      <section className="card card-accent">
        <h2>
          <span className="step-num">01</span> API keys
        </h2>
        <p className="card-desc">
          Keys stay in <strong>your browser</strong> (localStorage). We don’t charge you — you pay{' '}
          <a href="https://console.mistral.ai/" target="_blank" rel="noreferrer">
            Mistral
          </a>{' '}
          and{' '}
          <a href="https://www.sarvam.ai/" target="_blank" rel="noreferrer">
            Sarvam
          </a>{' '}
          directly. English uses free local Whisper on the server.
        </p>
        <label className="field">
          <span>Mistral API key (required)</span>
          <input
            type="password"
            value={keys.mistralApiKey}
            onChange={(e) => setKeys((k) => ({ ...k, mistralApiKey: e.target.value }))}
            placeholder="sk-…"
            autoComplete="off"
          />
        </label>
        <label className="field">
          <span>Sarvam API key (hinglish only)</span>
          <input
            type="password"
            value={keys.sarvamApiKey}
            onChange={(e) => setKeys((k) => ({ ...k, sarvamApiKey: e.target.value }))}
            placeholder="Only if language is hinglish"
            autoComplete="off"
          />
        </label>
        <div className="row">
          <button type="button" className="btn-secondary" onClick={saveKeys}>
            {keysSaved ? 'Saved ✓' : 'Save keys locally'}
          </button>
        </div>
      </section>

      <section className="card">
        <h2>
          <span className="step-num">02</span> Source
        </h2>
        <label className="field">
          <span>YouTube URL</span>
          <input
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="https://www.youtube.com/watch?v=…"
            autoComplete="off"
          />
        </label>
        <div className="row">
          <button type="button" className="btn-primary" disabled={loading} onClick={runUrl}>
            {loading ? 'Processing…' : 'Transcribe URL'}
          </button>
        </div>

        <label className="field">
          <span>Or upload file</span>
          <input
            type="file"
            accept="audio/*,video/*"
            className="file-input"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </label>
        <div className="row">
          <button type="button" className="btn-ghost" disabled={loading} onClick={runUpload}>
            Transcribe upload
          </button>
        </div>

        <label className="field">
          <span>Language</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)}>
            <option value="english">English — local Whisper (no STT API key)</option>
            <option value="hinglish">Hinglish — Sarvam (your key)</option>
          </select>
        </label>
      </section>

      {apiOk === false && (
        <div className="banner banner-error" role="alert">
          Backend offline. Start: <code>python -m uvicorn api:app --host 127.0.0.1 --port 8000</code>
        </div>
      )}

      {loading && (
        <div className="banner banner-info" role="status">
          Processing… Often <strong>5–15+ min</strong> for long videos. Check the backend terminal for progress.
        </div>
      )}

      {error && (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      )}

      {result && (
        <>
          <section className="card">
            <h2>
              <span className="step-num">03</span> Results
            </h2>
            <article className="block">
              <h3>Title</h3>
              <p className="result-text">{result.title}</p>
            </article>
            <article className="block">
              <h3>Summary</h3>
              <pre className="pre">{result.summary}</pre>
            </article>
            <article className="block">
              <h3>Action items</h3>
              <pre className="pre">{result.action_items}</pre>
            </article>
            <article className="block">
              <h3>Key decisions</h3>
              <pre className="pre">{result.key_decisions}</pre>
            </article>
            <article className="block">
              <h3>Open questions</h3>
              <pre className="pre">{result.open_questions}</pre>
            </article>
            <article className="block">
              <h3>Transcript</h3>
              <pre className="pre pre-scroll">{result.transcript}</pre>
            </article>
          </section>

          <section className="card">
            <h2>
              <span className="step-num">04</span> Chat
            </h2>
            <label className="field">
              <span>Ask about this meeting</span>
              <input
                type="text"
                value={chatQ}
                onChange={(e) => setChatQ(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && sendChat()}
                placeholder="What were the main action items?"
              />
            </label>
            <div className="row">
              <button type="button" className="btn-primary" disabled={chatBusy} onClick={sendChat}>
                {chatBusy ? 'Thinking…' : 'Ask'}
              </button>
            </div>
            {chatA && (
              <article className="block">
                <h3>Answer</h3>
                <pre className="pre">{chatA}</pre>
              </article>
            )}
          </section>
        </>
      )}

      <footer className="footer">
        <p>BYOK — Bring Your Own Key. No Transcriber subscription.</p>
      </footer>
    </div>
  )
}

export default App
