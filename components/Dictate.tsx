import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type Recognition = {
  lang: string
  interimResults: boolean
  continuous: boolean
  start: () => void
  stop: () => void
  abort: () => void
  onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void
  onerror: (event: { error: string }) => void
  onend: () => void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition
  webkitSpeechRecognition?: new () => Recognition
}

function combinePhrases(parts: string[]) {
  // Some mobile engines also return progressively longer copies in separate result slots.
  const phrases: string[] = []
  for (const part of parts) {
    if (!part) continue
    const last = phrases.at(-1)
    if (last && part.toLowerCase().startsWith(last.toLowerCase() + ' ')) phrases[phrases.length - 1] = part
    else if (part !== last) phrases.push(part)
  }
  return phrases.join(' ')
}

export function Dictate({
  onText,
  disabled,
  onListening,
}: {
  onText: (text: string) => void
  disabled: boolean
  onListening: (active: boolean) => void
}) {
  const live = useRef<Recognition | null>(null)
  const [preview, setPreview] = useState('')
  const [active, setActive] = useState(false)
  const [error, setError] = useState('')
  const [lang, setLang] = useState('en-IN')
  useEffect(
    () => () => {
      const session = live.current
      live.current = null
      session?.abort()
      if (session) onListening(false)
    },
    [onListening],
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
      session.interimResults = true
      session.continuous = false
      let transcript = ''
      let finalText = ''
      live.current = session
      session.onresult = (e) => {
        if (live.current !== session) return
        // Each event replaces the recognition session's hypothesis, including earlier words.
        const results = Array.from(e.results)
        const parts = results.map((r) => r[0].transcript.trim())
        transcript = combinePhrases(parts)
        finalText = combinePhrases(parts.filter((_, i) => results[i].isFinal))
        setPreview(transcript)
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
          onListening(false)
          setActive(false)
          setPreview('')
          const text = finalText || transcript
          if (text) onText(text)
        }
      }
      session.start()
      onListening(true)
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
      {preview && <small className="speechPreview">{preview}</small>}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
