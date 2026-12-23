import { AdditiveBlending, BufferAttribute, BufferGeometry, Color } from 'three'
import type { ShaderMaterial } from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

import { journeyState } from './journeyState'

const ORB_VERTEX = /* glsl */ `
  uniform float uTime;
  uniform float uScale;
  uniform float uSize;
  uniform float uDrift;
  attribute float aSize;
  attribute float aPhase;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * 0.13 + aPhase * 12.0) * uDrift;
    p.y += cos(uTime * 0.1 + aPhase * 9.0) * uDrift * 0.8;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = max(-mv.z, 0.001);
    float pulse = 0.9 + 0.1 * sin(uTime * 0.7 + aPhase * 6.2831853);
    gl_PointSize = clamp(aSize * uSize * pulse * uScale / dist, 1.0, 240.0);
    vColor = aColor;
    vFade = smoothstep(0.3, 1.5, dist);
  }
`

// Radial circular falloff: smoothstep(0.5, 0.0, radius) is exactly zero at the
// sprite edge, so points read as soft bokeh discs, never as squares.
const ORB_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vFade;
  void main() {
    float r = length(gl_PointCoord - 0.5);
    float disc = smoothstep(0.5, 0.0, r);
    if (disc <= 0.001) discard;
    float core = pow(disc, 5.0);
    float bokeh = smoothstep(0.5, 0.08, r);
    float soft = bokeh * bokeh * 0.65 + disc * 0.35;
    float alpha = disc * (0.28 + 0.72 * soft) * uOpacity * vFade;
    vec3 col = vColor * (0.5 + 1.05 * core + 0.45 * soft);
    gl_FragColor = vec4(col, alpha);
  }
`

export function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type OrbFieldOptions = {
  count: number
  seed: number
  /** Full width, height and depth of the box the orbs fill. */
  spread: [number, number, number]
  center?: [number, number, number]
  /** World-space orb diameter range. */
  size: [number, number]
  palette: string[]
  brightness?: [number, number]
}

/** Adds the shader attributes for orb points to any geometry that has positions. */
export function withOrbAttributes(
  geometry: BufferGeometry,
  options: { seed?: number; size?: [number, number]; brightness?: [number, number] } = {},
) {
  const count = geometry.getAttribute('position').count
  const existingColor = geometry.getAttribute('aColor') ?? geometry.getAttribute('color')
  const rand = mulberry32(options.seed ?? 7919)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const phases = new Float32Array(count)
  const [sizeMin, sizeMax] = options.size ?? [0.08, 0.22]
  const [brightMin, brightMax] = options.brightness ?? [0.78, 1]
  for (let i = 0; i < count; i++) {
    const b = brightMin + rand() * (brightMax - brightMin)
    colors[i * 3] = (existingColor ? existingColor.getX(i) : 1) * b
    colors[i * 3 + 1] = (existingColor ? existingColor.getY(i) : 1) * b
    colors[i * 3 + 2] = (existingColor ? existingColor.getZ(i) : 1) * b
    sizes[i] = sizeMin + rand() * (sizeMax - sizeMin)
    phases[i] = rand()
  }
  geometry.setAttribute('aColor', new BufferAttribute(colors, 3))
  geometry.setAttribute('aSize', new BufferAttribute(sizes, 1))
  geometry.setAttribute('aPhase', new BufferAttribute(phases, 1))
  if (geometry.getAttribute('color')) geometry.deleteAttribute('color')
  return geometry
}

/** Builds a box of randomly placed, palette-coloured glowing orbs. */
export function createOrbGeometry(options: OrbFieldOptions) {
  const { count, seed, spread, center = [0, 0, 0], size, palette, brightness = [0.7, 1] } = options
  const rand = mulberry32(seed)
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const tints = palette.map((hex) => new Color(hex))
  for (let i = 0; i < count; i++) {
    positions[i * 3] = center[0] + (rand() - 0.5) * spread[0]
    positions[i * 3 + 1] = center[1] + (rand() - 0.5) * spread[1]
    positions[i * 3 + 2] = center[2] + (rand() - 0.5) * spread[2]
    const tint = tints[Math.floor(rand() * tints.length)] ?? tints[0]!
    const b = brightness[0] + rand() * (brightness[1] - brightness[0])
    colors[i * 3] = tint.r * b
    colors[i * 3 + 1] = tint.g * b
    colors[i * 3 + 2] = tint.b * b
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.setAttribute('aColor', new BufferAttribute(colors, 3))
  return withOrbAttributes(geometry, { seed: seed + 101, size, brightness: [0.92, 1] })
}

type GlowingOrbsProps = {
  geometry: BufferGeometry
  size?: number
  opacity?: number
  drift?: number
}

/** Soft glowing spherical particles rendered with a circular bokeh shader. */
export function GlowingOrbs({ geometry, size = 1, opacity = 1, drift = 0.1 }: GlowingOrbsProps) {
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScale: { value: 800 },
      uSize: { value: size },
      uOpacity: { value: opacity },
      uDrift: { value: drift },
    }),
    [size, opacity, drift],
  )

  useFrame((state) => {
    if (!material.current) return
    const t = journeyState.reducedMotion ? 0 : state.clock.elapsedTime
    material.current.uniforms.uTime!.value = t
    const camera = state.camera as { fov?: number }
    const fov = camera.fov ?? 42
    const dpr = state.gl.getPixelRatio()
    material.current.uniforms.uScale!.value = (state.size.height * dpr) / (2 * Math.tan((fov * Math.PI) / 360))
  })

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={ORB_VERTEX}
        fragmentShader={ORB_FRAGMENT}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </points>
  )
}
