export { PROJECTS, type PlanetKind, type PlanetVisual, type Project, type StatusGroup } from './data/projects'
export { INDIA_LOCATIONS, type CityEvent, type IndiaLocation, type IndiaLocationType } from './data/indiaLocations'

export const SITE = {
  name: 'Arunoday Banerjee',
  shortName: 'Arunoday',
  title: 'The Universe of Arunoday',
  role: 'Computer Science Engineer · AI & Software Developer',
  tagline: 'Building intelligent systems beyond conventional boundaries.',
  email: 'arunodaybanerjee66@gmail.com',
  location: 'Kolkata, West Bengal, India',
  coordinates: '22.5726° N · 88.3639° E',
  linkedin: 'https://www.linkedin.com/in/arunoday-banerjee/',
  github: 'https://github.com/Anogh597345',
  codolio: 'https://codolio.com/profile/Anogh5973',
  bio: 'Computer Science engineer focused on AI-native systems, autonomous workflows, and full-stack software. I turn ambitious ideas into working products at the intersection of Generative AI, human-computer interaction, and connected hardware.',
  closing: 'The universe is vast. The possibilities are limitless.',
}

export const NAV_ITEMS = [
  { id: 'origin', label: 'Home', station: 0 },
  { id: 'about', label: 'About', station: 1 },
  { id: 'projects', label: 'Projects', station: 2 },
  { id: 'achievements', label: 'Achievements', station: 3 },
  { id: 'skills', label: 'Skills', station: 7 },
  { id: 'contact', label: 'Contact', station: 8 },
] as const

export const STATIONS = [
  { id: 'origin', index: '01', scene: 'Multiverse', nav: 'Home' },
  { id: 'about', index: '02', scene: 'Milky Way', nav: 'About' },
  { id: 'projects', index: '03', scene: 'Solar System', nav: 'Projects' },
  { id: 'achievements', index: '04', scene: 'Earth · Day', nav: 'Achievements' },
  { id: 'certifications', index: '05', scene: 'Earth · Night', nav: 'Certifications' },
  { id: 'india', index: '06', scene: 'India Map', nav: 'India' },
  { id: 'kolkata', index: '07', scene: 'Kolkata', nav: 'Kolkata' },
  { id: 'skills', index: '08', scene: 'Skill Galaxy', nav: 'Skills' },
  { id: 'contact', index: '09', scene: 'Contact', nav: 'Contact' },
] as const

export type Achievement = {
  id: string
  title: string
  short: string
  year: string
  accent: string
  description: string
  meta: { label: string; value: string }[]
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'sih2025',
    title: 'Smart India Hackathon 2025 — National Winner',
    short: 'SIH 2025',
    year: '2025',
    accent: '#ffb45c',
    description:
      'National winner of the Smart India Hackathon 2025 Hardware Edition with Team Optivis. Grand Finale at MIT ADT University, Pune.',
    meta: [
      { label: 'Team', value: 'Optivis' },
      { label: 'Edition', value: 'Hardware Edition' },
      { label: 'Problem statement', value: 'SIH2025215' },
      { label: 'Grand Finale', value: 'MIT ADT University, Pune' },
      { label: 'Prize', value: '₹1,50,000' },
    ],
  },
  {
    id: 'hackoocto',
    title: 'Hack-O-Octo 3.0 — Jury Award Winner',
    short: 'Hack-O-Octo 3.0',
    year: 'Winner',
    accent: '#7dd3fc',
    description: 'Jury Award winner, recognised for the best project idea with strong innovation and feasibility.',
    meta: [
      { label: 'Award', value: 'Jury Award' },
      { label: 'Criteria', value: 'Best project idea: innovation and feasibility' },
      { label: 'Event', value: 'Hack-O-Octo 3.0' },
    ],
  },
  {
    id: 'sih2026',
    title: 'Smart India Hackathon 2026 — Mentor',
    short: 'SIH 2026',
    year: '2026',
    accent: '#6ee7ff',
    description: 'Mentoring three competing teams for Smart India Hackathon 2026.',
    meta: [
      { label: 'Role', value: 'Mentor' },
      { label: 'Teams', value: 'Three competing teams' },
      { label: 'Edition', value: 'SIH 2026' },
    ],
  },
  {
    id: 'robofest',
    title: 'RoboFest 6.2 — Mentor',
    short: 'RoboFest 6.2',
    year: 'Mentor',
    accent: '#c084fc',
    description:
      'Mentored a student team on a sewage-cleaning robotics project. The project won at RoboFest 6.2.',
    meta: [
      { label: 'Role', value: 'Mentor' },
      { label: 'Project', value: 'Sewage-cleaning robotics' },
      { label: 'Outcome', value: 'Winner at RoboFest 6.2' },
    ],
  },
  {
    id: 'tekathon',
    title: 'TEKATHON 5.0 — Winner',
    short: 'TEKATHON 5.0',
    year: 'Winner',
    accent: '#7dd3fc',
    description: 'Internal hackathon winner with Team Ballistics.',
    meta: [
      { label: 'Team', value: 'Ballistics' },
      { label: 'Result', value: 'Internal hackathon winner' },
    ],
  },
  {
    id: 'rajyapuraskar',
    title: 'Rajya Puraskar — State Award',
    short: 'Rajya Puraskar',
    year: 'State Award',
    accent: '#ffb45c',
    description: 'State award from Bharat Scouts for leadership and community service.',
    meta: [
      { label: 'Award', value: 'Rajya Puraskar' },
      { label: 'Organisation', value: 'Bharat Scouts' },
      { label: 'Recognised for', value: 'Leadership and community service' },
    ],
  },
]

