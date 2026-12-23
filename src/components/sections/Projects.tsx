import { ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'
import { useRef, type CSSProperties, type PointerEvent } from 'react'

import { PROJECTS, type Project } from '../../content'

/** Station 2: 8-planet project slate, styled as a sculpted cosmic-obsidian panel. */
export function ProjectsSection({ onOpenProject }: { onOpenProject: (project: Project) => void }) {
  const slateRef = useRef<HTMLDivElement>(null)

  const handleMove = (event: PointerEvent<HTMLDivElement>) => {
    const el = slateRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const px = ((event.clientX - rect.left) / rect.width) * 100
    const py = ((event.clientY - rect.top) / rect.height) * 100
    el.style.setProperty('--rim-x', `${px.toFixed(1)}%`)
    el.style.setProperty('--rim-y', `${py.toFixed(1)}%`)
  }

  return (
    <motion.div
      ref={slateRef}
      className="section-content cosmic-slate"
      onPointerMove={handleMove}
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="section-head">
        <span className="eyebrow">Act 03 · Solar System · Projects</span>
        <h2 className="section-title">
          <span>Eight worlds.</span>
          <br />
          <span className="accent">One orbit of ideas.</span>
        </h2>
        <p className="section-copy">
          Every planet from Mercury to Neptune carries a project. <strong>Select any world</strong> in orbit or carved
          below to enter its dossier.
        </p>
      </div>

      <div className="project-index project-index-grid">
        {PROJECTS.map((project) => (
          <button
            key={project.id}
            type="button"
            className="project-row slate-row"
            style={{ '--accent': project.accent } as CSSProperties}
            onClick={() => onOpenProject(project)}
            aria-label={`Open project dossier for ${project.title} (${project.planetName})`}
          >
            <span className="project-row-index">{project.index}</span>
            <span className="project-row-dot" aria-hidden="true" />
            <span className="project-row-body">
              <span className="project-row-name">
                {project.title}
                <span className="project-row-planet">{project.planetName}</span>
                {project.badge && <span className="project-row-badge">{project.badge}</span>}
              </span>
              <span className="project-row-cat">{project.category}</span>
            </span>
            <ArrowUpRight className="project-row-arrow" aria-hidden="true" />
          </button>
        ))}
      </div>
    </motion.div>
  )
}
