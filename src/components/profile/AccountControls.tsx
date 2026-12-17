import { useRef, useState, type FormEvent } from 'react'
import { accountService, allowExit, clearGuest, flushAccount, request, saveEntries, storageKeyAllowed, useAccountSession } from '../../lib/accountSession'
import { isPlayableRun } from '../../lib/saveStore'
import { lifeOrder } from '../../data/lives'
import { Icon } from '../ui/Icon'
import { PrivacyDialog } from './PrivacyDialog'

const button = 'btn-3d btn-parch min-h-11 rounded-[10px] px-3 text-[14px] font-extrabold'
const input = 'min-h-11 w-full rounded-[8px] border-2 border-ink bg-parch-100 px-3 text-ink'
type Mode = 'login' | 'register' | 'delete' | 'clear' | 'restore' | null

function restoreGuest(backup: unknown) {
  if (!backup || typeof backup !== 'object' || !('format' in backup) || backup.format !== 'capiture-guest-1' || !('storage' in backup)) throw Error('Choose a Capiture guest backup.')
  const entries = backup.storage
  if (!entries || typeof entries !== 'object' || Array.isArray(entries)) throw Error('Invalid guest backup.')
  const items = Object.entries(entries)
  if (!items.every(([key, value]) => storageKeyAllowed(key) && typeof value === 'string')) throw Error('Invalid guest backup.')
  const main = JSON.parse((entries as Record<string,string>)['filife.save.v3'] ?? 'null')
  if (!main || main.version !== 3 || !main.runs || !main.account || !main.player || !lifeOrder.every(id => isPlayableRun(main.runs[id], id))) throw Error('The backup does not contain a complete playable save.')
  const previous = saveEntries()
  try {
    clearGuest()
    for (const [key, value] of items) window.localStorage.setItem(key, value)
  } catch (error) {
    clearGuest()
    for (const [key, value] of Object.entries(previous)) window.localStorage.setItem(key, value)
    throw error
  }
}

