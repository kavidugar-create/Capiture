import { useRef, useState } from 'react'
import { answerDaily, DAILY_COINS, SKIPS_PER_WEEK, useDaily } from '../../lib/daily'
import { useGameDispatch } from '../../state/GameProvider'
import type { PoolQuestion } from '../../lib/questions'
import { Icon } from '../ui/Icon'

/** Five random questions a day in the Learn tab; each right first answer pays DAILY_COINS FiCoins. */
export function DailyChallenge() {
  const dispatch = useGameDispatch()
  const { questions, answers, answered, correct, total, welcomeBack } = useDaily()
  const [picked, setPicked] = useState<Record<string, number>>({})
  const [fixing, setFixing] = useState(false)
  const done = answered === total
  const missed = questions.filter((p) => answers[p.key] === false)
  // One question at a time, starting at the first one still open.
  const next = questions.findIndex((p) => !(p.key in answers))
  const [at, setAt] = useState(Math.max(0, next))
  const q = questions[at]
  const boxRef = useRef<HTMLDivElement>(null)
  const isDone = q !== undefined && q.key in answers

  const answer = (key: string, option: number) => {
    if (key in answers) return
    setPicked((p) => ({ ...p, [key]: option }))
    const coins = answerDaily(key, option)
    if (coins > 0) dispatch({ type: 'grantCoins', amount: coins })
  }

  return (
    <section aria-labelledby="daily-h" className="surface-hud mt-5 p-4" data-daily>
      <div className="flex flex-wrap items-center gap-3">
        <Icon name="target" className="h-9 w-9" />
        <div className="min-w-0 flex-1">
          <h2 id="daily-h" className="txt-game-sm text-xl leading-tight">
            Daily Challenge
          </h2>
          <p className="text-[12px] font-bold text-sage-300">
            Five new questions every day · {DAILY_COINS} FiCoins for each one you get right
          </p>
        </div>
        <p className="w-full rounded-full border-2 border-ink bg-black/30 px-3 py-1 text-center text-[13px] font-extrabold tabular-nums sm:w-auto" data-daily-count>
          {answered}/{total} answered · {correct * DAILY_COINS} earned
        </p>
      </div>
      {welcomeBack && (
        <p className="mt-3 text-[14px] font-bold text-sage-300">Welcome back! Every day you play counts.</p>
      )}
      {done && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <p className="text-[14px] font-bold text-parch-200">
            All done for today. Come back tomorrow for five new questions. Up to {SKIPS_PER_WEEK} missed days a week won't break your streak.
          </p>
          {missed.length > 0 && !fixing && (
            <button type="button" onClick={() => setFixing(true)} className="btn-3d btn-teal min-h-11 rounded-[10px] px-4 text-[14px] font-extrabold">
              Fix your mistakes ({missed.length})
            </button>
          )}
        </div>
      )}
      {fixing && <FixMistakes questions={missed} onClose={() => setFixing(false)} />}
      <ol className="mt-3 flex gap-2" aria-label="Today's questions">
        {questions.map((p, n) => (
          <li key={p.key} className="flex-1 sm:flex-none">
            <button
              type="button"
              onClick={() => setAt(n)}
              aria-current={n === at ? 'step' : undefined}
              aria-label={`Question ${n + 1}, ${!(p.key in answers) ? 'not answered yet' : answers[p.key] ? 'answered correctly' : 'answered incorrectly'}`}
              className={`min-h-11 w-full rounded-[10px] border-[3px] border-ink text-[14px] font-extrabold tabular-nums sm:w-12 ${
                !(p.key in answers) ? 'bg-parch-100 text-ink' : answers[p.key] ? 'bg-cash-500 text-ink' : 'bg-ember-500 text-white'
              } ${n === at ? 'ring-[3px] ring-brass-400' : ''}`}
            >
              {!(p.key in answers) ? n + 1 : answers[p.key] ? '✓' : '✗'}
            </button>
          </li>
        ))}
      </ol>
      {q && (
        <div ref={boxRef} tabIndex={-1} className="surface-reading mt-3 px-3.5 py-3 outline-none" data-daily-q={q.key}>
          <p className="text-[11px] font-extrabold tracking-wide text-ink-soft uppercase">
            {at + 1} of {total} · {q.topic}
          </p>
          <p className="font-display mt-0.5 text-[18px] leading-snug">{q.q.prompt}</p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {q.q.options.map((opt, i) => {
              const state = !isDone ? 'idle' : i === q.q.answer_index ? 'right' : i === picked[q.key] ? 'wrong' : 'idle'
              return (
                <li key={opt}>
                  <button
                    type="button"
                    disabled={isDone}
                    onClick={() => answer(q.key, i)}
                    className={`min-h-11 w-full rounded-[10px] border-[3px] border-ink px-3 py-1 text-left text-[15px] font-bold ${
                      state === 'right' ? 'bg-cash-500 text-ink' : state === 'wrong' ? 'bg-ember-500 text-white' : 'bg-parch-100 text-ink enabled:hover:bg-parch-200'
                    }`}
                  >
                    {opt}
                  </button>
                </li>
              )
            })}
          </ul>
          <div aria-live="polite">
            {isDone && <p className="mt-2 text-[14px] font-semibold text-ink-soft"><strong>{answers[q.key] ? 'You answered correctly. ' : 'Your first answer was incorrect. '}</strong>{q.q.explanation}</p>}
          </div>
          {isDone && next >= 0 && (
            <button type="button" onClick={() => {
                setAt(next)
                // This button goes away, so hand keyboard and screen reader users the new question.
                boxRef.current?.focus({ preventScroll: true })
              }}
              className="btn-3d btn-gold mt-3 min-h-11 rounded-[10px] px-4 text-[14px] font-extrabold text-ink">
              Next question
            </button>
          )}
        </div>
      )}
    </section>
  )
}

