import { ArrowUp, Code2, Mail, MapPin } from 'lucide-react'

import { SITE } from '../../content'
import { journeyState, scrollToStation } from '../../three/journeyState'
import { GitHubIcon, LinkedInIcon } from '../BrandIcons'

function returnToStart() {
  journeyState.highlightedSkills = null
  scrollToStation(0)
}

/**
 * Station 8 (Act 06): pure pitch-black movie end-credits connection screen.
 * Holds a beat of #000000, then fades the identity in via --credits-opacity.
 */
export function IdentitySection() {
  return (
    <div className="final-content is-credits">
      <span className="eyebrow center">Establish Connection</span>

      <h2 className="final-title">
        <span>Arunoday</span>
        <br />
        <span>Banerjee</span>
      </h2>

      <p className="final-role">{SITE.role}</p>

      <div className="contact-row">
        <a className="contact-link primary" href={`mailto:${SITE.email}`}>
          <Mail aria-hidden="true" />
          {SITE.email}
        </a>
        <a className="contact-link" href={SITE.linkedin} target="_blank" rel="noreferrer">
          <LinkedInIcon />
          LinkedIn
        </a>
        <a className="contact-link" href={SITE.github} target="_blank" rel="noreferrer">
          <GitHubIcon />
          GitHub
        </a>
        <a className="contact-link" href={SITE.codolio} target="_blank" rel="noreferrer">
          <Code2 aria-hidden="true" />
          Codolio
        </a>
      </div>

      <p className="final-location">
        <MapPin size={11} aria-hidden="true" />
        Kolkata, India
      </p>

      <button type="button" className="back-top" onClick={returnToStart}>
        <ArrowUp size={13} aria-hidden="true" />
        Return to the Multiverse
      </button>
    </div>
  )
}
