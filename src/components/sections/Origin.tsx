import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { motion } from 'motion/react'

import { SITE } from '../../content'
import { scrollToStation } from '../../three/journeyState'

/** Station 0: the opening title in front of the dimensional portals. */
export function OriginSection({ booted }: { booted: boolean }) {
  return (
    <motion.div
      className="hero-content"
      initial={{ opacity: 0, y: 26 }}
      animate={booted ? { opacity: 1, y: 0 } : { opacity: 0, y: 26 }}
      transition={{ duration: 1.05, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
    >
      <span className="eyebrow center">Act 01 · The Multiverse</span>

      <h1 className="hero-title">
        <span className="line">The Universe</span>
        <span className="line">
          <span className="thin">of</span>
          <span>Arunoday</span>
        </span>
      </h1>

      <p className="hero-tagline">{SITE.tagline}</p>

      <p className="hero-sub">
        {SITE.role} · Kolkata, India
      </p>

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button type="button" className="btn btn-primary" onClick={() => scrollToStation(1)}>
          Begin the journey
          <ArrowRight className="btn-arrow" aria-hidden="true" />
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => scrollToStation(2)}>
          Explore projects
          <ArrowUpRight className="btn-arrow" aria-hidden="true" />
        </button>
      </div>

      <button type="button" className="scroll-cue" onClick={() => scrollToStation(1)}>
        <span>Scroll to travel</span>
        <span className="scroll-cue-line" aria-hidden="true" />
      </button>
    </motion.div>
  )
}
