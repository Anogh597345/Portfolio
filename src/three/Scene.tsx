import { ACESFilmicToneMapping, HalfFloatType, NoToneMapping, SRGBColorSpace } from 'three'
import type { Group } from 'three'
import type { ReactNode } from 'react'
import { Suspense, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'

import type { Achievement, Credential, Project } from '../content'
import { CameraRig } from './CameraRig'
import { Nebulae, StarField } from './Backdrop'
import { Multiverse } from './Multiverse'
import { OrbitalBoot } from './OrbitalBoot'
import { MilkyWay } from './Galaxy'
import { SolarSystem } from './SolarSystem'
import { EarthScene } from './EarthScene'
import { SkillGalaxy } from './SkillGalaxy'
import { journeyState } from './journeyState'
import { useLowPower } from './quality'

export type SceneProps = {
  activeStation: number
  panelOpen: boolean
  activeIndiaCity: string
  hoveredIndiaCity: string | null
  onReady: () => void
  onOpenProject: (project: Project) => void
  onSelectAchievement: (achievement: Achievement) => void
  onSelectCredential: (credential: Credential) => void
  onSelectIndiaCity: (city: string) => void
  onHoverIndiaCity: (city: string | null) => void
}

function World({ from, to, forceVisible, children }: { from: number; to: number; forceVisible?: () => boolean; children: ReactNode }) {
  const group = useRef<Group>(null)
  useFrame(() => {
    if (!group.current) return
    const p = journeyState.progress
    group.current.visible = Boolean(forceVisible?.()) || (p > from && p < to)
  })
  return <group ref={group}>{children}</group>
}

function MultiverseGate() {
  const ref = useRef<Group>(null)
  useFrame(() => {
    if (ref.current) ref.current.visible = !journeyState.bootMode
  })
  return (
    <group ref={ref} visible={false}>
      <Multiverse />
    </group>
  )
}

function SceneContent({
  activeStation,
  panelOpen,
  activeIndiaCity,
  hoveredIndiaCity,
  onReady,
  onOpenProject,
  onSelectAchievement,
  onSelectCredential,
  onSelectIndiaCity,
  onHoverIndiaCity,
}: SceneProps) {
  const lowPower = useLowPower()
  const labelsReady = !panelOpen

  return (
    <>
      <color attach="background" args={['#000000']} />
      <ambientLight intensity={0.2} color="#9db4ff" />
      <CameraRig />

      <StarField />
      <Nebulae />
      <OrbitalBoot />
      <World from={-1} to={0.72} forceVisible={() => !journeyState.bootMode && journeyState.progress < 0.72}>
        {/** Wait for bootMode to finish before revealing the Multiverse portals behind the singularity. */}
        <MultiverseGate />
      </World>
      <World from={0.3} to={1.72}>
        <MilkyWay />
      </World>
      <World from={1.45} to={2.6} forceVisible={() => journeyState.focusedPlanetId !== null}>
        <SolarSystem active={activeStation === 2 && labelsReady} onOpenProject={onOpenProject} />
      </World>
      <World from={2.5} to={6.62} forceVisible={() => journeyState.focusedSatelliteId !== null}>
        <EarthScene
          activeStation={activeStation}
          panelOpen={panelOpen}
          activeIndiaCity={activeIndiaCity}
          hoveredIndiaCity={hoveredIndiaCity}
          onReady={onReady}
          onSelectAchievement={onSelectAchievement}
          onSelectCredential={onSelectCredential}
          onSelectIndiaCity={onSelectIndiaCity}
          onHoverIndiaCity={onHoverIndiaCity}
        />
      </World>
      <World from={6.57} to={99}>
        <SkillGalaxy />
      </World>

      {!lowPower && (
        <EffectComposer multisampling={4} frameBufferType={HalfFloatType}>
          <Bloom mipmapBlur intensity={0.85} luminanceThreshold={0.85} luminanceSmoothing={0.35} radius={0.72} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette eskil={false} offset={0.3} darkness={0.48} />
        </EffectComposer>
      )}
    </>
  )
}

/** Lazy-loaded 3D layer. Everything is procedural except the two Earth maps. */
export default function Scene(props: SceneProps) {
  const lowPower = useLowPower()

  return (
    <Canvas
      dpr={lowPower ? [1, 1.25] : [1, 1.75]}
      gl={{ antialias: !lowPower, alpha: false, stencil: false, powerPreference: 'high-performance' }}
      camera={{ fov: 42, near: 0.1, far: 760, position: [0, 0.15, 12.6] }}
      onCreated={({ gl }) => {
        gl.outputColorSpace = SRGBColorSpace
        gl.toneMapping = lowPower ? ACESFilmicToneMapping : NoToneMapping
        gl.toneMappingExposure = 1.04
      }}
    >
      <Suspense fallback={null}>
        <SceneContent {...props} />
      </Suspense>
    </Canvas>
  )
}
