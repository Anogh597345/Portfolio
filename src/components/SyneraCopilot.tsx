import { ArrowUpRight, Mic, MicOff, Send, Sparkles, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

import type { Project } from '../content'
import { askSynera, type SyneraToolCall } from '../lib/synera'
import { GitHubIcon } from './BrandIcons'

type ChatEntry = {
  id: number
  role: 'user' | 'synera'
  text: string
  actions?: string[]
  provider?: 'groq' | 'gemini' | 'local'
  repos?: Project[]
}

type SpeechRec = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

function getSpeechCtor(): (new () => SpeechRec) | null {
  if (typeof window === 'undefined') return null
  const w = window as typeof window & {
    SpeechRecognition?: new () => SpeechRec
    webkitSpeechRecognition?: new () => SpeechRec
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

const PROMPTS = [
  'Show me DiabloGPT',
  'Zoom into Kolkata',
  'Earth night side',
  'Hiring for Python, FastAPI & RAG',
]

type SyneraCopilotProps = {
  hasSkillFilter: boolean
  onClearSkillFilter: () => void
  onExecuteTools: (calls: SyneraToolCall[]) => string[]
  onClose: () => void
}

/** Minimal sci-fi Ship AI Co-Pilot HUD docked cleanly in the bottom-left cockpit corner. */
export function SyneraCopilot({ hasSkillFilter, onClearSkillFilter, onExecuteTools, onClose }: SyneraCopilotProps) {
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [listening, setListening] = useState(false)
  const [entries, setEntries] = useState<ChatEntry[]>([
    {
      id: 0,
      role: 'synera',
      text: 'SYNERA online. I can fly you to any planet, sweep Earth across Day/Night, zoom into India pins, highlight matching skills for a role, or answer architecture questions.',
    },
  ])
  const inputRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const recRef = useRef<SpeechRec | null>(null)
  const speechSupported = Boolean(getSpeechCtor())

  useEffect(() => {
    inputRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      recRef.current?.stop()
    }
  }, [onClose])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [entries, busy])

  const submit = async (raw?: string) => {
    const text = (raw ?? input).trim()
    if (!text || busy) return
    setInput('')
    const userId = Date.now()
    setEntries((prev) => [...prev, { id: userId, role: 'user', text }])
    setBusy(true)
    const response = await askSynera(text)
    const actions = response.toolCalls.length ? onExecuteTools(response.toolCalls) : []
    setEntries((prev) => [
      ...prev,
      {
        id: userId + 1,
        role: 'synera',
        text: response.reply,
        actions,
        provider: response.provider,
        repos: response.matchedProjects,
      },
    ])
    setBusy(false)
  }

  const toggleVoice = () => {
    const Ctor = getSpeechCtor()
    if (!Ctor) return
    if (listening) {
      recRef.current?.stop()
      setListening(false)
      return
    }
    const rec = new Ctor()
    rec.lang = 'en-IN'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? ''
      if (transcript.trim()) void submit(transcript)
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    recRef.current = rec
    setListening(true)
    rec.start()
  }

  return (
    <motion.aside
      className="synera-panel slate-surface"
      role="dialog"
      aria-label="SYNERA Ship AI Co-Pilot"
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 14, scale: 0.98 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="synera-head">
        <div className="synera-title">
          <Sparkles size={13} aria-hidden="true" />
          <b>SYNERA</b>
          <span>Ship AI Co-Pilot</span>
        </div>
        <div className="synera-head-right">
          {hasSkillFilter && (
            <button type="button" className="synera-clear" onClick={onClearSkillFilter}>
              Clear stars
            </button>
          )}
          <button type="button" className="synera-close" aria-label="Close SYNERA" onClick={onClose}>
            <X size={15} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="synera-stream">
        {entries.map((entry) => (
          <div className={`synera-msg is-${entry.role}`} key={entry.id}>
            <p>{entry.text}</p>
            {entry.actions && entry.actions.length > 0 && (
              <div className="synera-actions">
                {entry.actions.map((act, i) => (
                  <span key={i}>
                    <ArrowUpRight size={10} aria-hidden="true" /> {act}
                  </span>
                ))}
              </div>
            )}
            {entry.repos && entry.repos.length > 0 && (
              <div className="synera-repos">
                {entry.repos.map((repo) =>
                  repo.githubUrl ? (
                    <a key={repo.id} href={repo.githubUrl} target="_blank" rel="noreferrer">
                      <GitHubIcon /> {repo.title} ↗
                    </a>
                  ) : (
                    <span key={repo.id}>{repo.title} (Architecture)</span>
                  ),
                )}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="synera-msg is-synera is-busy">Computing trajectory…</div>}
        <div ref={endRef} />
      </div>

      <div className="synera-chips">
        {PROMPTS.map((prompt) => (
          <button key={prompt} type="button" onClick={() => void submit(prompt)}>
            {prompt}
          </button>
        ))}
      </div>

      <form
        className="synera-form"
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="Ask about a project, paste a JD, or give a command…"
          aria-label="Message SYNERA Co-Pilot"
        />
        {speechSupported && (
          <button
            type="button"
            className={`synera-icon-btn${listening ? ' is-listening' : ''}`}
            aria-label={listening ? 'Stop voice command' : 'Start voice command'}
            onClick={toggleVoice}
          >
            {listening ? <MicOff size={14} aria-hidden="true" /> : <Mic size={14} aria-hidden="true" />}
          </button>
        )}
        <button type="submit" className="synera-icon-btn is-send" aria-label="Send message" disabled={busy || !input.trim()}>
          <Send size={13} aria-hidden="true" />
        </button>
      </form>
    </motion.aside>
  )
}
