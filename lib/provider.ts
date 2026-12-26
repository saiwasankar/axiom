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
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
  })
  if (!response.ok)
    throw Error(
      (await response.json().catch(() => null))?.error || 'Upload failed (' + response.status + ').',
    )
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
export async function syncNotion(
  page: string,
  database: boolean,
  secret: string,
): Promise<import('./notion').NotionItem[]> {
  return (await request({ page, database, secret }, '/api/notion')).items
}
export async function extractTargets(
  message: string,
  day: string,
): Promise<{ lines: string[]; remaining: string }> {
  return request({ message, day, summary: '' }, '/api/assistant?mode=targets')
}

export async function pickPractice(
  day: string,
  topic: string,
  candidates: string[],
  previous: string[],
  count: number,
): Promise<string[]> {
  const { picks } = await request(
    { day, message: topic, summary: JSON.stringify({ candidates, previous, count }) },
    '/api/assistant?mode=practice',
  )
  return picks
}

export async function goalAddons(message: string, day: string): Promise<string[]> {
  return (await request({ message, day, summary: '' }, '/api/assistant?mode=addons')).ideas
}

import { intentions } from './day'
export async function interpret(
  message: string,
  day: string,
  summary: string,
  timetable = false,
  file?: File,
) {
  let attachment
  if (file) {
    if (file.size > 3000000) throw Error('Choose a file under 3 MB.')
    const data = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result).split(',')[1])
      reader.onerror = () => reject(Error('File unreadable'))
      reader.readAsDataURL(file)
    })
    attachment = { type: file.type, data }
  }
  return intentions.parse(
    await request(
      { message, day, summary: summary.slice(0, 8000), file: attachment },
      '/api/assistant?mode=' + (timetable ? 'timetable' : 'daily'),
    ),
  )
}
