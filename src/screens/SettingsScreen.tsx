import type { ReactNode } from 'react'
import type { Difficulty } from '../campaign/types'
import { GAME_VIEWS } from '../components/hud/gameViews'
import { LEVELS } from '../campaign/content'
import { AccountControls } from '../components/profile/AccountControls'
import { Icon } from '../components/ui/Icon'
import { settingsStore, updateSettings, type GameView, type RivalLevel } from '../lib/settings'
import { useGameDispatch } from '../state/GameProvider'

/** Every option in one place: difficulty, comfort, tours and data. */
export function SettingsScreen() {
  const settings = settingsStore.use()
  const dispatch = useGameDispatch()

  return (
    <div className="mx-auto flex w-full max-w-[860px] flex-col gap-6 px-4 pt-5 pb-10 lg:px-6">
      <header className="flex items-center gap-3">
        <Icon name="gear" className="h-10 w-10" />
        <div>
          <h1 className="txt-game text-3xl leading-none">Settings</h1>
          <p className="mt-1 text-[14px] font-semibold text-parch-200">Changes save right away on this device. Open this page any time with the gear at the top.</p>
        </div>
      </header>

      <Section id="view" icon="star" title="Game view">
        <Setting label="How much is on screen" about="This changes the layout only. Your questions stay the same.">
          <Choices<GameView>
            value={settings.gameView}
            options={GAME_VIEWS.map((v) => [v.id, v.label])}
            onChange={(gameView) => updateSettings({ gameView, viewChosen: true })}
          />
        </Setting>
        <ul className="flex flex-col gap-1 text-[13px] font-semibold text-parch-300">
          {GAME_VIEWS.map((v) => (
            <li key={v.id}>
              <strong className="text-parch-100">{v.label}:</strong> {v.about}
            </li>
          ))}
        </ul>
      </Section>

      <Section id="difficulty" icon="target" title="Question level">
        <Setting label="How hard the questions are" about="Used for the Daily Challenge and Compete duels. Today's daily questions keep their level once you start them.">
          <Choices<Difficulty>
            value={settings.questionLevel}
            options={LEVELS.map((l) => [l.id, `${l.n} · ${l.title}`])}
            onChange={(questionLevel) => updateSettings({ questionLevel })}
          />
          <p className="text-[13px] font-semibold text-parch-300">{LEVELS.find((l) => l.id === settings.questionLevel)?.about}.</p>
        </Setting>
        <Setting label="Practise lessons by level" about="The Learn tab groups lessons by the same three levels.">
          <div className="flex flex-wrap gap-2">
            {LEVELS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => { window.location.hash = `#/learn/level/${l.id}` }}
                className="btn-3d btn-parch min-h-11 rounded-[10px] px-3 text-[14px] font-extrabold"
              >
                Level {l.n} · {l.title}
              </button>
            ))}
          </div>
        </Setting>
        <p className="text-[13px] font-semibold text-parch-300">
          Story choices work the same for every player, so the stories have no difficulty setting. Lives open in order: College Freshman, Working Adult, Business Owner, then Basketball Player.
        </p>
      </Section>

      <Section id="compete" icon="bolt" title="Compete">
        <Setting
          label="Compete rival"
          about="How often the computer rival gets questions right, and how fast they answer. Starts with your next duel."
        >
          <Choices<RivalLevel>
            value={settings.rival}
            options={[['easier', 'Easier'], ['normal', 'Normal'], ['harder', 'Harder']]}
            onChange={(rival) => updateSettings({ rival })}
          />
        </Setting>
        <Setting label="Duel timer" about="The time you start with in a duel. You can still change it before each one.">
          <Choices<1 | 10>
            value={settings.duelMinutes}
            options={[[1, '1 minute'], [10, '10 minutes']]}
            onChange={(duelMinutes) => updateSettings({ duelMinutes })}
          />
        </Setting>
      </Section>

      <Section id="comfort" icon="star" title="Comfort">
        <Setting label="Fewer animations" about="Stops moving and sliding effects. Your device's own reduce-motion setting is always followed too.">
          <Choices<boolean>
            value={settings.reduceMotion}
            options={[[false, 'Off'], [true, 'On']]}
            onChange={(reduceMotion) => updateSettings({ reduceMotion })}
          />
        </Setting>
      </Section>

      <Section id="tours" icon="book" title="Help and tours">
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => dispatch({ type: 'tutorialStart' })} className="btn-3d btn-parch min-h-11 rounded-[10px] px-4 text-[14px] font-extrabold">
            Show me how to play
          </button>
          <button type="button" onClick={() => dispatch({ type: 'onboardingStart' })} className="btn-3d btn-parch min-h-11 rounded-[10px] px-4 text-[14px] font-extrabold">
            Profile and shop tour
          </button>
          <button type="button" onClick={() => dispatch({ type: 'setTab', tab: 'profile' })} className="btn-3d btn-parch min-h-11 rounded-[10px] px-4 text-[14px] font-extrabold">
            Change avatar or character names
          </button>
        </div>
      </Section>

      <Section id="data" icon="shield" title="Your data and privacy">
        <AccountControls />
      </Section>
    </div>
  )
}

function Section({ id, icon, title, children }: { id: string; icon: 'target' | 'star' | 'book' | 'shield' | 'bolt'; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`${id}-h`} className="surface-utility flex flex-col gap-4 p-4">
      <h2 id={`${id}-h`} className="txt-game-sm flex items-center gap-2 text-xl">
        <Icon name={icon} className="h-6 w-6" />
        {title}
      </h2>
      {children}
    </section>
  )
}

function Setting({ label, about, children }: { label: string; about: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      <div>
        <h3 className="font-display text-[17px] text-parch-100">{label}</h3>
        <p className="text-[13px] font-semibold text-parch-300">{about}</p>
      </div>
      {children}
    </div>
  )
}

function Choices<T extends string | number | boolean>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map(([v, text]) => (
        <button
          key={String(v)}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`btn-3d min-h-11 rounded-[10px] px-4 text-[14px] font-extrabold ${v === value ? 'btn-gold' : 'btn-parch'}`}
        >
          {v === value && <Icon name="check" className="mr-1 h-4 w-4" />}
          {text}
        </button>
      ))}
    </div>
  )
}
