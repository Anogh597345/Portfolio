import { motion } from 'motion/react'

import { EDUCATION, INTERESTS, SITE } from '../../content'

/** Station 1: the Milky Way, carrying the short personal introduction. */
export function AboutSection() {
  return (
    <motion.div
      className="section-content"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="section-head">
        <span className="eyebrow">Act 02 · The Milky Way · About</span>
        <h2 className="section-title">
          <span>A galaxy of</span>
          <br />
          <span className="accent">ideas, in motion.</span>
        </h2>
        <p className="section-copy">{SITE.bio}</p>
        <p className="section-copy">
          <strong>{SITE.tagline}</strong>
        </p>
      </div>

      <div className="info-line">
        <span>
          {EDUCATION.degree} {EDUCATION.branch}
        </span>
        <span className="sep" aria-hidden="true" />
        <span>{EDUCATION.university}</span>
        <span className="sep" aria-hidden="true" />
        <span>{EDUCATION.years}</span>
      </div>

      <div className="interest-cloud" aria-label="Focus areas">
        {INTERESTS.map((interest) => (
          <span key={interest}>{interest}</span>
        ))}
      </div>
    </motion.div>
  )
}
