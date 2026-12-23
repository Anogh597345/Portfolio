import { useCallback, useEffect, useRef, useState } from 'react'

import { journeyState } from '../three/journeyState'

/**
 * Narration track. Put your ElevenLabs MP3 at `public/audio/first-contact.mp3`
 * (served as `/audio/first-contact.mp3`) or change this path.
 * It plays when the visitor presses "Enter the Universe"; the music ducks while
 * it plays and returns when it ends.
 */
export const VOICEOVER_AUDIO_URL: string = '/audio/first-contact.mp3'

// A fully procedural deep-space sound engine. No audio files are loaded: a
// D-minor organ-like pad, a slow sub-bass drone, shimmering arpeggio swells,
// convolution reverb, scroll whooshes and cinematic sub drops are all built
// from Web Audio oscillators, filters and generated buffers.
// It starts only from the entry gate, because browsers block Web Audio until
// a user gesture.
type Chord = { pad: number[]; sub: number }

const CHORDS: Chord[] = [
  { pad: [146.83, 174.61, 220.0, 293.66], sub: 36.71 }, // 0 · Dm · Multiverse
  { pad: [116.54, 146.83, 174.61, 233.08], sub: 29.14 }, // 1 · Bb · Milky Way
  { pad: [130.81, 174.61, 220.0, 261.63], sub: 32.7 }, // 2 · F · Solar System
  { pad: [130.81, 164.81, 196.0, 261.63], sub: 32.7 }, // 3 · C · Earth Day
  { pad: [110.0, 146.83, 196.0, 220.0], sub: 27.5 }, // 4 · Am7 · Earth Night
  { pad: [98.0, 146.83, 196.0, 233.08], sub: 24.5 }, // 5 · Gm · India
  { pad: [110.0, 164.81, 196.0, 277.18], sub: 27.5 }, // 6 · A · Kolkata
  { pad: [146.83, 174.61, 220.0, 349.23], sub: 36.71 }, // 7 · Dm add9 · Skill Galaxy
  { pad: [73.42, 110.0, 146.83, 220.0], sub: 24.5 }, // 8 · Deep hush · Contact
]

const D_MINOR_ARP = [293.66, 349.23, 440.0, 523.25, 587.33, 698.46]
const STORAGE_KEY = 'universe-of-arunoday:sound'
const MASTER_LEVEL = 0.55

type Engine = {
  ctx: AudioContext
  master: GainNode
  music: GainNode
  pads: OscillatorNode[]
  sub: OscillatorNode
  reverb: ConvolverNode
  whooshFilter: BiquadFilterNode
  whooshGain: GainNode
  arpTimer: number
  lastScroll: number
  lastScrollTime: number
}

function readMuted() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === 'muted'
  } catch {
    return false
  }
}

function writeMuted(muted: boolean) {
  try {
    window.localStorage.setItem(STORAGE_KEY, muted ? 'muted' : 'on')
  } catch {
    // Storage can be blocked; sound still works for this visit.
  }
}

/** A decaying noise impulse gives the scene its long hall reverb. */
function createImpulse(ctx: AudioContext) {
  const seconds = 4.2
  const length = Math.floor(ctx.sampleRate * seconds)
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel)
    let last = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      last = (last + 0.05 * white) / 1.05
      data[i] = last * Math.pow(1 - i / length, 2.6)
    }
  }
  return impulse
}

