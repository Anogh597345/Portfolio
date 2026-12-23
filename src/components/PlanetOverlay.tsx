import { ArrowLeft, ArrowRight, Check, ExternalLink, Star } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, type CSSProperties } from 'react'

import type { Project } from '../content'
import { formatUpdatedDate, getProjectMeta, type RepoMeta } from '../lib/github'
import { GitHubIcon } from './BrandIcons'

type PlanetOverlayProps = {
  project: Project
  repoMeta: Record<string, RepoMeta>
  index: number
  total: number
  onClose: () => void
  onStep: (direction: -1 | 1) => void
}

/**
 * Full-screen cinematic Planet-Zoom HUD.
 * No side drawer, no backdrop blur, no boxy walls — floating editorial copy
 * sits directly over the unobstructed rotating 3D planet behind a soft scrim.
 */
export function PlanetOverlay({ project, repoMeta, index, total, onClose, onStep }: PlanetOverlayProps) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        onStep(1)
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault()
        onStep(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose, onStep])

  const meta = getProjectMeta(project, repoMeta)
  const liveUrl = meta?.liveUrl || project.liveUrl
  const updated = formatUpdatedDate(meta?.updatedAt)

  return (
    <motion.div
      className="planet-zoom-hud"
      style={{ '--accent': project.accent } as CSSProperties}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="planet-zoom-title"
    >
      {/* Invisible soft directional scrim so typography stays razor-crisp over the bright limb. */}
      <div className="planet-zoom-scrim" aria-hidden="true" />

      <div className="planet-zoom-top">
        <button type="button" className="planet-zoom-back" onClick={onClose}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>Return to Solar System</span>
          <kbd className="planet-zoom-kbd">ESC</kbd>
        </button>
      </div>

      <div className="planet-zoom-stage">
        <AnimatePresence mode="wait">
          <motion.div
            key={project.id}
            className="planet-zoom-copy"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -14 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="planet-zoom-eyebrow">
              <span>Planet {project.index}</span>
              <span>·</span>
              <span>{project.planetName}</span>
            </div>

            <h2 id="planet-zoom-title" className="planet-zoom-title">
              {project.title}
            </h2>

            <p className="planet-zoom-tagline">{project.tagline}</p>

            <div className="planet-zoom-actions">
              <span className="planet-zoom-status">
                <i style={{ background: project.accent, boxShadow: `0 0 10px ${project.accent}` }} aria-hidden="true" />
                {project.status}
              </span>
              {project.githubUrl && (
                <a className="btn btn-primary planet-zoom-cta" href={project.githubUrl} target="_blank" rel="noreferrer">
                  <GitHubIcon />
                  View on GitHub ↗
                </a>
              )}
              {liveUrl && (
                <a className="btn btn-ghost planet-zoom-cta" href={liveUrl} target="_blank" rel="noreferrer">
                  <ExternalLink size={13} aria-hidden="true" />
                  Live Demo ↗
                </a>
              )}
            </div>

            {meta && (
              <div className="planet-zoom-meta" aria-label="GitHub repository metadata">
                {meta.language && <span>{meta.language}</span>}
                <span>
                  <Star size={11} aria-hidden="true" /> {meta.stars} {meta.stars === 1 ? 'star' : 'stars'}
                </span>
                {updated && <span>Updated {updated}</span>}
              </div>
            )}

            <p className="planet-zoom-desc">{project.description}</p>

            {project.highlight && (
              <div className="planet-zoom-callout">
                <b>{project.highlight.title}</b>
                <p>{project.highlight.text}</p>
              </div>
            )}

            {project.statusBreakdown ? (
              <div className="planet-zoom-groups">
                {project.statusBreakdown.map((group) => (
                  <div className="planet-zoom-group" key={group.label}>
                    <h3>
                      {group.label}
                      <span>{String(group.items.length).padStart(2, '0')}</span>
                    </h3>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item}>
                          {group.state === 'done' ? <Check size={12} aria-hidden="true" /> : <i aria-hidden="true" />}
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            ) : (
              <div className="planet-zoom-group">
                <h3>Highlights</h3>
                <ul>
                  {project.highlights.map((item) => (
                    <li key={item}>
                      <Check size={12} aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="planet-zoom-stack">
              {project.stack.map((tech) => (
                <span key={tech}>{tech}</span>
              ))}
            </div>

            {project.note && <p className="planet-zoom-note">{project.note}</p>}
          </motion.div>
        </AnimatePresence>
      </div>

      <nav className="planet-zoom-bottom" aria-label="Navigate planets">
        <button type="button" onClick={() => onStep(-1)}>
          <ArrowLeft size={14} aria-hidden="true" />
          <span>
            Previous<span className="zoom-nav-word"> World</span>
          </span>
        </button>
        <span className="planet-zoom-counter">
          {String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}
        </span>
        <button type="button" onClick={() => onStep(1)}>
          <span>
            Next<span className="zoom-nav-word"> World</span>
          </span>
          <ArrowRight size={14} aria-hidden="true" />
        </button>
      </nav>
    </motion.div>
  )
}
