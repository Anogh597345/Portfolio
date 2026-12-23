import Lenis from 'lenis'
import { AnimatePresence, MotionConfig } from 'motion/react'
import { Suspense, lazy, useCallback, useEffect, useState } from 'react'

import { CommandPalette } from './components/CommandPalette'
import { DeepSpaceBackdrop } from './components/DeepSpaceBackdrop'
import { GravitationalCursor } from './components/GravitationalCursor'
import { Journey } from './components/Journey'
import { Loader } from './components/Loader'
import { PlanetOverlay } from './components/PlanetOverlay'
import { ResumeOverlay } from './components/ResumeOverlay'
import { SatelliteOverlay, type SelectedSatellite } from './components/SatelliteOverlay'
import { SceneBoundary } from './components/SceneBoundary'
import { SiteChrome } from './components/SiteChrome'
import { SyneraCopilot } from './components/SyneraCopilot'
import { ACHIEVEMENTS, CREDENTIALS, INDIA_LOCATIONS, PROJECTS, type Achievement, type Credential, type Project } from './content'
import { useAmbientAudio } from './lib/audio'
import { useGitHubMeta } from './lib/github'
import { normalizePlanetId, type SyneraToolCall } from './lib/synera'
import { LAST_STATION, SECTION_VH, clamp, journeyState, scrollToStation } from './three/journeyState'

const Scene = lazy(() => import('./three/Scene'))

