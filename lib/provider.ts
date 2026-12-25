import { cloud } from './storage'
import { answerSchema } from './assistant'
import { planRequest, planResponse } from './year-plan'
import type { z } from 'zod'
async function authorization() {
  if (!cloud) throw Error('Cloud assistant unavailable.')
  const token = (await cloud.auth.getSession()).data.session?.access_token
  if (!token) throw Error('Sign in to use the assistant.')
  return 'Bearer ' + token
}
async function request(body: unknown, path = '/api/assistant') {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: await authorization() },
    body: JSON.stringify(body),
  })
  const json = await response.json()
  if (!response.ok) throw Error(json.error || 'Assistant unavailable.')
  return json
}
export async function transcribeSpeech(audio: Blob, language: string, signal: AbortSignal): Promise<string> {
  const response = await fetch('/api/assistant?mode=transcribe&lang=' + encodeURIComponent(language), {
    method: 'POST',
    headers: { Authorization: await authorization() },
    body: audio,
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  })
  if (!response.ok) throw Error('Transcription unavailable.')
  const { text } = await response.json()
  if (typeof text !== 'string' || !text.trim()) throw Error('Empty transcript.')
  return text.trim()
}
export async function requestAssistant(message: string, day: string, summary: string) {
  return answerSchema.parse(await request({ message, day, summary: summary.slice(0, 8000) }))
}
export async function requestPlan(body: z.infer<typeof planRequest>) {
  return planResponse.parse(await request(planRequest.parse(body), '/api/assistant?mode=plan')).goals
}

export async function readNotion(page: string): Promise<string> {
  return (await request({ page }, '/api/notion')).markdown
}
