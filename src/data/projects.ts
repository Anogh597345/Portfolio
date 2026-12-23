export type PlanetKind = 'mercury' | 'venus' | 'earth' | 'mars' | 'jupiter' | 'saturn' | 'uranus' | 'neptune'

export type PlanetVisual = {
  kind: PlanetKind
  color: string
  accent: string
  size: number
  orbit: number
  speed: number
  phase: number
  ring?: { inner: number; outer: number; colorA: string; colorB: string; tilt: [number, number, number]; opacity: number }
  moons?: { radius: number; speed: number; size: number; tilt: number; color?: string }[]
}

export type StatusGroup = {
  label: string
  state: 'done' | 'progress'
  items: string[]
}

/**
 * Centralized 8-planet project catalog mapped to verified GitHub repositories
 * under https://github.com/Anogh597345.
 */
export type Project = {
  id: string
  index: string
  planetName: string
  title: string
  category: string
  tagline: string
  description: string
  highlights: string[]
  stack: string[]
  githubRepo?: string
  githubUrl: string
  liveUrl: string
  language?: string
  stars?: number
  updatedAt?: string
  status: string
  badge?: string
  accent: string
  accentSoft: string
  statusBreakdown?: StatusGroup[]
  highlight?: { title: string; text: string }
  note?: string
  planet: PlanetVisual
}

export const GITHUB_USERNAME = 'Anogh597345'
export const GITHUB_PROFILE_URL = 'https://github.com/Anogh597345'

