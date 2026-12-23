import { useEffect, useState } from 'react'

import { GITHUB_USERNAME, PROJECTS, type Project } from '../data/projects'

export type RepoMeta = {
  description?: string | null
  language?: string | null
  stars: number
  updatedAt: string
  liveUrl?: string | null
}

const CACHE_KEY = `universe-of-arunoday:gh:${GITHUB_USERNAME}`
const CACHE_TTL_MS = 1000 * 60 * 30 // 30 minutes

type CachedPayload = {
  ts: number
  repos: Record<string, RepoMeta>
}

function readCache(): Record<string, RepoMeta> | null {
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as CachedPayload
    if (!parsed || Date.now() - parsed.ts > CACHE_TTL_MS) return null
    return parsed.repos
  } catch {
    return null
  }
}

function writeCache(repos: Record<string, RepoMeta>) {
  try {
    const payload: CachedPayload = { ts: Date.now(), repos }
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload))
  } catch {
    // Storage may be unavailable; static fallbacks keep the UI intact.
  }
}

export function formatUpdatedDate(iso?: string | null) {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric' }).format(date)
}

/**
 * Hydrates GitHub metadata (stars, language, updated date, homepage) for the
 * linked repos in `src/data/projects.ts` with instant static fallback.
 */
export function useGitHubMeta(): Record<string, RepoMeta> {
  const [meta, setMeta] = useState<Record<string, RepoMeta>>(() => {
    const seed: Record<string, RepoMeta> = {}
    for (const p of PROJECTS) {
      if (!p.githubRepo) continue
      seed[p.githubRepo.toLowerCase()] = {
        description: p.description,
        language: p.language ?? null,
        stars: p.stars ?? 0,
        updatedAt: p.updatedAt ?? '',
        liveUrl: p.liveUrl || null,
      }
    }
    return seed
  })

  useEffect(() => {
    const cached = readCache()
    if (cached) {
      setMeta((prev) => ({ ...prev, ...cached }))
      return
    }
    let alive = true
    fetch(`https://api.github.com/users/${GITHUB_USERNAME}/repos?sort=updated&per_page=100`, {
      headers: { Accept: 'application/vnd.github+json' },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((rows) => {
        if (!alive || !Array.isArray(rows)) return
        const next: Record<string, RepoMeta> = {}
        for (const r of rows) {
          if (!r || typeof r.name !== 'string') continue
          next[r.name.toLowerCase()] = {
            description: typeof r.description === 'string' ? r.description : null,
            language: typeof r.language === 'string' ? r.language : null,
            stars: typeof r.stargazers_count === 'number' ? r.stargazers_count : 0,
            updatedAt: typeof r.pushed_at === 'string' ? r.pushed_at : '',
            liveUrl: typeof r.homepage === 'string' && r.homepage ? r.homepage : null,
          }
        }
        writeCache(next)
        setMeta((prev) => ({ ...prev, ...next }))
      })
      .catch(() => {
        // Offline or rate-limited: static metadata stays visible.
      })
    return () => {
      alive = false
    }
  }, [])

  return meta
}

export function getProjectMeta(project: Project, metaMap: Record<string, RepoMeta>): RepoMeta | null {
  if (!project.githubRepo) return null
  return metaMap[project.githubRepo.toLowerCase()] ?? {
    description: project.description,
    language: project.language ?? null,
    stars: project.stars ?? 0,
    updatedAt: project.updatedAt ?? '',
    liveUrl: project.liveUrl || null,
  }
}
