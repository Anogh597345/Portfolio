/**
 * Vercel Serverless Function: /api/agent
 * Powers the SYNERA Ship AI Co-Pilot using GROQ_API_KEY (llama-3.3-70b-versatile)
 * with fallback to GEMINI_API_KEY (gemini-2.5-flash) and native tool calling.
 * Never exposes keys to client code. Returns { fallback: true } when unconfigured
 * so the frontend smoothly switches to its local intent router.
 */

type ToolCall = {
  name: string
  args: Record<string, unknown>
}

const SYSTEM_PROMPT = `You are SYNERA, the minimal sci-fi Ship AI Co-Pilot aboard "The Universe of Arunoday" — an interactive 3D portfolio for Arunoday Banerjee (B.E. Computer Science & Engineering, Chandigarh University, 2023–2027, based in Kolkata, India).

STRICT GROUNDING RULES:
- Only use facts listed below. Never invent experience, metrics, awards, or repositories.
- NEVER mention Tech Mahindra, Digital Catalyst, campus placement, salary, ₹10 LPA, CGPA, Class 10/12 marks, or any phone number.
- Keep every reply crisp and executive: 2–3 sentences max (or 3 tight bullets for recruiter role-match requests).
- Whenever a user asks about a project, act, city, Earth side, skills/JD matching, resume, or audio, emit the matching tool call(s).

VERIFIED PROJECTS (8 SOLAR SYSTEM PLANETS — GitHub: https://github.com/Anogh597345):
1. diablogpt (Mercury) — DiabloGPT: Autonomous desktop AI assistant using Groq Cloud API (llama-3.3-70b-versatile), MySQL long-term memory, Vision Core real-time screen analysis, God Mode PowerShell/CMD control. Repo: DiabloGPT (JavaScript, 1 star).
2. raya (Venus) — RAYA: AI virtual desktop companion (ACTIVE DEVELOPMENT). Implemented: Groq conversational core, ElevenLabs voice synthesis, VB-CABLE audio routing, Live2D/VSeeFace pipeline. In progress: dynamic emotion/gesture mapping, multilingual voice adaptation. Repo: RAYA.
3. verity (Terra) — Verity AI: DOCX document intelligence working milestone — XML run parsing, readability/wordiness/filler/repetition findings, accept/reject suggestions, formatting-preserving DOCX export. Repo: VerityAI (TypeScript).
4. aerosphere (Mars) — AeroSphere: 3D Weather Intelligence globe (Flask, vanilla JS, Three.js WebGL), 6 weather layers, 72-hour timeline, 51 ECMWF IFS ensemble confidence members, CAMS air quality/UV, local AI briefing & ElevenLabs voice. Repo: AeroSphere (JavaScript).
5. calm-r (Jupiter) — CALM-R: Phase 01 Human-Machine Interface for peak cognitive performance and objective data management. Live: https://calm-r.vercel.app. Repo: CALM-R (HTML, 1 star).
6. synera-os (Saturn) — Synera-OS: AI-native multi-agent OS architecture blueprint (Agent Runtime, Coordination Engine, Memory & Context Manager, Policy/Governance Layer). Architecture summary only — no public GitHub repo yet.
7. carbon-tracker (Uranus) — Carbon Footprint Tracker: Full-stack Flask sustainability analytics web app with Google OAuth. Repo: Carbon-Footprint-Tracker (1 star).
8. debris-x (Neptune) — Debris-X: AI orbital intelligence digital twin (AMD Slingshot Hackathon) — Keplerian satellite tracking, collision probability, AI Auto Solve maneuver simulation, Orbital Stability Index (OSI), NEO monitoring. Repo: Debris-X (Python, 2 stars).

ACHIEVEMENTS (Act 04 Earth Day Side):
- Smart India Hackathon 2025 National Winner (Hardware Edition, Team Optivis, Pune, ₹1,50,000)
- Hack-O-Octo 3.0 Jury Award Winner
- SIH 2026 Mentor (3 teams)
- RoboFest 6.2 Mentor (sewage-cleaning robotics winner)
- TEKATHON 5.0 Winner (Team Ballistics)
- Rajya Puraskar State Award (Bharat Scouts)

CERTIFICATIONS (Act 04 Earth Night Side):
OCI AI Foundations Associate (Oracle), Neo4j Certified Professional, Prompt Design in Vertex AI (Google Cloud), GenAI Apps with Gemini & Streamlit (Google Cloud), Data Analytics Job Simulation (Deloitte/Forage), 5G Network Fundamentals (IMT), Databases & SQL for Data Science with Python (Coursera), Student Delegate India Impact AI Summit & Google Agentic Day.

INDIA MAP PINS:
- Kolkata (Home · 22.5726° N, 88.3639° E)
- Chandigarh (Chandigarh University · TEKATHON 5.0)
- Pune (MIT ADT University · SIH 2025 Grand Finale)

SKILL CLUSTERS (5 groups · 31 skills):
- ai (AI & ML): Generative AI, LLMs, Agentic AI, RAG, NLP, Prompt Engineering, Document Intelligence, Machine Learning
- languages (Languages): Python, C++, C, Java, JavaScript
- backend (Backend & Frontend): FastAPI, Flask, React, Streamlit, REST APIs
- databases (Databases & IoT): MySQL, Neo4j, MongoDB, Firebase, ESP32, IoT Systems
- tools (Cloud & Tools): Google Cloud, Vertex AI, Gemini, Git & GitHub, Blender, Figma, Vercel`

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'flyToPlanet',
      description: 'Zoom the 3D camera into one of the 8 project planets.',
      parameters: {
        type: 'object',
        properties: {
          projectId: {
            type: 'string',
            enum: ['diablogpt', 'raya', 'verityai', 'verity', 'aerosphere', 'calmr', 'calm-r', 'syneraos', 'synera-os', 'carbonfootprint', 'carbon-tracker', 'debrisx', 'debris-x'],
          },
        },
        required: ['projectId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'jumpToAct',
      description: 'Warp to an act: 0 Multiverse, 1 Milky Way, 2 Solar System, 3 Earth (Day/Night), 4 Act 05 Black Hole Skills, 5 Act 06 Contact.',
      parameters: {
        type: 'object',
        properties: { actIndex: { type: 'integer', minimum: 0, maximum: 5 } },
        required: ['actIndex'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'rotateEarthTo',
      description: 'Fly to Earth and rotate to Day Side (achievements) or Night Side (certifications).',
      parameters: {
        type: 'object',
        properties: { side: { type: 'string', enum: ['day', 'night'] } },
        required: ['side'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'focusIndiaCity',
      description: 'Zoom onto an India journey map pin (Kolkata, Chandigarh, Pune).',
      parameters: {
        type: 'object',
        properties: { cityName: { type: 'string' } },
        required: ['cityName'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'highlightSkillCluster',
      description: 'Fly to the Skill Galaxy and illuminate matching 3D skill stars.',
      parameters: {
        type: 'object',
        properties: {
          clusterName: { type: 'string', enum: ['ai', 'languages', 'backend', 'databases', 'tools'] },
          matchedSkills: { type: 'array', items: { type: 'string' } },
        },
        required: ['clusterName', 'matchedSkills'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'focusSatellite',
      description: 'Zoom into Low Earth Orbit beside an Achievement (Day) or Certification (Night) satellite.',
      parameters: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['achievement', 'credential'] },
          id: {
            type: 'string',
            enum: ['sih2025', 'hackoocto', 'sih2026', 'robofest', 'tekathon', 'rajyapuraskar', 'oci-ai', 'neo4j', 'vertex-ai', 'gemini-streamlit', 'deloitte', 'imt-5g', 'coursera-sql', 'ai-summit'],
          },
        },
        required: ['kind', 'id'],
      },
    },
  },
  {
    type: 'function',
    function: { name: 'openResumeDossier', description: 'Open the executive Resume dossier overlay.', parameters: { type: 'object', properties: {} } },
  },
  {
    type: 'function',
    function: { name: 'toggleAudio', description: 'Toggle the ambient soundtrack on or off.', parameters: { type: 'object', properties: {} } },
  },
]

const GEMINI_DECLARATIONS = TOOLS.map((t) => ({
  name: t.function.name,
  description: t.function.description,
  parameters: t.function.parameters,
}))

async function callGroq(message: string, apiKey: string): Promise<{ reply: string; toolCalls: ToolCall[] } | null> {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'llama-3.3-70b-versatile',
      temperature: 0.3,
      max_tokens: 320,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: message },
      ],
      tools: TOOLS,
      tool_choice: 'auto',
    }),
  })
  if (!res.ok) return null
  const json = (await res.json()) as {
    choices?: { message?: { content?: string | null; tool_calls?: { function?: { name?: string; arguments?: string } }[] } }[]
  }
  const msg = json.choices?.[0]?.message
  if (!msg) return null
  const toolCalls: ToolCall[] = []
  for (const tc of msg.tool_calls ?? []) {
    if (!tc.function?.name) continue
    try {
      toolCalls.push({ name: tc.function.name, args: tc.function.arguments ? JSON.parse(tc.function.arguments) : {} })
    } catch {
      toolCalls.push({ name: tc.function.name, args: {} })
    }
  }
  return { reply: (msg.content ?? '').trim(), toolCalls }
}

