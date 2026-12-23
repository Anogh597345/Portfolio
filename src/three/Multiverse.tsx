import { AdditiveBlending, BackSide, Color, DoubleSide } from 'three'
import type { Group, ShaderMaterial } from 'three'
import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

import { FBM3_GLSL, SIMPLEX_3D, UV_VERTEX } from './glsl'
import { journeyState } from './journeyState'
import { GlowingOrbs, createOrbGeometry } from './Orbs'
import { useLowPower } from './quality'
import { getGlowTexture } from './textures'

const NOISE = `${SIMPLEX_3D}\n${FBM3_GLSL}`

const VORTEX_VERTEX = /* glsl */ `
  varying vec3 vLocal;
  void main() {
    vLocal = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// Accretion rift wall. Every noise sample uses continuous 3D coordinates built
// from cos(angle) * r, sin(angle) * r and depth, so the wrap point has no seam.
// One fbm3 + one snoise harmonic keeps the fibrous strands crisp at 60 FPS.
const VORTEX_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSpeed;
  uniform float uHeight;
  uniform float uRadius;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  varying vec3 vLocal;

  ${NOISE}

  void main() {
    float radius = length(vLocal.xz);
    float angle = atan(vLocal.z, vLocal.x);
    float depth = clamp(vLocal.y / uHeight + 0.5, 0.0, 1.0);
    float spin = uTime * uSpeed;

    float twist = depth * 3.4 + spin * 2.2;
    float cx = cos(angle + twist) * radius;
    float cz = sin(angle + twist) * radius;
    float flow = depth * 2.6 - spin * 1.1;
    vec3 q = vec3(cx, cz, flow) * 1.32;

    float n = fbm3(q);
    float fine = snoise(q * 2.4 + vec3(0.0, 0.0, flow * 1.4)) * 0.65 + snoise(q * 4.8 + vec3(1.9, -1.3, flow * 2.0)) * 0.35;
    float ridged = 1.0 - abs(n * 0.74 + fine * 0.42);
    float filaments = pow(clamp(ridged, 0.0, 1.0), 5.2);
    float strands = pow(clamp(1.0 - abs(fine), 0.0, 1.0), 7.5);
    float plasma = filaments * 0.96 + strands * 0.36 + smoothstep(0.15, 0.9, n * 0.5 + 0.5) * 0.09;

    // Accretion heat lives at the throat and cools toward the mouth.
    float heat = smoothstep(0.82, 0.06, depth);
    float walls = smoothstep(0.0, 0.2, depth) * smoothstep(1.0, 0.84, depth);
    float edge = smoothstep(0.0, 0.16, radius / uRadius);
    float alpha = walls * edge * plasma * uOpacity;
    if (alpha < 0.002) discard;

    vec3 col = mix(uColorA, uColorB, smoothstep(-0.5, 0.55, fine));
    col = mix(col, uColorC, clamp(heat * 0.85 + filaments * 0.42, 0.0, 1.0));
    col *= 0.32 + plasma * 0.95;
    gl_FragColor = vec4(col, alpha);
  }
`

// Smooth relativistic photon ring and faint secondary Einstein halo (no hard edges).
const PHOTON_RING_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uSpeed;
  uniform vec3 uInnerColor;
  uniform vec3 uOuterColor;
  varying vec2 vUv;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r < 0.36 || r > 1.0) discard;
    float ang = atan(p.y, p.x);

    // Event horizon sits at r ≈ 0.40 of the disc radius; peak tightly just outside it.
    float innerEdge = smoothstep(0.37, 0.415, r);
    float photon = exp(-pow((r - 0.435) / 0.048, 2.0)) * innerEdge;
    float shimmer = 0.78 + 0.22 * sin(ang * 2.0 + uTime * uSpeed * 3.0);
    float doppler = 0.72 + 0.28 * cos(ang + 0.65 - uTime * uSpeed * 0.6);

    float einstein = exp(-pow((r - 0.73) / 0.085, 2.0)) * 0.22;
    float fade = smoothstep(1.0, 0.82, r);
    vec3 col = uInnerColor * photon * shimmer * doppler * 1.15 + uOuterColor * einstein * fade;
    float alpha = clamp((photon * 0.88 + einstein * 0.7) * fade, 0.0, 1.0);
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col, alpha);
  }
