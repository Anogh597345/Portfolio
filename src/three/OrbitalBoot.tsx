import { AdditiveBlending, Color, DoubleSide, Vector3 } from 'three'
import type { ColorRepresentation, Group, ShaderMaterial } from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

import { WORLD_VERTEX } from './glsl'
import { journeyState, smoothstep } from './journeyState'
import { useLowPower } from './quality'
import { getGlowTexture, getStarFlareTexture } from './textures'

// Orbital geometry (world units, scene sits at the origin behind the boot camera).
const PLANET_RADIUS = 12
const HORIZON_Y = -1.35
const PLANET_CENTER_Y = HORIZON_Y - PLANET_RADIUS
// Sun sits just behind the limb at the right of frame so the planet occludes it until it rises.
const SUN_X = 2.0
const SUN_Z = -1.78
const SUN_SURFACE_Y = PLANET_CENTER_Y + Math.sqrt(PLANET_RADIUS * PLANET_RADIUS - SUN_X * SUN_X - SUN_Z * SUN_Z)

const ATMO_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPos = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

// Physically-inspired limb glow computed per pixel from the real view ray against the planet sphere:
// razor-thin Rayleigh blue line, soft airglow halo, and a warm gold flare near the sunrise azimuth.
const ATMOSPHERE_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uProgress;
  uniform float uFade;
  uniform vec3 uSunDir;
  uniform vec3 uCenter;
  uniform float uRadius;
  varying vec3 vWorldPos;

  void main() {
    vec3 ro = cameraPosition;
    vec3 rd = normalize(vWorldPos - ro);
    vec3 oc = uCenter - ro;
    float tca = dot(oc, rd);
    if (tca < 0.0) discard;
    vec3 closest = ro + rd * tca;
    vec3 rel = closest - uCenter;
    float b = length(rel);
    float h = b - uRadius;
    if (h < 0.0) discard;

    vec3 n = normalize(rel);
    float sunDot = clamp(dot(n, uSunDir), 0.0, 1.0);
    float hot = pow(sunDot, 60.0);

    // Ignition front sweeps around the limb starting at the sun azimuth.
    vec2 nAz = normalize(n.xz + vec2(1e-5));
    vec2 sAz = normalize(uSunDir.xz + vec2(1e-5));
    float az = dot(nAz, sAz);
    float ang = acos(clamp(az, -1.0, 1.0));
    float front = uProgress * 3.4 - 0.3;
    float sweep = 1.0 - smoothstep(front - 0.55, front + 0.3, ang);
    float ignite = (0.16 + 0.84 * sweep) * smoothstep(0.0, 0.22, uProgress);
    // Warm sunrise sector sits only near the solar azimuth; the rest stays thin Rayleigh blue.
    float warmAz = pow(clamp(az * 0.5 + 0.5, 0.0, 1.0), 7.0);
    float dawn = clamp(warmAz * 1.15 + pow(sunDot, 9.0) * 0.55, 0.0, 1.0);
    float arcStrength = 0.34 + 0.66 * pow(clamp(az * 0.5 + 0.5, 0.0, 1.0), 2.2);

    // Razor-thin Rayleigh line with a faint, tight airglow halo (no broad fog).
    float rayleigh = exp(-h / 0.058);
    float airglow = exp(-h / 0.26);

    vec3 deepBlue = vec3(0.04, 0.16, 0.6);
    vec3 skyBlue = vec3(0.3, 0.62, 1.0);
    vec3 gold = vec3(1.0, 0.58, 0.24);
    vec3 whiteHot = vec3(1.0, 0.93, 0.8);

    vec3 col = mix(deepBlue, skyBlue, clamp(rayleigh * 1.1 + 0.08, 0.0, 1.0));
    col = mix(col, gold, dawn * 0.95);
    col = mix(col, whiteHot, hot);

    float lum = (rayleigh * 0.68 + airglow * 0.055) * arcStrength;
    lum *= (0.08 + 0.92 * uProgress) * ignite * uFade;
    lum *= 1.0 + dawn * 1.15 + hot * 2.4;
    if (lum < 0.0012) discard;
    gl_FragColor = vec4(col * lum, 1.0);
  }
