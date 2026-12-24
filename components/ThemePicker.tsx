import { Walkthrough } from './Walkthrough'
import * as Dialog from '@radix-ui/react-dialog'
import { Check, ChevronDown, Mountain, X } from 'lucide-react'
import { useLayoutEffect, useState } from 'react'
import { Button } from './ui'

const scenes = [
  { id: 'alpine', name: 'Alpine lake' },
  { id: 'aurora', name: 'Northern lights' },
  { id: 'classic', name: 'Original dark' },
] as const

// Appearance belongs to this browser, just like the collapsed sidebar.
export function ThemePicker() {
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
  return (
    <Dialog.Root>
      <Dialog.Trigger className="sceneTrigger" aria-label="Change theme" title={scene.name}>
        <Mountain size={17} />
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
          <Walkthrough screen="Choose a theme" />
          <div className="scenes">
            {scenes.map((item) => (
              <Dialog.Close key={item.id} asChild>
                <button
                  aria-pressed={scene.id === item.id}
                  onClick={() => {
                    setScene(item)
                  }}
                >
                  <i data-preview={item.id} />
                  {item.name}
                  {scene.id === item.id && <Check size={17} />}
                </button>
              </Dialog.Close>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
