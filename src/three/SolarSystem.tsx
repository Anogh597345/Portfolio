import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  MathUtils,
  Object3D,
  Vector2,
  Vector3,
} from 'three'
import type { Group, InstancedMesh, Mesh, MeshStandardMaterial, ShaderMaterial, Sprite } from 'three'
import type { CSSProperties, RefObject } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import type { ThreeEvent } from '@react-three/fiber'

import { PROJECTS, type PlanetVisual, type Project } from '../data/projects'
import { Nebula } from './Backdrop'
import { FBM3_GLSL, SIMPLEX_3D, WORLD_VERTEX } from './glsl'
import { journeyState } from './journeyState'
import { GlowingOrbs, mulberry32, withOrbAttributes } from './Orbs'
import { SOLAR_CENTER } from './poses'
import { useLowPower } from './quality'
import { getGlowTexture, getPlanetMaps, getRockNormalMap } from './textures'

const SUN_VERTEX = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormal;
  void main() {
    vLocal = position;
    vNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const SUN_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  varying vec3 vLocal;
  varying vec3 vNormal;

  ${SIMPLEX_3D}
  ${FBM3_GLSL}

  void main() {
    vec3 p = normalize(vLocal);
    float t = uTime * 0.055;
    float n1 = fbm3(p * 3.1 + vec3(0.0, t, 0.0));
    float n2 = snoise(p * 7.8 + vec3(t * 1.4, n1 * 0.9, -t));
    float granules = snoise(p * 22.0 + vec3(0.0, t * 2.2, 0.0)) * 0.5 + 0.5;
    float flare = pow(clamp(1.0 - abs(n1 * 0.8 + n2 * 0.45), 0.0, 1.0), 3.6);
    float spots = smoothstep(-0.55, -0.15, n1);

    vec3 darkSpot = vec3(0.32, 0.04, 0.01);
    vec3 deep = vec3(0.68, 0.14, 0.02);
    vec3 mid = vec3(1.0, 0.44, 0.09);
    vec3 hot = vec3(1.0, 0.9, 0.62);

    vec3 col = mix(deep, mid, smoothstep(0.24, 0.72, n1 * 0.5 + 0.5));
    col = mix(col, hot, smoothstep(0.34, 0.9, n2 * 0.5 + 0.5 + (granules - 0.5) * 0.25) * 0.88);
    col = mix(darkSpot, col, 0.35 + 0.65 * spots);
    col *= 0.78 + granules * 0.28 + flare * 0.48;

    float ndv = clamp(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0, 1.0);
    col *= 0.44 + 0.76 * pow(ndv, 0.48);
    col += vec3(1.0, 0.3, 0.06) * pow(1.0 - ndv, 2.8) * 0.55;
    gl_FragColor = vec4(col * 1.16, 1.0);
  }
`

const CORONA_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  ${SIMPLEX_3D}

  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float facing = clamp(-dot(n, viewDir), 0.0, 1.0);
    float halo = pow(facing, 2.9);
    float rays = 0.62 + 0.38 * snoise(n * 5.2 + vec3(0.0, uTime * 0.14, uTime * 0.06));
    vec3 col = mix(vec3(1.0, 0.34, 0.06), vec3(1.0, 0.84, 0.54), pow(facing, 1.6));
    gl_FragColor = vec4(col * halo * rays * 0.95, 1.0);
  }
`

const PLANET_ATMO_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform vec3 uSunDir;
  uniform float uIntensity;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;
  void main() {
    vec3 n = normalize(vWorldNormal);
    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float rim = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.4);
    float lit = smoothstep(-0.35, 0.45, dot(n, normalize(uSunDir)));
    gl_FragColor = vec4(uColor * rim * (0.04 + 1.05 * lit) * uIntensity, 1.0);
  }
