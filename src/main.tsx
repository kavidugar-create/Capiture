import { accountService, initializeSession } from './lib/accountSession'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/lilita-one'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/800.css'
import '@fontsource/pixelify-sans/500.css'
import './index.css'
import App from './App'
import { loadStory } from './campaign/content'
import { GameProvider } from './state/GameProvider'

const root = createRoot(document.getElementById('root')!)
function notice(message: string, retry = false) {
  root.render(<main className="mx-auto mt-12 max-w-md px-4"><section className="panel-wood p-5">
    <h1 className="txt-game text-3xl">Capiture</h1><p role="status" className="mt-2 font-bold text-parch-200">{message}</p>
    {retry && <button className="btn-3d btn-parch mt-3 min-h-11 px-4 font-bold" onClick={() => location.reload()}>Try again</button>}
  </section></main>)
}
async function start() {
  try {
    // The game opens on the College life; the other stories load when they are chosen.
    await Promise.all([initializeSession(), loadStory('college')])
    // Guest saves live in this browser; ask it not to clear them when space runs low. Browsers may say no.
    if (!accountService()) void navigator.storage?.persist?.().catch(() => {})
    root.render(<StrictMode><GameProvider><App /></GameProvider></StrictMode>)
  } catch {
    notice('Your game could not be opened. Check your connection and try again.', true)
  }
}
if (location.hash === '#/cleared') {
  root.render(<main className="mx-auto mt-12 max-w-md px-4"><section className="panel-wood p-5">
    <h1 className="txt-game text-2xl">Guest data cleared</h1>
    <button className="btn-3d btn-parch mt-3 min-h-11 px-4 font-bold" onClick={() => { location.replace(location.pathname); }}>Start a new game</button>
  </section></main>)
} else if (navigator.locks) {
  notice('Opening your game. If Capiture is already open in another tab, close that tab to continue here.')
  void navigator.locks.request('capiture-active-game', async () => {
    const closed = new Promise<void>(resolve => window.addEventListener('pagehide', () => resolve(), { once: true }))
    await start()
    await closed
  }).catch(() => notice('Could not open your save. Reload to try again.', true))
} else { void start() }
window.addEventListener('pageshow', e => { if (e.persisted) location.reload() })
