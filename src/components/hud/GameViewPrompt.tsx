import { useEffect, useRef } from 'react'
import { settingsStore, updateSettings, type GameView } from '../../lib/settings'
import { useGame } from '../../state/GameProvider'
import { pendingSummary } from '../campaign/CampaignSummary'
import { Icon } from '../ui/Icon'
import { GAME_VIEWS } from './gameViews'

/** Asked once, on Home when nothing else is open: how much of the game to show. Neither choice is marked as better. */
export function GameViewPrompt() {
  const { viewChosen } = settingsStore.use()
  const { tab, eventOpen, creator, tutorial, onboarding, runs, activeLifeId } = useGame()
  const show = !viewChosen && tab === 'home' && !eventOpen && !creator && tutorial.step === null && onboarding.step === null && pendingSummary(runs[activeLifeId]) === null
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (show && !d.open) d.showModal()
    else if (!show && d.open) d.close()
  }, [show])

  const pick = (gameView: GameView) => updateSettings({ gameView, viewChosen: true })

  return (
    <dialog
      ref={ref}
      aria-labelledby="view-h"
      onCancel={(e) => {
        e.preventDefault()
        pick(settingsStore.get().gameView)
      }}
      className="m-auto w-[min(36rem,calc(100vw-1.5rem))] bg-transparent text-parch-100 backdrop:backdrop-blur-[2px]"
    >
      {show && (
        <div className="panel-wood anim-rise flex flex-col gap-4 p-5">
          <h2 id="view-h" className="txt-game text-2xl">Choose your game view</h2>
          <p className="text-[14px] font-semibold text-parch-200">How much would you like on screen? You can change this any time in Settings.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {GAME_VIEWS.map((v) => (
              <button key={v.id} type="button" onClick={() => pick(v.id)} className="btn-3d btn-parch flex flex-col items-start gap-1 rounded-[12px] p-4 text-left">
                <span className="flex items-center gap-2">
                  <Icon name={v.icon} className="h-7 w-7" />
                  <span className="font-display text-[19px]">{v.label}</span>
                </span>
                <span className="text-[13px] font-semibold">{v.about}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </dialog>
  )
}