`

const RING_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform vec3 uSunPos;
  uniform vec3 uPlanetPos;
  uniform float uPlanetRadius;
  uniform float uInner;
  uniform float uOuter;
  uniform float uOpacity;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  ${SIMPLEX_3D}

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r < uInner || r > uOuter) discard;
    float span = max(0.01, uOuter - uInner);
    float nr = (r - uInner) / span;
    float band = smoothstep(0.0, 0.14, nr) * smoothstep(1.0, 0.82, nr);
    float ringlets = 0.5 + 0.5 * snoise(vec3(nr * 26.0, 0.0, uTime * 0.015));
    float cassini = 1.0 - 0.78 * exp(-pow((nr - 0.58) / 0.045, 2.0));
    float gaps = smoothstep(-0.42, 0.24, snoise(vec3(nr * 9.5, 3.0, 0.0)));
    float density = band * cassini * clamp(ringlets * gaps * 1.45, 0.0, 1.0);
    if (density < 0.012) discard;

    vec3 sunDir = normalize(uSunPos - vWorldPos);
    vec3 toPoint = vWorldPos - uPlanetPos;
    float along = dot(toPoint, sunDir);
    float shadowDist = length(toPoint - sunDir * along);
    float shadow = mix(smoothstep(uPlanetRadius * 0.85, uPlanetRadius * 1.12, shadowDist), 1.0, step(0.0, along));

    vec3 viewRay = normalize(vWorldPos - cameraPosition);
    float backlit = pow(clamp(dot(viewRay, sunDir), 0.0, 1.0), 2.0);
    float graze = 0.44 + 0.56 * abs(dot(normalize(vWorldNormal), sunDir));
    vec3 col = mix(uColorA, uColorB, smoothstep(0.15, 0.9, nr));
    col *= 0.65 + 1.4 * backlit;
    float alpha = clamp(density * (0.2 + 0.8 * shadow) * (0.5 + 0.5 * backlit) * uOpacity, 0.0, 0.92);
    gl_FragColor = vec4(col * graze * (0.16 + 0.84 * shadow) * density * 1.45 * uOpacity, alpha);
  }
`

const PLANET_NORMAL_SCALE = new Vector2(1.75, 1.75)
const MOON_NORMAL_SCALE = new Vector2(0.55, 0.55)

function createKuiperGeometry() {
  const rand = mulberry32(9907)
  const positions: number[] = []
  const colors: number[] = []
  for (let i = 0; i < 420; i++) {
    const r = 20.9 + rand() * 3.1
    const theta = rand() * Math.PI * 2
    positions.push(Math.cos(theta) * r, (rand() - 0.5) * 0.7, Math.sin(theta) * r)
    const v = 0.25 + rand() * 0.4
    colors.push(v * 0.68, v * 0.82, v)
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3))
  return geo
}

/* ---------- procedural craggy asteroid geometry ---------- */

/** Seeded 3D Perlin gradient noise + fbm for multi-octave rock displacement. */
function makeNoise3D(seed: number) {
  const rand = mulberry32(seed)
  const perm = new Uint8Array(512)
  const p = Array.from({ length: 256 }, (_, i) => i)
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    const tmp = p[i]!
    p[i] = p[j]!
    p[j] = tmp
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]!
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)
  const grad = (hash: number, x: number, y: number, z: number) => {
    const h = hash & 15
    const u = h < 8 ? x : y
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z
    return ((h & 1) === 0 ? u : -u) + ((h & 2) === 0 ? v : -v)
  }
  const noise = (x: number, y: number, z: number) => {
    const X = Math.floor(x) & 255
    const Y = Math.floor(y) & 255
    const Z = Math.floor(z) & 255
    x -= Math.floor(x)
    y -= Math.floor(y)
    z -= Math.floor(z)
    const u = fade(x)
    const v = fade(y)
    const w = fade(z)
    const A = perm[X]! + Y
    const AA = perm[A]! + Z
    const AB = perm[A + 1]! + Z
    const B = perm[X + 1]! + Y
    const BA = perm[B]! + Z
    const BB = perm[B + 1]! + Z
    return MathUtils.lerp(
      MathUtils.lerp(
        MathUtils.lerp(grad(perm[AA]!, x, y, z), grad(perm[BA]!, x - 1, y, z), u),
        MathUtils.lerp(grad(perm[AB]!, x, y - 1, z), grad(perm[BB]!, x - 1, y - 1, z), u),
        v,
      ),
      MathUtils.lerp(
        MathUtils.lerp(grad(perm[AA + 1]!, x, y, z - 1), grad(perm[BA + 1]!, x - 1, y, z - 1), u),
        MathUtils.lerp(grad(perm[AB + 1]!, x, y - 1, z - 1), grad(perm[BB + 1]!, x - 1, y - 1, z - 1), u),
        v,
      ),
      w,
    )
  }
  const fbm = (x: number, y: number, z: number, octaves = 4) => {
    let amp = 0.5
    let sum = 0
    let norm = 0
    for (let o = 0; o < octaves; o++) {
      sum += amp * noise(x, y, z)
      norm += amp
      x = x * 2.03 + 11.7
      y = y * 2.03 - 5.1
      z = z * 2.03 + 3.9
      amp *= 0.5
    }
    return sum / norm
  }
  return { noise, fbm }
}

