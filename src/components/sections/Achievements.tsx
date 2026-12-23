import { Star, Trophy } from 'lucide-react'
import { motion } from 'motion/react'
import type { CSSProperties } from 'react'

import { ACHIEVEMENTS, CREDENTIALS, type Achievement } from '../../content'
import { scrollToStation } from '../../three/journeyState'

type AchievementsProps = {
  onSelectAchievement: (achievement: Achievement) => void
  onEarthSweep: () => void
}

/** Station 3: Earth's sunlit Day Side — 6 Achievements. Toggle sweeps 180° to Night Side. */
export function AchievementsSection({ onSelectAchievement, onEarthSweep }: AchievementsProps) {
  const goNight = () => {
    onEarthSweep()
    scrollToStation(4)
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
        <span className="eyebrow">Act 04 · Earth Day · Achievements</span>
        <h2 className="section-title">
          <span>Gravity,</span>
          <br />
          <span className="accent">earned.</span>
        </h2>
        <p className="section-copy">
          National wins and mentorship anchored on Earth&apos;s sunlit hemisphere. <strong>Select a star</strong> or
          row below for the mission log, or sweep across the terminator into night.
        </p>
      </div>

      <div className="seg-tabs" role="tablist" aria-label="Earth hemisphere toggle">
        <button type="button" role="tab" className="seg-tab" data-active="true" aria-selected="true">
          Day · Achievements ({ACHIEVEMENTS.length})
        </button>
        <button type="button" role="tab" className="seg-tab" data-active="false" aria-selected="false" onClick={goNight}>
          Night · Certifications ({CREDENTIALS.length})
        </button>
      </div>

      <div className="achievement-list panel-scroll" role="tabpanel" aria-label="Awards and honours">
        {ACHIEVEMENTS.map((achievement) => (
          <button
            key={achievement.id}
            type="button"
            className="achievement-row slate-row"
            data-featured={achievement.id === 'sih2025'}
            style={{ '--accent': achievement.accent } as CSSProperties}
            onClick={() => onSelectAchievement(achievement)}
            aria-label={`Open achievement: ${achievement.title}`}
          >
            <span className="achievement-star" aria-hidden="true">
              {achievement.id === 'sih2025' ? <Trophy size={14} /> : <Star size={13} />}
            </span>
            <span>
              <b>{achievement.short}</b>
              <small>
                {achievement.id === 'sih2025'
                  ? 'National Winner · ₹1,50,000'
                  : achievement.title.split('—')[1]?.trim() ?? achievement.title}
              </small>
            </span>
            <span className="arrow" aria-hidden="true">
              ↗
            </span>
          </button>
        ))}
      </div>
    </motion.div>
  )
}