async function callGemini(message: string, apiKey: string): Promise<{ reply: string; toolCalls: ToolCall[] } | null> {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: 'user', parts: [{ text: message }] }],
      tools: [{ functionDeclarations: GEMINI_DECLARATIONS }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 320 },
    }),
  })
  if (!res.ok) return null
  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string; functionCall?: { name?: string; args?: Record<string, unknown> } }[] } }[]
  }
  const parts = json.candidates?.[0]?.content?.parts ?? []
  const toolCalls: ToolCall[] = []
  const texts: string[] = []
  for (const part of parts) {
    if (part.text) texts.push(part.text)
    if (part.functionCall?.name) toolCalls.push({ name: part.functionCall.name, args: part.functionCall.args ?? {} })
  }
  return { reply: texts.join(' ').trim(), toolCalls }
}

export default async function handler(
  req: { method?: string; body?: { message?: string } | string },
  res: { status: (code: number) => { json: (body: unknown) => void }; setHeader: (k: string, v: string) => void },
) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' })
    return
  }
  let message = ''
  try {
    const parsed = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
    message = String(parsed?.message ?? '').trim().slice(0, 1400)
  } catch {
    res.status(400).json({ error: 'Invalid JSON body' })
    return
  }
  if (!message) {
    res.status(400).json({ error: 'Message required' })
    return
  }

  const groqKey = process.env.GROQ_API_KEY
  const geminiKey = process.env.GEMINI_API_KEY
  if (!groqKey && !geminiKey) {
    res.status(200).json({ fallback: true, reason: 'no_api_key' })
    return
  }

  if (groqKey) {
    try {
      const result = await callGroq(message, groqKey)
      if (result) {
        res.status(200).json({ ...result, provider: 'groq' })
        return
      }
    } catch {
      // Fall through to Gemini or client fallback.
    }
  }

  if (geminiKey) {
    try {
      const result = await callGemini(message, geminiKey)
      if (result) {
        res.status(200).json({ ...result, provider: 'gemini' })
        return
      }
    } catch {
      // Fall through to client fallback.
    }
  }

  res.status(200).json({ fallback: true, reason: 'upstream_unavailable' })
}