`

// Near-black planet silhouette with only a whisper of scattered light hugging the lit limb.
const BODY_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uProgress;
  uniform float uFade;
  uniform vec3 uSunDir;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float rim = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 6.0);
    float sunDot = clamp(dot(n, uSunDir), 0.0, 1.0);

    // Near-black orbital night side; only a whisper of scattered light touches the limb.
    vec3 base = vec3(0.0016, 0.0022, 0.0048);
    vec3 rayleigh = vec3(0.09, 0.24, 0.58);
    vec3 gold = vec3(1.0, 0.55, 0.27);
    vec3 col = base;
    col += rayleigh * rim * (0.08 + 0.3 * uProgress);
    col += gold * rim * pow(sunDot, 8.0) * 0.26 * uProgress;
    gl_FragColor = vec4(col * uFade, 1.0);
  }
`

function SunSprite({
  map,
  position,
  color,
  scale,
  opacity,
  depthTest,
}: {
  map: ReturnType<typeof getGlowTexture>
  position: [number, number, number]
  color: ColorRepresentation
  scale: number
  opacity: number
  depthTest: boolean
}) {
  if (opacity <= 0.002) return null
  return (
    <sprite position={position} scale={[scale, scale, 1]} renderOrder={3}>
      <spriteMaterial
        map={map}
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        depthTest={depthTest}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </sprite>
  )
}

/**
 * Photorealistic orbital horizon sunrise for the entry gate.
 * A dark planetary limb curves through the lower third of a star-filled void. As assets
 * pre-compile from 0% → 100%, a Rayleigh blue-and-gold atmospheric arc ignites along the
 * limb and a pinpoint solar flare rises over the curve. Entering pitches the camera forward
 * over the sunlit horizon into Act 01.
 */
