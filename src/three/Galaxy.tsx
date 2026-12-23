import { AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Vector2 } from 'three'
import type { Group } from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

import { FBM3_GLSL, SIMPLEX_3D, UV_VERTEX } from './glsl'
import { journeyState } from './journeyState'
import { GlowingOrbs, createOrbGeometry, mulberry32, withOrbAttributes } from './Orbs'
import { GALAXY_CENTER } from './poses'
import { useLowPower } from './quality'
import { getGlowTexture } from './textures'

// Additive luminous spiral gas and fibrous filaments (Act 01 accretion-shader family).
// Separated from the dark dust-lane plane so dark lanes cut cleanly over bright arms
// instead of washing into opaque grey.
const GAS_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uPhase;
  uniform vec2 uParallax;
  varying vec2 vUv;

  ${SIMPLEX_3D}
  ${FBM3_GLSL}

  void main() {
    vec2 p = vUv * 2.0 - 1.0 + uParallax * 0.015;
    float r = length(p);
    if (r > 1.02) discard;
    float fade = smoothstep(1.0, 0.36, r);
    float ang = atan(p.y, p.x) + uPhase;
    float spin = uTime * 0.032;
    float wound = ang + log(r + 0.07) * 2.35 + spin * (0.75 + 0.65 / (r + 0.24));
    vec3 q = vec3(cos(wound) * r, sin(wound) * r, r * 1.9 + uPhase * 0.4) * 3.1;

    float n = fbm3(q);
    #if WARP == 1
      float fine = snoise(q * 2.6 + vec3(n * 1.4, -n * 0.9, spin * 0.5)) * 0.68
                 + snoise(q * 5.2 + vec3(-1.7, 2.3, r * 2.5)) * 0.32;
      float micro = snoise(q * 9.5 + vec3(fine * 0.9, n * 0.7, 1.3));
    #else
      float fine = n;
      float micro = n;
    #endif

    // Three primary spiral arms plus subtle secondary spurs.
    float armAngle = 3.0 * ang - log(r + 0.055) * 6.4 + n * 1.35;
    float arms = pow(clamp(0.5 + 0.5 * sin(armAngle), 0.0, 1.0), 1.9);
    float spurs = pow(clamp(0.5 + 0.5 * sin(armAngle * 2.0 + 1.2 + fine * 1.1), 0.0, 1.0), 3.0) * 0.42;
    float envelope = smoothstep(0.02, 0.16, r) * (arms + spurs);

    // Fibrous plasma threads mirroring Act 01's accretion ribbons.
    float filaments = pow(clamp(1.0 - abs(n * 0.68 + fine * 0.52), 0.0, 1.0), 5.5);
    float strands = pow(clamp(1.0 - abs(fine * 0.75 + micro * 0.4), 0.0, 1.0), 8.0);
    float knots = pow(clamp(n * 0.5 + 0.5, 0.0, 1.0), 3.2) * smoothstep(0.18, 0.82, arms);

    // Smooth dark-space grading: deep sapphire outer arms, ice-blue filaments, warm gold core.
    vec3 deepBlue = vec3(0.06, 0.13, 0.32);
    vec3 iceBlue = vec3(0.42, 0.68, 1.0);
    vec3 warmGold = vec3(1.0, 0.72, 0.38);
    vec3 coreWhite = vec3(1.0, 0.91, 0.76);

    float coreMix = smoothstep(0.42, 0.06, r);
    vec3 armCol = mix(deepBlue, iceBlue, smoothstep(-0.25, 0.65, fine + filaments * 0.5));
    armCol = mix(armCol, warmGold, coreMix * 0.82 + knots * 0.22);

    vec3 col = armCol * envelope * (0.28 + filaments * 1.35 + strands * 0.55 + knots * 0.38);
    // Warm inner glow radiating smoothly from the galactic nucleus (zero hard circle edge).
    float core = exp(-r * r * 36.0) * 1.05 + exp(-r * 6.8) * 0.34;
    col += mix(warmGold, coreWhite, exp(-r * 14.0)) * core;
    col *= fade * uOpacity;

    float lum = max(col.r, max(col.g, col.b));
    if (lum < 0.002) discard;
    gl_FragColor = vec4(col, clamp(lum * 1.4, 0.0, 1.0));
  }
