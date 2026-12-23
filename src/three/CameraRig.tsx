import { MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

import { INDIA_LOCATIONS } from '../content'
import { SECTION_VH, LAST_STATION, clamp, journeyState, smoothstep } from './journeyState'
import { EARTH_CENTER, EARTH_RADIUS, KOLKATA_FOCUS, KOLKATA_NORMAL, SKILL_CENTER, SOLAR_CENTER, latLonFacing, samplePose } from './poses'

const WORLD_UP = new Vector3(0, 1, 0)
const KOLKATA_WORLD = new Vector3().copy(EARTH_CENTER).add(KOLKATA_FOCUS)

/** Scroll-driven film camera: one continuous flight through every world, plus live planet fly-ins. */
export function CameraRig() {
  const { camera, size } = useThree()
  const currentLook = useRef(new Vector3(0, 0, 0))
  const initialized = useRef(false)
  const desiredPos = useRef(new Vector3())
  const desiredLook = useRef(new Vector3())
  const tmpPlanet = useRef(new Vector3())
  const tmpSunDir = useRef(new Vector3())
  const tmpRight = useRef(new Vector3())
  const tmpViewDir = useRef(new Vector3())
  const lastIntro = useRef(0)
  const lastVoid = useRef('')
  const lastCredits = useRef('')
  const lastWarp = useRef('')
  const lastWhiteout = useRef('')
  const lastCopy = useRef('')
  const lastFlashOrigin = useRef('')
  const lastScrollProgress = useRef('')
  const tmpFlash = useRef(new Vector3())
  const lastProgress = useRef(0)
  const lastFlashMs = useRef(0)

  useEffect(() => {
    const onPointerMove = (event: PointerEvent) => {
      const w = window.innerWidth || 1
      const h = window.innerHeight || 1
      journeyState.pointerX = (event.clientX / w - 0.5) * 2
      journeyState.pointerY = (event.clientY / h - 0.5) * 2
    }
    const onPointerLeave = () => {
      journeyState.pointerX = 0
      journeyState.pointerY = 0
    }
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerout', onPointerLeave, { passive: true })
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerout', onPointerLeave)
    }
  }, [])

  useFrame((state, delta) => {
    // First painted WebGL frame: lets the loader start the orbital sunrise honestly at 00%.
    if (!journeyState.glReady) journeyState.glReady = true
    const dt = Math.min(delta, 0.05)
    const viewportStep = (SECTION_VH / 100) * window.innerHeight
    const target = clamp(window.scrollY / (viewportStep || 1), 0, LAST_STATION)
    journeyState.target = target

    const reduced = journeyState.reducedMotion
    const followRate = reduced ? 18 : 4.4
    journeyState.progress = MathUtils.damp(journeyState.progress, target, followRate, dt)

    const scrollProgStr = (clamp(journeyState.progress / LAST_STATION, 0, 1)).toFixed(3)
    if (scrollProgStr !== lastScrollProgress.current) {
      lastScrollProgress.current = scrollProgStr
      document.documentElement.style.setProperty('--scroll-progress', scrollProgStr)
    }

    // Update root CSS variables only when rounded values actually change, preventing
    // per-frame full-page style recalc (restores silky 60 FPS on Earth/Skills acts).
    const voidStr = smoothstep(7.68, 7.88, journeyState.progress).toFixed(3)
    if (voidStr !== lastVoid.current) {
      lastVoid.current = voidStr
      document.documentElement.style.setProperty('--void-opacity', voidStr)
    }
    const creditsStr = smoothstep(7.9, 7.99, journeyState.progress).toFixed(3)
    if (creditsStr !== lastCredits.current) {
      lastCredits.current = creditsStr
      document.documentElement.style.setProperty('--credits-opacity', creditsStr)
    }

    // Hyperspace warp pulse (~0.45s decay) skipped under reduced motion.
    if (reduced) journeyState.warp = 0
    else if (journeyState.warp > 0.002) journeyState.warp = MathUtils.damp(journeyState.warp, 0, 6.4, dt)
    else journeyState.warp = 0
    const warpStr = journeyState.warp.toFixed(2)
    if (warpStr !== lastWarp.current) {
      lastWarp.current = warpStr
      document.documentElement.style.setProperty('--warp', warpStr)
    }

    // Kolkata dive → radial light bloom → Black Hole materialise.
    // The bell peaks at the 6.59 handoff; a front-loaded quartic dissolve reaches exact 0 by 6.77,
    // before the Black Hole finishes emerging, so it forms in clean black space (never grey fog).
    const p = journeyState.progress
    const flashIn = smoothstep(6.40, 6.59, p)
    const flashOutT = clamp((p - 6.59) / 0.18, 0, 1)
    const rawFlash = flashIn * Math.pow(1 - flashOutT, 4)
    const whiteoutVal = reduced ? rawFlash * 0.18 : rawFlash
    const bloomScale = 0.26 + 0.99 * Math.pow(flashIn, 0.8) + 0.3 * flashOutT
    const whiteoutKey = `${whiteoutVal.toFixed(3)}|${bloomScale.toFixed(3)}`
    if (whiteoutKey !== lastWhiteout.current) {
      lastWhiteout.current = whiteoutKey
      document.documentElement.style.setProperty('--whiteout-opacity', whiteoutVal.toFixed(3))
      document.documentElement.style.setProperty('--whiteout-scale', bloomScale.toFixed(3))
    }
    // Act 04 copy dissolves into the bloom before the handoff, so no Act 04 text lingers over the Black Hole.
    const copyStr = (1 - smoothstep(6.40, 6.49, p)).toFixed(3)
    if (copyStr !== lastCopy.current) {
      lastCopy.current = copyStr
      document.documentElement.style.setProperty('--kolkata-copy', copyStr)
    }
    if (!reduced && lastProgress.current < 6.42 && p >= 6.42) {
      const nowMs = performance.now()
      if (nowMs - lastFlashMs.current > 1200) {
        lastFlashMs.current = nowMs
        journeyState.flashHook?.()
      }
    }
    const crossedHandOff =
      (lastProgress.current < 6.59 && p >= 6.59) || (lastProgress.current >= 6.59 && p < 6.59)
    lastProgress.current = p

    // Damped pointer values for soft backdrop parallax.
    journeyState.parallaxX = MathUtils.damp(journeyState.parallaxX, reduced ? 0 : journeyState.pointerX, 2.2, dt)
    journeyState.parallaxY = MathUtils.damp(journeyState.parallaxY, reduced ? 0 : journeyState.pointerY, 2.2, dt)

    const mobile = size.width < 768
    const pose = samplePose(journeyState.progress, mobile)
    const focused = journeyState.focusedPlanetId ? journeyState.planetPositions[journeyState.focusedPlanetId] : null
    const focusedSat = journeyState.focusedSatelliteId ? journeyState.satellitePositions[journeyState.focusedSatelliteId] : null
    const focusedCity =
      !journeyState.bootMode &&
      !focused &&
      !focusedSat &&
      journeyState.focusedIndiaCity &&
      Math.abs(journeyState.progress - 5) < 0.65
        ? INDIA_LOCATIONS.find((loc) => loc.city === journeyState.focusedIndiaCity) ?? null
        : null
    const px = reduced ? 0 : journeyState.pointerX
    const py = reduced ? 0 : journeyState.pointerY
    const t = reduced ? 0 : state.clock.elapsedTime
    const intro = reduced ? 0 : journeyState.intro
    let targetFov = pose.fov + intro * 9 + journeyState.warp * 8

    // Animate Big-Bang / Wormhole punch-through once the user leaves the boot gate.
    if (!journeyState.bootMode && journeyState.punchThrough > 0 && journeyState.punchThrough < 1) {
      journeyState.punchThrough = Math.min(1, journeyState.punchThrough + dt * (reduced ? 4 : 0.92))
    }

    if (journeyState.bootMode) {
      // Frame the orbital horizon sunrise: planet limb across the lower third, sky above for credits.
      desiredPos.current.set(px * 0.28, 0.5 - py * 0.18, mobile ? 16.8 : 9.8)
      desiredLook.current.set(0, -0.45, 0)
      targetFov = mobile ? 54 : 42
    } else if (journeyState.punchThrough > 0 && journeyState.punchThrough < 0.72) {
      // Pitch the camera forward over the sunlit horizon directly into Act 01 (The Multiverse).
      const k = smoothstep(0, 0.72, journeyState.punchThrough)
      desiredPos.current.set(
        MathUtils.lerp(0, 0.0, k),
        MathUtils.lerp(0.5, 1.35, k),
        MathUtils.lerp(mobile ? 16.8 : 9.8, mobile ? 4.4 : 2.4, k),
      )
      desiredLook.current.set(0, MathUtils.lerp(-0.45, 0.12, k), MathUtils.lerp(0, -7, k))
      targetFov = (mobile ? 54 : 42) + Math.sin(k * Math.PI) * 14
    } else if (focusedSat) {
      // Cinematic Low Earth Orbit camera right beside the satellite with Earth's curved horizon behind it.
      tmpPlanet.current.set(focusedSat.x, focusedSat.y, focusedSat.z)
      tmpSunDir.current.copy(tmpPlanet.current).sub(EARTH_CENTER).normalize()
      tmpRight.current.crossVectors(tmpSunDir.current, WORLD_UP).normalize()
      if (tmpRight.current.lengthSq() < 0.001) tmpRight.current.set(1, 0, 0)
      const driftX = Math.sin(t * 0.22) * 0.09 + px * (mobile ? 0.08 : 0.16)
      const driftY = Math.cos(t * 0.18) * 0.06 - py * (mobile ? 0.06 : 0.1)
      const r = focusedSat.radius
      desiredPos.current
        .copy(tmpPlanet.current)
        .addScaledVector(tmpSunDir.current, r * (mobile ? 10.6 : 4.0))
        .addScaledVector(tmpRight.current, r * (mobile ? driftX * 0.45 : 1.7 + driftX * 2.2))
        .addScaledVector(WORLD_UP, r * (mobile ? 0.35 + driftY * 0.35 : 0.55 + driftY * 1.8))
      if (mobile) {
        // Portrait screen: keep the craft centered horizontally and clear above the bottom sheet.
        desiredLook.current.copy(tmpPlanet.current).addScaledVector(WORLD_UP, -r * 2.25)
      } else {
        const viewFwd = tmpSunDir.current.copy(tmpPlanet.current).sub(desiredPos.current).normalize()
        const screenRight = viewFwd.cross(WORLD_UP).normalize()
        desiredLook.current.copy(tmpPlanet.current).addScaledVector(screenRight, -r * 0.72)
      }
      targetFov = mobile ? 54 : 42
    } else if (focused) {
      // Lock onto the live orbiting planet and frame its sunlit crescent terminator.
      tmpPlanet.current.set(focused.x, focused.y, focused.z)
      tmpSunDir.current.copy(SOLAR_CENTER).sub(tmpPlanet.current).normalize()
      tmpRight.current.crossVectors(tmpSunDir.current, WORLD_UP).normalize()
      if (tmpRight.current.lengthSq() < 0.001) tmpRight.current.set(1, 0, 0)

      const gentleAzimuth = Math.sin(t * 0.14) * 0.08 + px * (mobile ? 0.08 : 0.16)
      const gentleElev = Math.cos(t * 0.11) * 0.05 - py * (mobile ? 0.05 : 0.1)
      tmpViewDir.current
        .copy(tmpSunDir.current)
        .multiplyScalar(0.32)
        .addScaledVector(tmpRight.current, 0.92 + gentleAzimuth)
        .addScaledVector(WORLD_UP, 0.14 + gentleElev)
        .normalize()

      const dist = focused.radius * (focused.hasRing ? (mobile ? 7.4 : 5.15) : (mobile ? 5.8 : 3.55))
      desiredPos.current.copy(tmpPlanet.current).addScaledVector(tmpViewDir.current, dist)
      if (mobile) {
        desiredLook.current.copy(tmpPlanet.current).addScaledVector(WORLD_UP, -focused.radius * 1.42)
      } else {
        const viewFwd = tmpSunDir.current.copy(tmpPlanet.current).sub(desiredPos.current).normalize()
        const screenRight = viewFwd.cross(WORLD_UP).normalize()
        desiredLook.current.copy(tmpPlanet.current).addScaledVector(screenRight, -focused.radius * 0.68)
      }
      targetFov = mobile ? 54 : 40
    } else if (focusedCity) {
      // Smoothly rotate & lock the oblique LEO satellite pass onto the selected Indian city.
      const local = latLonFacing(focusedCity.lat, focusedCity.lng, EARTH_RADIUS)
      const cx = EARTH_CENTER.x + local.x
      const cy = EARTH_CENTER.y + local.y
      const cz = EARTH_CENTER.z + local.z
      const drift = mobile ? 0.08 : 0.14
      if (mobile) {
        desiredPos.current.set(cx + px * drift, cy - 0.15 - py * 0.08, cz + 4.4)
        desiredLook.current.set(cx, cy - 0.68, cz - 0.25)
        targetFov = 54
      } else {
        // Frame every selected Indian city squarely in the right-center unobstructed viewport.
        desiredPos.current.set(cx - 0.10 + px * drift, cy - 0.32 - py * 0.1, cz + 2.55)
        desiredLook.current.set(cx - 0.62, cy + 0.08, cz - 0.22)
        targetFov = 44
      }
    } else if (!journeyState.bootMode && p > 6.08 && p < 6.59) {
      // Phase 1 of Act 04 → Act 05 transition: accelerate straight down into Kolkata's golden beacon.
      const diveBase = samplePose(6, mobile)
      const dive = smoothstep(6.08, 6.55, p)
      const accel = reduced ? dive : dive * dive
      desiredPos.current.copy(diveBase.pos).lerp(
        tmpPlanet.current.copy(KOLKATA_WORLD).addScaledVector(KOLKATA_NORMAL, reduced ? 0.8 : 0.16),
        accel,
      )
      desiredLook.current.copy(diveBase.look).lerp(KOLKATA_WORLD, smoothstep(6.08, 6.48, p))
      targetFov = MathUtils.lerp(diveBase.fov, reduced ? 40 : 28, accel)
    } else if (!journeyState.bootMode && p >= 6.59 && p < 7.0) {
      // Phase 3: the Black Hole and skill stars scale in from the dissolving bloom as the FOV settles.
      const emergeBase = samplePose(7, mobile)
      const k = smoothstep(6.59, 7.06, p)
      desiredPos.current.set(SKILL_CENTER.x, SKILL_CENTER.y + 0.2, SKILL_CENTER.z + (mobile ? 12 : 8.5)).lerp(emergeBase.pos, k)
      desiredLook.current.set(SKILL_CENTER.x, SKILL_CENTER.y, SKILL_CENTER.z).lerp(emergeBase.look, k)
      targetFov = MathUtils.lerp(reduced ? 44 : 58, emergeBase.fov, k)
    } else {
      desiredPos.current.copy(pose.pos)
      desiredLook.current.copy(pose.look)
      if (intro > 0.001) {
        desiredPos.current.z += intro * 16
        desiredPos.current.y += intro * 1.8
        desiredLook.current.y += intro * 0.35
      }
      const drift = mobile ? 0.18 : 0.48
      desiredPos.current.x += px * drift + Math.sin(t * 0.09) * 0.16
      desiredPos.current.y += -py * drift * 0.6 + Math.cos(t * 0.075) * 0.1
      desiredLook.current.x += px * drift * 0.24
      desiredLook.current.y += -py * drift * 0.16
    }

    const diveStarted = intro > 0.9 && lastIntro.current <= 0.9
    lastIntro.current = intro
    if (!initialized.current || diveStarted || crossedHandOff) {
      initialized.current = true
      camera.position.copy(desiredPos.current)
      currentLook.current.copy(desiredLook.current)
    } else {
      const rate = focused ? 4.2 : 5.5
      const posLerp = 1 - Math.exp(-dt * rate)
      const lookLerp = 1 - Math.exp(-dt * (focused ? 5.2 : 6.5))
      camera.position.lerp(desiredPos.current, posLerp)
      currentLook.current.lerp(desiredLook.current, lookLerp)
    }

    if (reduced) journeyState.intro = 0
    else if (journeyState.intro > 0.0005) journeyState.intro = MathUtils.damp(journeyState.intro, 0, 1.45, dt)
    else journeyState.intro = 0

    camera.up.set(0, 1, 0)
    camera.lookAt(currentLook.current)

    if (camera instanceof PerspectiveCamera) {
      const nextFov = MathUtils.damp(camera.fov, targetFov, focused ? 4.5 : 6.5, dt)
      if (Math.abs(nextFov - camera.fov) > 0.002) {
        camera.fov = nextFov
        camera.updateProjectionMatrix()
      }
    }

    // During the dive, grow the bloom from the beacon's real screen position (works in reverse too).
    if (!journeyState.bootMode && p > 6.34 && p < 6.59) {
      camera.updateMatrixWorld()
      tmpFlash.current.copy(KOLKATA_WORLD).addScaledVector(KOLKATA_NORMAL, 0.06).project(camera)
      if (tmpFlash.current.z < 1) {
        const fx = clamp((tmpFlash.current.x * 0.5 + 0.5) * 100, 10, 90)
        const fy = clamp((-tmpFlash.current.y * 0.5 + 0.5) * 100, 10, 90)
        const originKey = `${fx.toFixed(1)}|${fy.toFixed(1)}`
        if (originKey !== lastFlashOrigin.current) {
          lastFlashOrigin.current = originKey
          document.documentElement.style.setProperty('--flash-x', `${fx.toFixed(1)}%`)
          document.documentElement.style.setProperty('--flash-y', `${fy.toFixed(1)}%`)
        }
      }
    }
  })

  return null
}
