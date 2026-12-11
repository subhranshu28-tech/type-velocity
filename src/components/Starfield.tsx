import { useEffect, useRef } from 'react'

interface Star {
  x: number
  y: number
  z: number
  r: number
  phase: number
  speed: number
}

interface Shooter {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
}

export function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let width = 0
    let height = 0
    let dpr = 1
    let stars: Star[] = []
    let shooters: Shooter[] = []
    let raf = 0
    let last = performance.now()

    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1)
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)

      const count = Math.min(170, Math.round((width * height) / 9000))
      stars = Array.from({ length: count }, () => {
        const z = Math.random()
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          z,
          r: 0.35 + z * 1.35,
          phase: Math.random() * Math.PI * 2,
          speed: 0.05 + z * 0.18,
        }
      })
    }

    const spawnShooter = () => {
      const fromLeft = Math.random() > 0.35
      const startX = fromLeft ? Math.random() * width * 0.5 : width * (0.5 + Math.random() * 0.5)
      const startY = Math.random() * height * 0.45
      const angle = fromLeft ? 0.35 + Math.random() * 0.25 : Math.PI - 0.35 - Math.random() * 0.25
      const speed = 420 + Math.random() * 260
      shooters.push({
        x: startX,
        y: startY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        max: 1.6 + Math.random() * 0.8,
      })
    }

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.clearRect(0, 0, width, height)

      const t = now / 1000
      for (const s of stars) {
        const twinkle = reduce ? 1 : 0.55 + 0.45 * Math.sin(t * (0.6 + s.z) + s.phase)
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
        ctx.fillStyle =
          s.z > 0.78
            ? `rgba(196, 181, 253, ${0.55 * twinkle})`
            : s.z > 0.4
              ? `rgba(165, 243, 252, ${0.42 * twinkle})`
              : `rgba(233, 236, 255, ${0.3 * twinkle})`
        ctx.fill()

        if (!reduce) {
          s.y += s.speed * dt * 6
          if (s.y > height + 2) {
            s.y = -2
            s.x = Math.random() * width
          }
        }
      }

      if (!reduce) {
        if (shooters.length === 0 && Math.random() < dt * 0.12) spawnShooter()
        shooters = shooters.filter((sh) => sh.life < sh.max)
        for (const sh of shooters) {
          sh.life += dt
          sh.x += sh.vx * dt
          sh.y += sh.vy * dt
          const fade = Math.sin((sh.life / sh.max) * Math.PI)
          const len = 90
          const mag = Math.hypot(sh.vx, sh.vy) || 1
          const tailX = sh.x - (sh.vx / mag) * len
          const tailY = sh.y - (sh.vy / mag) * len
          const grad = ctx.createLinearGradient(sh.x, sh.y, tailX, tailY)
          grad.addColorStop(0, `rgba(233, 236, 255, ${0.85 * fade})`)
          grad.addColorStop(1, 'rgba(139, 92, 246, 0)')
          ctx.strokeStyle = grad
          ctx.lineWidth = 1.6
          ctx.beginPath()
          ctx.moveTo(sh.x, sh.y)
          ctx.lineTo(tailX, tailY)
          ctx.stroke()
        }
      }

      raf = requestAnimationFrame(draw)
    }

    resize()
    window.addEventListener('resize', resize)
    raf = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [])

  return (
    <div className="space-bg" aria-hidden="true">
      <div className="nebula nebula-a" />
      <div className="nebula nebula-b" />
      <div className="nebula nebula-c" />
      <canvas ref={canvasRef} className="star-canvas" />
      <div className="grid-floor" />
      <div className="vignette" />
    </div>
  )
}
