import { ACHIEVEMENTS, CREDENTIALS, INDIA_LOCATIONS, PROJECTS, SKILL_GROUPS, type Project } from '../content'

export type SyneraToolCall = {
  name: string
  args: Record<string, unknown>
}

export type SyneraResponse = {
  reply: string
  toolCalls: SyneraToolCall[]
  provider: 'groq' | 'gemini' | 'local'
  matchedProjects?: Project[]
  matchedSkills?: string[]
}

const PLANET_ALIASES: Record<string, string> = {
  diablogpt: 'diablogpt',
  diablo: 'diablogpt',
  mercury: 'diablogpt',
  raya: 'raya',
  venus: 'raya',
  verity: 'verity',
  verityai: 'verity',
  'verity ai': 'verity',
  terra: 'verity',
  aerosphere: 'aerosphere',
  mars: 'aerosphere',
  'calm-r': 'calm-r',
  calmr: 'calm-r',
  jupiter: 'calm-r',
  'synera-os': 'synera-os',
  syneraos: 'synera-os',
  'synera os': 'synera-os',
  saturn: 'synera-os',
  'carbon-tracker': 'carbon-tracker',
  carbonfootprint: 'carbon-tracker',
  'carbon footprint': 'carbon-tracker',
  carbon: 'carbon-tracker',
  uranus: 'carbon-tracker',
  'debris-x': 'debris-x',
  debrisx: 'debris-x',
  'debris x': 'debris-x',
  neptune: 'debris-x',
}

export function normalizePlanetId(raw: string): string | null {
  const key = raw.trim().toLowerCase()
  if (PLANET_ALIASES[key]) return PLANET_ALIASES[key]!
  for (const [alias, id] of Object.entries(PLANET_ALIASES)) {
    if (key.includes(alias)) return id
  }
  return null
}

