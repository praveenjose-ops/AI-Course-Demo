import { useEffect, useRef } from 'react'

const COLORS = ['#febd69', '#ffd814', '#e31c5f', '#1f8a4c', '#ffffff', '#7ec8e3']

function Confetti({ active }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    if (!active) {
      return undefined
    }

    const canvas = canvasRef.current
    if (!canvas) {
      return undefined
    }

    const context = canvas.getContext('2d')
    const pieces = Array.from({ length: 160 }, () => ({
      x: Math.random() * window.innerWidth,
      y: Math.random() * -window.innerHeight,
      size: 6 + Math.random() * 8,
      speed: 2 + Math.random() * 4,
      drift: -1.5 + Math.random() * 3,
      rotation: Math.random() * 360,
      spin: -8 + Math.random() * 16,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    }))

    let frameId = 0
    let running = true

    function resize() {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }

    function draw() {
      if (!running) {
        return
      }

      context.clearRect(0, 0, canvas.width, canvas.height)

      pieces.forEach((piece) => {
        piece.y += piece.speed
        piece.x += piece.drift
        piece.rotation += piece.spin

        if (piece.y > canvas.height + 12) {
          piece.y = -12
          piece.x = Math.random() * canvas.width
        }

        context.save()
        context.translate(piece.x, piece.y)
        context.rotate((piece.rotation * Math.PI) / 180)
        context.fillStyle = piece.color
        context.fillRect(-piece.size / 2, -piece.size / 2, piece.size, piece.size * 0.6)
        context.restore()
      })

      frameId = window.requestAnimationFrame(draw)
    }

    resize()
    draw()
    window.addEventListener('resize', resize)

    return () => {
      running = false
      window.cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
    }
  }, [active])

  if (!active) {
    return null
  }

  return <canvas ref={canvasRef} className="confetti" aria-hidden="true" />
}

export default Confetti