`

const NEBULA_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// 3D nebula in view-direction space. Differential swirl + slow inward pull +
// pointer parallax keep the entire hero field breathing with the black holes.
const NEBULA_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uParallaxX;
  uniform float uParallaxY;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform vec3 uColorC;
  varying vec3 vDir;

  ${NOISE}

  void main() {
    vec3 d = vDir;
    float radial = length(d.xy);
    // Gravitational swirl accelerates gently toward the centre, matching the portals.
    float swirl = uTime * 0.032 + (1.0 - smoothstep(0.0, 1.1, radial)) * (0.28 + sin(uTime * 0.14) * 0.08);
    float cs = cos(swirl);
    float sn = sin(swirl);
    d.xy = mat2(cs, -sn, sn, cs) * d.xy;

    float yaw = uTime * 0.024;
    float cy = cos(yaw);
    float sy = sin(yaw);
    d.xz = mat2(cy, -sy, sy, cy) * d.xz;

    // Gentle radial breathing pull + deeper mouse parallax.
    d.xy *= 1.0 - 0.045 * sin(uTime * 0.16);
    d.x += uParallaxX * 0.075;
    d.y -= uParallaxY * 0.05;

    vec3 flow = vec3(uTime * 0.016, uTime * 0.022, -uTime * 0.018);
    float cloud = fbm3(d * 2.1 + flow);
    #if WARP == 1
      vec3 warp = d + cloud * 0.38;
      float detail = snoise(warp * 4.0 - flow * 2.2) * 0.68 + snoise(warp * 7.8 + flow * 1.4) * 0.32;
      float wisp = pow(clamp(1.0 - abs(snoise(d * 5.2 + flow * 1.6)), 0.0, 1.0), 3.6);
    #else
      float detail = cloud;
      float wisp = 0.0;
    #endif
    float density = smoothstep(0.08, 0.72, cloud * 0.65 + detail * 0.42);
    vec3 col = mix(uColorA, uColorB, smoothstep(-0.38, 0.5, detail));
    col = mix(col, uColorC, smoothstep(0.15, 0.85, cloud) * 0.46);
    float band = 0.54 + 0.46 * sin(d.y * 4.2 + cloud * 3.0 - uTime * 0.08);
    float alpha = (density * band * 0.72 + wisp * 0.24) * uOpacity;
    if (alpha < 0.003) discard;
    gl_FragColor = vec4(col * (0.44 + detail * 0.42 + wisp * 0.58), alpha);
  }
`

function VolumetricNebula({ lowPower }: { lowPower: boolean }) {
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: 0.54 },
      uParallaxX: { value: 0 },
      uParallaxY: { value: 0 },
      uColorA: { value: new Color('#09142f') },
      uColorB: { value: new Color('#274d86') },
      uColorC: { value: new Color('#9c6c4c') },
    }),
    [],
  )
  useFrame(({ clock }) => {
    if (!material.current) return
    material.current.uniforms.uTime!.value = journeyState.reducedMotion ? 0 : clock.elapsedTime
    material.current.uniforms.uParallaxX!.value = journeyState.parallaxX
    material.current.uniforms.uParallaxY!.value = journeyState.parallaxY
  })
  return (
    <mesh renderOrder={-8} frustumCulled={false}>
      <sphereGeometry args={[42, lowPower ? 32 : 64, lowPower ? 20 : 40]} />
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        defines={{ OCTAVES: lowPower ? 2 : 3, WARP: lowPower ? 0 : 1 }}
        vertexShader={NEBULA_VERTEX}
        fragmentShader={NEBULA_FRAGMENT}
        side={BackSide}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  )
}

type Portal = {
  position: [number, number, number]
  tilt: number
  roll: number
  radius: number
  colorA: string
  colorB: string
  colorC: string
  opacity: number
  speed: number
}