/** One craggy asteroid base mesh: multi-octave noise displacement + sheared flat impact facets. */
function createAsteroidGeometry(seed: number, detail: number) {
  const geo = new IcosahedronGeometry(1, detail)
  const pos = geo.getAttribute('position') as BufferAttribute
  const noise = makeNoise3D(seed)
  const rand = mulberry32(seed * 7919 + 13)
  const stretchX = 0.8 + rand() * 0.4
  const stretchY = 0.64 + rand() * 0.34
  const stretchZ = 0.8 + rand() * 0.4
  const planes = Array.from({ length: 5 }, () => {
    const nx = rand() * 2 - 1
    const ny = rand() * 2 - 1
    const nz = rand() * 2 - 1
    const l = Math.hypot(nx, ny, nz) || 1
    return { x: nx / l, y: ny / l, z: nz / l, d: 0.58 + rand() * 0.28 }
  })
  const v = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i)
    const big = noise.fbm(v.x * 1.35 + 4.2, v.y * 1.35 - 1.7, v.z * 1.35 + 2.9, 4)
    const crag = Math.abs(noise.fbm(v.x * 3.1 - 2.2, v.y * 3.1 + 5.4, v.z * 3.1 + 1.3, 3))
    const pit = Math.pow(noise.noise(v.x * 6.6 + 9.1, v.y * 6.6 - 3.3, v.z * 6.6 + 6.6), 2)
    const r = 0.84 + big * 0.46 + crag * 0.18 - pit * 0.12
    v.multiplyScalar(r)
    v.set(v.x * stretchX, v.y * stretchY, v.z * stretchZ)
    for (const pl of planes) {
      const dist = v.x * pl.x + v.y * pl.y + v.z * pl.z
      if (dist > pl.d) {
        const push = (dist - pl.d) * 0.92
        v.x -= pl.x * push
        v.y -= pl.y * push
        v.z -= pl.z * push
      }
    }
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}

const ROCK_NORMAL = new Vector2(1.5, 1.5)
const FG_ROCK_NORMAL = new Vector2(1.25, 1.25)

/** Dark carbonaceous & silicate PBR rock material shared by the belt and foreground rocks. */
function RockMaterial({ normalMap }: { normalMap: ReturnType<typeof getRockNormalMap> }) {
  return (
    <meshStandardMaterial
      color="#a9a196"
      roughness={0.9}
      metalness={0.05}
      normalMap={normalMap}
      normalScale={ROCK_NORMAL}
      flatShading
    />
  )
}

type BeltRock = {
  shape: number
  radius: number
  angle: number
  y: number
  sx: number
  sy: number
  sz: number
  rx: number
  ry: number
  rz: number
  tx: number
  ty: number
  tz: number
  speed: number
  tint: Color
}