export function useAmbientAudio(station: number) {
  const [muted, setMuted] = useState(readMuted)
  const mutedRef = useRef(muted)
  const stationRef = useRef(station)
  const engineRef = useRef<Engine | null>(null)
  const duckRef = useRef(1)
  const voiceRef = useRef<HTMLAudioElement | null>(null)

  const fade = useCallback((engine: Engine, target: number, seconds = 0.35) => {
    const now = engine.ctx.currentTime
    engine.master.gain.cancelScheduledValues(now)
    engine.master.gain.setTargetAtTime(target, now, seconds)
  }, [])

  const applyMusicGain = useCallback((engine: Engine, seconds = 0.4) => {
    const now = engine.ctx.currentTime
    engine.music.gain.cancelScheduledValues(now)
    engine.music.gain.setTargetAtTime(duckRef.current, now, seconds)
  }, [])

  const chime = useCallback((freq = 523.25) => {
    const engine = engineRef.current
    if (!engine || mutedRef.current) return
    const { ctx, music, reverb } = engine
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq, now)
    osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.22)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.035)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.8)
    osc.connect(gain)
    gain.connect(music)
    gain.connect(reverb)
    osc.start(now)
    osc.stop(now + 1.9)
  }, [])

  const subDrop = useCallback(
    (engine: Engine) => {
      if (mutedRef.current) return
      const { ctx, music, reverb } = engine
      const now = ctx.currentTime
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(82, now)
      osc.frequency.exponentialRampToValueAtTime(26, now + 1.5)
      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.0001, now)
      gain.gain.exponentialRampToValueAtTime(0.34, now + 0.06)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6)
      osc.connect(gain)
      gain.connect(music)
      gain.connect(reverb)
      osc.start(now)
      osc.stop(now + 2.7)
      chime(146.83)
    },
    [chime],
  )

  /**
   * Create or resume the AudioContext and fade the master bus from silence.
   * Call this synchronously from a click handler so the browser unlocks audio.
   */
  const ensureEngine = useCallback(
    async (fadeSeconds = 2): Promise<Engine | null> => {
      if (engineRef.current) {
        const engine = engineRef.current
        if (engine.ctx.state === 'suspended') {
          try {
            await engine.ctx.resume()
          } catch {
            // The browser may still refuse until the next gesture.
          }
        }
        if (!mutedRef.current) {
          const now = engine.ctx.currentTime
          engine.master.gain.cancelScheduledValues(now)
          engine.master.gain.setValueAtTime(engine.master.gain.value, now)
          engine.master.gain.linearRampToValueAtTime(MASTER_LEVEL, now + fadeSeconds)
        }
        return engine
      }
      const AudioCtor =
        window.AudioContext ??
        (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtor) return null

      let ctx: AudioContext
      try {
        ctx = new AudioCtor()
      } catch {
        return null
      }

      const master = ctx.createGain()
      master.gain.value = 0
      master.connect(ctx.destination)

      // Music bus: ducking lowers this node without touching the master fade.
      const music = ctx.createGain()
      music.gain.value = 1
      music.connect(master)

      // Convolution reverb send.
      const reverb = ctx.createConvolver()
      reverb.buffer = createImpulse(ctx)
      const reverbGain = ctx.createGain()
      reverbGain.gain.value = 0.32
      reverb.connect(reverbGain)
      reverbGain.connect(music)

      const chord = CHORDS[stationRef.current] ?? CHORDS[0]!

      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.value = 420
      filter.Q.value = 0.9

      const padGain = ctx.createGain()
      padGain.gain.value = 0.075
      filter.connect(padGain)
      padGain.connect(music)
      padGain.connect(reverb)

      // Warm pipe-organ-like pad: a sine fundamental, a triangle octave and a
      // soft fifth voice, all slightly detuned for movement.
      const pads: OscillatorNode[] = chord.pad.map((freq, index) => {
        const osc = ctx.createOscillator()
        osc.type = index % 2 === 0 ? 'triangle' : 'sine'
        osc.frequency.value = freq
        osc.detune.value = [-6, 4, -3, 7][index] ?? 0
        const g = ctx.createGain()
        g.gain.value = index === 0 ? 0.5 : index === 3 ? 0.22 : 0.32
        osc.connect(g)
        g.connect(filter)
        osc.start()
        return osc
      })

      // Slow filter and gain LFOs make the pad breathe.
      const filterLfo = ctx.createOscillator()
      filterLfo.frequency.value = 0.05
      const filterLfoGain = ctx.createGain()
      filterLfoGain.gain.value = 110
      filterLfo.connect(filterLfoGain)
      filterLfoGain.connect(filter.frequency)
      filterLfo.start()

      const gainLfo = ctx.createOscillator()
      gainLfo.frequency.value = 0.08
      const gainLfoGain = ctx.createGain()
      gainLfoGain.gain.value = 0.02
      gainLfo.connect(gainLfoGain)
      gainLfoGain.connect(padGain.gain)
      gainLfo.start()

      // Slow-breathing sub-bass drone.
      const sub = ctx.createOscillator()
      sub.type = 'sine'
      sub.frequency.value = chord.sub
      const subGain = ctx.createGain()
      subGain.gain.value = 0.16
      const subLfo = ctx.createOscillator()
      subLfo.frequency.value = 0.07
      const subLfoGain = ctx.createGain()
      subLfoGain.gain.value = 0.05
      subLfo.connect(subLfoGain)
      subLfoGain.connect(subGain.gain)
      subLfo.start()
      sub.connect(subGain)
      subGain.connect(music)
      sub.start()

      // Filtered cosmic wind, reused for scroll whooshes.
      const length = Math.floor(ctx.sampleRate * 3)
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
      const data = buffer.getChannelData(0)
      let last = 0
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1
        last = (last + 0.02 * white) / 1.02
        data[i] = last * 3.2
      }
      const noise = ctx.createBufferSource()
      noise.buffer = buffer
      noise.loop = true
      const noiseFilter = ctx.createBiquadFilter()
      noiseFilter.type = 'bandpass'
      noiseFilter.frequency.value = 280
      noiseFilter.Q.value = 0.6
      const noiseGain = ctx.createGain()
      noiseGain.gain.value = 0.04
      noise.connect(noiseFilter)
      noiseFilter.connect(noiseGain)
      noiseGain.connect(music)
      noise.start()

      // Dedicated whoosh voice: silence until scroll velocity opens it.
      const whooshSource = ctx.createBufferSource()
      whooshSource.buffer = buffer
      whooshSource.loop = true
      const whooshFilter = ctx.createBiquadFilter()
      whooshFilter.type = 'bandpass'
      whooshFilter.frequency.value = 520
      whooshFilter.Q.value = 1.1
      const whooshGain = ctx.createGain()
      whooshGain.gain.value = 0
      whooshSource.connect(whooshFilter)
      whooshFilter.connect(whooshGain)
      whooshGain.connect(music)
      whooshGain.connect(reverb)
      whooshSource.start()

      const engine: Engine = {
        ctx,
        master,
        music,
        pads,
        sub,
        reverb,
        whooshFilter,
        whooshGain,
        arpTimer: 0,
        lastScroll: window.scrollY,
        lastScrollTime: performance.now(),
      }

      // Delicate shimmering arpeggio swells in D minor.
      const scheduleArp = () => {
        if (!engineRef.current) return
        if (!mutedRef.current) {
          const now = ctx.currentTime
          const note = D_MINOR_ARP[Math.floor(Math.random() * D_MINOR_ARP.length)] ?? 440
          const osc = ctx.createOscillator()
          osc.type = 'sine'
          osc.frequency.value = note
          const g = ctx.createGain()
          g.gain.setValueAtTime(0.0001, now)
          g.gain.exponentialRampToValueAtTime(0.028, now + 0.5)
          g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4)
          osc.connect(g)
          g.connect(reverb)
          g.connect(music)
          osc.start(now)
          osc.stop(now + 3.5)
        }
        engine.arpTimer = window.setTimeout(scheduleArp, 3800 + Math.random() * 3600)
      }
      engine.arpTimer = window.setTimeout(scheduleArp, 2200)

      engineRef.current = engine
      try {
        await ctx.resume()
      } catch {
        // It will resume on the next gesture.
      }
      // Fade in from silence to avoid an audible click.
      const now = ctx.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(0, now)
      master.gain.linearRampToValueAtTime(mutedRef.current ? 0 : MASTER_LEVEL, now + fadeSeconds)
      return engine
    },
    [],
  )

  /** Play a narration track and duck the music until it finishes. */
  const playVoiceover = useCallback(
    (url: string = VOICEOVER_AUDIO_URL) => {
      const engine = engineRef.current
      if (!url || !engine || mutedRef.current) return
      voiceRef.current?.pause()
      const audio = new Audio(url)
      audio.preload = 'auto'
      voiceRef.current = audio
      const source = engine.ctx.createMediaElementSource(audio)
      const voiceGain = engine.ctx.createGain()
      voiceGain.gain.value = 0.95
      source.connect(voiceGain)
      voiceGain.connect(engine.ctx.destination)
      const restore = () => {
        duckRef.current = 1
        applyMusicGain(engine, 0.8)
      }
      audio.addEventListener('ended', restore)
      audio.addEventListener('pause', restore)
      duckRef.current = 0.3
      applyMusicGain(engine, 0.3)
      void audio.play().catch(restore)
    },
    [applyMusicGain],
  )

  /** "Enter the Universe": unlock audio, fade in over 2 s, then play narration. */
  const enter = useCallback(async () => {
    mutedRef.current = false
    setMuted(false)
    writeMuted(false)
    const engine = await ensureEngine(2)
    if (!engine) return
    chime(293.66)
    if (VOICEOVER_AUDIO_URL) playVoiceover(VOICEOVER_AUDIO_URL)
  }, [chime, ensureEngine, playVoiceover])

  /** "Skip intro": enter quietly. Sound stays off until the visitor turns it on. */
  const skip = useCallback(() => {
    mutedRef.current = true
    setMuted(true)
    const engine = engineRef.current
    if (!engine) return
    fade(engine, 0, 0.2)
    voiceRef.current?.pause()
  }, [fade])

  const toggle = useCallback(() => {
    const nextMuted = !mutedRef.current
    mutedRef.current = nextMuted
    setMuted(nextMuted)
    writeMuted(nextMuted)
    if (nextMuted) {
      const engine = engineRef.current
      if (engine) fade(engine, 0, 0.18)
      voiceRef.current?.pause()
      return
    }
    void ensureEngine(0.8).then((engine) => {
      if (!engine || mutedRef.current) return
      fade(engine, MASTER_LEVEL, 0.35)
      chime(659.25)
    })
  }, [chime, ensureEngine, fade])

  // Scroll velocity opens the whoosh voice, then it closes as motion settles.
  useEffect(() => {
    let raf = 0
    const loop = () => {
      const engine = engineRef.current
      if (engine && !mutedRef.current) {
        const now = performance.now()
        const y = window.scrollY
        const dt = Math.max(16, now - engine.lastScrollTime)
        const velocity = Math.abs(y - engine.lastScroll) / dt
        engine.lastScroll = y
        engine.lastScrollTime = now
        const target = Math.min(0.16, velocity * 0.05)
        engine.whooshGain.gain.setTargetAtTime(target, engine.ctx.currentTime, 0.25)
        engine.whooshFilter.frequency.setTargetAtTime(420 + Math.min(900, velocity * 900), engine.ctx.currentTime, 0.25)
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  /** Crisp ~0.45s filter sweep synced with hyperspace chapter jumps. */
  const warpWhoosh = useCallback(() => {
    const engine = engineRef.current
    if (!engine || mutedRef.current) return
    const { ctx, whooshFilter, whooshGain } = engine
    const now = ctx.currentTime
    whooshFilter.frequency.cancelScheduledValues(now)
    whooshFilter.frequency.setValueAtTime(1250, now)
    whooshFilter.frequency.exponentialRampToValueAtTime(320, now + 0.5)
    whooshGain.gain.cancelScheduledValues(now)
    whooshGain.gain.setValueAtTime(0.001, now)
    whooshGain.gain.linearRampToValueAtTime(0.16, now + 0.08)
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55)
  }, [])

  /** Soft ascending harmonic shimmer swell synced with the Kolkata dive white-out flash. */
  const whiteFlashSwell = useCallback(() => {
    const engine = engineRef.current
    if (!engine || mutedRef.current) return
    const { ctx, music, reverb, whooshFilter, whooshGain } = engine
    const now = ctx.currentTime
    // Ascending airy rush
    whooshFilter.frequency.cancelScheduledValues(now)
    whooshFilter.frequency.setValueAtTime(260, now)
    whooshFilter.frequency.exponentialRampToValueAtTime(2400, now + 0.55)
    whooshFilter.frequency.exponentialRampToValueAtTime(420, now + 1.45)
    whooshGain.gain.cancelScheduledValues(now)
    whooshGain.gain.setValueAtTime(0.001, now)
    whooshGain.gain.linearRampToValueAtTime(0.14, now + 0.42)
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5)
    // Luminous D-chord ascending shimmer
    ;[293.66, 440, 587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq * 0.96, now + idx * 0.05)
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.45 + idx * 0.06)
      const g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, now)
      g.gain.exponentialRampToValueAtTime(0.032 / (idx * 0.4 + 1), now + 0.42)
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.9)
      osc.connect(g)
      g.connect(music)
      g.connect(reverb)
      osc.start(now)
      osc.stop(now + 2.0)
    })
  }, [])

  useEffect(() => {
    journeyState.warpHook = warpWhoosh
    journeyState.flashHook = whiteFlashSwell
    return () => {
      if (journeyState.warpHook === warpWhoosh) journeyState.warpHook = null
      if (journeyState.flashHook === whiteFlashSwell) journeyState.flashHook = null
    }
  }, [warpWhoosh, whiteFlashSwell])

  /** Subtle filter sweep for the Earth Day ↔ Night sunset terminator rotation. */
  const earthSweep = useCallback(() => {
    const engine = engineRef.current
    if (!engine || mutedRef.current) return
    const { ctx, whooshFilter, whooshGain } = engine
    const now = ctx.currentTime
    whooshFilter.frequency.cancelScheduledValues(now)
    whooshFilter.frequency.setValueAtTime(240, now)
    whooshFilter.frequency.exponentialRampToValueAtTime(920, now + 0.7)
    whooshFilter.frequency.exponentialRampToValueAtTime(280, now + 1.8)
    whooshGain.gain.cancelScheduledValues(now)
    whooshGain.gain.setValueAtTime(0.001, now)
    whooshGain.gain.linearRampToValueAtTime(0.11, now + 0.55)
    whooshGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9)
  }, [])

  /** Deep sub-bass gravity swell that collapses into eerie stillness at Contact. */
  const blackHoleSwell = useCallback(() => {
    const engine = engineRef.current
    if (!engine || mutedRef.current) return
    const { ctx, music, reverb } = engine
    const now = ctx.currentTime
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(58, now)
    osc.frequency.exponentialRampToValueAtTime(24, now + 2.8)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(0.32, now + 0.45)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 3.4)
    osc.connect(gain)
    gain.connect(music)
    gain.connect(reverb)
    osc.start(now)
    osc.stop(now + 3.5)
  }, [])

  // Glide the chord when the visitor travels to a new station.
  useEffect(() => {
    stationRef.current = station
    const engine = engineRef.current
    if (!engine) return
    const chord = CHORDS[station] ?? CHORDS[0]!
    engine.pads.forEach((osc, index) => {
      osc.frequency.setTargetAtTime(chord.pad[index] ?? chord.pad[0]!, engine.ctx.currentTime, 1.4)
    })
    engine.sub.frequency.setTargetAtTime(chord.sub, engine.ctx.currentTime, 1.6)
    if (station === 0 || station === 3) subDrop(engine)
    if (station === 4) earthSweep()
    if (station === 8) {
      blackHoleSwell()
      fade(engine, mutedRef.current ? 0 : MASTER_LEVEL * 0.14, 1.6)
    } else if (!mutedRef.current) {
      fade(engine, MASTER_LEVEL, 0.8)
    }
  }, [station, subDrop, earthSweep, blackHoleSwell, fade])

  useEffect(() => {
    return () => {
      const engine = engineRef.current
      engineRef.current = null
      voiceRef.current?.pause()
      if (!engine) return
      const ctx = engine.ctx
      window.clearTimeout(engine.arpTimer)
      try {
        engine.pads.forEach((osc) => osc.stop())
        engine.sub.stop()
        void ctx.close()
      } catch {
        // Already closed.
      }
    }
  }, [])

  return { muted, enter, skip, toggle, chime, earthSweep, playVoiceover }
}
