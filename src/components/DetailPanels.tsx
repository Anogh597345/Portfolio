import { ArrowLeft, ArrowRight, Check, ExternalLink, Star, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'

import type { Achievement, Project } from '../content'
import { formatUpdatedDate, getProjectMeta, type RepoMeta } from '../lib/github'
import { GitHubIcon } from './BrandIcons'

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]

type ShellProps = {
  accent: string
  onClose: () => void
  onStep?: (direction: -1 | 1) => void
  closeRef: RefObject<HTMLButtonElement | null>
  children: ReactNode
  footer?: ReactNode
}

function PanelShell({ accent, onClose, onStep, closeRef, children, footer }: ShellProps) {
  const isMobile = useRef(typeof window !== 'undefined' && window.innerWidth < 768).current

  useEffect(() => {
    closeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (!onStep) return
      if (event.key === 'ArrowRight') {
        event.preventDefault()
        onStep(1)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onStep(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [closeRef, onClose, onStep])

  const from = isMobile ? { y: '100%' } : { x: '100%' }
  const to = isMobile ? { y: 0 } : { x: 0 }

  return (
    <motion.div
      className="panel-layer"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
    >
      <div className="panel-backdrop" onClick={onClose} aria-hidden="true" />
      <motion.aside
        className="detail-panel slate-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-title"
        style={{ '--accent': accent } as CSSProperties}
        initial={from}
        animate={to}
        exit={from}
        transition={{ duration: 0.55, ease: EASE }}
      >
        <button ref={closeRef} type="button" className="detail-close" aria-label="Close panel" onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
        <div className="detail-panel-scroll">{children}</div>
        {footer && <div className="panel-nav">{footer}</div>}
      </motion.aside>
    </motion.div>
  )
}

type ProjectPanelProps = {
  project: Project
  repoMeta: Record<string, RepoMeta>
  index: number
  total: number
  onClose: () => void
  onStep: (direction: -1 | 1) => void
}

/** A project dossier, opened from any of the 8 planets or the project index. */
export function ProjectPanel({ project, repoMeta, index, total, onClose, onStep }: ProjectPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const meta = getProjectMeta(project, repoMeta)
  const liveUrl = meta?.liveUrl || project.liveUrl
  const updated = formatUpdatedDate(meta?.updatedAt)

  return (
    <PanelShell
      accent={project.accent}
      onClose={onClose}
      onStep={onStep}
      closeRef={closeRef}
      footer={
        <>
          <button type="button" onClick={() => onStep(-1)}>
            <ArrowLeft size={13} aria-hidden="true" /> Previous world
          </button>
          <span>
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          <button type="button" onClick={() => onStep(1)}>
            Next world <ArrowRight size={13} aria-hidden="true" />
          </button>
        </>
      }
    >
      <div className="detail-eyebrow">
        <span>Planet {project.index}</span>
        <span>·</span>
        <span>{project.planetName}</span>
        <span>·</span>
        <span>{project.category}</span>
      </div>
      <h2 id="detail-title" className="detail-title">
        {project.title}
      </h2>
      <p className="detail-tagline">{project.tagline}</p>
      <div className="detail-actions-row">
        <span
          className="chip"
          style={{
            borderColor: `color-mix(in srgb, ${project.accent} 45%, transparent)`,
            color: '#eef3ff',
          }}
        >
          <span className="status-dot" style={{ background: project.accent, boxShadow: `0 0 10px ${project.accent}` }} />
          {project.status}
        </span>
        {project.githubUrl && (
          <a className="btn btn-primary detail-gh-btn" href={project.githubUrl} target="_blank" rel="noreferrer">
            <GitHubIcon /> View on GitHub ↗
          </a>
        )}
        {liveUrl && (
          <a className="btn btn-ghost detail-gh-btn" href={liveUrl} target="_blank" rel="noreferrer">
            <ExternalLink size={12} aria-hidden="true" /> Live Demo ↗
          </a>
        )}
      </div>

      {meta && (
        <div className="github-meta-row" aria-label="GitHub repository metadata">
          {meta.language && <span>{meta.language}</span>}
          <span>
            <Star size={11} aria-hidden="true" /> {meta.stars} {meta.stars === 1 ? 'star' : 'stars'}
          </span>
          {updated && <span>Updated {updated}</span>}
        </div>
      )}
      <p className="detail-desc">{project.description}</p>

      <div className="detail-rule" />

      {project.highlight && (
        <div className="detail-highlight">
          <b>{project.highlight.title}</b>
          <p>{project.highlight.text}</p>
        </div>
      )}

      {project.statusBreakdown ? (
        <div style={{ marginTop: '1.4rem' }}>
          {project.statusBreakdown.map((group) => (
            <div className="status-group" key={group.label} data-state={group.state}>
              <h3 className="detail-section-title">
                {group.label}
                <span className="status-group-count">{String(group.items.length).padStart(2, '0')}</span>
              </h3>
              <div className="capability-grid">
                {group.items.map((item) => (
                  <div className="capability" key={item}>
                    {group.state === 'done' ? <Check aria-hidden="true" /> : <span className="capability-progress" aria-hidden="true" />}
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ marginTop: '1.4rem' }}>
          <h3 className="detail-section-title">Highlights</h3>
          <div className="capability-grid">
            {project.highlights.map((item) => (
              <div className="capability" key={item}>
                <Check aria-hidden="true" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginTop: '1.4rem' }}>
        <h3 className="detail-section-title">Technology stack</h3>
        <div className="chip-row">
          {project.stack.map((item) => (
            <span className="chip" key={item}>
              {item}
            </span>
          ))}
        </div>
      </div>

      {project.note && <p className="detail-note">{project.note}</p>}
    </PanelShell>
  )
}

type AchievementPanelProps = {
  achievement: Achievement
  index: number
  total: number
  onClose: () => void
  onStep: (direction: -1 | 1) => void
}

/** Achievement detail, opened by selecting a star or a row on Earth's Day Side. */
export function AchievementPanel({ achievement, index, total, onClose, onStep }: AchievementPanelProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  return (
    <PanelShell
      accent={achievement.accent}
      onClose={onClose}
      onStep={onStep}
      closeRef={closeRef}
      footer={
        <>
          <button type="button" onClick={() => onStep(-1)}>
            <ArrowLeft size={13} aria-hidden="true" /> Previous star
          </button>
          <span>
            {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
          </span>
          <button type="button" onClick={() => onStep(1)}>
            Next star <ArrowRight size={13} aria-hidden="true" />
          </button>
        </>
      }
    >
      <div className="detail-eyebrow">
        <span>Achievement star · Day Side</span>
        <span>·</span>
        <span>{achievement.year}</span>
      </div>
      <h2 id="detail-title" className="detail-title">
        {achievement.title}
      </h2>
      <p className="detail-desc">{achievement.description}</p>

      {achievement.id === 'sih2025' && (
        <div className="detail-highlight" style={{ marginTop: '1.3rem' }}>
          <b>₹1,50,000 · National-level win</b>
          <p>Smart India Hackathon 2025, Hardware Edition. Grand Finale at MIT ADT University, Pune.</p>
        </div>
      )}

      <div className="detail-rule" />

      <h3 className="detail-section-title">Mission log</h3>
      <div className="spec-list">
        {achievement.meta.map((row) => (
          <div className="spec-row" key={row.label}>
            <span>{row.label}</span>
            <b>{row.value}</b>
          </div>
        ))}
      </div>
    </PanelShell>
  )
}
