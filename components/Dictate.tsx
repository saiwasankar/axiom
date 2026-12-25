import { Mic, Square } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { startDictation } from '@/lib/dictation'
import { cloud } from '@/lib/storage'

export function Dictate({
  onText,
  disabled,
  onListening,
}: {
  onText: (text: string) => void
  disabled: boolean
  onListening: (active: boolean) => void
}) {
  const live = useRef<ReturnType<typeof startDictation> | null>(null)
  const [preview, setPreview] = useState('')
  const [phase, setPhase] = useState<'idle' | 'listening' | 'processing'>('idle')
  const [error, setError] = useState('')
  const [lang, setLang] = useState('en-IN')
  const [useAI, setUseAI] = useState(!!cloud)
  const active = phase !== 'idle'
  useEffect(
    () => () => {
      if (live.current) {
        live.current.cancel()
        live.current = null
        onListening(false)
      }
    },
    [onListening],
  )
  function start() {
    if (live.current) {
      live.current.stop()
      return
    }
    setError('')
    onListening(true)
    setPhase('listening')
    live.current = startDictation({
      lang,
      useAI,
      preview: setPreview,
      processing: () => setPhase('processing'),
      done: (text, notice) => {
        live.current = null
        setPreview('')
        setPhase('idle')
        setError(notice)
        onListening(false)
        if (text) onText(text)
      },
    })
  }
  return (
    <div className="dictate">
      <button
        type="button"
        className="link"
        disabled={phase === 'processing' || (disabled && !active)}
        onClick={start}
        aria-pressed={active}
      >
        {active ? <Square size={15} /> : <Mic size={16} />}
        {phase === 'processing' ? 'Transcribing…' : active ? 'Stop listening' : 'Dictate'}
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
      {cloud && (
        <select
          aria-label="Transcription service"
          disabled={active || disabled}
          value={useAI ? 'ai' : 'browser'}
          onChange={(e) => setUseAI(e.target.value === 'ai')}
        >
          <option value="ai">Cloud AI</option>
          <option value="browser">Browser</option>
        </select>
      )}
      {phase === 'listening' && <small role="status">Listening · Pause for 3 seconds to finish</small>}
      {preview && <small className="speechPreview">{preview}</small>}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
