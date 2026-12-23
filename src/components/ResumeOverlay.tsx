import { Download, ExternalLink, Star, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useRef } from 'react'

import { ACHIEVEMENTS, CREDENTIALS, EDUCATION, PROJECTS, SITE, SKILL_GROUPS } from '../content'
import { formatUpdatedDate, getProjectMeta, type RepoMeta } from '../lib/github'
import { GitHubIcon, LinkedInIcon } from './BrandIcons'

type ResumeOverlayProps = {
  repoMeta: Record<string, RepoMeta>
  onClose: () => void
}

// The download button stays hidden until the final resume PDF is supplied.
// To enable it: place the real PDF at public/resume/Arunoday_Banerjee_Resume.pdf
// and set this flag to true.
const RESUME_PDF_READY = false

/** Instant recruiter-friendly Quick Dossier / Resume overlay (shortcut: R). */
export function ResumeOverlay({ repoMeta, onClose }: ResumeOverlayProps) {
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <motion.div
      className="overlay-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24 }}
      onClick={onClose}
    >
      <motion.div
        className="resume-overlay slate-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resume-title"
        initial={{ opacity: 0, y: 20, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 14, scale: 0.985 }}
        transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="resume-header">
          <div>
            <span className="eyebrow">Executive Dossier · Shortcut R</span>
            <h2 id="resume-title" className="resume-name">
              {SITE.name}
            </h2>
            <p className="resume-role">
              {SITE.role} · {EDUCATION.degree} {EDUCATION.branch}, {EDUCATION.university} ({EDUCATION.years}) · Kolkata, India
            </p>
          </div>
          <div className="resume-head-actions">
            {RESUME_PDF_READY && (
              <a className="btn btn-primary resume-dl" href="/resume/Arunoday_Banerjee_Resume.pdf" download>
                <Download size={14} aria-hidden="true" />
                Download Resume PDF
              </a>
            )}
            <button ref={closeRef} type="button" className="detail-close resume-close" aria-label="Close resume dossier" onClick={onClose}>
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="resume-links">
          <a href={`mailto:${SITE.email}`}>{SITE.email}</a>
          <a href={SITE.github} target="_blank" rel="noreferrer">
            <GitHubIcon /> github.com/Anogh597345
          </a>
          <a href={SITE.linkedin} target="_blank" rel="noreferrer">
            <LinkedInIcon /> LinkedIn
          </a>
          <a href={SITE.codolio} target="_blank" rel="noreferrer">
            Codolio ↗
          </a>
        </div>

        <div className="resume-body">
          <section className="resume-block">
            <h3 className="resume-section-title">Selected Projects · 8 Planetary Worlds</h3>
            <div className="resume-grid-2">
              {PROJECTS.map((project) => {
                const meta = getProjectMeta(project, repoMeta)
                const live = meta?.liveUrl || project.liveUrl
                return (
                  <div className="resume-item slate-row" key={project.id}>
                    <div className="resume-item-head">
                      <b>
                        {project.index} · {project.title}
                      </b>
                      <span className="resume-planet-tag">{project.planetName}</span>
                    </div>
                    <p className="resume-item-desc">{project.description}</p>
                    <div className="resume-item-meta">
                      {meta?.language && <span>{meta.language}</span>}
                      {meta && meta.stars > 0 && (
                        <span className="resume-stars">
                          <Star size={10} aria-hidden="true" /> {meta.stars}
                        </span>
                      )}
                      {meta?.updatedAt && <span>Updated {formatUpdatedDate(meta.updatedAt)}</span>}
                      {project.githubUrl && (
                        <a href={project.githubUrl} target="_blank" rel="noreferrer" className="resume-ext">
                          View on GitHub ↗
                        </a>
                      )}
                      {live && (
                        <a href={live} target="_blank" rel="noreferrer" className="resume-ext">
                          Live <ExternalLink size={10} aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>

          <div className="resume-split">
            <section className="resume-block">
              <h3 className="resume-section-title">Achievements · {ACHIEVEMENTS.length}</h3>
              <ul className="resume-list">
                {ACHIEVEMENTS.map((item) => (
                  <li key={item.id}>
                    <b>{item.title}</b>
                    <span>{item.year}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="resume-block">
              <h3 className="resume-section-title">Certifications & Programs · {CREDENTIALS.length}</h3>
              <ul className="resume-list">
                {CREDENTIALS.map((cred) => (
                  <li key={cred.id}>
                    <b>{cred.title}</b>
                    <span>{cred.issuer}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section className="resume-block">
            <h3 className="resume-section-title">Core Skills</h3>
            <div className="resume-skills">
              {SKILL_GROUPS.map((group) => (
                <div key={group.id} className="resume-skill-row">
                  <span className="resume-skill-label">{group.short}</span>
                  <div className="chip-row">
                    {group.items.map((item) => (
                      <span className="chip" key={item}>
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </motion.div>
    </motion.div>
  )
}