export function OrbitalBoot() {
  const lowPower = useLowPower()
  const root = useRef<Group>(null)
  const atmoMat = useRef<ShaderMaterial>(null)
  const bodyMat = useRef<ShaderMaterial>(null)
  const sunRef = useRef<Group>(null)
  const flareRef = useRef<Group>(null)
  const flushRef = useRef<Group>(null)
  const glow = useMemo(getGlowTexture, [])
  const flare = useMemo(getStarFlareTexture, [])
  // HDR tints push the solar pinpoint past the bloom threshold for a crisp star core.
  const coreTint = useMemo(() => new Color().setRGB(2.3, 2.2, 2.05), [])
  const flareTint = useMemo(() => new Color().setRGB(1.7, 1.6, 1.45), [])

  const uniforms = useMemo(
    () => ({
      atmo: {
        uProgress: { value: 0 },
        uFade: { value: 1 },
        uSunDir: { value: new Vector3(0, 0, 1) },
        uCenter: { value: new Vector3(0, PLANET_CENTER_Y, 0) },
        uRadius: { value: PLANET_RADIUS },
      },
      body: {
        uProgress: { value: 0 },
        uFade: { value: 1 },
        uSunDir: { value: new Vector3(0, 0, 1) },
      },
    }),
    [],
  )


  useFrame((state) => {
    const active = journeyState.bootMode || journeyState.punchThrough < 0.995
    if (!root.current) return
    root.current.visible = active
    if (!active) return

    const t = journeyState.reducedMotion ? 0 : state.clock.elapsedTime
    const p = journeyState.loadProgress
    const punch = journeyState.punchThrough
    const k = smoothstep(0, 0.72, punch)
    const fade = Math.max(0, 1 - k * 1.06)
    const light = fade

    // Gentle breathing parallax so the horizon feels photographed from orbit.
    root.current.rotation.z = Math.sin(t * 0.06) * 0.004 + journeyState.parallaxX * 0.006
    root.current.position.x = journeyState.parallaxX * 0.16
    root.current.position.y = -journeyState.parallaxY * 0.1 + Math.sin(t * 0.11) * 0.015

    const rise = smoothstep(0.58, 1.0, p)
    const sunY = SUN_SURFACE_Y - 0.36 + rise * 0.78
    const sunX = SUN_X
    const sunZ = SUN_Z

    if (sunRef.current) sunRef.current.position.set(sunX, sunY, sunZ)
    if (flareRef.current) {
      flareRef.current.position.set(sunX, sunY, sunZ)
      flareRef.current.visible = light > 0.01 && rise > 0.02
    }
    if (flushRef.current) {
      flushRef.current.position.set(sunX, sunY, sunZ)
      flushRef.current.visible = light > 0.01 && rise > 0.02
      // Flare only blooms sharply as the photosphere clears the dark limb.
      const intensity = smoothstep(0.25, 1.0, rise)
      flushRef.current.scale.setScalar(0.45 + intensity * 0.8)
    }

    const dirY = sunY - PLANET_CENTER_Y
    const dirZ = sunZ
    const dLen = Math.hypot(sunX, dirY, dirZ) || 1
    const ax = sunX / dLen
    const ay = dirY / dLen
    const az = dirZ / dLen

    if (atmoMat.current) {
      atmoMat.current.uniforms.uProgress!.value = p
      atmoMat.current.uniforms.uFade!.value = light
      atmoMat.current.uniforms.uSunDir!.value.set(ax, ay, az)
    }
    if (bodyMat.current) {
      bodyMat.current.uniforms.uProgress!.value = p
      bodyMat.current.uniforms.uFade!.value = light
      bodyMat.current.uniforms.uSunDir!.value.set(ax, ay, az)
    }
  })

  return (
    <group ref={root}>
      {/* Dark planetary silhouette filling the lower frame */}
      <mesh position={[0, PLANET_CENTER_Y, 0]} renderOrder={0}>
        <sphereGeometry args={[PLANET_RADIUS, lowPower ? 64 : 96, lowPower ? 48 : 72]} />
        <shaderMaterial
          ref={bodyMat}
          uniforms={uniforms.body}
          vertexShader={WORLD_VERTEX}
          fragmentShader={BODY_FRAGMENT}
          toneMapped={false}
        />
      </mesh>

      {/* Exact analytic atmosphere arc + airglow hugging the limb */}
      <mesh position={[0, -1.8, 0.05]} renderOrder={1} frustumCulled={false}>
        <planeGeometry args={[46, 24]} />
        <shaderMaterial
          ref={atmoMat}
          uniforms={uniforms.atmo}
          vertexShader={ATMO_VERTEX}
          fragmentShader={ATMOSPHERE_FRAGMENT}
          transparent
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      {/* Pinpoint solar photosphere peeking over the curve (depth-tested against the planet) */}
      <group ref={sunRef} position={[SUN_X, SUN_SURFACE_Y - 0.44, SUN_Z]}>
        <SunSprite map={glow} position={[0, 0, 0]} color={coreTint} scale={0.92} opacity={1} depthTest />
      </group>

      {/* Tight solar corona, depth-tested against the dark limb */}
      <group ref={flareRef} visible={false}>
        <SunSprite map={glow} position={[0, 0, 0]} color="#ffe2b4" scale={0.62} opacity={0.8} depthTest />
      </group>

      {/* Crisp anamorphic star flare + restrained warm scatter along the limb */}
      <group ref={flushRef} visible={false}>
        <SunSprite map={flare} position={[0, 0, 0]} color={flareTint} scale={2.0} opacity={0.9} depthTest />
        <SunSprite map={glow} position={[0, 0.1, 0]} color="#ff9f5c" scale={3.6} opacity={0.12} depthTest />
      </group>
    </group>
  )
}
