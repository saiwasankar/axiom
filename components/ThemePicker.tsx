import * as Dialog from '@radix-ui/react-dialog'
import {
  Check,
  ChevronDown,
  Palette,
  X,
  ChevronLeft,
  ChevronRight,
  Droplets,
  CheckCircle2,
  Circle,
  BookOpen,
} from 'lucide-react'
import { useLayoutEffect, useState, useRef } from 'react'
import { Button } from './ui'

const scenes = [
  { id: 'alpine', name: 'Alpine lake' },
  { id: 'aurora', name: 'Northern lights' },
  { id: 'ink', name: 'Ink & marigold' },
  { id: 'classic', name: 'Original dark' },
] as const

// Appearance belongs to this browser, just like the collapsed sidebar.
export function ThemePicker({ login = false }: { login?: boolean }) {
  const touch = useRef<number | null>(null)
  const [scene, setScene] = useState(
    () => scenes.find((s) => s.id === localStorage.getItem('axiom.theme')) ?? scenes[0],
  )
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = scene.id
    localStorage.setItem('axiom.theme', scene.id)
    const meta = document.querySelector('meta[name="theme-color"]')
    meta?.setAttribute('content', getComputedStyle(root).getPropertyValue('--bg').trim())
  }, [scene])
  const move = (direction: number) =>
    setScene((prev) => scenes[(scenes.indexOf(prev) + direction + scenes.length) % scenes.length])
  const gallery = (
    <section className="themeGallery" aria-label="Choose a theme" aria-roledescription="carousel">
      <div
        className="sampleWindow"
        onTouchStart={(e) => {
          touch.current = e.touches[0].clientX
        }}
        onTouchEnd={(e) => {
          const start = touch.current
          touch.current = null
          if (start === null) return
          const distance = e.changedTouches[0].clientX - start
          if (Math.abs(distance) > 40) move(distance < 0 ? 1 : -1)
        }}
      >
        <div
          className="sampleTrack"
          style={{ transform: 'translateX(-' + scenes.indexOf(scene) * 100 + '%)' }}
        >
          {scenes.map((item) => (
            <div className="sampleDay" data-look={item.id} key={item.id} aria-hidden="true">
              <div className="sampleHead">
                <strong>My day</strong>
                <span>2 of 3 tasks</span>
              </div>
              <div className="sampleWeek">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                  <span key={i}>
                    {d}
                    <b>{i + 8}</b>
                  </span>
                ))}
              </div>
              <div className="sampleTasks">
                <span>
                  <CheckCircle2 />
                  Review notes
                </span>
                <span>
                  <CheckCircle2 />
                  Morning walk
                </span>
                <span>
                  <Circle />
                  Finish portfolio
                </span>
              </div>
              <div className="sampleStats">
                <span>
                  <Droplets />
                  1,250 ml
                </span>
                <span>
                  <BookOpen />
                  24 pages
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="sampleNav">
        <Button variant="ghost" size="icon" aria-label="Previous theme" onClick={() => move(-1)}>
          <ChevronLeft />
        </Button>
        <strong aria-live="polite">{scene.name}</strong>
        <Button variant="ghost" size="icon" aria-label="Next theme" onClick={() => move(1)}>
          <ChevronRight />
        </Button>
      </div>
      <div className="themeShots">
        {scenes.map((item) => (
          <button
            type="button"
            key={item.id}
            title={item.name}
            aria-label={item.name}
            aria-pressed={scene === item}
            onClick={() => setScene(item)}
            data-look={item.id}
          >
            <i />
            <i />
            <i />
            {scene === item && <Check size={14} />}
          </button>
        ))}
      </div>
    </section>
  )
  if (login) return gallery
  return (
    <Dialog.Root>
      <Dialog.Trigger className="sceneTrigger" aria-label="Change theme" title={scene.name}>
        <Palette size={17} />
        <span>{scene.name}</span>
        <ChevronDown size={14} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="pop" aria-describedby={undefined}>
          <div className="popHead">
            <Dialog.Title>Choose a theme</Dialog.Title>
            <Dialog.Close asChild>
              <Button size="icon" variant="ghost" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          {gallery}
          <Dialog.Close asChild>
            <Button className="w-full mt-3">Done</Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
