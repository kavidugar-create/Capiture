import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react'
import { flushAccount, useAccountSession } from './lib/accountSession'
import { recordVisit } from './lib/daily'
import { settingsStore } from './lib/settings'
import { CharacterCreator } from './components/creator/CharacterCreator'
import { CampaignSummary } from './components/campaign/CampaignSummary'
import { CampaignEventModal } from './components/event/CampaignEventModal'
import { BottomNav } from './components/hud/BottomNav'
import { GameViewPrompt } from './components/hud/GameViewPrompt'
import { TopBar } from './components/hud/TopBar'
import { Onboarding } from './components/tutorial/Onboarding'
import { UnlockPrompt } from './components/lobby/UnlockPrompt'
import { Tutorial } from './components/tutorial/Tutorial'
import { useChromeMetrics } from './lib/useChromeMetrics'
import { useTabHash } from './lib/useTabHash'
import { HomeScreen } from './screens/HomeScreen'






import { useGame } from './state/GameProvider'
import { themeVars } from './theme/lifeThemes'

const LifeRoadScreen = lazy(() => import('./screens/LifeRoadScreen').then(m => ({ default: m.LifeRoadScreen })))

const ShopScreen = lazy(() => import('./screens/ShopScreen').then(m => ({ default: m.ShopScreen })))

// Development only, so the public build does not ship the art-direction sheet.
const ShowcaseScreen = import.meta.env.DEV ? lazy(() => import('./screens/ShowcaseScreen').then(m => ({ default: m.ShowcaseScreen }))) : null

const LearnScreen = lazy(() => import('./screens/LearnScreen').then(m => ({ default: m.LearnScreen })))

const CompeteScreen = lazy(() => import('./screens/CompeteScreen').then(m => ({ default: m.CompeteScreen })))

const SettingsScreen = lazy(() => import('./screens/SettingsScreen').then(m => ({ default: m.SettingsScreen })))

const ProfileScreen = lazy(() => import('./screens/ProfileScreen').then(m => ({ default: m.ProfileScreen })))

export default function App() {
  const { tab, activeLifeId } = useGame()
  const session = useAccountSession()
  useTabHash()
  useChromeMetrics()
  useEffect(() => recordVisit(), [])
  const { reduceMotion } = settingsStore.use()
  useLayoutEffect(() => {
    if (reduceMotion) document.documentElement.dataset.reduceMotion = ''
    else delete document.documentElement.dataset.reduceMotion
  }, [reduceMotion])
  // The active life tints the app (accents and ambient light), never its financial colors.
  // Profile, Shop and Compete are about the player's account, not a life, so they stay neutral gray.
  const themeId = tab === 'profile' || tab === 'settings' || tab === 'shop' || tab === 'compete' ? 'neutral' : activeLifeId
  useLayoutEffect(() => {
    for (const [k, v] of Object.entries(themeVars(themeId))) document.documentElement.style.setProperty(k, String(v))
  }, [themeId])
  // Each page opens at its top; the Life Road then scrolls to the current event itself.
  useLayoutEffect(() => {
    // Braces matter: newer browsers return a promise from scrollTo, which React would try to run as a clean-up.
    window.scrollTo(0, 0)
  }, [tab])
  // Bumped after each event so the character on stage can react.
  const [reactKey, setReactKey] = useState(0)

  return (
    // The page scrolls as one document at every size; the fixed nav's real height is reserved below it.
    <div className="flex min-h-dvh flex-col">
      <TopBar />
      {session.message && <div role="alert" className="surface-reading mx-auto mt-2 flex items-center gap-3 p-3 font-bold">{session.message}
        <button className="btn-3d btn-parch min-h-10 px-3" onClick={() => void flushAccount().catch(() => {})}>Retry save</button></div>}
      <main key={tab} className="anim-rise flex-1 pb-[calc(var(--nav-h)+0.75rem)]">
        <Suspense fallback={<p role="status" className="mx-auto max-w-[1240px] p-4 font-bold text-parch-200">Loading…</p>}>
        {tab === 'home' && <HomeScreen reactKey={reactKey} />}
        {tab === 'life' && <LifeRoadScreen />}
        {tab === 'learn' && <LearnScreen />}
        {tab === 'compete' && <CompeteScreen />}
        {tab === 'shop' && <ShopScreen />}
        {tab === 'profile' && <ProfileScreen />}
        {tab === 'settings' && <SettingsScreen />}
        {tab === 'showcase' && ShowcaseScreen && <ShowcaseScreen />}
        </Suspense>
      </main>
      <BottomNav />
      <CampaignEventModal onComplete={() => setReactKey((k) => k + 1)} />
      <CampaignSummary />
      <UnlockPrompt />
      <GameViewPrompt />
      <Tutorial />
      <Onboarding />
      <CharacterCreator />
    </div>
  )
}
