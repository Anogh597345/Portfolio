import { motion } from 'motion/react'
import { useEffect, useState } from 'react'

import { EDUCATION, LANGUAGES, SITE } from '../../content'

function LocalTime() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(id)
  }, [])

  const time = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now)

  return (
    <div className="kolkata-local">
      <span>Local time in Kolkata</span>
      <b>{time} IST</b>
      <span>· UTC +5:30</span>
    </div>
  )
}

/** Station 5: the camera settles over Kolkata; local roots, school and languages. */
export function KolkataSection() {
  return (
    <motion.div
      className="section-content"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="section-head">
        <span className="eyebrow">Act 04 · Kolkata · Roots</span>
        <h2 className="section-title">
          <span>Rooted in</span>
          <br />
          <span className="accent">Kolkata.</span>
        </h2>
        <p className="section-copy">
          From <strong>Salt Lake, Kolkata, West Bengal</strong>, I learned to stay curious about how things work. The
          coordinates are home; the work travels further.
        </p>
      </div>

      <div className="coord-line">
        <span className="pulse-dot" aria-hidden="true" />
        <span>{SITE.coordinates}</span>
        <span>·</span>
        <span>{SITE.location}</span>
      </div>

      <div className="language-grid" aria-label="Languages">
        {LANGUAGES.map((language) => (
          <div className="language-card" key={language.name}>
            <div>
              <b>{language.name}</b>
              {language.level && <small>{language.level}</small>}
            </div>
            {language.dots > 0 && (
              <div className="lang-dots" aria-label={`${language.name}: ${language.level}`}>
                {[1, 2, 3, 4, 5].map((dot) => (
                  <i key={dot} className={dot <= language.dots ? 'on' : undefined} />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="education-card">
        <div>
          <b>{EDUCATION.school}</b>
          <span>Schooling · {EDUCATION.schoolYears} · Kolkata, West Bengal</span>
        </div>
      </div>

      <LocalTime />
    </motion.div>
  )
}
