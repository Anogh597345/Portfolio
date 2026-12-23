import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, MathUtils, Vector2 } from 'three'
import type { Group, LineBasicMaterial, LineSegments, ShaderMaterial } from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

import { FBM3_GLSL, SIMPLEX_3D, UV_VERTEX } from './glsl'
import { journeyState, smoothstep } from './journeyState'
import { GlowingOrbs, mulberry32, withOrbAttributes } from './Orbs'
import { useLowPower } from './quality'

/** A wide three-dimensional star field that swirls with the hero and streaks during hyperspace jumps. */
export function StarField() {
  const ref = useRef<Group>(null)
  const streaksRef = useRef<LineSegments>(null)

  const { nearGeometry, farGeometry, streakGeometry } = useMemo(() => {
    const rand = mulberry32(4217)
    const palette = ['#ffffff', '#d7e7ff', '#a9c4ff', '#ffe8d2', '#d9c4ff', '#b8f2ff']

    const build = (count: number, sizeMin: number, sizeMax: number) => {
      const positions: number[] = []
      const colors: number[] = []
      for (let i = 0; i < count; i++) {
        positions.push((rand() - 0.5) * 190, (rand() - 0.5) * 120, 34 - rand() * 430)
        const c = new Color(palette[Math.floor(rand() * palette.length)]!)
        const brightness = sizeMin + rand() * (sizeMax - sizeMin)
        colors.push(c.r * brightness, c.g * brightness, c.b * brightness)
      }
      const geo = new BufferGeometry()
      geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
      geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
      return geo
    }

    // Axial Z streaks rendered only during hyperspace warp jumps.
    const streakPos: number[] = []
    for (let i = 0; i < 240; i++) {
      const angle = rand() * Math.PI * 2
      const radius = 3.5 + rand() * 24
      const x = Math.cos(angle) * radius
      const y = Math.sin(angle) * radius * 0.65
      const z = -10 - rand() * 280
      const len = 8 + rand() * 22
      streakPos.push(x, y, z, x, y, z - len)
    }
    const streakGeo = new BufferGeometry()
    streakGeo.setAttribute('position', new Float32BufferAttribute(streakPos, 3))

    return {
      nearGeometry: withOrbAttributes(build(4300, 0.55, 0.95), { seed: 911, size: [0.05, 0.14], brightness: [0.82, 1] }),
      farGeometry: withOrbAttributes(build(220, 0.95, 1), { seed: 733, size: [0.18, 0.42], brightness: [0.82, 1] }),
      streakGeometry: streakGeo,
    }
  }, [])

  useFrame(({ clock, camera }, delta) => {
    if (!ref.current) return
    const dt = Math.min(delta, 0.05)
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    const warp = journeyState.reducedMotion ? 0 : journeyState.warp
    const fadeOut = 1 - smoothstep(7.55, 7.88, journeyState.progress)
    ref.current.visible = fadeOut > 0.01
    ref.current.rotation.y = t * 0.02 + Math.sin(t * 0.028) * 0.035
    ref.current.rotation.z = t * 0.015 + Math.sin(t * 0.036) * 0.05
    ref.current.rotation.x = Math.cos(t * 0.018) * 0.024
    ref.current.scale.z = 1 + warp * 0.35
    ref.current.position.x = MathUtils.damp(ref.current.position.x, journeyState.parallaxX * -1.15, 3, dt)
    ref.current.position.y = MathUtils.damp(ref.current.position.y, journeyState.parallaxY * 0.78, 3, dt)

    if (streaksRef.current) {
      streaksRef.current.visible = warp > 0.015 && fadeOut > 0.05
      if (streaksRef.current.visible) {
        streaksRef.current.position.z = camera.position.z + 30
        streaksRef.current.position.x = camera.position.x
        streaksRef.current.position.y = camera.position.y
        streaksRef.current.scale.z = 0.4 + warp * 1.9
        ;(streaksRef.current.material as LineBasicMaterial).opacity = warp * 0.72
      }
    }
  })

  return (
    <>
      <group ref={ref}>
        <GlowingOrbs geometry={nearGeometry} opacity={0.8} drift={0.022} />
        <GlowingOrbs geometry={farGeometry} opacity={0.88} drift={0.014} />
      </group>
      <lineSegments ref={streaksRef} geometry={streakGeometry} visible={false} frustumCulled={false}>
        <lineBasicMaterial color="#bfe6ff" transparent opacity={0} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </lineSegments>
    </>
  )
}

