import { useEffect, useRef } from 'react'

import { useLowPower } from '../three/quality'

/**
 * Lightweight seamless deep-space loop (NASA/STScI Cosmic Reef flyby, cut into
 * a crossfaded 12 s loop). It sits over the 3D canvas with a screen blend at
 * low opacity, fades in at the Multiverse station, and is skipped on low-power
 * or reduced-motion devices.
 */
export function DeepSpaceBackdrop({ active }: { active: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const lowPower = useLowPower()
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const enabled = !lowPower && !reduced

  useEffect(() => {
    if (!enabled) return
    const video = videoRef.current
    if (!video) return
    video.muted = true
    if (active) {
      const played = video.play()
      if (played && typeof played.catch === 'function') played.catch(() => {})
    } else {
      video.pause()
    }
  }, [active, enabled])

  if (!enabled) return null

  return (
    <div className={`deep-space-video${active ? ' is-active' : ''}`} aria-hidden="true">
      <video ref={videoRef} autoPlay muted loop playsInline preload="metadata" tabIndex={-1}>
        <source src="/video/deep-space-loop.webm" type="video/webm" />
        <source src="/video/deep-space-loop.mp4" type="video/mp4" />
      </video>
    </div>
  )
}
