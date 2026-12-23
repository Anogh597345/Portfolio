import { STATIONS, type Achievement, type Credential, type Project } from '../content'
import { AboutSection } from './sections/About'
import { AchievementsSection } from './sections/Achievements'
import { CertificationsSection } from './sections/Certifications'
import { IdentitySection } from './sections/Identity'
import { IndiaSection } from './sections/India'
import { KolkataSection } from './sections/Kolkata'
import { OriginSection } from './sections/Origin'
import { ProjectsSection } from './sections/Projects'
import { SkillsSection } from './sections/Skills'

export type JourneyProps = {
  booted: boolean
  activeIndiaCity: string
  onOpenProject: (project: Project) => void
  onSelectAchievement: (achievement: Achievement) => void
  onSelectCredential: (credential: Credential) => void
  onSelectIndiaCity: (city: string) => void
  onHoverIndiaCity: (city: string | null) => void
  onEarthSweep: () => void
}

/**
 * Nine scroll stations (each 160svh tall):
 * 0 origin · 1 about · 2 projects (8 planets) · 3 achievements (day) · 4 certifications (night)
 * 5 india map · 6 kolkata · 7 skills · 8 black hole absorption → pitch-black contact
 */
export function Journey({
  booted,
  activeIndiaCity,
  onOpenProject,
  onSelectAchievement,
  onSelectCredential,
  onSelectIndiaCity,
  onHoverIndiaCity,
  onEarthSweep,
}: JourneyProps) {
  const renderStation = (id: (typeof STATIONS)[number]['id']) => {
    switch (id) {
      case 'origin':
        return <OriginSection booted={booted} />
      case 'about':
        return <AboutSection />
      case 'projects':
        return <ProjectsSection onOpenProject={onOpenProject} />
      case 'achievements':
        return <AchievementsSection onSelectAchievement={onSelectAchievement} onEarthSweep={onEarthSweep} />
      case 'certifications':
        return <CertificationsSection onEarthSweep={onEarthSweep} onSelectCredential={onSelectCredential} />
      case 'india':
        return <IndiaSection activeCity={activeIndiaCity} onSelectCity={onSelectIndiaCity} onHoverCity={onHoverIndiaCity} />
      case 'kolkata':
        return <KolkataSection />
      case 'skills':
        return <SkillsSection />
      case 'contact':
        return <IdentitySection />
    }
  }

  return (
    <div className="journey">
      {STATIONS.map((station, index) => (
        <section
          key={station.id}
          id={`station-${index}`}
          className={`journey-section station-${station.id}`}
          aria-label={`Station ${station.index}: ${station.scene}`}
        >
          <div className={`section-sticky${index === 0 ? ' hero-sticky' : ''}`}>{renderStation(station.id)}</div>
        </section>
      ))}
    </div>
  )
}
