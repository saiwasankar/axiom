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
import { useEffect, useLayoutEffect, useState, useRef } from 'react'
import { Button, useApp } from './ui'

const scenes = [
  { id: 'classic', name: 'Original dark' },
  { id: 'alpine', name: 'Alpine lake' },
  { id: 'aurora', name: 'Northern lights' },
  { id: 'ink', name: 'Ember' },
] as const

export function ThemePicker() {
  const { prefs, update, show } = useApp()
  const firstChoice = !!prefs.themePending && prefs.setup
  const touch = useRef<number | null>(null)
  const [open, setOpen] = useState(false)
  const [scene, setScene] = useState<(typeof scenes)[number]>(
    () => scenes.find((s) => s.id === prefs.theme) ?? scenes[0],
  )
  useEffect(() => {
    // Read legacy browser preferences only after hydration. The account preference wins.
    const saved = prefs.setup ? (prefs.theme ?? localStorage.getItem('axiom.theme')) : 'classic'
    setScene(scenes.find((s) => s.id === saved) ?? scenes[0])
  }, [prefs.setup, prefs.theme])
  useLayoutEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]')
    const initialColor = meta?.getAttribute('content')
    return () => {
      document.documentElement.dataset.theme = 'classic'
      if (initialColor) meta?.setAttribute('content', initialColor)
    }
  }, [])
  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.theme = scene.id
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
  return (
    <Dialog.Root
      open={firstChoice || open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next && (firstChoice || scene.id !== prefs.theme)) {
          localStorage.setItem('axiom.theme', scene.id)
          update({ theme: scene.id, themePending: false })
          if (firstChoice) show({ view: 'customize' })
        }
      }}
    >
      <Dialog.Trigger className="sceneTrigger" aria-label="Change theme" title={scene.name}>
        <Palette size={17} />
        <span>{scene.name}</span>
        <ChevronDown size={14} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="pop themeDialog"
          aria-describedby={undefined}
          onEscapeKeyDown={(event) => {
            if (firstChoice) event.preventDefault()
          }}
          onInteractOutside={(event) => {
            if (firstChoice) event.preventDefault()
          }}
        >
          <div className="popHead">
            <Dialog.Title>Choose a theme</Dialog.Title>
            {!firstChoice && (
              <Dialog.Close asChild>
                <Button size="icon" variant="ghost" aria-label="Close">
                  <X />
                </Button>
              </Dialog.Close>
            )}
          </div>
          {gallery}
          <Dialog.Close asChild>
            <Button className="w-full mt-3">{firstChoice ? 'Use this theme' : 'Done'}</Button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