/** Smart offline/zero-key intent router so SYNERA always controls the 3D universe. */
function runLocalRouter(input: string): SyneraResponse {
  const q = input.toLowerCase().trim()

  // Audio controls
  if (/\b(mute|unmute|sound|music|audio|quiet|silence)\b/.test(q)) {
    return {
      reply: 'Toggled the D-minor ambient soundtrack. You can switch it anytime from the top bar or by asking again.',
      toolCalls: [{ name: 'toggleAudio', args: {} }],
      provider: 'local',
    }
  }

  // Resume Dossier
  if (/\b(resume|cv|pdf|dossier|download)\b/.test(q)) {
    return {
      reply: 'Opening the Executive Resume Dossier with all 8 project repos, credentials, and achievements.',
      toolCalls: [{ name: 'openResumeDossier', args: {} }],
      provider: 'local',
    }
  }

  // India journey pins
  for (const loc of INDIA_LOCATIONS) {
    if (q.includes(loc.city.toLowerCase()) || (loc.id === 'pune' && q.includes('mit adt')) || (loc.id === 'chandigarh' && q.includes('cu'))) {
      const summary = loc.events.map((ev) => `${ev.name} (${ev.role}${ev.monthYear ? `, ${ev.monthYear}` : ''})`).join('; ')
      return {
        reply: `Zooming into ${loc.city}, ${loc.state} — ${summary}.`,
        toolCalls: [{ name: 'focusIndiaCity', args: { cityName: loc.city } }],
        provider: 'local',
      }
    }
  }
  if (/\bindia\b|\bmap\b|\bhackathon cities\b/.test(q)) {
    return {
      reply: 'Focusing the India journey map showing Kolkata (Home), Chandigarh (University), and Pune (SIH 2025 Grand Finale).',
      toolCalls: [{ name: 'focusIndiaCity', args: { cityName: 'India' } }],
      provider: 'local',
    }
  }

  // Direct Achievement / Certification LEO satellite zoom-ins
  const achMatches: [RegExp, string][] = [
    [/\bsih\s*2025\b|\bsih\b|\bnational winner\b|\bflagship\b/, 'sih2025'],
    [/\bhack-?o-?octo\b|\bjury award\b/, 'hackoocto'],
    [/\bsih\s*2026\b/, 'sih2026'],
    [/\brobofest\b/, 'robofest'],
    [/\btekathon\b/, 'tekathon'],
    [/\brajya\b|\bpuraskar\b|\bscouts\b/, 'rajyapuraskar'],
  ]
  for (const [re, id] of achMatches) {
    if (re.test(q)) {
      const ach = ACHIEVEMENTS.find((a) => a.id === id)
      if (ach) {
        return {
          reply: `Entering Low Earth Orbit beside ${ach.short} (${ach.year}). ${ach.description}`,
          toolCalls: [{ name: 'focusSatellite', args: { kind: 'achievement', id: ach.id } }],
          provider: 'local',
        }
      }
    }
  }
  const credMatches: [RegExp, string][] = [
    [/\bneo4j\b/, 'neo4j'],
    [/\boci\b|\boracle\b/, 'oci-ai'],
    [/\bvertex\b/, 'vertex-ai'],
    [/\bgemini\b|\bstreamlit\b/, 'gemini-streamlit'],
    [/\bdeloitte\b|\bforage\b/, 'deloitte'],
    [/\b5g\b|\bmines\b/, 'imt-5g'],
    [/\bcoursera\b|\bsql\b/, 'coursera-sql'],
    [/\bimpact ai\b|\bagentic day\b/, 'ai-summit'],
  ]
  for (const [re, id] of credMatches) {
    if (re.test(q)) {
      const cred = CREDENTIALS.find((c) => c.id === id)
      if (cred) {
        return {
          reply: `Sweeping to Earth’s Night Side beside the ${cred.short} titanium relay satellite — ${cred.title} (${cred.issuer}).`,
          toolCalls: [{ name: 'focusSatellite', args: { kind: 'credential', id: cred.id } }],
          provider: 'local',
        }
      }
    }
  }

  // Earth Day / Night sweep
  if (/\b(cert|credential|oci|neo4j|vertex|night side|dark side|after dusk)\b/.test(q)) {
    return {
      reply: `Sweeping Earth 180° across the sunset terminator to the Night Side, showcasing ${CREDENTIALS.length} verified certifications including Oracle OCI AI Foundations, Neo4j Pro, and Google Cloud Vertex AI.`,
      toolCalls: [{ name: 'rotateEarthTo', args: { side: 'night' } }],
      provider: 'local',
    }
  }
  if (/\b(sih|achievement|award|trophy|day side|sunlit|hack-o-octo|robofest|tekathon|rajya)\b/.test(q)) {
    return {
      reply: `Flying to Earth’s sunlit Day Side with ${ACHIEVEMENTS.length} achievements — highlighted by Smart India Hackathon 2025 National Winner (Team Optivis, ₹1,50,000, Pune).`,
      toolCalls: [{ name: 'rotateEarthTo', args: { side: 'day' } }],
      provider: 'local',
    }
  }

  // Direct planet / project questions & navigation
  const matchedPlanetId = normalizePlanetId(q)
  if (matchedPlanetId) {
    const project = PROJECTS.find((p) => p.id === matchedPlanetId)
    if (project) {
      return {
        reply: `Flying to Planet ${project.index} (${project.planetName}) — ${project.title}. ${project.description.slice(0, 175)}${project.description.length > 175 ? '…' : ''}`,
        toolCalls: [{ name: 'flyToPlanet', args: { projectId: project.id } }],
        provider: 'local',
        matchedProjects: [project],
      }
    }
  }

  // Recruiter role-match mode: detect multi-skill / JD queries
  const allSkills = SKILL_GROUPS.flatMap((g) => g.items.map((skill) => ({ skill, cluster: g.id })))
  const matched = allSkills.filter(({ skill }) => {
    const s = skill.toLowerCase()
    const clean = s.replace(/\s*\([^)]*\)/g, '').trim()
    return q.includes(s) || (clean.length >= 2 && q.includes(clean)) || (clean === 'c++' && q.includes('c++'))
  })
  const jdHint = /\b(hiring|role|job|relevant|match|candidate|looking for|stack|skills|experience|fit|jd)\b/.test(q)

  if (matched.length > 0 || jdHint) {
    const matchedSkills = Array.from(new Set(matched.map((m) => m.skill)))
    const clusterCounts = new Map<string, number>()
    for (const m of matched) clusterCounts.set(m.cluster, (clusterCounts.get(m.cluster) ?? 0) + 1)
    const topCluster = [...clusterCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'ai'

    const matchedProjects = PROJECTS.filter((p) => {
      const hay = `${p.title} ${p.description} ${p.stack.join(' ')} ${p.highlights.join(' ')}`.toLowerCase()
      return matchedSkills.some((s) => hay.includes(s.toLowerCase().replace(/\s*\([^)]*\)/g, '')))
    }).slice(0, 4)

    const fallbackProjects = matchedProjects.length ? matchedProjects : PROJECTS.slice(0, 3)
    const skillText = matchedSkills.length ? matchedSkills.join(', ') : 'AI, Python, FastAPI, RAG & full-stack systems'
    return {
      reply: `• Matched stars illuminated in Skill Galaxy: ${skillText}.\n• Closest repos: ${fallbackProjects.map((p) => p.title).join(', ')}.\n• SIH 2025 National Winner (Hardware Edition) · B.E. CSE, Chandigarh University (2023–2027).`,
      toolCalls: [{ name: 'highlightSkillCluster', args: { clusterName: topCluster, matchedSkills } }],
      provider: 'local',
      matchedProjects: fallbackProjects,
      matchedSkills,
    }
  }

  // Act navigation
  if (/\b(contact|email|linkedin|github|credits|black hole|finale)\b/.test(q)) {
    return {
      reply: 'Initiating the Black Hole collapse into Act 06 — Contact & End Credits.',
      toolCalls: [{ name: 'jumpToAct', args: { actIndex: 5 } }],
      provider: 'local',
    }
  }
  if (/\b(solar|project|planet|worlds)\b/.test(q)) {
    return {
      reply: 'Warping to Act 03 — the 8-planet Solar System (DiabloGPT through Debris-X).',
      toolCalls: [{ name: 'jumpToAct', args: { actIndex: 2 } }],
      provider: 'local',
    }
  }
  if (/\b(milky|about|bio|galaxy|who)\b/.test(q)) {
    return {
      reply: 'Warping to Act 02 — The Milky Way. Arunoday is a Computer Science engineer in Kolkata focused on AI-native systems, autonomous workflows, and full-stack software.',
      toolCalls: [{ name: 'jumpToAct', args: { actIndex: 1 } }],
      provider: 'local',
    }
  }
  if (/\b(home|origin|multiverse|start|top)\b/.test(q)) {
    return {
      reply: 'Returning to Act 01 — The Multiverse.',
      toolCalls: [{ name: 'jumpToAct', args: { actIndex: 0 } }],
      provider: 'local',
    }
  }

  return {
    reply: 'Try asking: “Show me DiabloGPT”, “Zoom into Kolkata”, “Rotate Earth to Night Side”, “Match Python, FastAPI, and RAG”, or “Open Resume”.',
    toolCalls: [],
    provider: 'local',
  }
}

export async function askSynera(message: string): Promise<SyneraResponse> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 5500)
  try {
    const res = await fetch('/api/agent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message }),
      signal: controller.signal,
    })
    window.clearTimeout(timer)
    if (!res.ok) return runLocalRouter(message)
    const data = (await res.json()) as { fallback?: boolean; reply?: string; toolCalls?: SyneraToolCall[]; provider?: 'groq' | 'gemini' }
    if (data.fallback || (!data.reply && !(data.toolCalls?.length))) {
      return runLocalRouter(message)
    }
    // Enrich tool call responses with local matched repo cards if relevant
    const local = runLocalRouter(message)
    return {
      reply: data.reply || local.reply,
      toolCalls: data.toolCalls ?? [],
      provider: data.provider ?? 'groq',
      matchedProjects: local.matchedProjects,
      matchedSkills: local.matchedSkills,
    }
  } catch {
    window.clearTimeout(timer)
    return runLocalRouter(message)
  }
}