const PORTALS: Portal[] = [
  {
    position: [-4.9, 1.1, -4.6],
    tilt: 0.12,
    roll: 0.1,
    radius: 3.3,
    colorA: '#16274f',
    colorB: '#7aa5da',
    colorC: '#ffcb90',
    opacity: 0.52,
    speed: 0.35,
  },
  {
    position: [5.0, -0.5, -6.2],
    tilt: -0.1,
    roll: -0.14,
    radius: 3.9,
    colorA: '#10284a',
    colorB: '#86c2e2',
    colorC: '#ffe0b6',
    opacity: 0.44,
    speed: -0.28,
  },
  {
    position: [0.2, 0.1, -11.4],
    tilt: 0.03,
    roll: 0.02,
    radius: 5.4,
    colorA: '#131a44',
    colorB: '#6d82c8',
    colorC: '#d7a67a',
    opacity: 0.28,
    speed: 0.18,
  },
]

/** A GLSL accretion rift: seamless funnel plasma, dark event horizon and soft photon lensing glow. */
function VortexPortal({ portal, lowPower }: { portal: Portal; lowPower: boolean }) {
  const outer = useRef<ShaderMaterial>(null)
  const inner = useRef<ShaderMaterial>(null)
  const ring = useRef<ShaderMaterial>(null)
  const glow = useMemo(getGlowTexture, [])
  const height = portal.radius * 1.08
  const innerHeight = height * 0.86
  const innerRadius = portal.radius * 0.58

  const outerUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: portal.opacity },
      uSpeed: { value: portal.speed },
      uHeight: { value: height },
      uRadius: { value: portal.radius },
      uColorA: { value: new Color(portal.colorA) },
      uColorB: { value: new Color(portal.colorB) },
      uColorC: { value: new Color(portal.colorC) },
    }),
    [portal, height],
  )
  const innerUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uOpacity: { value: portal.opacity * 0.62 },
      uSpeed: { value: -portal.speed * 1.6 },
      uHeight: { value: innerHeight },
      uRadius: { value: innerRadius },
      uColorA: { value: new Color(portal.colorA) },
      uColorB: { value: new Color(portal.colorC) },
      uColorC: { value: new Color(portal.colorB) },
    }),
    [portal, innerHeight, innerRadius],
  )
  const ringUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSpeed: { value: portal.speed },
      uInnerColor: { value: new Color('#ffe8c8') },
      uOuterColor: { value: new Color(portal.colorB) },
    }),
    [portal],
  )

  useFrame(({ clock }) => {
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    if (outer.current) outer.current.uniforms.uTime!.value = t
    if (inner.current) inner.current.uniforms.uTime!.value = t
    if (ring.current) ring.current.uniforms.uTime!.value = t
  })

  const horizonY = -height * 0.46
  const horizonRadius = portal.radius * 0.255
  const segments = lowPower ? 40 : 64
  const rings = lowPower ? 8 : 16

  return (
    <group position={portal.position} rotation={[Math.PI / 2 + portal.tilt, 0, portal.roll]}>
      <mesh>
        <cylinderGeometry args={[portal.radius, portal.radius * 0.24, height, segments, rings, true]} />
        <shaderMaterial
          ref={outer}
          uniforms={outerUniforms}
          defines={{ OCTAVES: lowPower ? 2 : 3 }}
          vertexShader={VORTEX_VERTEX}
          fragmentShader={VORTEX_FRAGMENT}
          transparent
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
      <mesh>
        <cylinderGeometry args={[innerRadius, portal.radius * 0.1, innerHeight, segments, rings, true]} />
        <shaderMaterial
          ref={inner}
          uniforms={innerUniforms}
          defines={{ OCTAVES: 2 }}
          vertexShader={VORTEX_VERTEX}
          fragmentShader={VORTEX_FRAGMENT}
          transparent
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      {/* Dark event horizon at the throat. */}
      <mesh position={[0, horizonY, 0]}>
        <sphereGeometry args={[horizonRadius, 32, 24]} />
        <meshBasicMaterial color="#000000" />
      </mesh>

      {/* Soft GLSL relativistic photon ring + faint Einstein lensing halo. */}
      <mesh position={[0, horizonY + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[horizonRadius * 5.0, horizonRadius * 5.0]} />
        <shaderMaterial
          ref={ring}
          uniforms={ringUniforms}
          vertexShader={UV_VERTEX}
          fragmentShader={PHOTON_RING_FRAGMENT}
          transparent
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>

      {/* Soft light spill at the mouth of the funnel. */}
      <sprite position={[0, height * 0.44, 0]} scale={[portal.radius * 1.1, portal.radius * 1.1, 1]}>
        <spriteMaterial map={glow} color={portal.colorB} transparent opacity={0.14} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </sprite>
    </group>
  )
}

