import { useMemo } from 'react'

export function detectLowPower() {
  if (typeof window === 'undefined') return false
  const nav = navigator as Navigator & { deviceMemory?: number }
  const cores = nav.hardwareConcurrency ?? 8
  const memory = nav.deviceMemory ?? 8
  const coarse = window.matchMedia('(pointer: coarse)').matches
  return cores <= 4 || memory <= 4 || coarse || window.innerWidth < 768
}

export function useLowPower() {
  return useMemo(detectLowPower, [])
}