export type Credential = {
  id: string
  short: string
  title: string
  issuer: string
  year: string
}

export const CREDENTIALS: Credential[] = [
  { id: 'oci-ai', short: 'OCI AI', title: 'Oracle Cloud Infrastructure (OCI) AI Foundations Associate', issuer: 'Oracle', year: '2025' },
  { id: 'neo4j', short: 'Neo4j Pro', title: 'Neo4j Certified Professional', issuer: 'Graph Academy', year: 'Certification' },
  { id: 'vertex-ai', short: 'Vertex AI', title: 'Prompt Design in Vertex AI', issuer: 'Google Cloud', year: 'Course' },
  {
    id: 'gemini-streamlit',
    short: 'Gemini Apps',
    title: 'Develop GenAI Apps with Gemini & Streamlit',
    issuer: 'Google Cloud',
    year: 'Course · plus Arcade, Gemini / Imagen badges',
  },
  { id: 'deloitte', short: 'Deloitte', title: 'Data Analytics Job Simulation', issuer: 'Deloitte Australia · Forage', year: 'Job simulation' },
  { id: 'imt-5g', short: '5G Networks', title: '5G Network Fundamentals', issuer: 'Institut Mines-Télécom', year: 'Course' },
  { id: 'coursera-sql', short: 'SQL / Data', title: 'Databases and SQL for Data Science with Python', issuer: 'Coursera', year: 'Course' },
  {
    id: 'ai-summit',
    short: 'Impact AI',
    title: 'Student Delegate — India Impact AI Summit · Participant — Google Agentic Day',
    issuer: 'India Impact AI Summit · Google',
    year: 'Programs',
  },
]

export type SkillGroup = {
  id: string
  label: string
  short: string
  color: string
  items: string[]
}

export const SKILL_GROUPS: SkillGroup[] = [
  {
    id: 'ai',
    label: 'AI & ML',
    short: 'AI & ML',
    color: '#c084fc',
    items: [
      'Generative AI',
      'LLMs',
      'Agentic AI',
      'RAG',
      'NLP',
      'Prompt Engineering',
      'Document Intelligence',
      'Machine Learning',
    ],
  },
  {
    id: 'languages',
    label: 'Languages',
    short: 'Languages',
    color: '#6ee7ff',
    items: ['Python', 'C++', 'C', 'Java', 'JavaScript'],
  },
  {
    id: 'backend',
    label: 'Backend & Frontend',
    short: 'Backend & Frontend',
    color: '#5eead4',
    items: ['FastAPI', 'Flask', 'React', 'Streamlit', 'REST APIs'],
  },
  {
    id: 'databases',
    label: 'Databases & IoT',
    short: 'Databases & IoT',
    color: '#93c5fd',
    items: ['MySQL', 'Neo4j', 'MongoDB', 'Firebase', 'ESP32', 'IoT Systems'],
  },
  {
    id: 'tools',
    label: 'Cloud & Tools',
    short: 'Cloud & Tools',
    color: '#fbbf24',
    items: ['Google Cloud', 'Vertex AI', 'Gemini', 'Git & GitHub', 'Blender', 'Figma', 'Vercel'],
  },
]

export const INTERESTS = [
  'Generative AI',
  'Agentic AI',
  'Autonomous Workflows',
  'AI-Native Systems',
  'Human–Computer Interaction',
  'Full-Stack Software',
  'Connected Hardware',
  'Document Intelligence',
]

export const LANGUAGES = [
  { name: 'English', level: 'Fluent', dots: 5 },
  { name: 'Hindi', level: '', dots: 0 },
  { name: 'Bengali', level: '', dots: 0 },
  { name: 'Japanese', level: 'Basic', dots: 2 },
]

export const EDUCATION = {
  university: 'Chandigarh University',
  degree: 'B.E.',
  branch: 'Computer Science and Engineering',
  years: '2023–2027',
  school: 'Kendriya Vidyalaya, Salt Lake, Kolkata',
  schoolYears: '2010–2023',
}
