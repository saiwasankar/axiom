import { createClient } from '@supabase/supabase-js'
import { get, update } from 'idb-keyval'
import { type Data, empty, dataSchema, isFinance, Entry } from './model'
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
export const cloud = url && key ? createClient(url, key) : null
export const misconfigured = !!url !== !!key
const deviceKey = 'project2027.device.v1'
type Snapshot = { data: Data; revision: number; photos?: Map<string, string> }
const bucket = 'progress-photos'
function encodePhoto(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}
export async function readData(): Promise<Snapshot> {
  if (!cloud) {
    const state = await get<Snapshot>(deviceKey)
    return state ? { ...state, data: dataSchema.parse(state.data) } : { data: empty, revision: 0 }
  }
  const { data: profile, error } = await cloud.from('profiles').select().maybeSingle()
  if (error) throw error
  const records: Entry[] = []
  for (const table of ['records', 'finance_records']) {
    for (let start = 0; ; start += 200) {
      const { data, error } = await cloud
        .from(table)
        .select('payload')
        .order('id')
        .range(start, start + 199)
      if (error) throw error
      records.push(...data.map((r) => r.payload))
      if (data.length < 200) break
    }
  }
  const photos = new Map<string, string>()
  for (const r of records as (Entry & { photoPath?: string })[]) {
    if (!r.photoPath) continue
    const result = await cloud.storage.from(bucket).download(r.photoPath)
    if (result.error) throw result.error
    photos.set(r.id, r.photoPath)
    r.photo = await encodePhoto(result.data)
    delete r.photoPath
  }
  records.sort((a, b) => b.created.localeCompare(a.created))
  return {
    data: dataSchema.parse({ prefs: profile?.preferences || empty.prefs, records }),
    revision: profile?.revision || 0,
    photos,
  }
}
export async function writeData(previous: Snapshot, data: Data): Promise<Snapshot> {
  const next: Snapshot = { data, revision: previous.revision + 1 }
  if (!cloud) {
    await update(deviceKey, (old?: Snapshot) => {
      if ((old?.revision || 0) !== previous.revision)
        throw Error('Another window saved changes. Reload before continuing.')
      return next
    })
  } else {
    const old = new Map(previous.data.records.map((r) => [r.id, r]))
    const changed = data.records.filter((r) => r !== old.get(r.id))
    const ids = new Set(data.records.map((r) => r.id))
    const removed = previous.data.records.filter((r) => !ids.has(r.id)).map((r) => r.id)
    const photos = new Map(previous.photos)
    const items = []
    for (const record of changed.filter((r) => !isFinance(r.kind))) {
      const { photo, ...r } = record
      if (!photo) {
        items.push(r)
        photos.delete(r.id)
        continue
      }
      let photoPath = photos.get(r.id)
      if (!photoPath || old.get(r.id)?.photo !== photo) {
        const {
          data: { user },
        } = await cloud.auth.getUser()
        if (!user) throw Error('Sign in to upload photos.')
        photoPath = user.id + '/' + crypto.randomUUID()
        const blob = await (await fetch(photo)).blob()
        const result = await cloud.storage
          .from(bucket)
          .upload(photoPath, blob, { contentType: blob.type, upsert: false })
        if (result.error) throw result.error
        photos.set(r.id, photoPath)
      }
      items.push({ ...r, photoPath })
    }
    next.photos = photos
    const { error } = await cloud.rpc('save_workspace', {
      expected: previous.revision,
      settings: data.prefs,
      items,
      finances: changed.filter((r) => isFinance(r.kind)),
      removed,
    })
    if (error) throw error
  }
  return next
}
export function download(name: string, body: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([body], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
export async function pinHash(pin: string, salt = crypto.randomUUID() as string) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bytes = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 600000, hash: 'SHA-256' },
    key,
    256,
  )
  return salt + ':' + btoa(String.fromCharCode(...new Uint8Array(bytes)))
}
