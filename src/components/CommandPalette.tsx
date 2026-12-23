import { ArrowUpRight, Command, Copy, FileText, Mail, Orbit, Search, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { ACHIEVEMENTS, PROJECTS, SITE, STATIONS, type Achievement, type Project } from '../content'
import { scrollToStation } from '../three/journeyState'

type PaletteItem = {
  id: string
  group: string
  title: string
  subtitle: string
  keywords: string
  kind: 'station' | 'project' | 'achievement' | 'action'
  run: () => void
}

type CommandPaletteProps = {
  muted: boolean
  onClose: () => void
  onOpenResume: () => void
  onOpenSynera: () => void
  onToggleSound: () => void
  onOpenProject: (project: Project) => void
  onSelectAchievement: (achievement: Achievement) => void
}

/** Sleek sci-fi spacecraft command bar (⌘K / Ctrl+K). */
export function CommandPalette({
  muted,
  onClose,
  onOpenResume,
  onOpenSynera,
  onToggleSound,
  onOpenProject,
  onSelectAchievement,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const [copied, setCopied] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const items = useMemo<PaletteItem[]>(() => {
    const stations: PaletteItem[] = STATIONS.map((s, idx) => ({
      id: `station-${s.id}`,
      group: 'Warp to Act',
      title: `${s.index} · ${s.scene}`,
      subtitle: s.nav,
      keywords: `${s.scene} ${s.nav} act ${idx}`,
      kind: 'station',
      run: () => {
        scrollToStation(idx)
        onClose()
      },
    }))

    const projects: PaletteItem[] = PROJECTS.map((p) => ({
      id: `proj-${p.id}`,
      group: 'Project Planets',
      title: `${p.index} · ${p.title}`,
      subtitle: `${p.planetName} · ${p.category}`,
      keywords: `${p.title} ${p.planetName} ${p.category} ${p.stack.join(' ')}`,
      kind: 'project',
      run: () => {
        scrollToStation(2)
        onOpenProject(p)
        onClose()
      },
    }))

    const achievements: PaletteItem[] = ACHIEVEMENTS.map((a) => ({
      id: `ach-${a.id}`,
      group: 'Achievement Stars',
      title: a.short,
      subtitle: a.title,
      keywords: `${a.short} ${a.title} ${a.year}`,
      kind: 'achievement',
      run: () => {
        scrollToStation(3)
        onSelectAchievement(a)
        onClose()
      },
    }))

    const actions: PaletteItem[] = [
      {
        id: 'act-synera',
        group: 'Quick Actions',
        title: 'Ask SYNERA Co-Pilot',
        subtitle: '3D-controlling Ship AI · Navigation, Q&A & JD role match',
        keywords: 'synera ai copilot assistant chat voice recruiter match',
        kind: 'action',
        run: () => {
          onClose()
          onOpenSynera()
        },
      },
      {
        id: 'act-resume',
        group: 'Quick Actions',
        title: 'Open Resume Dossier',
        subtitle: 'Shortcut: R · Projects, credentials & achievements',
        keywords: 'resume dossier cv',
        kind: 'action',
        run: () => {
          onClose()
          onOpenResume()
        },
      },
      {
        id: 'act-sound',
        group: 'Quick Actions',
        title: muted ? 'Turn Sound On' : 'Mute Ambient Sound',
        subtitle: muted ? 'Resume D-minor soundscape' : 'Silence Web Audio engine',
        keywords: 'sound audio mute volume music',
        kind: 'action',
        run: () => {
          onToggleSound()
          onClose()
        },
      },
      {
        id: 'act-github',
        group: 'Quick Actions',
        title: 'Open GitHub (Anogh597345)',
        subtitle: SITE.github,
        keywords: 'github code repos anogh597345',
        kind: 'action',
        run: () => {
          window.open(SITE.github, '_blank', 'noreferrer')
          onClose()
        },
      },
      {
        id: 'act-linkedin',
        group: 'Quick Actions',
        title: 'Open LinkedIn',
        subtitle: SITE.linkedin,
        keywords: 'linkedin profile connect',
        kind: 'action',
        run: () => {
          window.open(SITE.linkedin, '_blank', 'noreferrer')
          onClose()
        },
      },
      {
        id: 'act-email',
        group: 'Quick Actions',
        title: copied ? 'Email Copied!' : 'Copy Email',
        subtitle: SITE.email,
        keywords: 'email copy contact mail',
        kind: 'action',
        run: () => {
          void navigator.clipboard?.writeText(SITE.email)
          setCopied(true)
          window.setTimeout(onClose, 550)
        },
      },
      ...PROJECTS.filter((p) => p.githubUrl).map((p) => ({
        id: `gh-${p.id}`,
        group: 'GitHub Repositories',
        title: `View ${p.title} on GitHub`,
        subtitle: p.githubUrl.replace('https://', ''),
        keywords: `github repo ${p.title} ${p.githubRepo ?? ''}`,
        kind: 'action' as const,
        run: () => {
          window.open(p.githubUrl, '_blank', 'noreferrer')
          onClose()
        },
      })),
    ]

    return [...actions.slice(0, 6), ...stations, ...projects, ...achievements, ...actions.slice(6)]
  }, [copied, muted, onClose, onOpenProject, onOpenResume, onOpenSynera, onSelectAchievement, onToggleSound])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    const tokens = q.split(/\s+/)
    return items.filter((item) => {
      const hay = `${item.title} ${item.subtitle} ${item.group} ${item.keywords}`.toLowerCase()
      return tokens.every((tok) => hay.includes(tok))
    })
  }, [items, query])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    inputRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'ArrowDown') {
        event.preventDefault()
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0))
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setActiveIndex((prev) => (filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0))
      } else if (event.key === 'Enter' && filtered[activeIndex]) {
        event.preventDefault()
        filtered[activeIndex].run()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeIndex, filtered, onClose])

  const iconFor = (item: PaletteItem) => {
    if (item.id === 'act-resume') return <FileText size={14} aria-hidden="true" />
    if (item.id === 'act-sound') return muted ? <Volume2 size={14} aria-hidden="true" /> : <VolumeX size={14} aria-hidden="true" />
    if (item.id === 'act-email') return copied ? <Copy size={14} aria-hidden="true" /> : <Mail size={14} aria-hidden="true" />
    if (item.kind === 'station') return <Orbit size={14} aria-hidden="true" />
    if (item.kind === 'achievement') return <Sparkles size={14} aria-hidden="true" />
    return <ArrowUpRight size={14} aria-hidden="true" />
  }

  return (
    <motion.div
      className="overlay-backdrop cmd-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={onClose}
    >
      <motion.div
        className="cmd-palette slate-surface"
        role="dialog"
        aria-modal="true"
        aria-label="Spacecraft command palette"
        initial={{ opacity: 0, y: -12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -8, scale: 0.98 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="cmd-input-row">
          <Search size={15} className="cmd-search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="cmd-input"
            placeholder="Warp to an act, planet, achievement, or action…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search commands"
          />
          <kbd className="cmd-kbd">ESC</kbd>
        </div>

        <div className="cmd-list" role="listbox">
          {filtered.length === 0 ? (
            <div className="cmd-empty">No matching coordinates or commands.</div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                className="cmd-item"
                data-active={idx === activeIndex}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={item.run}
              >
                <span className="cmd-item-icon">{iconFor(item)}</span>
                <span className="cmd-item-copy">
                  <b>{item.title}</b>
                  <small>{item.subtitle}</small>
                </span>
                <span className="cmd-item-group">{item.group}</span>
              </button>
            ))
          )}
        </div>

        <div className="cmd-footer">
          <span>
            <Command size={11} aria-hidden="true" /> Navigation: ↑ ↓ · Enter · Esc
          </span>
          <span>⌘K / Ctrl+K</span>
        </div>
      </motion.div>
    </motion.div>
  )
}
