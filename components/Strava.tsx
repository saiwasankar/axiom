import { stravaEnabled } from '@/lib/features'
import { arrange } from '@/lib/targets'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { cloud } from '@/lib/storage'
import { imports } from '@/lib/strava'
import { Button, Panel, useApp } from './ui'

const Controls = createContext<ReactNode>(null)
export function StravaSettings() {
  return useContext(Controls)
}
export function StravaProvider({ children }: { children: ReactNode }) {
  return stravaEnabled && cloud ? <ConnectedStrava>{children}</ConnectedStrava> : children
}
function ConnectedStrava({ children }: { children: ReactNode }) {
  const app = useApp()
  const latest = useRef(app)
  latest.current = app
  const [connected, setConnected] = useState(false)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  async function run(action: string) {
    if (!cloud || lock.current) return
    lock.current = true
    setBusy(true)
    try {
      const token = (await cloud.auth.getSession()).data.session?.access_token
      if (!token) throw Error()
      const response = await fetch('/api/strava?action=' + action, {
        method: 'POST',
        body: JSON.stringify({
          detailed: latest.current.rows
            .filter((r) => r.stravaId && r.calories != null)
            .map((r) => r.stravaId),
        }),
        headers: { Authorization: 'Bearer ' + token },
      })
      const result = await response.json()
      if (result.url) {
        location.assign(result.url)
        return
      }
      if (typeof result.connected === 'boolean') setConnected(result.connected)
      if (result.error) {
        setNotice(result.error)
        return
      }
      if (result.activities) {
        const { data, prefs, update } = latest.current
        const items = imports(data.records, result.activities)
        const enable = action === 'linked'
        if (items.length || enable) {
          update(enable ? arrange(prefs, ['Running', 'Cycling', 'Walking', 'Gym & Fitness']) : {}, items)
        }
        setNotice(result.activities.length + ' activities in the last 30 days · ' + items.length + ' updated')
      } else if (action === 'disconnect') setNotice('Disconnected. Imported activities are saved.')
      else if (action === 'linked') setNotice('Connection expired. Try again.')
    } catch {
      setNotice('Could not reach Strava. Try again.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    if (!cloud) return
    const status = new URLSearchParams(location.search).get('strava')
    if (status) history.replaceState(null, '', location.pathname + location.hash)
    if (status === 'failed') setNotice('Connection cancelled or missing activity permission.')
    void run(status === 'linked' ? 'linked' : 'sync')
    const timer = setInterval(
      () => {
        if (!document.hidden) void run('sync')
      },
      30 * 60 * 1000,
    )
    return () => clearInterval(timer)
  }, [])
  return (
    <Controls.Provider
      value={
        cloud && (
          <Panel title="Strava">
            <div className="stack">
              <small>
                {notice ||
                  'Sync 30 days of activities, including private activities. Connecting shows fitness cards on your dashboard.'}
              </small>
              <div className="actions">
                {connected && (
                  <Button disabled={busy} onClick={() => run('sync')}>
                    Sync now
                  </Button>
                )}
                <Button disabled={busy} variant="outline" onClick={() => run('connect')}>
                  {connected ? 'Reconnect' : 'Connect Strava'}
                </Button>
                {connected && (
                  <Button disabled={busy} variant="ghost" onClick={() => run('disconnect')}>
                    Disconnect
                  </Button>
                )}
              </div>
            </div>
          </Panel>
        )
      }
    >
      {children}
    </Controls.Provider>
  )
}