/** Instanced 3D tumbling rocky asteroid belt between Mars (8.35) and Jupiter (12.1). */
function AsteroidBelt({ count }: { count: number }) {
  const lowPower = useLowPower()
  const rockNormal = useMemo(getRockNormalMap, [])
  const shapes = useMemo(
    () => [0, 1, 2, 3].map((i) => createAsteroidGeometry(1201 + i * 977, lowPower ? 1 : 2)),
    [lowPower],
  )
  useEffect(() => () => shapes.forEach((geo) => geo.dispose()), [shapes])

  const meshRefs = useRef<(InstancedMesh | null)[]>([])
  const dummy = useMemo(() => new Object3D(), [])

  const rocks = useMemo<BeltRock[]>(() => {
    const rand = mulberry32(2049)
    return Array.from({ length: count }, (_, i) => {
      const size = 0.034 + Math.pow(rand(), 2.2) * 0.13
      return {
        shape: i % 4,
        radius: 9.3 + rand() * 1.8 + (rand() < 0.14 ? 0.24 : 0),
        angle: rand() * Math.PI * 2,
        y: (rand() + rand() - 1) * 0.48,
        sx: size * (0.76 + rand() * 0.52),
        sy: size * (0.6 + rand() * 0.48),
        sz: size * (0.76 + rand() * 0.52),
        rx: rand() * Math.PI * 2,
        ry: rand() * Math.PI * 2,
        rz: rand() * Math.PI * 2,
        tx: (rand() - 0.5) * 1.3,
        ty: (rand() - 0.5) * 1.3,
        tz: (rand() - 0.5) * 1.3,
        speed: 0.035 + rand() * 0.052,
        tint: new Color().setHSL(0.07 + rand() * 0.04, 0.05 + rand() * 0.07, 0.17 + rand() * 0.17),
      }
    })
  }, [count])

  const buckets = useMemo(
    () => shapes.map((_, s) => rocks.map((r, i) => (r.shape === s ? i : -1)).filter((i) => i >= 0)),
    [rocks, shapes],
  )

  useEffect(() => {
    buckets.forEach((indices, s) => {
      const mesh = meshRefs.current[s]
      if (!mesh) return
      indices.forEach((rockIndex, slot) => mesh.setColorAt(slot, rocks[rockIndex]!.tint))
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    })
  }, [buckets, rocks])

  useFrame(({ clock }) => {
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    buckets.forEach((indices, s) => {
      const mesh = meshRefs.current[s]
      if (!mesh) return
      for (let slot = 0; slot < indices.length; slot++) {
        const rock = rocks[indices[slot]!]!
        const ang = rock.angle + t * rock.speed
        dummy.position.set(
          Math.cos(ang) * rock.radius,
          rock.y + Math.sin(ang * 2.0 + rock.radius * 3.1) * 0.035,
          Math.sin(ang) * rock.radius,
        )
        dummy.rotation.set(rock.rx + t * rock.tx, rock.ry + t * rock.ty, rock.rz + t * rock.tz)
        dummy.scale.set(rock.sx, rock.sy, rock.sz)
        dummy.updateMatrix()
        mesh.setMatrixAt(slot, dummy.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    })
  })

  return (
    <group>
      {shapes.map((geo, s) => (
        <instancedMesh
          key={s}
          ref={(node) => {
            meshRefs.current[s] = node
          }}
          args={[geo, undefined, Math.max(1, buckets[s]!.length)]}
          frustumCulled={false}
        >
          <RockMaterial normalMap={rockNormal} />
        </instancedMesh>
      ))}
    </group>
  )
}

/** Large softly rim-lit foreground rocks drifting in parallax near the Act 03 camera frustum. */
function ForegroundRocks() {
  const lowPower = useLowPower()
  const { size } = useThree()
  const narrow = size.width < 768
  const rockNormal = useMemo(getRockNormalMap, [])
  const geometries = useMemo(
    () => [0, 1, 2, 3].map((i) => createAsteroidGeometry(4409 + i * 613, lowPower ? 1 : 2)),
    [lowPower],
  )
  useEffect(() => () => geometries.forEach((geo) => geo.dispose()), [geometries])
  const refs = useRef<(Mesh | null)[]>([])

  // Placed in the Act 03 camera frustum (desktop cam ≈ (-10, 19.5, 53), mobile ≈ (0, 24, 66)), right of the copy.
  const rocks: { pos: [number, number, number]; scale: [number, number, number]; speed: number; phase: number }[] = narrow
    ? [
        { pos: [1.39, 15.9, 56.9], scale: [0.56, 0.42, 0.6], speed: 0.11, phase: 0.2 },
        { pos: [2.68, 16.6, 48.6], scale: [0.86, 0.66, 0.94], speed: -0.16, phase: 1.7 },
        { pos: [-2.66, 8.4, 45.0], scale: [1.16, 0.9, 1.28], speed: 0.08, phase: 3.1 },
        { pos: [1.9, 9.1, 35.4], scale: [1.5, 1.16, 1.62], speed: -0.09, phase: 4.4 },
      ]
    : [
        { pos: [-5.5, 13.2, 43.8], scale: [0.56, 0.42, 0.6], speed: 0.11, phase: 0.2 },
        { pos: [-0.9, 16.3, 36.3], scale: [0.86, 0.66, 0.94], speed: -0.16, phase: 1.7 },
        { pos: [-2.8, 3.9, 33.6], scale: [1.16, 0.9, 1.28], speed: 0.08, phase: 3.1 },
        { pos: [8.4, 9.8, 25.2], scale: [1.5, 1.16, 1.62], speed: -0.09, phase: 4.4 },
      ]

  useFrame(({ clock }) => {
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    rocks.forEach((rock, i) => {
      const mesh = refs.current[i]
      if (!mesh) return
      mesh.position.set(
        rock.pos[0]! + Math.sin(t * 0.13 + rock.phase) * 0.22,
        rock.pos[1]! + Math.cos(t * 0.1 + rock.phase) * 0.14,
        rock.pos[2]! + Math.sin(t * 0.07 + rock.phase) * 0.3,
      )
      mesh.rotation.set(rock.speed * 2.1 + t * rock.speed, rock.phase + t * rock.speed * 0.7, rock.phase * 0.6 + t * rock.speed * 0.5)
    })
  })

  return (
    <group>
      {rocks.map((rock, i) => (
        <mesh
          key={i}
          ref={(node) => {
            refs.current[i] = node
          }}
          position={rock.pos}
          scale={rock.scale}
          geometry={geometries[i]}
        >
          <meshStandardMaterial
            color="#7d7364"
            roughness={0.93}
            metalness={0.04}
            normalMap={rockNormal}
            normalScale={FG_ROCK_NORMAL}
            flatShading
          />
        </mesh>
      ))}
    </group>
  )
}

function setHover(on: boolean) {
  document.documentElement.classList.toggle('is-hovering-3d', on)
}

function PlanetRing({
  size,
  ring,
  orbitRef,
}: {
  size: number
  ring: NonNullable<PlanetVisual['ring']>
  orbitRef: RefObject<Group | null>
}) {
  const material = useRef<ShaderMaterial>(null)
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunPos: { value: SOLAR_CENTER.clone() },
      uPlanetPos: { value: new Vector3() },
      uPlanetRadius: { value: size },
      uInner: { value: ring.inner },
      uOuter: { value: ring.outer },
      uOpacity: { value: ring.opacity },
      uColorA: { value: new Color(ring.colorA) },
      uColorB: { value: new Color(ring.colorB) },
    }),
    [size, ring],
  )
  useFrame(({ clock }) => {
    if (material.current) material.current.uniforms.uTime!.value = journeyState.reducedMotion ? 0 : clock.elapsedTime
    if (orbitRef.current) orbitRef.current.getWorldPosition(uniforms.uPlanetPos.value)
  })
  return (
    <group rotation={ring.tilt}>
      <mesh renderOrder={1}>
        <planeGeometry args={[size * 4.7, size * 4.7]} />
        <shaderMaterial
          ref={material}
          uniforms={uniforms}
          vertexShader={WORLD_VERTEX}
          fragmentShader={RING_FRAGMENT}
          transparent
          depthWrite={false}
          side={DoubleSide}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

function Planet({ project, showLabel, onOpen }: { project: Project; showLabel: boolean; onOpen: (p: Project) => void }) {
  const lowPower = useLowPower()
  const orbit = useRef<Group>(null)
  const body = useRef<Group>(null)
  const mesh = useRef<Mesh>(null)
  const bodyMat = useRef<MeshStandardMaterial>(null)
  const halo = useRef<Sprite>(null)
  const moonRefs = useRef<(Group | null)[]>([])
  const hoverMix = useRef(0)
  const [hovered, setHovered] = useState(false)
  const glow = useMemo(getGlowTexture, [])
  const maps = useMemo(() => getPlanetMaps(project.planet, project.id), [project])
  const { size, orbit: radius, speed, phase, accent, color, ring, moons = [], kind } = project.planet
  const worldPos = useMemo(() => new Vector3(), [])
  const segments = lowPower ? 56 : 112
  const baseEmissive = kind === 'mercury' ? 0.012 : 0.022
  const baseHaloOpacity = kind === 'mercury' ? 0.09 : 0.14
  const atmoIntensity = kind === 'mercury' || kind === 'mars' ? 0.55 : 1.08
  const hitRadius = Math.max(size * 1.45, 0.72)

  const atmoUniforms = useMemo(
    () => ({
      uColor: { value: new Color(accent) },
      uSunDir: { value: new Vector3(0, 0, 1) },
      uIntensity: { value: atmoIntensity },
    }),
    [accent, atmoIntensity],
  )

  useEffect(() => () => setHover(false), [])

  useFrame(({ clock }, delta) => {
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    const angle = phase + t * speed
    if (orbit.current) {
      orbit.current.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius)
      atmoUniforms.uSunDir.value.copy(orbit.current.position).multiplyScalar(-1).normalize()
      orbit.current.getWorldPosition(worldPos)
      journeyState.planetPositions[project.id] = {
        x: worldPos.x,
        y: worldPos.y,
        z: worldPos.z,
        radius: size,
        hasRing: Boolean(ring),
      }
    }
    if (mesh.current) mesh.current.rotation.y = t * (kind === 'venus' ? -0.18 : 0.24 + speed * 0.28) + phase

    moons.forEach((moon, index) => {
      const node = moonRefs.current[index]
      if (node) node.rotation.y = t * moon.speed + index * 1.7
    })

    const isFocused = journeyState.focusedPlanetId === project.id
    hoverMix.current = MathUtils.damp(hoverMix.current, hovered && showLabel && !isFocused ? 1 : 0, 10, Math.min(delta, 0.05))
    const mix = hoverMix.current
    if (body.current) body.current.scale.setScalar(1 + mix * 0.09)
    if (bodyMat.current) bodyMat.current.emissiveIntensity = baseEmissive + mix * 0.44
    if (halo.current) {
      halo.current.material.opacity = isFocused ? baseHaloOpacity * 0.7 : baseHaloOpacity + mix * 0.56
      const s = size * 3.1 * (1 + mix * 0.42)
      halo.current.scale.set(s, s, 1)
    }
  })

  const activate = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    if (!showLabel) return
    setHover(false)
    setHovered(false)
    onOpen(project)
  }

  return (
    <group ref={orbit}>
      <group
        ref={body}
        onClick={activate}
        onPointerOver={(event) => {
          event.stopPropagation()
          if (!showLabel) return
          setHover(true)
          setHovered(true)
        }}
        onPointerOut={() => {
          setHover(false)
          setHovered(false)
        }}
      >
        <mesh>
          <sphereGeometry args={[hitRadius, 18, 18]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <mesh ref={mesh}>
          <sphereGeometry args={[size, segments, segments]} />
          <meshStandardMaterial
            ref={bodyMat}
            map={maps.map}
            normalMap={maps.normalMap}
            normalScale={PLANET_NORMAL_SCALE}
            roughnessMap={maps.roughnessMap}
            roughness={1}
            metalness={0.05}
            emissive={color}
            emissiveIntensity={baseEmissive}
          />
        </mesh>
        <mesh scale={1.018}>
          <sphereGeometry args={[size, 40, 40]} />
          <shaderMaterial
            uniforms={atmoUniforms}
            vertexShader={WORLD_VERTEX}
            fragmentShader={PLANET_ATMO_FRAGMENT}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
        <sprite ref={halo} scale={[size * 3.1, size * 3.1, 1]}>
          <spriteMaterial map={glow} color={accent} transparent opacity={baseHaloOpacity} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>
        {ring && <PlanetRing size={size} ring={ring} orbitRef={orbit} />}
      </group>

      {moons.map((moon, index) => (
        <group key={index} ref={(node) => { moonRefs.current[index] = node }} rotation={[moon.tilt, 0, 0]}>
          <mesh position={[size * moon.radius, 0, 0]}>
            <sphereGeometry args={[moon.size, 24, 24]} />
            <meshStandardMaterial
              color={moon.color ?? '#a3a8b4'}
              roughness={0.94}
              metalness={0.04}
              normalMap={maps.normalMap}
              normalScale={MOON_NORMAL_SCALE}
            />
          </mesh>
        </group>
      ))}

      {showLabel && hovered && (
        <Html position={[0, size + (ring ? 1.05 : 0.72), 0]} center zIndexRange={[45, 0]}>
          <button
            type="button"
            className="planet-label"
            style={{ '--accent': project.accent } as CSSProperties}
            onPointerEnter={() => setHovered(true)}
            onPointerLeave={() => setHovered(false)}
            onClick={(event) => {
              event.stopPropagation()
              onOpen(project)
            }}
          >
            <i />
            <span>
              {project.index} · {project.title}
            </span>
            <small>{project.planetName} ↗</small>
          </button>
        </Html>
      )}
    </group>
  )
}