`

// Dedicated dark cosmic dust lanes hugging the concave inner edges of the spiral arms.
const DUST_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec2 uParallax;
  varying vec2 vUv;

  ${SIMPLEX_3D}
  ${FBM3_GLSL}

  void main() {
    vec2 p = vUv * 2.0 - 1.0 + uParallax * 0.015;
    float r = length(p);
    if (r < 0.06 || r > 0.96) discard;
    float ang = atan(p.y, p.x);
    float spin = uTime * 0.032;
    float wound = ang + log(r + 0.07) * 2.35 + spin * (0.75 + 0.65 / (r + 0.24));
    vec3 q = vec3(cos(wound) * r, sin(wound) * r, r * 2.1 + 3.7) * 3.4;

    float n = fbm3(q);
    float wisps = pow(clamp(1.0 - abs(n * 0.8 + snoise(q * 2.8) * 0.35), 0.0, 1.0), 3.4);
    float dustArm = pow(clamp(0.5 + 0.5 * sin(3.0 * ang - log(r + 0.055) * 6.4 - 0.68 + n * 1.45), 0.0, 1.0), 2.1);
    float radial = smoothstep(0.08, 0.22, r) * smoothstep(0.95, 0.35, r);
    float alpha = dustArm * (0.28 + wisps * 0.72) * radial * 0.82;
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(0.012, 0.016, 0.042, alpha);
  }
`

function galaxyGeometry(count: number, seed: number, inner: string, outer: string, dust = false) {
  const rand = mulberry32(seed)
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const cInner = new Color(inner)
  const cOuter = new Color(outer)
  const cCool = new Color('#7dd3fc')
  const arms = 3
  const maxRadius = 22.5

  for (let i = 0; i < count; i++) {
    const radius = Math.pow(rand(), dust ? 0.72 : 0.68) * maxRadius + 0.2
    const arm = i % arms
    const armAngle = (arm / arms) * Math.PI * 2
    const twist = radius * 0.33
    const scatter = (rand() + rand() + rand() - 1.5) * (dust ? 0.44 + radius * 0.012 : 0.16 + radius * 0.0085)
    const angle = armAngle + twist + scatter
    const spread = (rand() - 0.5) * (0.22 + radius * 0.02) * (dust ? 2.2 : 1)
    const flatten = Math.exp(-radius / 6.2)
    const y = (rand() + rand() + rand() - 1.5) * (dust ? 0.75 : 0.18 + flatten * 0.72)

    positions[i * 3] = Math.cos(angle) * radius + -Math.sin(angle) * spread
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = Math.sin(angle) * radius + Math.cos(angle) * spread

    const mix = Math.min(1, Math.max(0, radius / maxRadius))
    const c = cInner.clone().lerp(cOuter, mix)
    if (rand() < 0.22) c.lerp(cCool, 0.6)
    const brightness = dust ? 0.34 + rand() * 0.28 : 0.52 + rand() * 0.48
    colors[i * 3] = c.r * brightness
    colors[i * 3 + 1] = c.g * brightness
    colors[i * 3 + 2] = c.b * brightness
  }

  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geometry
}

