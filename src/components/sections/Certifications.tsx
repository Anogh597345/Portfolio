import { motion } from 'motion/react'

import { ACHIEVEMENTS, CREDENTIALS, type Credential } from '../../content'
import { scrollToStation } from '../../three/journeyState'

/** Station 4: Earth's Night Side — 8 Titanium Optical-Relay Satellites + Aurora Borealis. */
export function CertificationsSection({
  onEarthSweep,
  onSelectCredential,
}: {
  onEarthSweep: () => void
  onSelectCredential: (credential: Credential) => void
}) {
  const goDay = () => {
    onEarthSweep()
    scrollToStation(3)
  }

  return (
    <motion.div
      className="section-content"
      initial={{ opacity: 0, y: 28 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="section-head">
        <span className="eyebrow">Act 04 · Earth Night · LEO Relays</span>
        <h2 className="section-title">
          <span>Credentials</span>
          <br />
          <span className="accent">after dusk.</span>
        </h2>
        <p className="section-copy">
          Eight titanium optical-relay satellites orbit above Earth&apos;s golden city lights and aurora horizon.{' '}
          <strong>Select any satellite</strong> to fly into Low Earth Orbit.
        </p>
      </div>

      <div className="seg-tabs" role="tablist" aria-label="Earth hemisphere toggle">
        <button type="button" role="tab" className="seg-tab" data-active="false" aria-selected="false" onClick={goDay}>
          Day · Achievements ({ACHIEVEMENTS.length})
        </button>
        <button type="button" role="tab" className="seg-tab" data-active="true" aria-selected="true">
          Night · Certifications ({CREDENTIALS.length})
        </button>
      </div>

      <div className="credential-list panel-scroll" role="tabpanel" aria-label="Certifications and programs">
        {CREDENTIALS.map((credential, index) => (
          <button
            type="button"
            className="credential-row slate-row"
            key={credential.id}
            style={{ width: '100%', textAlign: 'left', cursor: 'pointer' }}
            onClick={() => onSelectCredential(credential)}
          >
            <span>{String(index + 1).padStart(2, '0')}</span>
            <div>
              <b>{credential.title}</b>
              <small>
                {credential.issuer} · {credential.year}
              </small>
            </div>
          </button>
        ))}
      </div>
    </motion.div>
  )
}