// Seamless 3D fbm advected in a slow swirl (same rhythm as the hero portals).
const NEBULA_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uTwist;
  uniform vec2 uParallax;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  varying vec2 vUv;

  ${SIMPLEX_3D}
  ${FBM3_GLSL}

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p * vec2(0.94, 1.0));
    float fade = smoothstep(1.04, 0.3, r);
    if (fade <= 0.002) discard;

    float ang = uTime * uTwist + r * 0.9;
    float ca = cos(ang);
    float sa = sin(ang);
    vec2 q = mat2(ca, -sa, sa, ca) * p * vec2(1.45, 1.9) + uParallax * 0.16;
    vec3 q3 = vec3(q * 1.75, uTime * 0.035 + r * 0.6);
    float n = fbm3(q3);
    #if WARP == 1
      float detail = fbm3(vec3(q * 3.5 + n * 0.5, 7.0 + uTime * 0.05));
    #else
      float detail = n;
    #endif
    float density = smoothstep(-0.12, 0.62, n * 0.62 + detail * 0.46) * fade;
    vec3 col = mix(uColorA, uColorB, smoothstep(-0.4, 0.45, detail));
    col = mix(col, uColorC, smoothstep(0.05, 0.7, n) * 0.4);
    float alpha = density * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col * (0.55 + detail * 0.45), alpha);
  }
`

type NebulaProps = {
  position: [number, number, number]
  width: number
  height: number
  colorA: string
  colorB: string
  colorC?: string
  opacity?: number
  rotation?: number
  twist?: number
}

/** Large additive volumetric clouds behind each world. */
export function Nebula({
  position,
  width,
  height,
  colorA,
  colorB,
  colorC = '#e0aa70',
  opacity = 0.4,
  rotation = 0,
  twist = 0.035,
}: NebulaProps) {
  const material = useRef<ShaderMaterial>(null)
  const lowPower = useLowPower()
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: opacity },
      uTwist: { value: twist },
      uParallax: { value: new Vector2() },
      uColorA: { value: new Color(colorA) },
      uColorB: { value: new Color(colorB) },
      uColorC: { value: new Color(colorC) },
    }),
    [colorA, colorB, colorC, opacity, twist],
  )

  useFrame(({ clock }) => {
    if (!material.current) return
    material.current.uniforms.uTime!.value = journeyState.reducedMotion ? 0 : clock.elapsedTime
    material.current.uniforms.uParallax!.value.set(journeyState.parallaxX, journeyState.parallaxY)
    material.current.uniforms.uOpacity!.value = opacity * (1 - smoothstep(7.45, 7.82, journeyState.progress))
  })

  return (
    <mesh position={position} rotation={[0, 0, rotation]} scale={[width, height, 1]} renderOrder={-5} frustumCulled={false}>
      <planeGeometry args={[1, 1]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        defines={{ OCTAVES: lowPower ? 2 : 3, WARP: lowPower ? 0 : 1 }}
        vertexShader={UV_VERTEX}
        fragmentShader={NEBULA_FRAGMENT}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  )
}

/** All the distant nebula layers in one place, graded warm gold and ice blue. */
export function Nebulae() {
  const lowPower = useLowPower()
  return (
    <>
      <Nebula position={[0, -0.5, -17]} width={50} height={30} colorA="#172a5c" colorB="#3f6aa8" colorC="#c99660" opacity={0.26} rotation={-0.07} twist={0.05} />
      <Nebula position={[-6, 2, -90]} width={78} height={46} colorA="#162a55" colorB="#4c7cbc" colorC="#d8a36a" opacity={0.36} rotation={0.08} twist={-0.032} />
      <Nebula position={[0, 0, -194]} width={86} height={55} colorA="#0f2548" colorB="#3a64a6" colorC="#c99562" opacity={0.32} rotation={-0.05} twist={0.028} />
      {!lowPower && (
        <>
          <Nebula position={[0, 0, -281]} width={98} height={62} colorA="#0e2447" colorB="#3d65a4" colorC="#c08c5a" opacity={0.34} rotation={0.04} twist={0.024} />
          <Nebula position={[0, 0, -365]} width={88} height={52} colorA="#14264a" colorB="#486fa8" colorC="#b98455" opacity={0.3} rotation={-0.06} twist={-0.026} />
        </>
      )}
    </>
  )
}
