import { cloud } from './storage'
import { answerSchema } from './assistant'
import { planRequest, planResponse } from './year-plan'
import type { z } from 'zod'
async function request(body: unknown, query = '') {
  if (!cloud) throw Error('Cloud assistant unavailable.')
  const token = (await cloud.auth.getSession()).data.session?.access_token
  if (!token) throw Error('Sign in to use the assistant.')
  const response = await fetch('/api/assistant' + query, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body),
  })
  const json = await response.json()
  if (!response.ok) throw Error(json.error || 'Assistant unavailable.')
  return json
}
export async function requestAssistant(message: string, day: string, summary: string) {
  return answerSchema.parse(await request({ message, day, summary: summary.slice(0, 8000) }))
}
export async function requestPlan(body: z.infer<typeof planRequest>) {
  return planResponse.parse(await request(planRequest.parse(body), '?mode=plan')).goals
}
