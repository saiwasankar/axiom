'use client'
import { useEffect } from 'react'
export default function Sky() {
  useEffect(() => {
    const ripple = (e: PointerEvent) => {
      if (!(e.target as Element).closest('button, a, .panel')) return
      const dot = document.createElement('span')
      dot.className = 'ripple'
      dot.style.left = e.clientX + 'px'
      dot.style.top = e.clientY + 'px'
      document.body.appendChild(dot)
      setTimeout(() => dot.remove(), 800)
    }
    document.addEventListener('pointerdown', ripple)
    return () => document.removeEventListener('pointerdown', ripple)
  }, [])
  return (
    <div className="birds" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} viewBox="0 0 40 16" style={{ top: 6 + i * 5 + (i % 2) * 7 + '%', width: 34 - i * 4, animationDelay: -i * 6 + 's', animationDuration: 24 + i * 5 + 's' }}>
          <path d="M1 12Q11 0 20 10Q29 0 39 12" />
        </svg>
      ))}
    </div>
  )
}
