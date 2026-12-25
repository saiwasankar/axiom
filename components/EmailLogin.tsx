import { CalendarDays, Check, ListChecks } from 'lucide-react'
import { useState } from 'react'
import { cloud } from '@/lib/storage'
import { Button } from './ui'

export default function EmailLogin({ onLocalContinue }: { onLocalContinue: () => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  async function submit(verify: boolean) {
    if (!cloud || busy) return
    setBusy(true)
    setMessage('')
    try {
      const address = email.trim()
      if (verify) {
        const { error } = await cloud.auth.verifyOtp({ email: address, token: code.trim(), type: 'email' })
        if (error) throw error
      } else {
        const { error } = await cloud.auth.signInWithOtp({
          email: address,
          options: { shouldCreateUser: true },
        })
        if (error) throw error
        setSent(true)
        setCode('')
        setMessage('Check your inbox for a one-time code.')
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Could not connect. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="accessPage">
      <div className="accessIntro">
        <h1>AXIOM</h1>
        <p className="accessTagline">Small actions compound.</p>
        <p>Turn long-term goals into daily plans and habits you can track.</p>
        <div className="accessPreview" aria-hidden="true">
          <div className="accessWeek">
            <CalendarDays />
            {Array.from({ length: 7 }, (_, day) => (
              <span key={day} data-current={day === 2}>
                {day + 8}
              </span>
            ))}
          </div>
          <div className="accessHabits">
            <ListChecks />
            <span>Daily habits</span>
            <Check className="accessHabitCheck" />
          </div>
        </div>
      </div>
      <form
        className="panel stack accessForm"
        onSubmit={(event) => {
          event.preventDefault()
          if (!cloud) {
            onLocalContinue()
            return
          }
          void submit(sent)
        }}
      >
        <h2>
          {!cloud ? 'Open your local workspace' : sent ? 'Verify your email' : 'Sign in or create an account'}
        </h2>
        {cloud && (
          <label className="field">
            Email
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              readOnly={sent || busy}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
        )}
        {sent && (
          <label className="field">
            One-time code
            <input
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              required
              pattern="[0-9]{6,10}"
              maxLength={10}
              value={code}
              onChange={(event) => setCode(event.target.value.trim())}
            />
          </label>
        )}
        <Button disabled={busy} type="submit">
          {!cloud
            ? 'Continue on this device'
            : busy
              ? 'Connecting…'
              : sent
                ? 'Verify and continue'
                : 'Email me a code'}
        </Button>
        {sent && (
          <div className="actions">
            <Button variant="secondary" disabled={busy} onClick={() => submit(false)}>
              Resend code
            </Button>
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => {
                setSent(false)
                setCode('')
                setMessage('')
              }}
            >
              Change email
            </Button>
          </div>
        )}
        {!cloud && <p>Your workspace stays in this browser.</p>}
        {message && <p role="status">{message}</p>}
      </form>
    </main>
  )
}
