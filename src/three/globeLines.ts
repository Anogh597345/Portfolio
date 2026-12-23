import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, LineBasicMaterial, LineSegments, QuadraticBezierCurve3 } from 'three'

import { INDIA_LOCATIONS } from '../data/indiaLocations'
import { EARTH_RADIUS, latLonLocal } from './poses'

export type IndiaGeo = {
  geometry: { type: 'MultiPolygon'; coordinates: number[][][][] }
}

export type WestBengalDistrict = {
  district: string
  polygons: number[][][][]
}

export type FlightArc = {
  id: string
  city: string
  color: string
  curve: QuadraticBezierCurve3
}

export type GlobeLines = {
  india: LineSegments
  wb: LineSegments
  /** All radiating arcs merged into a single LineSegments draw call for 60 FPS even with 25+ cities. */
  arcLines: LineSegments
  arcs: FlightArc[]
}

export const KOLKATA_LOCAL = latLonLocal(22.5726, 88.3639, EARTH_RADIUS + 0.024)
export const KOLKATA_NORMAL = latLonLocal(22.5726, 88.3639, 1).normalize()
export const PUNE_LOCAL = latLonLocal(18.5204, 73.8567, EARTH_RADIUS + 0.024)

function addRing(target: number[], ring: number[][], radius: number) {
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i]
    const b = ring[i + 1]
    if (!a || !b) continue
    const va = latLonLocal(a[1], a[0], radius)
    const vb = latLonLocal(b[1], b[0], radius)
    target.push(va.x, va.y, va.z, vb.x, vb.y, vb.z)
  }
}

function lineMaterial(color: string) {
  return new LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  })
}

export function buildGlobeLines(indiaGeo: IndiaGeo, wbData: WestBengalDistrict[]): GlobeLines {
  const indiaPositions: number[] = []
  for (const polygon of indiaGeo.geometry.coordinates) {
    const outer = polygon[0]
    if (outer) addRing(indiaPositions, outer, EARTH_RADIUS + 0.016)
  }
  const indiaGeometry = new BufferGeometry()
  indiaGeometry.setAttribute('position', new Float32BufferAttribute(indiaPositions, 3))
  const india = new LineSegments(indiaGeometry, lineMaterial('#7de3ff'))

  const wbPositions: number[] = []
  for (const district of wbData) {
    for (const polygon of district.polygons) {
      const outer = polygon[0]
      if (outer) addRing(wbPositions, outer, EARTH_RADIUS + 0.021)
    }
  }
  const wbGeometry = new BufferGeometry()
  wbGeometry.setAttribute('position', new Float32BufferAttribute(wbPositions, 3))
  const wb = new LineSegments(wbGeometry, lineMaterial('#ffc36b'))

  const home = INDIA_LOCATIONS.find((loc) => loc.type === 'home') ?? INDIA_LOCATIONS[0]!
  const start = latLonLocal(home.lat, home.lng, EARTH_RADIUS + 0.022)
  const arcPositions: number[] = []
  const arcColors: number[] = []
  const tmpColor = new Color()
  const SEGMENTS = 56
  const arcs: FlightArc[] = INDIA_LOCATIONS.filter((loc) => loc.id !== home.id).map((loc) => {
    const end = latLonLocal(loc.lat, loc.lng, EARTH_RADIUS + 0.024)
    const distance = start.distanceTo(end)
    const mid = start
      .clone()
      .normalize()
      .add(end.clone().normalize())
      .normalize()
      .multiplyScalar(EARTH_RADIUS + 0.34 + distance * 0.24)
    const curve = new QuadraticBezierCurve3(start, mid, end)
    const color = loc.type === 'hackathon' ? '#ffd28f' : '#7dd3fc'
    tmpColor.set(color)
    const pts = curve.getPoints(SEGMENTS)
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!
      const b = pts[i + 1]!
      arcPositions.push(a.x, a.y, a.z, b.x, b.y, b.z)
      arcColors.push(tmpColor.r, tmpColor.g, tmpColor.b, tmpColor.r, tmpColor.g, tmpColor.b)
    }
    return { id: loc.id, city: loc.city, color, curve }
  })
  const arcGeo = new BufferGeometry()
  arcGeo.setAttribute('position', new Float32BufferAttribute(arcPositions, 3))
  arcGeo.setAttribute('color', new Float32BufferAttribute(arcColors, 3))
  const arcMat = new LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: AdditiveBlending,
    toneMapped: false,
  })
  const arcLines = new LineSegments(arcGeo, arcMat)
  arcLines.renderOrder = 3

  india.renderOrder = 2
  wb.renderOrder = 3
  return { india, wb, arcLines, arcs }
}

/**
 * 6 Day-side Achievement satellite anchor positions kept strictly within safe
 * viewport bounds (SIH 2025 flagship station hovers above India / Pune).
 */
export const ACHIEVEMENT_POSITIONS: [number, number, number][] = [
  [-0.95, 1.95, 3.65], // 0 · SIH 2025 Flagship Orbital Station (beamed to India/Pune)
  [-3.85, -1.65, 1.65], // 1 · Hack-O-Octo 3.0
  [2.55, 2.05, 1.45], // 2 · SIH 2026 Mentor
  [2.75, -1.85, 1.35], // 3 · RoboFest 6.2 Mentor
  [-3.55, 1.85, 1.75], // 4 · TEKATHON 5.0
  [-0.4, -2.55, 2.75], // 5 · Rajya Puraskar
]

/**
 * 8 Night-side Titanium Optical-Relay satellite positions kept strictly clear
 * of both the top navbar (y <= 2.35) and right viewport edge (x <= 3.1).
 */
export const CERTIFICATION_POSITIONS: [number, number, number][] = [
  [-3.45, 2.05, 1.7], // 01 OCI AI
  [-4.05, 0.25, 1.95], // 02 Neo4j Pro
  [-3.35, -1.75, 1.7], // 03 Vertex AI
  [-1.05, 2.32, 2.85], // 04 GenAI Apps (moved safely below navbar!)
  [1.65, 2.2, 2.1], // 05 Deloitte
  [2.95, 0.4, 1.6], // 06 5G Networks (moved safely inside right edge!)
  [2.55, -1.75, 1.5], // 07 SQL / Data
  [-0.25, -2.5, 2.45], // 08 Impact AI
]