export function App() {
  const [booted, setBooted] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const [activeStation, setActiveStation] = useState(0)
  const [selectedProject, setSelectedProject] = useState<Project | null>(null)
  const [selectedSatellite, setSelectedSatellite] = useState<SelectedSatellite | null>(null)
  const [resumeOpen, setResumeOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [syneraOpen, setSyneraOpen] = useState(false)
  const [hasSkillFilter, setHasSkillFilter] = useState(false)
  const [activeIndiaCity, setActiveIndiaCity] = useState<string>(INDIA_LOCATIONS[0]!.city)
  const [hoveredIndiaCity, setHoveredIndiaCity] = useState<string | null>(null)

  const repoMeta = useGitHubMeta()
  const overlayOpen = selectedProject !== null || selectedSatellite !== null || resumeOpen || paletteOpen
  const { muted, enter, skip, toggle, chime, earthSweep } = useAmbientAudio(activeStation)

  const handleSceneReady = useCallback(() => setSceneReady(true), [])

  const handleEnter = useCallback(() => {
    void enter()
  }, [enter])

  const handleSkip = useCallback(() => {
    skip()
  }, [skip])

  const openProject = useCallback(
    (project: Project) => {
      setSelectedSatellite(null)
      setResumeOpen(false)
      setPaletteOpen(false)
      setSelectedProject(project)
      chime(523.25)
    },
    [chime],
  )

  const selectAchievement = useCallback(
    (achievement: Achievement) => {
      setSelectedProject(null)
      setResumeOpen(false)
      setPaletteOpen(false)
      scrollToStation(3, true)
      setSelectedSatellite({ side: 'day', item: achievement })
      chime(440)
    },
    [chime],
  )

  const selectCredential = useCallback(
    (credential: Credential) => {
      setSelectedProject(null)
      setResumeOpen(false)
      setPaletteOpen(false)
      scrollToStation(4, true)
      setSelectedSatellite({ side: 'night', item: credential })
      chime(493.88)
    },
    [chime],
  )

  const selectIndiaCity = useCallback(
    (city: string) => {
      setActiveIndiaCity(city)
      journeyState.focusedIndiaCity = city
      chime(493.88)
    },
    [chime],
  )

  const closeZoom = useCallback(() => {
    setSelectedProject(null)
    setSelectedSatellite(null)
  }, [])

  const openResume = useCallback(() => {
    setSelectedProject(null)
    setSelectedSatellite(null)
    setPaletteOpen(false)
    setResumeOpen(true)
  }, [])

  const openPalette = useCallback(() => {
    setSelectedProject(null)
    setSelectedSatellite(null)
    setResumeOpen(false)
    setSyneraOpen(false)
    setPaletteOpen(true)
  }, [])

  const openSynera = useCallback(() => {
    setSelectedProject(null)
    setSelectedSatellite(null)
    setResumeOpen(false)
    setPaletteOpen(false)
    setSyneraOpen((prev) => !prev)
  }, [])

  const clearSkillFilter = useCallback(() => {
    journeyState.highlightedSkills = null
    setHasSkillFilter(false)
  }, [])

  const stepProject = useCallback(
    (direction: -1 | 1) => {
      if (!selectedProject) return
      const index = PROJECTS.findIndex((project) => project.id === selectedProject.id)
      const next = PROJECTS[(index + direction + PROJECTS.length) % PROJECTS.length]
      if (next) {
        setSelectedProject(next)
        chime(direction > 0 ? 587.33 : 493.88)
      }
    },
    [chime, selectedProject],
  )

  const stepSatellite = useCallback(
    (direction: -1 | 1) => {
      if (!selectedSatellite) return
      if (selectedSatellite.side === 'day') {
        const index = ACHIEVEMENTS.findIndex((a) => a.id === selectedSatellite.item.id)
        const next = ACHIEVEMENTS[(index + direction + ACHIEVEMENTS.length) % ACHIEVEMENTS.length]
        if (next) {
          setSelectedSatellite({ side: 'day', item: next })
          chime(direction > 0 ? 523.25 : 392)
        }
      } else {
        const index = CREDENTIALS.findIndex((c) => c.id === selectedSatellite.item.id)
        const next = CREDENTIALS[(index + direction + CREDENTIALS.length) % CREDENTIALS.length]
        if (next) {
          setSelectedSatellite({ side: 'night', item: next })
          chime(direction > 0 ? 587.33 : 440)
        }
      }
    },
    [chime, selectedSatellite],
  )

  /** Real 3D tool execution dispatched from SYNERA Co-Pilot (Groq/Gemini or local router). */
  const executeSyneraTools = useCallback(
    (calls: SyneraToolCall[]): string[] => {
      const log: string[] = []
      const actToStation = [0, 1, 2, 3, 7, 8]
      for (const call of calls) {
        if (call.name === 'flyToPlanet') {
          const raw = String(call.args.projectId ?? '')
          const id = normalizePlanetId(raw) ?? raw
          const project = PROJECTS.find((p) => p.id === id)
          if (project) {
            scrollToStation(2, true)
            setSelectedSatellite(null)
            setResumeOpen(false)
            setSelectedProject(project)
            chime(523.25)
            log.push(`Flying to Planet ${project.index} · ${project.title}`)
          }
        } else if (call.name === 'focusSatellite') {
          const kind = call.args.kind === 'credential' ? 'credential' : 'achievement'
          const id = String(call.args.id ?? '')
          if (kind === 'achievement') {
            const ach = ACHIEVEMENTS.find((a) => a.id === id)
            if (ach) {
              scrollToStation(3, true)
              setSelectedProject(null)
              setResumeOpen(false)
              setSelectedSatellite({ side: 'day', item: ach })
              chime(440)
              log.push(`LEO zoom: ${ach.short}`)
            }
          } else {
            const cred = CREDENTIALS.find((c) => c.id === id)
            if (cred) {
              scrollToStation(4, true)
              setSelectedProject(null)
              setResumeOpen(false)
              setSelectedSatellite({ side: 'night', item: cred })
              chime(493.88)
              log.push(`LEO relay zoom: ${cred.short}`)
            }
          }
        } else if (call.name === 'jumpToAct') {
          const idx = Math.max(0, Math.min(5, Number(call.args.actIndex ?? 0)))
          const station = actToStation[idx] ?? 0
          setSelectedProject(null)
          setSelectedSatellite(null)
          scrollToStation(station)
          log.push(`Warping to Act ${String(idx + 1).padStart(2, '0')}`)
        } else if (call.name === 'rotateEarthTo') {
          const side = call.args.side === 'night' ? 'night' : 'day'
          setSelectedProject(null)
          setSelectedSatellite(null)
          earthSweep()
          scrollToStation(side === 'night' ? 4 : 3)
          log.push(`Earth rotated to ${side === 'night' ? 'Night (Certifications)' : 'Day (Achievements)'}`)
        } else if (call.name === 'focusIndiaCity') {
          const rawCity = String(call.args.cityName ?? 'India')
          const match = INDIA_LOCATIONS.find((loc) => rawCity.toLowerCase().includes(loc.city.toLowerCase()))
          setSelectedProject(null)
          setSelectedSatellite(null)
          if (match) {
            setActiveIndiaCity(match.city)
            journeyState.focusedIndiaCity = match.city
            scrollToStation(5)
            log.push(`Locked India orbital camera: ${match.city}`)
          } else {
            journeyState.focusedIndiaCity = null
            scrollToStation(rawCity.toLowerCase().includes('kolkata') ? 6 : 5)
            log.push(`Focused India map: ${rawCity}`)
          }
        } else if (call.name === 'highlightSkillCluster') {
          const cluster = String(call.args.clusterName ?? 'ai')
          const skills = Array.isArray(call.args.matchedSkills) ? call.args.matchedSkills.map(String) : []
          journeyState.highlightedSkills = skills.length ? skills : null
          setHasSkillFilter(skills.length > 0)
          setSelectedProject(null)
          setSelectedSatellite(null)
          scrollToStation(7)
          log.push(skills.length ? `Highlighted ${skills.length} skill stars` : `Focused cluster: ${cluster}`)
        } else if (call.name === 'openResumeDossier') {
          setSelectedProject(null)
          setSelectedSatellite(null)
          setPaletteOpen(false)
          setResumeOpen(true)
          log.push('Opened Resume Dossier')
        } else if (call.name === 'toggleAudio') {
          toggle()
          log.push('Toggled soundtrack')
        }
      }
      return log
    },
    [chime, earthSweep, toggle],
  )

  useEffect(() => {
    journeyState.focusedPlanetId = selectedProject?.id ?? null
    document.documentElement.classList.toggle('is-planet-zoom', selectedProject !== null)
    return () => {
      journeyState.focusedPlanetId = null
      document.documentElement.classList.remove('is-planet-zoom')
    }
  }, [selectedProject])

  useEffect(() => {
    journeyState.focusedSatelliteId = selectedSatellite ? `${selectedSatellite.side}:${selectedSatellite.item.id}` : null
    document.documentElement.classList.toggle('is-satellite-zoom', selectedSatellite !== null)
    return () => {
      journeyState.focusedSatelliteId = null
      document.documentElement.classList.remove('is-satellite-zoom')
    }
  }, [selectedSatellite])

  useEffect(() => {
    if (!booted) return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setResumeOpen(false)
        setSelectedProject(null)
        setSelectedSatellite(null)
        setPaletteOpen((prev) => !prev)
        return
      }
      if (!typing && !event.metaKey && !event.ctrlKey && !event.altKey && event.key.toLowerCase() === 'r' && !paletteOpen) {
        event.preventDefault()
        setSelectedProject(null)
        setSelectedSatellite(null)
        setResumeOpen((prev) => !prev)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [booted, paletteOpen])

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const applyMotion = () => {
      journeyState.reducedMotion = motionQuery.matches
    }
    applyMotion()
    motionQuery.addEventListener('change', applyMotion)

    const fallback = window.setTimeout(() => setSceneReady(true), 5900)
    return () => {
      motionQuery.removeEventListener('change', applyMotion)
      window.clearTimeout(fallback)
    }
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.95, smoothWheel: true, autoRaf: true })
    journeyState.lenis = lenis
    return () => {
      lenis.destroy()
      if (journeyState.lenis === lenis) journeyState.lenis = null
    }
  }, [])

  useEffect(() => {
    const locked = !booted || overlayOpen
    document.documentElement.style.overflow = locked ? 'hidden' : ''
    document.body.style.overflow = locked ? 'hidden' : ''
    const lenis = journeyState.lenis
    if (lenis) {
      if (locked) lenis.stop()
      else lenis.start()
    }
    return () => {
      document.documentElement.style.overflow = ''
      document.body.style.overflow = ''
    }
  }, [booted, overlayOpen])

  useEffect(() => {
    if (!booted) return
    let raf = 0
    const update = () => {
      const step = (SECTION_VH / 100) * window.innerHeight
      const progress = clamp(window.scrollY / (step || 1), 0, LAST_STATION)
      setActiveStation(Math.round(progress))
      raf = requestAnimationFrame(update)
    }
    raf = requestAnimationFrame(update)
    return () => cancelAnimationFrame(raf)
  }, [booted])

  const selectedProjectIndex = selectedProject ? Math.max(0, PROJECTS.findIndex((p) => p.id === selectedProject.id)) : 0
  const selectedSatelliteIndex = selectedSatellite
    ? selectedSatellite.side === 'day'
      ? Math.max(0, ACHIEVEMENTS.findIndex((a) => a.id === selectedSatellite.item.id))
      : Math.max(0, CREDENTIALS.findIndex((c) => c.id === selectedSatellite.item.id))
    : 0
  const selectedSatelliteTotal = selectedSatellite?.side === 'day' ? ACHIEVEMENTS.length : CREDENTIALS.length

  return (
    <MotionConfig reducedMotion="user">
      {!booted && (
        <Loader ready={sceneReady} onComplete={() => setBooted(true)} onEnter={handleEnter} onSkip={handleSkip} />
      )}

      <div className="scene-layer">
        <SceneBoundary onError={handleSceneReady}>
          <Suspense fallback={null}>
            <Scene
              activeStation={activeStation}
              panelOpen={overlayOpen}
              activeIndiaCity={activeIndiaCity}
              hoveredIndiaCity={hoveredIndiaCity}
              onReady={handleSceneReady}
              onOpenProject={openProject}
              onSelectAchievement={selectAchievement}
              onSelectCredential={selectCredential}
              onSelectIndiaCity={selectIndiaCity}
              onHoverIndiaCity={setHoveredIndiaCity}
            />
          </Suspense>
        </SceneBoundary>
      </div>

      <DeepSpaceBackdrop active={booted && activeStation === 0} />
      <div className="warp-vignette" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />
      <div className="pitch-black-veil" aria-hidden="true" />
      <div className="whiteout-flash" aria-hidden="true" />

      {booted && (
        <SiteChrome
          activeStation={activeStation}
          muted={muted}
          onToggleSound={toggle}
          onOpenResume={openResume}
          onOpenPalette={openPalette}
          onOpenSynera={openSynera}
        />
      )}

      <main id="main" className="journey" aria-hidden={overlayOpen || undefined}>
        <Journey
          booted={booted}
          activeIndiaCity={activeIndiaCity}
          onOpenProject={openProject}
          onSelectAchievement={selectAchievement}
          onSelectCredential={selectCredential}
          onSelectIndiaCity={selectIndiaCity}
          onHoverIndiaCity={setHoveredIndiaCity}
          onEarthSweep={earthSweep}
        />
      </main>

      <GravitationalCursor enabled={booted && !overlayOpen} />

      <AnimatePresence>
        {selectedProject && (
          <PlanetOverlay
            key="planet-zoom"
            project={selectedProject}
            repoMeta={repoMeta}
            index={selectedProjectIndex}
            total={PROJECTS.length}
            onClose={closeZoom}
            onStep={stepProject}
          />
        )}
        {selectedSatellite && (
          <SatelliteOverlay
            key="satellite-zoom"
            selected={selectedSatellite}
            index={selectedSatelliteIndex}
            total={selectedSatelliteTotal}
            onClose={closeZoom}
            onStep={stepSatellite}
          />
        )}
        {resumeOpen && <ResumeOverlay key="resume-overlay" repoMeta={repoMeta} onClose={() => setResumeOpen(false)} />}
        {paletteOpen && (
          <CommandPalette
            key="cmd-palette"
            muted={muted}
            onClose={() => setPaletteOpen(false)}
            onOpenResume={openResume}
            onOpenSynera={openSynera}
            onToggleSound={toggle}
            onOpenProject={openProject}
            onSelectAchievement={selectAchievement}
          />
        )}
        {syneraOpen && (
          <SyneraCopilot
            key="synera-copilot"
            hasSkillFilter={hasSkillFilter}
            onClearSkillFilter={clearSkillFilter}
            onExecuteTools={executeSyneraTools}
            onClose={() => setSyneraOpen(false)}
          />
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}
