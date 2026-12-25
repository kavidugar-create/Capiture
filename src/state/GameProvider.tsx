import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type Dispatch, type ReactNode } from 'react'
import { recordAccountAnswer } from '../lib/accountSession'
import { loadStory, storyLoaded } from '../campaign/content'
import type { RoleNames } from '../campaign/names'
import { roleOfLife } from '../campaign/roles'
import { createRun, type CampaignRun } from '../campaign/run'
import { newSeed } from '../campaign/selection'
import { lifeOrder } from '../data/lives'
import { loadSaved, readStoredProgress, writeSaved } from '../lib/saveStore'
import { tabFromHash } from '../lib/tabHash'
import { lifeUnlocked } from '../lib/unlock'
import { markOnboardingSeen, markTutorialSeen, onboardingSeen, tutorialSeen } from '../lib/tutorialStore'
import type { LifeId } from '../types/game'
import { gameReducer, initialState, syncLives, type GameAction, type GameState } from './gameReducer'

const GameStateContext = createContext<GameState | null>(null)
const GameDispatchContext = createContext<Dispatch<GameAction> | null>(null)

export function GameProvider({ children }: { children: ReactNode }) {
  // Start on the tab named in the URL, so a refresh keeps the player where they were.
  // First-time players always begin on Home with the tour.
  // A new player meets their first character in the creator, then takes the tour.
  const [state, dispatch] = useReducer(gameReducer, initialState, (s) => {
    const seen = tutorialSeen()
    // Players who finished the old tour before the welcome tour existed count as onboarded.
    const onboarded = seen || onboardingSeen()
    const { lives, account, coinBase, mastery, runs, shop } = loadSaved(s.lives, s.account)
    const creator = tabFromHash(window.location.hash) !== 'home' || lives.freshman.customized || !onboarded ? null : { target: 'freshman' as const, firstTime: true }
    // Each run is created once with its own seed and then always loaded, never rerolled.
    const allRuns = Object.fromEntries(lifeOrder.map((id) => [id, runs[id] ?? createRun(roleOfLife[id], newSeed())])) as Record<LifeId, CampaignRun>
    return syncLives({
      ...s,
      lives,
      account,
      coinBase,
      mastery,
      shop,
      runs: allRuns,
      creator,
      tab: tabFromHash(window.location.hash),
      tutorial: { step: onboarded && !seen ? 0 : null, rewarded: false },
      onboarding: { step: onboarded || tabFromHash(window.location.hash) !== 'home' ? null : 0 },
    })
  })
  useEffect(() => {
    if (state.onboarding.step === null) markOnboardingSeen()
    if (state.onboarding.step === null && state.tutorial.step === null) markTutorialSeen()
  }, [state.onboarding.step, state.tutorial.step])
  const [saved, setSaved] = useState(true)
  useEffect(() => {
    setSaved(writeSaved(state.lives, state.account, state.coinBase, state.mastery, state.runs, state.shop))
  }, [state.lives, state.account, state.coinBase, state.mastery, state.runs, state.shop])
  // Another open tab saved: merge its receipts and adopt any run it has advanced further.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== 'filife.save.v3') return
      const stored = readStoredProgress()
      if (stored) dispatch({ type: 'syncStorage', coinBase: stored.coinBase, mastery: stored.mastery, runs: stored.runs, shop: stored.shop })
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])
  const runs = useRef(state.runs)
  useEffect(() => { runs.current = state.runs }, [state.runs])
  const [story, setStory] = useState<'ready' | 'loading' | 'failed'>('ready')
  const latest = useRef(0)
  const playerAction = useCallback((action: GameAction) => {
    // Anything the player does while a story loads replaces that choice, so a late load never moves them.
    const turn = ++latest.current
    setStory('ready')
    if (action.type === 'selectLife' && !storyLoaded(roleOfLife[action.lifeId]) && lifeUnlocked(runs.current, lifeOrder, action.lifeId)) {
      const slow = setTimeout(() => { if (turn === latest.current) setStory('loading') }, 300)
      loadStory(roleOfLife[action.lifeId]).then(
        () => { if (turn === latest.current) { setStory('ready'); dispatch(action) } },
        () => { if (turn === latest.current) setStory('failed') },
      ).finally(() => clearTimeout(slow))
      return
    }
    if (action.type === 'learnAnswer') recordAccountAnswer(action.questionId, action.option)
    if (action.type === 'campaign' && action.step.op === 'answer') recordAccountAnswer(action.step.questionId, action.step.option)
    dispatch(action)
  }, [])
  return (
    <GameStateContext.Provider value={state}>
      <GameDispatchContext.Provider value={playerAction}><>{!saved && <p role="alert" className="surface-reading m-2 p-3 font-bold">Your browser couldn’t save your latest changes. Keep this tab open and check your browser storage.</p>}{children}
        <div role="status" className="fixed inset-x-4 top-20 z-50 mx-auto w-fit">
          {story === 'loading' && <p className="surface-reading p-3 font-bold">Opening this story…</p>}
          {story === 'failed' && <p className="surface-reading flex items-center gap-3 p-3 font-bold">This story couldn’t load. Check your connection.
            <button type="button" className="btn-3d btn-parch min-h-11 px-4" onClick={() => location.reload()}>Reload</button></p>}
        </div></></GameDispatchContext.Provider>
    </GameStateContext.Provider>
  )
}

export function useGame() {
  const state = useContext(GameStateContext)
  if (!state) throw new Error('useGame must be used inside <GameProvider>')
  return state
}

export function useGameDispatch() {
  const dispatch = useContext(GameDispatchContext)
  if (!dispatch) throw new Error('useGameDispatch must be used inside <GameProvider>')
  return dispatch
}

export function useActiveLife() {
  const state = useGame()
  return state.lives[state.activeLifeId]
}

/** The active life's campaign run and the player's learning progress. */
export function useCampaign() {
  const state = useGame()
  return { run: state.runs[state.activeLifeId], mastery: state.mastery }
}

/** Every protagonist's current display name, for the {xxxName} tokens. */
export function useRoleNames(): RoleNames {
  const { lives } = useGame()
  return useMemo(
    () => ({ college: lives.freshman.name, adult: lives.professional.name, business: lives.entrepreneur.name, athlete: lives.athlete.name }),
    [lives.freshman.name, lives.professional.name, lives.entrepreneur.name, lives.athlete.name],
  )
}
