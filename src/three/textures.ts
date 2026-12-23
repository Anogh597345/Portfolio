import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

import type { PlanetVisual } from '../data/projects'

let glowTexture: CanvasTexture | null = null

/** Soft radial sprite used for stars, glows and planet halos. */
export function getGlowTexture() {
  if (glowTexture) return glowTexture
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.16, 'rgba(255,255,255,0.92)')
    g.addColorStop(0.36, 'rgba(255,255,255,0.4)')
    g.addColorStop(0.68, 'rgba(255,255,255,0.1)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  }
  glowTexture = new CanvasTexture(canvas)
  glowTexture.colorSpace = SRGBColorSpace
  return glowTexture
}

let flareTexture: CanvasTexture | null = null

/** Star flare: soft radial halo with an anamorphic cross glint. */
export function getStarFlareTexture() {
  if (flareTexture) return flareTexture
  const size = 256
  const center = size / 2
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.globalCompositeOperation = 'lighter'
    const halo = ctx.createRadialGradient(center, center, 0, center, center, center)
    halo.addColorStop(0, 'rgba(255,255,255,1)')
    halo.addColorStop(0.05, 'rgba(255,255,255,0.95)')
    halo.addColorStop(0.15, 'rgba(255,255,255,0.4)')
    halo.addColorStop(0.38, 'rgba(255,255,255,0.1)')
    halo.addColorStop(0.72, 'rgba(255,255,255,0.02)')
    halo.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = halo
    ctx.fillRect(0, 0, size, size)

    const streak = (scaleX: number, scaleY: number, radius: number, alpha: number) => {
      ctx.save()
      ctx.translate(center, center)
      ctx.scale(scaleX, scaleY)
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
      g.addColorStop(0, `rgba(255,255,255,${alpha})`)
      g.addColorStop(0.35, `rgba(255,255,255,${alpha * 0.42})`)
      g.addColorStop(0.75, `rgba(255,255,255,${alpha * 0.08})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(0, 0, radius, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    streak(1, 0.032, center * 0.98, 0.8)
    streak(0.035, 1, center * 0.46, 0.42)
  }
  flareTexture = new CanvasTexture(canvas)
  flareTexture.colorSpace = SRGBColorSpace
  return flareTexture
}

function hashString(value: string) {
  let h = 2166136261
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp255(v: number) {
  return Math.max(0, Math.min(255, Math.round(v)))
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function smoothstep(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function periodicFbm(seed: number, cells: number, octaves: number) {
  const rand = mulberry32(seed)
  const layers: { grid: Float32Array; n: number }[] = []
  for (let o = 0; o < octaves; o++) {
    const n = cells * (1 << o)
    const grid = new Float32Array(n * n)
    for (let i = 0; i < grid.length; i++) grid[i] = rand()
    layers.push({ grid, n })
  }
  return (u: number, v: number) => {
    const vv = Math.min(Math.max(v, 0), 0.9999)
    let amp = 0.5
    let sum = 0
    let norm = 0
    for (const { grid, n } of layers) {
      const x = (((u % 1) + 1) % 1) * n
      const y = vv * n
      const xf = Math.floor(x)
      const yf = Math.floor(y)
      const x0 = xf % n
      const x1 = (x0 + 1) % n
      const y0 = yf % n
      const y1 = (y0 + 1) % n
      const fx = x - xf
      const fy = y - yf
      const sx = fx * fx * (3 - 2 * fx)
      const sy = fy * fy * (3 - 2 * fy)
      const a = grid[y0 * n + x0]!
      const b = grid[y0 * n + x1]!
      const c = grid[y1 * n + x0]!
      const d = grid[y1 * n + x1]!
      sum += (a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy) * amp
      norm += amp
      amp *= 0.5
    }
    return sum / norm
  }
}

/** Builds a tangent-space normal map from a scalar height field (w × h, 0..1). */
function heightToNormal(heights: Float32Array, w: number, h: number, strength: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const at = (x: number, y: number) => heights[((y + h) % h) * w + ((x + w) % w)]!
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength
      const len = Math.hypot(dx, dy, 1) || 1
      img.data[p] = clamp255(((dx / len) * 0.5 + 0.5) * 255)
      img.data[p + 1] = clamp255(((dy / len) * 0.5 + 0.5) * 255)
      img.data[p + 2] = clamp255(((1 / len) * 0.5 + 0.5) * 255)
      img.data[p + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new CanvasTexture(canvas)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.needsUpdate = true
  return tex
}

function greyTexture(values: Float32Array, w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const img = ctx.createImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    const v = clamp255(values[i]! * 255)
    img.data[i * 4] = v
    img.data[i * 4 + 1] = v
    img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const tex = new CanvasTexture(canvas)
  tex.wrapS = RepeatWrapping
  tex.wrapT = RepeatWrapping
  tex.needsUpdate = true
  return tex
}

export type FoilMaps = {
  normalMap: CanvasTexture
  roughnessMap: CanvasTexture
}

let foilMaps: FoilMaps | null = null

/**
 * Crinkled gold Kapton MLI thermal foil: ridged crease network for the normal map and
 * a mottled specular roughness map so directional sunlight glints off the folds.
 */
export function getFoilMaps(): FoilMaps {
  if (foilMaps) return foilMaps
  const w = 256
  const h = 256
  const broad = periodicFbm(0x1f3a55, 4, 4)
  const wrinkles = periodicFbm(0x77c2a1, 9, 4)
  const micro = periodicFbm(0x5b41d3, 22, 2)
  const heights = new Float32Array(w * h)
  const rough = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const v = y / h
    for (let x = 0; x < w; x++) {
      const u = x / w
      const b = broad(u, v)
      const wr = wrinkles(u + b * 0.12, v - b * 0.1)
      const ridge = 1 - Math.abs(wr * 2 - 1)
      const crease = Math.pow(ridge, 1.6)
      heights[y * w + x] = b * 0.45 + crease * 0.5 + micro(u, v) * 0.05
      rough[y * w + x] = 0.2 + crease * 0.16 + micro(u, v) * 0.08
    }
  }
  foilMaps = { normalMap: heightToNormal(heights, w, h, 5.2), roughnessMap: greyTexture(rough, w, h) }
  return foilMaps
}

let rockNormal: CanvasTexture | null = null

/** Weathered carbonaceous rock normal map with pitted craters and fractured relief. */
export function getRockNormalMap() {
  if (rockNormal) return rockNormal
  const w = 256
  const h = 256
  const base = periodicFbm(0x9a31c7, 5, 5)
  const detail = periodicFbm(0x41d7e3, 14, 3)
  const rand = mulberry32(0x2c1b3f)
  const pits = Array.from({ length: 46 }, () => ({ u: rand(), v: rand(), r: 0.015 + Math.pow(rand(), 2.2) * 0.085, d: 0.4 + rand() * 0.6 }))
  const heights = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    const v = y / h
    for (let x = 0; x < w; x++) {
      const u = x / w
      const b = base(u, v)
      const d = detail(u, v)
      const ridge = 1 - Math.abs(b * 2 - 1)
      let hgt = ridge * 0.5 + d * 0.28 + (1 - Math.abs(d * 2 - 1)) * 0.16
      for (const pit of pits) {
        let du = Math.abs(u - pit.u)
        if (du > 0.5) du = 1 - du
        const dist = Math.hypot(du, v - pit.v) / pit.r
        if (dist < 1.2) {
          if (dist < 0.85) hgt -= (1 - (dist / 0.85) ** 2) * pit.d * 0.34
          else hgt += Math.exp(-(((dist - 0.98) / 0.14) ** 2)) * pit.d * 0.2
        }
      }
      heights[y * w + x] = hgt
    }
  }
  rockNormal = heightToNormal(heights, w, h, 3.4)
  return rockNormal
}

export type SolarPanelMaps = {
  map: CanvasTexture
  normalMap: CanvasTexture
  roughnessMap: CanvasTexture
}

let solarPanelMaps: SolarPanelMaps | null = null

/**
 * Spacecraft photovoltaic array: deep navy silicon cells with fine silver fingers and
 * busbars, dark inter-cell gaps, a metallic aluminium perimeter frame and corner clips.
 */
export function getSolarPanelMaps(): SolarPanelMaps {
  if (solarPanelMaps) return solarPanelMaps
  const w = 256
  const h = 128
  const cols = 6
  const rows = 3
  const frame = 6
  const cw = (w - frame * 2) / cols
  const ch = (h - frame * 2) / rows

  const mapCanvas = document.createElement('canvas')
  mapCanvas.width = w
  mapCanvas.height = h
  const m = mapCanvas.getContext('2d')!
  // Brushed aluminium backplane / perimeter frame
  const frameGrad = m.createLinearGradient(0, 0, w, h)
  frameGrad.addColorStop(0, '#c3ccd8')
  frameGrad.addColorStop(0.45, '#8d97a6')
  frameGrad.addColorStop(0.7, '#b6c0cd')
  frameGrad.addColorStop(1, '#7c8695')
  m.fillStyle = frameGrad
  m.fillRect(0, 0, w, h)
  // Deep navy silicon substrate
  m.fillStyle = '#040b1c'
  m.fillRect(frame - 1.5, frame - 1.5, w - frame * 2 + 3, h - frame * 2 + 3)

  const heights = new Float32Array(w * h).fill(0.35)
  const rough = new Float32Array(w * h).fill(0.32)
  for (let i = 0; i < w * h; i++) {
    const x = i % w
    const y = Math.floor(i / w)
    if (x < frame || x >= w - frame || y < frame || y >= h - frame) {
      heights[i] = 0.85
      rough[i] = 0.36 + ((x + y) % 5) * 0.02
    }
  }

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x0 = frame + c * cw
      const y0 = frame + r * ch
      // Cell body: subtle radial blue sheen, clipped corners read as pseudo-octagonal cells
      const g = m.createLinearGradient(x0, y0, x0 + cw, y0 + ch)
      g.addColorStop(0, '#0a224d')
      g.addColorStop(0.45, '#071838')
      g.addColorStop(1, '#0c2a5e')
      m.fillStyle = g
      m.fillRect(x0 + 1.5, y0 + 1.5, cw - 3, ch - 3)
      m.fillStyle = '#040b1c'
      const cut = 4
      const tri = (px: number, py: number, ax: number, ay: number, bx: number, by: number) => {
        m.beginPath()
        m.moveTo(px, py)
        m.lineTo(ax, ay)
        m.lineTo(bx, by)
        m.closePath()
        m.fill()
      }
      tri(x0 + 1.5, y0 + 1.5, x0 + 1.5 + cut * 1.6, y0 + 1.5, x0 + 1.5, y0 + 1.5 + cut * 1.6)
      tri(x0 + cw - 1.5, y0 + 1.5, x0 + cw - 1.5 - cut * 1.6, y0 + 1.5, x0 + cw - 1.5, y0 + 1.5 + cut * 1.6)
      tri(x0 + 1.5, y0 + ch - 1.5, x0 + 1.5 + cut * 1.6, y0 + ch - 1.5, x0 + 1.5, y0 + ch - 1.5 - cut * 1.6)
      tri(x0 + cw - 1.5, y0 + ch - 1.5, x0 + cw - 1.5 - cut * 1.6, y0 + ch - 1.5, x0 + cw - 1.5, y0 + ch - 1.5 - cut * 1.6)

      // Fine silver collector fingers
      m.strokeStyle = 'rgba(176, 196, 224, 0.2)'
      m.lineWidth = 0.6
      for (let fx = x0 + 4.5; fx < x0 + cw - 2; fx += 3.1) {
        m.beginPath()
        m.moveTo(fx, y0 + 2)
        m.lineTo(fx, y0 + ch - 2)
        m.stroke()
      }
      // Twin silver busbars across each cell
      m.fillStyle = 'rgba(206, 218, 236, 0.62)'
      for (const by of [0.3, 0.7]) {
        m.fillRect(x0 + 2, y0 + ch * by - 0.7, cw - 4, 1.4)
      }
      // Metallic corner clips
      m.fillStyle = 'rgba(222, 228, 238, 0.85)'
      m.fillRect(x0 + 1.5, y0 + 1.5, 2.2, 2.2)
      m.fillRect(x0 + cw - 3.7, y0 + ch - 3.7, 2.2, 2.2)

      for (let py = Math.floor(y0 + 2); py < y0 + ch - 2; py++) {
        for (let px = Math.floor(x0 + 2); px < x0 + cw - 2; px++) {
          if (px < 0 || px >= w || py < 0 || py >= h) continue
          const idx = py * w + px
          const finger = Math.abs((px - x0) % 3.1) < 0.55
          const bus = Math.abs(py - (y0 + ch * 0.3)) < 1 || Math.abs(py - (y0 + ch * 0.7)) < 1
          heights[idx] = finger || bus ? 0.62 : 0.5
          rough[idx] = finger || bus ? 0.22 : 0.16
        }
      }
    }
  }

  const map = new CanvasTexture(mapCanvas)
  map.colorSpace = SRGBColorSpace
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.needsUpdate = true
  solarPanelMaps = {
    map,
    normalMap: heightToNormal(heights, w, h, 3.2),
    roughnessMap: greyTexture(rough, w, h),
  }
  return solarPanelMaps
}

export type PlanetMaps = {
  map: CanvasTexture
  normalMap: CanvasTexture
  roughnessMap: CanvasTexture
}

const planetMapsCache = new Map<string, PlanetMaps>()

/**
 * Generates high-detail periodic procedural PBR textures (albedo, normal, roughness)
 * tuned for each of the 8 Solar System planets: Mercury through Neptune.
 */
export function getPlanetMaps(style: PlanetVisual, seedKey: string): PlanetMaps {
  const cacheKey = `${seedKey}-${style.kind}`
  const cached = planetMapsCache.get(cacheKey)
  if (cached) return cached

  const w = 512
  const h = 256
  const seed = hashString(cacheKey)
  const rand = mulberry32(seed ^ 0x243f6a88)
  const base = periodicFbm(seed ^ 0x9e3779b9, 5, 5)
  const detail = periodicFbm(seed ^ 0x51ed270b, 12, 4)
  const fine = periodicFbm(seed ^ 0x85ebca6b, 24, 2)
  const kind = style.kind

  // Pre-seed craters for rocky worlds (Mercury & Mars)
  const craters: { u: number; v: number; r: number; d: number }[] = []
  if (kind === 'mercury' || kind === 'mars') {
    const count = kind === 'mercury' ? 70 : 32
    for (let i = 0; i < count; i++) {
      craters.push({ u: rand(), v: 0.1 + rand() * 0.8, r: 0.012 + Math.pow(rand(), 2) * 0.055, d: 0.35 + rand() * 0.65 })
    }
  }

  const heights = new Float32Array(w * h)
  const mapCanvas = document.createElement('canvas')
  mapCanvas.width = w
  mapCanvas.height = h
  const mCtx = mapCanvas.getContext('2d')!
  const mImg = mCtx.createImageData(w, h)

  const roughCanvas = document.createElement('canvas')
  roughCanvas.width = w
  roughCanvas.height = h
  const rCtx = roughCanvas.getContext('2d')!
  const rImg = rCtx.createImageData(w, h)

  const stormU = 0.34
  const stormV = 0.61

  for (let y = 0; y < h; y++) {
    const v = y / h
    const lat = Math.abs(v * 2 - 1) // 0 equator .. 1 poles
    for (let x = 0; x < w; x++) {
      const u = x / w
      const idx = y * w + x
      const p = idx * 4
      const n1 = base(u, v)
      const n2 = detail(u, v)
      const n3 = fine(u, v)
      let r = 128
      let g = 128
      let b = 128
      let height = n1 * 0.55 + n2 * 0.3 + n3 * 0.15
      let rough = 0.9

      if (kind === 'mercury') {
        // Cratered silicate regolith with dark maria plains.
        let craterBump = 0
        for (const c of craters) {
          let du = Math.abs(u - c.u)
          if (du > 0.5) du = 1 - du
          const dv = (v - c.v) * 0.55
          const dist = Math.hypot(du, dv) / c.r
          if (dist < 1.25) {
            if (dist < 0.8) craterBump -= (1 - (dist / 0.8) ** 2) * c.d * 0.36
            else craterBump += Math.exp(-(((dist - 0.95) / 0.16) ** 2)) * c.d * 0.28
          }
        }
        height = Math.max(0, Math.min(1, 0.5 + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.35 + craterBump))
        const shade = 0.42 + height * 0.68
        r = 148 * shade
        g = 140 * shade
        b = 132 * shade
        rough = 0.96
      } else if (kind === 'venus') {
        // Thick swirling golden-ivory sulfuric clouds.
        const swirl = Math.sin(v * Math.PI * 10 + n1 * 5.2 + Math.cos(u * Math.PI * 2 + n2 * 2) * 0.6) * 0.5 + 0.5
        const band = swirl * 0.55 + n2 * 0.3 + n3 * 0.15
        height = band
        r = lerp(172, 236, band)
        g = lerp(128, 206, band)
        b = lerp(74, 152, band)
        rough = lerp(0.84, 0.62, band)
      } else if (kind === 'earth') {
        // Terra-like world: deep sapphire oceans, emerald/ochre continents, crisp polar caps.
        const landMask = n1 * 0.72 + n2 * 0.28
        const ice = smoothstep(0.76, 0.88, lat + (n2 - 0.5) * 0.16)
        const cloud = smoothstep(0.62, 0.84, detail(u + 0.21 + n1 * 0.08, v) * 0.7 + n3 * 0.3)
        if (ice > 0.5) {
          r = 228
          g = 238
          b = 248
          height = 0.62
          rough = 0.78
        } else if (landMask < 0.51) {
          const depth = landMask / 0.51
          r = lerp(8, 24, depth)
          g = lerp(34, 98, depth)
          b = lerp(96, 168, depth)
          height = 0.2
          rough = 0.22
        } else {
          const elev = (landMask - 0.51) / 0.49
          const arid = smoothstep(0.15, 0.55, 1 - Math.abs(lat - 0.28) * 3.0) * smoothstep(0.38, 0.7, n2)
          r = lerp(42, 168, arid) + elev * 32
          g = lerp(108, 146, arid) + elev * 20
          b = lerp(52, 92, arid) + elev * 16
          height = 0.5 + elev * 0.5
          rough = 0.9
        }
        r = lerp(r, 244, cloud * 0.7)
        g = lerp(g, 248, cloud * 0.7)
        b = lerp(b, 255, cloud * 0.7)
        rough = lerp(rough, 0.88, cloud * 0.7)
      } else if (kind === 'mars') {
        let craterBump = 0
        for (const c of craters) {
          let du = Math.abs(u - c.u)
          if (du > 0.5) du = 1 - du
          const dv = (v - c.v) * 0.55
          const dist = Math.hypot(du, dv) / c.r
          if (dist < 1.2) craterBump -= Math.max(0, 1 - dist) * c.d * 0.22
        }
        const ridges = 1 - Math.abs(n1 * 2 - 1)
        height = Math.max(0, Math.min(1, ridges * 0.45 + n2 * 0.35 + n3 * 0.2 + craterBump))
        const dark = smoothstep(0.35, 0.65, n1)
        r = lerp(112, 208, dark) + (height - 0.5) * 44
        g = lerp(46, 102, dark) + (height - 0.5) * 28
        b = lerp(28, 58, dark) + (height - 0.5) * 18
        const cap = smoothstep(0.84, 0.95, lat + (n2 - 0.5) * 0.12)
        r = lerp(r, 232, cap)
        g = lerp(g, 224, cap)
        b = lerp(b, 218, cap)
        rough = 0.95
      } else if (kind === 'jupiter') {
        // Turbulent banded cream, ochre, sienna and amber belts + Great Red Spot oval.
        const warp = (n1 - 0.5) * 0.08 + (n2 - 0.5) * 0.03
        const bands = Math.sin((v + warp) * Math.PI * 16) * 0.5 + 0.5
        const fineBands = Math.cos((v + warp * 0.6) * Math.PI * 34 + n2 * 2.5) * 0.5 + 0.5
        let du = Math.abs(u - stormU)
        if (du > 0.5) du = 1 - du
        const sd = Math.hypot(du / 0.085, (v - stormV) / 0.048)
        const spot = smoothstep(1.1, 0.2, sd)
        height = bands * 0.55 + fineBands * 0.25 + n2 * 0.2
        r = lerp(148, 228, bands * 0.72 + fineBands * 0.28)
        g = lerp(96, 194, bands * 0.7 + fineBands * 0.3)
        b = lerp(62, 152, bands * 0.62 + fineBands * 0.38)
        // Subtle polar darkening
        const pole = smoothstep(0.68, 1.0, lat)
        r = lerp(r, 118, pole * 0.48)
        g = lerp(g, 102, pole * 0.48)
        b = lerp(b, 92, pole * 0.42)
        // Great Storm oval
        r = lerp(r, 198, spot * 0.85)
        g = lerp(g, 82, spot * 0.85)
        b = lerp(b, 48, spot * 0.85)
        rough = 0.72
      } else if (kind === 'saturn') {
        const warp = (n1 - 0.5) * 0.035 + (n2 - 0.5) * 0.015
        const bands = Math.sin((v + warp) * Math.PI * 22) * 0.5 + 0.5
        const broad = Math.cos(v * Math.PI * 7) * 0.5 + 0.5
        const t = bands * 0.45 + broad * 0.4 + n2 * 0.15
        height = t
        r = lerp(176, 232, t)
        g = lerp(152, 206, t)
        b = lerp(108, 154, t)
        const pole = smoothstep(0.72, 1.0, lat)
        r = lerp(r, 134, pole * 0.35)
        g = lerp(g, 138, pole * 0.3)
        b = lerp(b, 128, pole * 0.25)
        rough = 0.76
      } else if (kind === 'uranus') {
        const bands = Math.sin((v + (n1 - 0.5) * 0.025) * Math.PI * 10) * 0.5 + 0.5
        height = bands * 0.5 + n2 * 0.5
        r = lerp(128, 178, bands)
        g = lerp(200, 232, bands)
        b = lerp(214, 240, bands)
        rough = 0.68
      } else {
        // Neptune: deep sapphire-cobalt belts with bright high-altitude methane cirrus streaks.
        const warp = (n1 - 0.5) * 0.055
        const bands = Math.sin((v + warp) * Math.PI * 14) * 0.5 + 0.5
        const streak = smoothstep(0.68, 0.9, n2 * 0.65 + n3 * 0.35) * (1 - lat * 0.55)
        height = bands * 0.5 + streak * 0.5
        r = lerp(24, 62, bands)
        g = lerp(52, 118, bands)
        b = lerp(142, 224, bands)
        r = lerp(r, 198, streak * 0.7)
        g = lerp(g, 224, streak * 0.7)
        b = lerp(b, 255, streak * 0.7)
        rough = 0.62
      }

      heights[idx] = height
      mImg.data[p] = clamp255(r)
      mImg.data[p + 1] = clamp255(g)
      mImg.data[p + 2] = clamp255(b)
      mImg.data[p + 3] = 255

      const rv = clamp255(rough * 255)
      rImg.data[p] = rv
      rImg.data[p + 1] = rv
      rImg.data[p + 2] = rv
      rImg.data[p + 3] = 255
    }
  }
  mCtx.putImageData(mImg, 0, 0)
  rCtx.putImageData(rImg, 0, 0)

  const normalCanvas = document.createElement('canvas')
  normalCanvas.width = w
  normalCanvas.height = h
  const nCtx = normalCanvas.getContext('2d')!
  const nImg = nCtx.createImageData(w, h)
  const strength = kind === 'mercury' || kind === 'mars' || kind === 'earth' ? 3.2 : 1.15
  const at = (x: number, y: number) => heights[Math.max(0, Math.min(h - 1, y)) * w + ((x + w) % w)]!

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength
      const len = Math.hypot(dx, dy, 1) || 1
      nImg.data[p] = clamp255(((dx / len) * 0.5 + 0.5) * 255)
      nImg.data[p + 1] = clamp255(((dy / len) * 0.5 + 0.5) * 255)
      nImg.data[p + 2] = clamp255(((1 / len) * 0.5 + 0.5) * 255)
      nImg.data[p + 3] = 255
    }
  }
  nCtx.putImageData(nImg, 0, 0)

  const map = new CanvasTexture(mapCanvas)
  map.colorSpace = SRGBColorSpace
  map.wrapS = RepeatWrapping
  map.needsUpdate = true

  const normalMap = new CanvasTexture(normalCanvas)
  normalMap.wrapS = RepeatWrapping
  normalMap.needsUpdate = true

  const roughnessMap = new CanvasTexture(roughCanvas)
  roughnessMap.wrapS = RepeatWrapping
  roughnessMap.needsUpdate = true

  const maps: PlanetMaps = { map, normalMap, roughnessMap }
  planetMapsCache.set(cacheKey, maps)
  return maps
}