/** Station 1: a cinematic volumetric spiral galaxy with fibrous gas, dark dust lanes and fine star dust. */
export function MilkyWay() {
  const spin = useRef<Group>(null)
  const lowPower = useLowPower()
  const glow = useMemo(getGlowTexture, [])

  const gasUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uOpacity: { value: 0.92 }, uPhase: { value: 0 }, uParallax: { value: new Vector2() } }),
    [],
  )
  const hazeUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uOpacity: { value: 0.28 }, uPhase: { value: 0.32 }, uParallax: { value: new Vector2() } }),
    [],
  )
  const dustUniforms = useMemo(
    () => ({ uTime: { value: 0 }, uParallax: { value: new Vector2() } }),
    [],
  )

  const mainGeometry = useMemo(
    () =>
      withOrbAttributes(galaxyGeometry(lowPower ? 10000 : 20000, 2025, '#ffdea6', '#5f8eff'), {
        seed: 17,
        size: [0.022, 0.068],
        brightness: [0.75, 1],
      }),
    [lowPower],
  )
  const dustGeometry = useMemo(
    () =>
      withOrbAttributes(galaxyGeometry(lowPower ? 2600 : 6200, 8801, '#ffc488', '#3c68c4', true), {
        seed: 23,
        size: [0.018, 0.048],
        brightness: [0.7, 1],
      }),
    [lowPower],
  )
  const haloGeometry = useMemo(
    () =>
      withOrbAttributes(galaxyGeometry(180, 112, '#fff1d6', '#98ccff', true), {
        seed: 41,
        size: [0.12, 0.28],
        brightness: [0.68, 0.95],
      }),
    [],
  )
  const sparkGeometry = useMemo(
    () =>
      createOrbGeometry({
        count: 64,
        seed: 5511,
        spread: [24, 3.0, 24],
        center: [0, 0.2, 0],
        size: [0.08, 0.22],
        palette: ['#ffe6bd', '#fff3da', '#ffd8a0', '#a8dcff'],
        brightness: [0.45, 0.85],
      }),
    [],
  )

  useFrame(({ clock }) => {
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    gasUniforms.uTime.value = t
    hazeUniforms.uTime.value = t
    dustUniforms.uTime.value = t
    gasUniforms.uParallax.value.set(journeyState.parallaxX, journeyState.parallaxY)
    hazeUniforms.uParallax.value.set(journeyState.parallaxX * 1.4, journeyState.parallaxY * 1.4)
    dustUniforms.uParallax.value.set(journeyState.parallaxX, journeyState.parallaxY)
    if (!spin.current) return
    spin.current.rotation.y = t * 0.032
  })

  return (
    <group position={GALAXY_CENTER}>
      <pointLight color="#ffd7a3" intensity={320} distance={45} decay={2} />
      <group rotation={[0.56, 0, -0.22]}>
        <group ref={spin}>
          {/* Lower offset volumetric haze plane for 3D depth parallax. */}
          {!lowPower && (
            <mesh position={[0, -0.42, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-3}>
              <planeGeometry args={[52, 52]} />
              <shaderMaterial
                uniforms={hazeUniforms}
                defines={{ OCTAVES: 2, WARP: 0 }}
                vertexShader={UV_VERTEX}
                fragmentShader={GAS_FRAGMENT}
                transparent
                depthWrite={false}
                side={DoubleSide}
                blending={AdditiveBlending}
                toneMapped={false}
              />
            </mesh>
          )}

          {/* Main fibrous spiral gas and filament plane. */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} renderOrder={-2}>
            <planeGeometry args={[52, 52]} />
            <shaderMaterial
              uniforms={gasUniforms}
              defines={{ OCTAVES: lowPower ? 2 : 3, WARP: lowPower ? 0 : 1 }}
              vertexShader={UV_VERTEX}
              fragmentShader={GAS_FRAGMENT}
              transparent
              depthWrite={false}
              side={DoubleSide}
              blending={AdditiveBlending}
              toneMapped={false}
            />
          </mesh>

          {/* Dark cosmic dust lanes cutting sharply through the glowing arms. */}
          <mesh position={[0, 0.16, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-1}>
            <planeGeometry args={[50, 50]} />
            <shaderMaterial
              uniforms={dustUniforms}
              defines={{ OCTAVES: lowPower ? 2 : 3 }}
              vertexShader={UV_VERTEX}
              fragmentShader={DUST_FRAGMENT}
              transparent
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>

          <GlowingOrbs geometry={mainGeometry} opacity={0.9} drift={0.018} />
          <GlowingOrbs geometry={dustGeometry} opacity={0.55} drift={0.02} />
          <GlowingOrbs geometry={haloGeometry} opacity={0.78} drift={0.016} />
          <GlowingOrbs geometry={sparkGeometry} opacity={0.48} drift={0.08} />

          {/* Restrained volumetric golden-white galactic core glow (no blown-out blob). */}
          <sprite scale={[2.4, 2.4, 1]}>
            <spriteMaterial map={glow} color="#fff5e0" transparent opacity={0.42} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
          </sprite>
          <sprite scale={[6.8, 6.8, 1]}>
            <spriteMaterial map={glow} color="#ffc982" transparent opacity={0.22} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
          </sprite>
          <sprite scale={[16, 16, 1]}>
            <spriteMaterial map={glow} color="#2c4ea0" transparent opacity={0.12} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
          </sprite>
        </group>
      </group>
    </group>
  )
}