/** A free second try at today's missed questions. No coins and no penalty: just the right answer and why. */
function FixMistakes({ questions, onClose }: { questions: PoolQuestion[]; onClose: () => void }) {
  const [tries, setTries] = useState<Record<string, number>>({})
  const left = questions.filter((p) => tries[p.key] !== p.q.answer_index).length
  return (
    <section aria-labelledby="fix-h" className="mt-3 rounded-[12px] border-[3px] border-ink bg-black/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="fix-h" className="txt-game-sm text-lg">Fix your mistakes</h3>
        <button type="button" onClick={onClose} className="btn-3d btn-parch min-h-10 rounded-[10px] px-3 text-[13px] font-extrabold">
          {left === 0 ? 'Done' : 'Close'}
        </button>
      </div>
      <p className="text-[13px] font-semibold text-parch-200">Practice only: try again as many times as you like.</p>
      <ol className="mt-2 grid gap-3 lg:grid-cols-2">
        {questions.map((p) => {
          const mine = tries[p.key]
          const solved = mine === p.q.answer_index
          return (
            <li key={p.key} className="surface-reading px-3.5 py-3" data-fix-q={p.key}>
              <p className="font-display text-[16px] leading-snug">{p.q.prompt}</p>
              <ul className="mt-2 flex flex-col gap-1.5">
                {p.q.options.map((opt, i) => (
                  <li key={opt}>
                    <button
                      type="button"
                      disabled={solved}
                      aria-pressed={mine === i}
                      onClick={() => setTries((t) => ({ ...t, [p.key]: i }))}
                      className={`min-h-10 w-full rounded-[10px] border-[3px] border-ink px-2.5 py-1 text-left text-[14px] font-bold ${
                        mine === i ? (solved ? 'bg-cash-500 text-ink' : 'bg-ember-500 text-white') : 'bg-parch-100 text-ink enabled:hover:bg-parch-200'
                      }`}
                    >
                      {opt}
                    </button>
                  </li>
                ))}
              </ul>
              {mine !== undefined && (
                <p className="mt-2 text-[13px] font-semibold text-ink-soft" aria-live="polite">
                  <strong>{solved ? 'Got it! ' : 'Not quite, try again. '}</strong>
                  {solved && p.q.explanation}
                </p>
              )}
            </li>
          )
        })}
      </ol>
    </section>
  )
}
