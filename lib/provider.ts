import { cloud } from './storage'
import { answerSchema } from './assistant'
export async function requestAssistant(message: string, day: string, summary: string) {
  if (!cloud) throw Error('Cloud assistant unavailable.')
  const token = (await cloud.auth.getSession()).data.session?.access_token
  if (!token) throw Error('Sign in to use the assistant.')
  const response = await fetch('/api/assistant', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify({ message, day, summary: summary.slice(0, 8000) }),
  })
  const json = await response.json()
  if (!response.ok) throw Error(json.error || 'Assistant unavailable.')
  return answerSchema.parse(json)
}
