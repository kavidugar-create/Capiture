import { useSyncExternalStore } from 'react'

type Entries = Record<string, string>
interface Session {
  alias: string | null
  tag?: string
  revision?: number
  storage?: Entries
  verified?: number
}

export const accountService = () => typeof document !== 'undefined' && !!document.querySelector('meta[name="capiture-accounts"][content="local"]')
let session: Session = { alias: null }
let entries: Entries = {}
let revision = 0
let dirty = false
let syncing: Promise<void> | undefined
let stale = false
const pendingAnswers: { question: string; option: number }[] = []
const listeners = new Set<() => void>()
let snapshot = { alias: null as string | null, verified: 0, message: '', pending: false }
function publish(message = '') {
  snapshot = { alias: session.alias, verified: session.verified ?? 0, message, pending: dirty || !!pendingAnswers.length || !!syncing }
  listeners.forEach(fn => fn())
}
export function useAccountSession() {
  return useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn) } }, () => snapshot)
}
export async function request(action: string, payload: Record<string, unknown> = {}) {
  if (!accountService()) throw Error('Account service unavailable.')
  const response = await fetch(import.meta.env.BASE_URL + 'account/' + action, {
    method: 'POST', credentials: 'same-origin', redirect: 'error', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Capiture-Session': session.tag ?? '' }, body: JSON.stringify(payload),
  })
  const result = await response.json()
  if (!response.ok) {
    if (session.alias && (response.status === 401 || (action === 'save' && response.status === 409))) stale = true
    throw Error(result.error || 'Request failed.')
  }
  return result
}
export async function initializeSession() {
  if (accountService()) session = await request('session') as Session
  entries = session.storage ?? {}
  revision = session.revision ?? 0
  publish()
}
export function storageKeyAllowed(key: string) {
  return ['filife.save.v1', 'filife.save.v2', 'filife.save.v3', 'filife.daily.v1', 'filife.league.v1', 'filife.onboarding', 'filife.tutorial', 'filife.settings.v1'].includes(key) ||
    key.startsWith('filife.save.unreadable.')
}
export function saveEntries(): Entries {
  if (session.alias) return { ...entries }
  const result: Entries = {}
  const storage = window.localStorage
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i)
    if (key && storageKeyAllowed(key)) result[key] = storage.getItem(key)!
  }
  return result
}
export function allowExit() {
  dirty = false
  pendingAnswers.length = 0
}
export function clearGuest() {
  if (session.alias) throw Error('Sign out before clearing guest data.')
  for (const key of Object.keys(saveEntries())) window.localStorage.removeItem(key)
}
export function flushAccount(): Promise<void> {
  if (syncing) return syncing
  if (!session.alias || (!dirty && !pendingAnswers.length)) return Promise.resolve()
  if (stale) return Promise.reject(Error('Download your current save, then reload to reopen the latest session.'))
  const work = async () => {
    while (pendingAnswers.length || dirty) {
      if (pendingAnswers.length) {
        const result = await request('answer', pendingAnswers[0])
        session.verified = result.verified
        pendingAnswers.shift()
      } else {
        dirty = false
        try { revision = (await request('save', { revision, storage: { ...entries } })).revision }
        catch (error) { dirty = true; throw error }
      }
    }
  }
  syncing = work().then(() => { syncing = undefined; publish() }, error => {
    syncing = undefined
    publish(error instanceof Error ? error.message : 'Could not save. Try again.')
    throw error
  })
  publish()
  return syncing
}
function schedule() { void flushAccount().catch(() => {}) }
export function recordAccountAnswer(question: string, option: number) {
  if (!session.alias) return
  pendingAnswers.push({ question, option })
  schedule()
}
export function gameStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  if (!session.alias) return window.localStorage
  return {
    getItem: k => entries[k] ?? null,
    setItem: (k, v) => {
      if (entries[k] === v) return
      entries[k] = v
      dirty = true
      schedule()
    },
  }
}
if (typeof window !== 'undefined' && window.addEventListener) {
  window.addEventListener('beforeunload', e => {
    if (dirty || syncing || pendingAnswers.length) { e.preventDefault(); e.returnValue = '' }
  })
  window.addEventListener('online', schedule)
  window.addEventListener('pageshow', e => { if (e.persisted && accountService()) window.location.reload() })
}

