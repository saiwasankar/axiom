import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type Recognition = {
  lang: string
  start: () => void
  stop: () => void
  abort: () => void
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void
  onerror: (event: { error: string }) => void
  onend: () => void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition
  webkitSpeechRecognition?: new () => Recognition
}

export function Dictate({ onText, disabled }: { onText: (text: string) => void; disabled: boolean }) {
  const live = useRef<Recognition | null>(null)
  const [active, setActive] = useState(false)
  const [error, setError] = useState('')
  const [lang, setLang] = useState('en-IN')
  useEffect(
    () => () => {
      const session = live.current
      live.current = null
      session?.abort()
    },
    [],
  )
  function start() {
    if (live.current) {
      live.current.stop()
      return
    }
    setError('')
    const browser = window as SpeechWindow
    const Speech = browser.SpeechRecognition || browser.webkitSpeechRecognition
    if (!Speech) {
      setError('Voice input isn’t available here. Try your keyboard’s microphone or type instead.')
      return
    }
    try {
      const session = new Speech()
      session.lang = lang
      live.current = session
      session.onresult = (e) => {
        if (live.current === session)
          onText(
            Array.from(e.results, (r) => r[0].transcript)
              .join(' ')
              .trim(),
          )
      }
      session.onerror = (e) => {
        if (live.current === session)
          setError(
            e.error === 'not-allowed'
              ? 'Allow microphone access in your browser to dictate.'
              : 'Couldn’t hear that. Try again or type your goal.',
          )
      }
      session.onend = () => {
        if (live.current === session) {
          live.current = null
          setActive(false)
        }
      }
      session.start()
      setActive(true)
    } catch {
      live.current = null
      setError('Couldn’t start your microphone. Try keyboard dictation.')
    }
  }
  return (
    <div className="dictate">
      <button
        type="button"
        className="link"
        disabled={disabled && !active}
        onClick={start}
        aria-pressed={active}
      >
        {active ? <Square size={15} /> : <Mic size={16} />}
        {active ? 'Stop listening' : 'Dictate'}
      </button>
      <select
        aria-label="Dictation language"
        disabled={active || disabled}
        value={lang}
        onChange={(e) => setLang(e.target.value)}
      >
        <option value="en-IN">English</option>
        <option value="hi-IN">हिन्दी</option>
      </select>
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