export const PROJECTS: Project[] = [
  {
    id: 'diablogpt',
    index: '01',
    planetName: 'Mercury',
    title: 'DiabloGPT',
    category: 'AI Desktop Assistant & Automation',
    tagline: 'An autonomous agent that transitions from chat to total machine control.',
    description:
      'AI-powered autonomous desktop assistant built with Groq Cloud API (llama-3.3-70b-versatile), MySQL long-term memory persistence, real-time screen analysis, and PowerShell/CMD system control.',
    highlights: [
      'God Mode: full system control via PowerShell / CMD',
      'Vision Core: real-time screen analysis for desktop automation',
      'Neural Core: long-term memory persistence using MySQL',
      'Agentic Loop: self-correcting tool orchestration (llama-3.3-70b-versatile)',
      'Glassmorphic dashboard with dynamic mood-based themes',
    ],
    stack: ['JavaScript', 'Node.js', 'Groq API', 'MySQL', 'LLMs', 'PowerShell'],
    githubRepo: 'DiabloGPT',
    githubUrl: 'https://github.com/Anogh597345/DiabloGPT',
    liveUrl: '',
    language: 'JavaScript',
    stars: 1,
    updatedAt: '2026-07-19T11:09:00Z',
    status: 'Desktop AI Assistant',
    accent: '#ffb45c',
    accentSoft: '#ffd28f',
    highlight: {
      title: 'God Mode & Vision Core',
      text: 'Switches from a chill companion to a grind-core system controller backed by screen vision and persistent MySQL memory.',
    },
    planet: {
      kind: 'mercury',
      color: '#8f8880',
      accent: '#d6c8b6',
      size: 0.4,
      orbit: 3.35,
      speed: 0.34,
      phase: 0.48,
    },
  },
  {
    id: 'raya',
    index: '02',
    planetName: 'Venus',
    title: 'RAYA',
    category: 'AI Virtual Desktop Companion',
    tagline: 'A companion with a voice, a face and a presence.',
    description:
      'Expressive virtual desktop companion built around natural voice dialogue, persistent character identity, and emotion-aware interaction. RAYA is in active development.',
    highlights: [
      'Groq conversational core',
      'ElevenLabs voice synthesis',
      'Audio routing via VB-CABLE',
      'Live2D / VSeeFace integration pipeline',
    ],
    statusBreakdown: [
      {
        label: 'Implemented',
        state: 'done',
        items: [
          'Groq conversational core',
          'ElevenLabs voice synthesis',
          'Audio routing via VB-CABLE',
          'Live2D / VSeeFace integration pipeline',
        ],
      },
      {
        label: 'In progress',
        state: 'progress',
        items: ['Real-time dynamic emotion and gesture mapping', 'Multilingual voice adaptation'],
      },
    ],
    stack: ['Python', 'JavaScript', 'Groq API', 'ElevenLabs API', 'Live2D', 'VSeeFace', 'VB-CABLE'],
    githubRepo: 'RAYA',
    githubUrl: 'https://github.com/Anogh597345/RAYA',
    liveUrl: '',
    stars: 0,
    updatedAt: '2026-12-09T16:40:37Z',
    status: 'Active Development',
    badge: 'Active Development',
    accent: '#e8c488',
    accentSoft: '#f7e1b5',
    note: 'Status: active development. Implemented items are kept separate from features still in progress.',
    planet: {
      kind: 'venus',
      color: '#c99b5b',
      accent: '#f2d9ad',
      size: 0.56,
      orbit: 4.9,
      speed: 0.27,
      phase: 1.92,
    },
  },
  {
    id: 'verity',
    index: '03',
    planetName: 'Terra',
    title: 'Verity AI',
    category: 'Document Intelligence & Writing Analysis',
    tagline: 'Upload, analyse, refine and preserve every formatting run.',
    description:
      'End-to-end DOCX intelligence milestone: extracts XML runs directly from Word documents, flags readability, wordiness, filler, punctuation, and repetition issues, lets you accept or reject suggestions, and exports back with formatting preserved.',
    highlights: [
      'DOCX parsing (paragraphs, runs, styles, headings, lists, page breaks)',
      'Per-passage writing indicators with explanations',
      'Readability, wordiness, filler, punctuation & repetition findings',
      'Accept / reject correction suggestions one by one',
      'Formatting-preserving DOCX export (never rebuilds from plain text)',
    ],
    stack: ['TypeScript', 'CSS', 'JavaScript', 'DOCX XML', 'NLP'],
    githubRepo: 'VerityAI',
    githubUrl: 'https://github.com/Anogh597345/VerityAI',
    liveUrl: '',
    language: 'TypeScript',
    stars: 0,
    updatedAt: '2026-11-16T12:52:56Z',
    status: 'Working Milestone',
    accent: '#7dd3fc',
    accentSoft: '#bae6fd',
    highlight: {
      title: 'Formatting-preserving XML pipeline',
      text: 'Walks word/document.xml directly so exported DOCX files retain original structure and styling rather than flattened plain text.',
    },
    planet: {
      kind: 'earth',
      color: '#1e69b8',
      accent: '#85d6ff',
      size: 0.64,
      orbit: 6.65,
      speed: 0.21,
      phase: 3.45,
      moons: [{ radius: 1.95, speed: 0.55, size: 0.13, tilt: 0.18, color: '#adb3bf' }],
    },
  },
  {
    id: 'aerosphere',
    index: '04',
    planetName: 'Mars',
    title: 'AeroSphere',
    category: '3D Weather Intelligence',
    tagline: 'Global forecast fields and wind particles on a living 3D Earth.',
    description:
      'World-based weather forecast and explanation system rendering global model fields, a 72-hour timeline, 51 ECMWF IFS ensemble confidence members, and animated particle-advected wind on a custom Three.js WebGL globe with local AI briefings and voice scripts.',
    highlights: [
      '3D Earth with Natural Earth coastlines & particle-advected wind',
      'Six weather layers: temp, wind, precip, cloud, humidity & pressure',
      '72-hour global timeline, 48-hour meteogram & 7-day outlook',
      '51 ECMWF IFS ensemble members reduced to confidence scores',
      'CAMS air quality, UV diagnostics, AI briefing & ElevenLabs voice script',
    ],
    stack: ['JavaScript', 'Python', 'Flask', 'Three.js', 'WebGL', 'ElevenLabs'],
    githubRepo: 'AeroSphere',
    githubUrl: 'https://github.com/Anogh597345/AeroSphere',
    liveUrl: '',
    language: 'JavaScript',
    stars: 0,
    updatedAt: '2026-10-21T15:05:02Z',
    status: '3D WebGL Platform',
    accent: '#f08a62',
    accentSoft: '#ffc2a8',
    highlight: {
      title: 'Zero weather API key required',
      text: 'Combines live global forecast fields with ensemble confidence scoring and a local reasoning engine for plain-language hazard briefings.',
    },
    planet: {
      kind: 'mars',
      color: '#b44d31',
      accent: '#f09e75',
      size: 0.49,
      orbit: 8.35,
      speed: 0.17,
      phase: 5.05,
      moons: [
        { radius: 1.75, speed: 0.68, size: 0.068, tilt: 0.25, color: '#9c8f86' },
        { radius: 2.35, speed: 0.44, size: 0.052, tilt: -0.22, color: '#8f847c' },
      ],
    },
  },
  {
    id: 'calm-r',
    index: '05',
    planetName: 'Jupiter',
    title: 'CALM-R',
    category: 'Human–Machine Interface · Phase 01',
    tagline: 'Designed for peak cognitive performance and objective data management.',
    description:
      'A sleek Human–Machine Interface (CALM-R // Phase 01) engineered for low-friction cognitive focus and structured, objective data management. Deployed live on Vercel.',
    highlights: [
      'Phase 01 distraction-minimized HMI interface',
      'Built for peak cognitive performance workflows',
      'Structured, objective data management layout',
      'Lightweight zero-build web deployment on Vercel',
    ],
    stack: ['HTML', 'CSS', 'JavaScript', 'HMI Design', 'Vercel'],
    githubRepo: 'CALM-R',
    githubUrl: 'https://github.com/Anogh597345/CALM-R',
    liveUrl: 'https://calm-r.vercel.app',
    language: 'HTML',
    stars: 1,
    updatedAt: '2026-06-04T10:10:39Z',
    status: 'Live · Phase 01',
    badge: 'Live Demo',
    accent: '#e2a973',
    accentSoft: '#f6d5b0',
    planet: {
      kind: 'jupiter',
      color: '#b88960',
      accent: '#edd2b2',
      size: 1.18,
      orbit: 12.1,
      speed: 0.115,
      phase: 0.9,
      moons: [
        { radius: 1.5, speed: 0.58, size: 0.105, tilt: 0.06, color: '#e0c994' },
        { radius: 1.78, speed: 0.42, size: 0.095, tilt: -0.05, color: '#d4dde8' },
        { radius: 2.1, speed: 0.3, size: 0.12, tilt: 0.08, color: '#9c9288' },
        { radius: 2.45, speed: 0.22, size: 0.09, tilt: -0.07, color: '#7d7771' },
      ],
    },
  },
  {
    id: 'synera-os',
    index: '06',
    planetName: 'Saturn',
    title: 'Synera-OS',
    category: 'Agentic AI Operating System Architecture',
    tagline: 'Orchestrating autonomous agents like a kernel.',
    description:
      'AI-native operating system architecture designed for multi-agent orchestration across runtime execution, coordination, persistent memory, and policy governance.',
    highlights: [
      'Agent Runtime layer for isolated task execution',
      'Multi-agent Coordination Engine',
      'Memory & Context Manager for long-horizon state',
      'Policy and Governance Layer for safe autonomy',
    ],
    stack: ['Agentic AI', 'Systems Architecture', 'Orchestration', 'Memory Graphs'],
    githubUrl: '',
    liveUrl: '',
    status: 'Architecture Blueprint',
    accent: '#e5cd98',
    accentSoft: '#f7e8c4',
    note: 'Architecture summary from resume (no public GitHub repository published under Anogh597345 yet).',
    planet: {
      kind: 'saturn',
      color: '#c9b07d',
      accent: '#f0dfc0',
      size: 0.96,
      orbit: 15.1,
      speed: 0.088,
      phase: 2.58,
      ring: {
        inner: 0.5,
        outer: 1.0,
        colorA: '#ffe5b8',
        colorB: '#9ec4f0',
        tilt: [Math.PI / 2 + 0.32, 0.08, 0.28],
        opacity: 0.92,
      },
      moons: [
        { radius: 2.45, speed: 0.34, size: 0.115, tilt: 0.12, color: '#dfbc7a' },
        { radius: 2.9, speed: 0.24, size: 0.08, tilt: -0.1, color: '#cad2de' },
      ],
    },
  },
  {
    id: 'carbon-tracker',
    index: '07',
    planetName: 'Uranus',
    title: 'Carbon Footprint Tracker',
    category: 'Full-Stack Sustainability Analytics',
    tagline: 'Measure everyday impact with clarity.',
    description:
      'Full-stack Flask web application featuring Google OAuth authentication and personal sustainability analytics to track and reduce carbon emissions.',
    highlights: [
      'Google OAuth secure authentication',
      'Flask full-stack web architecture',
      'Personal sustainability analytics',
      'Historical footprint tracking',
    ],
    stack: ['Python', 'Flask', 'Google OAuth', 'Full-Stack Web', 'Analytics'],
    githubRepo: 'Carbon-Footprint-Tracker',
    githubUrl: 'https://github.com/Anogh597345/Carbon-Footprint-Tracker',
    liveUrl: '',
    stars: 1,
    updatedAt: '2026-04-27T08:54:03Z',
    status: 'Full-Stack Web App',
    accent: '#90d8ea',
    accentSoft: '#c8f0fa',
    planet: {
      kind: 'uranus',
      color: '#6bb8c9',
      accent: '#b8f0fb',
      size: 0.68,
      orbit: 17.6,
      speed: 0.068,
      phase: 4.32,
      ring: {
        inner: 0.66,
        outer: 0.84,
        colorA: '#b4e8f5',
        colorB: '#6699b8',
        tilt: [0.3, 0.15, Math.PI / 2 - 0.18],
        opacity: 0.42,
      },
      moons: [{ radius: 2.0, speed: 0.4, size: 0.082, tilt: 0.45, color: '#b8c4d1' }],
    },
  },
  {
    id: 'debris-x',
    index: '08',
    planetName: 'Neptune',
    title: 'Debris-X',
    category: 'AI Orbital Intelligence · Digital Twin',
    tagline: 'The AI brain for Earth’s orbit and collision forecasting.',
    description:
      'AI-powered orbital intelligence platform transforming Earth’s orbit and the Solar System into an interactive digital twin for satellite risk prediction, NEO monitoring, autonomous maneuver simulation, and long-term sustainability forecasting. Built for the AMD Slingshot Hackathon.',
    highlights: [
      'Real-time Keplerian satellite tracking & risk monitoring',
      'AI-based collision probability modeling & risk explanations',
      'Autonomous maneuver simulation (AI Auto Solve)',
      'Orbital Stability Index (OSI) & congestion forecasting',
      'Planet-specific NEO threat monitoring & Solar System simulation',
    ],
    stack: ['Python', 'C++', 'Cython', 'JavaScript', 'Orbital Mechanics', 'AI/ML'],
    githubRepo: 'Debris-X',
    githubUrl: 'https://github.com/Anogh597345/Debris-X',
    liveUrl: '',
    language: 'Python',
    stars: 2,
    updatedAt: '2026-03-01T18:03:34Z',
    status: 'AMD Slingshot Final Build',
    badge: 'Orbital Digital Twin',
    accent: '#6395ff',
    accentSoft: '#a8c6ff',
    highlight: {
      title: 'Orbital Stability Index & AI Auto Solve',
      text: 'Combines collision probability modeling with autonomous maneuver planning inside a mission-control digital twin.',
    },
    planet: {
      kind: 'neptune',
      color: '#284fa8',
      accent: '#78a8ff',
      size: 0.66,
      orbit: 19.9,
      speed: 0.052,
      phase: 5.82,
      moons: [{ radius: 2.05, speed: -0.36, size: 0.095, tilt: -0.32, color: '#c4cdd9' }],
    },
  },
]