/** Station 0: a deep-space rift with three accretion portals and bokeh light orbs. */
export function Multiverse() {
  const lowPower = useLowPower()
  const { size } = useThree()
  const narrow = size.width < 768
  const glow = useMemo(getGlowTexture, [])
  const orbs = useRef<Group>(null)

  const orbLayers = useMemo(() => {
    const palette = ['#ffd8a0', '#a8dcff', '#f6f9ff', '#ffc98a', '#bfe6ff']
    return [
      {
        geometry: createOrbGeometry({ count: lowPower ? 28 : 46, seed: 9121, spread: [22, 12, 10], center: [0, 0, -1.5], size: [0.05, 0.16], palette, brightness: [0.65, 1] }),
        opacity: 0.9,
        drift: 0.16,
      },
      {
        geometry: createOrbGeometry({ count: lowPower ? 44 : 78, seed: 4471, spread: [32, 17, 18], center: [0, 0, -6.5], size: [0.14, 0.36], palette, brightness: [0.55, 0.95] }),
        opacity: 0.55,
        drift: 0.24,
      },
      {
        geometry: createOrbGeometry({ count: lowPower ? 52 : 96, seed: 7333, spread: [48, 25, 24], center: [0, 0, -14], size: [0.3, 0.8], palette, brightness: [0.42, 0.8] }),
        opacity: 0.32,
        drift: 0.32,
      },
    ]
  }, [lowPower])

  useFrame(({ clock }) => {
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    if (orbs.current) {
      // Slow orbital swirl synchronized with the portals and nebula, plus pointer parallax.
      orbs.current.rotation.z = t * 0.022
      orbs.current.rotation.y = t * 0.024
      orbs.current.position.x = journeyState.parallaxX * -0.85
      orbs.current.position.y = journeyState.parallaxY * 0.55
    }
  })

  return (
    <group>
      <VolumetricNebula lowPower={lowPower} />
      <pointLight color="#b9ceff" intensity={70} distance={34} decay={2} position={[0, 0.5, 4]} />
      <pointLight color="#ffd2a0" intensity={26} distance={20} decay={2} position={[-5, 1.2, -2.5]} />

      {/* The singularity at the centre of the hero. */}
      <mesh position={[0, 0, 0.5]}>
        <sphereGeometry args={[0.1, 32, 32]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <sprite position={[0, 0, 0.2]} scale={[3.4, 3.4, 1]}>
        <spriteMaterial map={glow} color="#b6d0ff" transparent opacity={0.48} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </sprite>
      <sprite position={[0, 0, 0.1]} scale={[8.0, 8.0, 1]}>
        <spriteMaterial map={glow} color="#4a63b4" transparent opacity={0.12} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
      </sprite>

      <group position={narrow ? [0, 6.2, 0] : [0, 0, 0]} scale={narrow ? 0.5 : 1}>
        {PORTALS.map((portal) => (
          <VortexPortal key={portal.colorA + portal.colorB} portal={portal} lowPower={lowPower} />
        ))}
      </group>

      <group ref={orbs}>
        {orbLayers.map((layer, index) => (
          <GlowingOrbs key={index} geometry={layer.geometry} opacity={layer.opacity} drift={layer.drift} />
        ))}
      </group>
    </group>
  )
}
