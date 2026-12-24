import { Walkthrough } from './Walkthrough'
import * as Dialog from '@radix-ui/react-dialog'
import { useState } from 'react'
import { MessageSquare, X } from 'lucide-react'
import { Button } from './ui'
import { useChatActions } from './useChatActions'
const help =
  'Try: add call mom tomorrow · done gym · urgent report · rename gym to leg day · delete report · list'

export default function TodoDock() {
  const runAction = useChatActions()
  const [q, setQ] = useState(''),
    [log, setLog] = useState([help])

  function run() {
    const reply = runAction(q, true) ?? help
    setLog([...log, '› ' + q, reply])
    setQ('')
  }

  return (
    <Dialog.Root>
      <Dialog.Trigger className="btn icon ghost" aria-label="To-do chat" title="To-do chat">
        <MessageSquare />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className="pop"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            document.getElementById('todo-command')?.focus()
          }}
        >
          <div className="popHead">
            <Dialog.Title>To-do chat</Dialog.Title>
            <Dialog.Close asChild>
              <Button size="icon" variant="ghost" aria-label="Close">
                <X />
              </Button>
            </Dialog.Close>
          </div>
          <Walkthrough screen="To-do chat" />
          <div className="dock">
            <div className="log" aria-live="polite">
              {log.join('\n')}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (q.trim()) run()
              }}
            >
              <input
                id="todo-command"
                aria-label="To-do command"
                placeholder="Add a task or type list"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <Button type="submit" disabled={!q.trim()}>
                Send
              </Button>
            </form>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