/** Station 2: full 8-planet realistic Solar System with asteroid belt & Kuiper dust. */
export function SolarSystem({ active, onOpenProject }: { active: boolean; onOpenProject: (project: Project) => void }) {
  const lowPower = useLowPower()
  const sun = useRef<ShaderMaterial>(null)
  const tilt = useRef<Group>(null)
  const glow = useMemo(getGlowTexture, [])
  const kuiper = useMemo(() => withOrbAttributes(createKuiperGeometry(), { seed: 313, size: [0.035, 0.095], brightness: [0.7, 1] }), [])
  const sunUniforms = useMemo(() => ({ uTime: { value: 0 } }), [])

  useFrame(({ clock }) => {
    const t = journeyState.reducedMotion ? 0 : clock.elapsedTime
    if (sun.current) sun.current.uniforms.uTime!.value = t
    if (tilt.current && !journeyState.reducedMotion) tilt.current.rotation.y = Math.sin(t * 0.04) * 0.035
  })

  return (
    <group position={SOLAR_CENTER}>
      <Nebula position={[-18, 9, -56]} width={120} height={72} colorA="#11244b" colorB="#3f69a8" colorC="#c99562" opacity={0.4} twist={0.028} />
      <Nebula position={[20, -10, -40]} width={78} height={46} colorA="#0f2145" colorB="#39619f" colorC="#c08c5a" opacity={0.26} rotation={0.08} twist={-0.022} />

      <pointLight color="#fff0d8" intensity={460} distance={85} decay={1.85} />
      <group ref={tilt} rotation={[0.2, 0, -0.06]}>
        <mesh>
          <sphereGeometry args={[1.65, lowPower ? 56 : 112, lowPower ? 56 : 112]} />
          <shaderMaterial
            ref={sun}
            uniforms={sunUniforms}
            defines={{ OCTAVES: lowPower ? 2 : 3 }}
            vertexShader={SUN_VERTEX}
            fragmentShader={SUN_FRAGMENT}
            toneMapped={false}
          />
        </mesh>
        <mesh>
          <sphereGeometry args={[2.6, 44, 44]} />
          <shaderMaterial
            uniforms={sunUniforms}
            vertexShader={WORLD_VERTEX}
            fragmentShader={CORONA_FRAGMENT}
            side={BackSide}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            toneMapped={false}
          />
        </mesh>
        <sprite scale={[11.5, 11.5, 1]}>
          <spriteMaterial map={glow} color="#ff8a44" transparent opacity={0.28} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>
        <sprite scale={[6.2, 6.2, 1]}>
          <spriteMaterial map={glow} color="#ffb066" transparent opacity={0.38} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>
        <sprite scale={[4.0, 4.0, 1]}>
          <spriteMaterial map={glow} color="#fff2d8" transparent opacity={0.44} depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
        </sprite>

        {PROJECTS.map((project) => (
          <mesh key={`orbit-${project.id}`} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[project.planet.orbit - 0.014, project.planet.orbit + 0.014, 180]} />
            <meshBasicMaterial color="#8ea4ff" transparent opacity={0.13} side={DoubleSide} depthWrite={false} toneMapped={false} />
          </mesh>
        ))}

        <AsteroidBelt count={lowPower ? 200 : 460} />
        <GlowingOrbs geometry={kuiper} opacity={0.58} drift={0.02} />

        {PROJECTS.map((project) => (
          <Planet key={project.id} project={project} showLabel={active} onOpen={onOpenProject} />
        ))}
      </group>
      {/* Sun-side rim light for foreground rocks (direction is consistent with the sun at origin). */}
      <directionalLight position={[4, -10, -34]} intensity={3.6} color="#ffd3a2" />
      <ForegroundRocks />
    </group>
  )
}
