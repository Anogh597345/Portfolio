import { useEffect, useRef } from 'react'

type Particle = {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  size: number
  color: string
}

const TAU = Math.PI * 2
const COLORS = ['125,227,255', '186,156,255', '255,191,117', '255,255,255']

/**
 * A soft gravitational cursor: a small ring, orbiting motes and dust that is
 * pulled toward the pointer. It is disabled for touch and reduced motion.
 */
export function GravitationalCursor({ enabled }: { enabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const fine = window.matchMedia('(pointer: fine)').matches
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const root = document.documentElement
    if (!enabled || !fine || reduced) {
      root.classList.remove('has-gravity-cursor')
      return
    }
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    root.classList.add('has-gravity-cursor')
    let w = window.innerWidth
    let h = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)
    let raf = 0
    let last = performance.now()
    let ringScale = 1
    let seen = false
    let domHover = false

    const mouse = { x: -100, y: -100 }
    const prev = { x: -100, y: -100 }
    const particles: Particle[] = []

    const resize = () => {
      w = window.innerWidth
      h = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(w * dpr)
      canvas.height = Math.floor(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const spawn = (count: number, burst = false) => {
      const travelX = mouse.x - prev.x
      const travelY = mouse.y - prev.y
      for (let i = 0; i < count; i++) {
        if (particles.length > 110) particles.shift()
        const angle = Math.random() * TAU
        const radius = burst ? 5 + Math.random() * 17 : 3 + Math.random() * 10
        particles.push({
          x: mouse.x + Math.cos(angle) * radius,
          y: mouse.y + Math.sin(angle) * radius,
          vx: Math.cos(angle) * (burst ? 1.7 : 0.3) + (Math.random() - 0.5) * 0.5 - travelX * 0.03,
          vy: Math.sin(angle) * (burst ? 1.7 : 0.3) + (Math.random() - 0.5) * 0.5 - travelY * 0.03,
          life: 0,
          maxLife: burst ? 0.75 + Math.random() * 0.6 : 0.45 + Math.random() * 0.55,
          size: (burst ? 1.2 : 0.6) + Math.random() * 1.3,
          color: COLORS[Math.floor(Math.random() * COLORS.length)] ?? COLORS[0]!,
        })
      }
    }

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      mouse.x = event.clientX
      mouse.y = event.clientY
      if (!seen) {
        seen = true
        prev.x = mouse.x
        prev.y = mouse.y
        return
      }
      const dx = mouse.x - prev.x
      const dy = mouse.y - prev.y
      const distance = Math.hypot(dx, dy)
      if (distance > 0.7) spawn(Math.min(4, 1 + Math.floor(distance / 7)))
      prev.x = mouse.x
      prev.y = mouse.y
    }

    const onOver = (event: PointerEvent) => {
      const target = event.target
      domHover =
        target instanceof Element &&
        Boolean(target.closest('button, a, [role="button"], input, textarea, select, .planet-label, .skill-label, .skill-celestial-label, .constellation-label'))
    }

    const onDown = () => {
      if (seen) spawn(14, true)
    }

    const onLeave = () => {
      seen = false
      mouse.x = -100
      mouse.y = -100
    }

    const draw = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      ctx.clearRect(0, 0, w, h)

      if (seen) {
        const hovering = domHover || root.classList.contains('is-hovering-3d')
        ringScale += ((hovering ? 1.55 : 1) - ringScale) * Math.min(1, dt * 11)

        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i]
          if (!p) continue
          p.life += dt
          if (p.life >= p.maxLife) {
            particles.splice(i, 1)
            continue
          }
          const dx = mouse.x - p.x
          const dy = mouse.y - p.y
          const pull = 520 / (dx * dx + dy * dy + 140)
          p.vx += dx * pull * dt
          p.vy += dy * pull * dt
          p.x += p.vx * dt * 60
          p.y += p.vy * dt * 60
          p.vx *= 1 - 1.1 * dt
          p.vy *= 1 - 1.1 * dt
          const alpha = (1 - p.life / p.maxLife) * 0.88
          ctx.shadowBlur = 9
          ctx.shadowColor = `rgba(${p.color},${alpha})`
          ctx.fillStyle = `rgba(${p.color},${alpha})`
          ctx.beginPath()
          ctx.arc(p.x, p.y, p.size, 0, TAU)
          ctx.fill()
        }
        ctx.shadowBlur = 0

        const t = now / 1000
        for (let k = 0; k < 3; k++) {
          const angle = t * (0.95 + k * 0.35) + k * 2.09
          const radius = 18 * ringScale + Math.sin(t * 1.4 + k) * 3
          const x = mouse.x + Math.cos(angle) * radius
          const y = mouse.y + Math.sin(angle) * radius * 0.72
          ctx.fillStyle = `rgba(125,227,255,${0.55 - k * 0.12})`
          ctx.beginPath()
          ctx.arc(x, y, 1.15, 0, TAU)
          ctx.fill()
        }

        ctx.strokeStyle = hovering ? 'rgba(160,235,255,0.72)' : 'rgba(160,220,255,0.46)'
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(mouse.x, mouse.y, 14.5 * ringScale, 0, TAU)
        ctx.stroke()

        ctx.fillStyle = 'rgba(255,255,255,0.96)'
        ctx.beginPath()
        ctx.arc(mouse.x, mouse.y, 2, 0, TAU)
        ctx.fill()
      }

      raf = requestAnimationFrame(draw)
    }

    window.addEventListener('resize', resize)
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerover', onOver, { passive: true })
    window.addEventListener('pointerdown', onDown, { passive: true })
    window.addEventListener('blur', onLeave)
    document.addEventListener('mouseleave', onLeave)
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      root.classList.remove('has-gravity-cursor')
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerover', onOver)
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('blur', onLeave)
      document.removeEventListener('mouseleave', onLeave)
    }
  }, [enabled])

  return <canvas ref={canvasRef} className="gravity-cursor" style={{ opacity: enabled ? 1 : 0 }} aria-hidden="true" />
}