export function AccountControls() {
  const account = useAccountSession()
  const [mode, setMode] = useState<Mode>(null)
  const [privacy, setPrivacy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState('')
  const file = useRef<File | null>(null)
  const open = (value: Mode) => { setMode(value); setFeedback('') }
  async function act(fn: () => Promise<void>) {
    setBusy(true)
    setFeedback('')
    try { await fn() } catch (err) { setFeedback(err instanceof Error ? err.message : 'Could not finish. Try again.') }
    finally { setBusy(false) }
  }
  function download() {
    return act(async () => {
      const record = { format: account.alias ? 'capiture-account-1' : 'capiture-guest-1', storage: saveEntries(),
        ...(account.alias ? { nickname: account.alias } : {}) }
      let answers
      if (account.alias) {
        try { answers = (await request('export')).answers }
        catch { setFeedback('Downloaded your current game. Sign in again to download the account’s first-answer record.') }
      }
      const url = URL.createObjectURL(new Blob([JSON.stringify({ ...record, verified: answers })], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = account.alias ? 'Capiture account.json' : 'Capiture guest save.json'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
    })
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const values = Object.fromEntries(new FormData(e.currentTarget))
    void act(async () => {
      if (mode === 'clear') {
        clearGuest()
        location.replace('#/cleared')
        location.reload()
      } else if (mode === 'restore') {
        if (!file.current || file.current.size > 8 * 1024 * 1024) throw Error('Choose a guest backup under 8 MB.')
        restoreGuest(JSON.parse(await file.current.text()))
        location.reload()
      } else if (mode) {
        // Deleting discards the save anyway, so a failed sync must never block it.
        if (mode === 'delete') await flushAccount().catch(() => {})
        await request(mode, values)
        if (mode === 'delete') allowExit()
        location.reload()
      }
    })
  }
  return (
    <section aria-labelledby="data-heading" className="surface-utility p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="data-heading" className="txt-game-sm flex items-center gap-2 text-xl"><Icon name="gear" className="h-6 w-6" />
          {account.alias ? 'Player account' : 'Guest save'}</h2>
        <button type="button" onClick={() => setPrivacy(true)} className="min-h-11 px-1 text-[14px] font-bold text-parch-200 underline">Privacy &amp; game data</button>
      </div>
      <p className="mb-3 text-[14px] font-semibold text-parch-200">{account.alias
        ? 'Signed in as ' + account.alias + ' · ' + account.verified + ' correct first answers recorded by the account service.'
        : 'Progress is saved only in this browser. Clearing browser data, or not visiting for a while on some phones and tablets, can erase it. Download a backup now and then.'}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} onClick={download} disabled={busy}>Download backup</button>
        {!account.alias && <><button type="button" className={button} onClick={() => open('restore')}>Restore backup</button>
        <button type="button" className={button} onClick={() => open('clear')}>Clear guest data</button></>}
        {accountService() && (account.alias ? <>
          <button type="button" className={button} disabled={busy} onClick={() => void act(async () => { await flushAccount(); await request('logout'); location.reload() })}>Sign out</button>
          <button type="button" className={button} onClick={() => open('delete')}>Delete account</button>
          <button type="button" className={button} disabled={busy} onClick={() => void act(async () => { await request('help'); setFeedback('Your nickname is on the local operator’s privacy request list.') })}>Request privacy help</button>
        </> : <>
          <button type="button" className={button} onClick={() => open('login')}>Sign in</button>
          <button type="button" className={button} onClick={() => open('register')}>Use invitation</button>
        </>)}
      </div>
      {mode && <form key={mode} onSubmit={submit} className="surface-reading mt-4 grid max-w-md gap-3 p-4 text-[14px] font-bold text-ink">
        <h3 className="font-display text-xl">{{ login: 'Sign in', register: 'Use your invitation', delete: 'Delete this account?', clear: 'Clear this guest game?', restore: 'Restore a guest backup?' }[mode]}</h3>
        {mode === 'register' && <><p>Invitations are for local testing. Use a nickname and a unique password. Keep the password somewhere safe.</p>
          <label>Invitation code<input className={input} name="invite" autoComplete="off" required /></label></>}
        {(mode === 'register' || mode === 'login') && <label>Account nickname<input className={input} name="alias" autoComplete="username" autoCapitalize="none" spellCheck={false} pattern="[a-z][a-z0-9_\-]{2,23}" required /></label>}
        {mode === 'delete' && <p>This removes your account, saved game, first answers and active sessions from the account service. Download a copy first if you want to keep it. If recent changes have not synced, deleting still works and those changes are discarded.</p>}
        {mode === 'clear' && <p>This removes Capiture’s game, tour, streak, league and recovery copies from this browser. Download a backup first if you want to keep playing later.</p>}
        {mode === 'restore' && <><p>This replaces this browser’s guest game with the game in your backup.</p><label>Guest backup<input className="mt-1 block max-w-full" type="file" accept=".json,application/json" onChange={e => { file.current = e.target.files?.[0] ?? null }} required /></label></>}
        {['login', 'register', 'delete'].includes(mode) && <label>Password<input className={input} name="password" type="password" minLength={12} maxLength={128} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} required /></label>}
        <div className="flex gap-2"><button type="submit" disabled={busy} className={button}>{busy ? 'Working…' : { login: 'Sign in', register: 'Create account', delete: 'Delete my account', clear: 'Clear my guest data', restore: 'Restore this backup' }[mode]}</button>
          <button type="button" disabled={busy} className={button} onClick={() => open(null)}>Cancel</button></div>
      </form>}
      {account.message && <button type="button" className={button} onClick={() => {
        if (window.confirm('Reload the last account save? Download backup first to keep any changes that have not synced.')) { allowExit(); location.reload() }
      }}>Reopen saved session</button>}
      {feedback && <p role="status" className="mt-3 text-sm font-bold text-parch-100">{feedback}</p>}
      {privacy && <PrivacyDialog onClose={() => setPrivacy(false)} />}
    </section>
  )
}

