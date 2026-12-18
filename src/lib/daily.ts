import { dayKey, makeStore } from './localStore'
import type { Difficulty } from '../campaign/types'
import { pickQuestions, questionByKey } from './questions'
import { settingsStore } from './settings'

// Daily challenge: five random questions a day, 10 FiCoins for each one answered correctly.
// Keep It Lit: a streak of the days the app was opened. Two missed days a week are forgiven.

export const DAILY_COUNT = 5
export const DAILY_COINS = 10
/** Missed days per week (Monday to Sunday) that do not break the streak. */
export const SKIPS_PER_WEEK = 2

interface DailyData {
  visits: string[]
  day: string
  /** question key -> whether the first answer was right */
  answers: Record<string, boolean>
  /** The question level today's set was drawn from, fixed by the first answer. */
  level?: Difficulty
}

const clean = (raw: unknown): DailyData => {
  const r = (raw ?? {}) as Partial<DailyData>
  return {
    visits: Array.isArray(r.visits) ? r.visits.filter((v): v is string => typeof v === 'string').slice(-400) : [],
    day: typeof r.day === 'string' ? r.day : '',
    answers: r.answers && typeof r.answers === 'object' ? Object.fromEntries(Object.entries(r.answers).filter(([, v]) => typeof v === 'boolean')) : {},
    level: r.level === 'starter' || r.level === 'builder' || r.level === 'expert' ? r.level : undefined,
  }
}

export const dailyStore = makeStore<DailyData>('filife.daily.v1', () => ({ visits: [], day: '', answers: {} }), clean)

const shift = (key: string, days: number) => {
  const [y, m, d] = key.split('-').map(Number)
  return dayKey(new Date(y, m - 1, d + days))
}

/** The Monday that starts the week of `key`. */
const weekOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number)
  return shift(key, -((new Date(y, m - 1, d).getDay() + 6) % 7))
}

/**
 * Days played in the current streak, ending today (or yesterday, if today has not been visited yet).
 * Up to SKIPS_PER_WEEK missed days in each week are skipped over instead of ending the streak.
 */
export function streakOf(visits: readonly string[], today = dayKey()): number {
  const set = new Set(visits)
  const first = [...set].sort()[0]
  if (!first) return 0
  const skips = new Map<string, number>()
  let cursor = set.has(today) ? today : shift(today, -1)
  let n = 0
  while (cursor >= first) {
    if (set.has(cursor)) n++
    else {
      const used = skips.get(weekOf(cursor)) ?? 0
      if (used >= SKIPS_PER_WEEK) break
      skips.set(weekOf(cursor), used + 1)
    }
    cursor = shift(cursor, -1)
  }
  return n
}

export function recordVisit(today = dayKey()) {
  const d = dailyStore.get()
  if (d.visits.includes(today)) return
  dailyStore.set({ ...d, visits: [...d.visits, today].slice(-400) })
}

const dailyCache = new Map<string, ReturnType<typeof pickQuestions>>()
export const dailyQuestions = (today = dayKey(), level: Difficulty = settingsStore.get().questionLevel) => {
  const id = `${today}:${level}`
  let q = dailyCache.get(id)
  if (!q) dailyCache.set(id, (q = pickQuestions(`daily:${id}`, DAILY_COUNT, level)))
  return q
}

/** Once today's first question is answered, today's set stays on that level, so switching cannot add questions. */
const levelFor = (d: DailyData, today: string): Difficulty => (d.day === today && d.level ? d.level : settingsStore.get().questionLevel)

/** Today's answers only; a new day starts clean. */
const answersFor = (d: DailyData, today: string) => (d.day === today ? d.answers : {})

/**
 * Record the first answer to a daily question. Returns the FiCoins to grant: DAILY_COINS for a
 * correct first answer, otherwise 0. A question can only ever pay once per day.
 */
export function answerDaily(key: string, option: number, today = dayKey()): number {
  const d = dailyStore.get()
  const q = questionByKey(key)
  const level = levelFor(d, today)
  if (!q || !dailyQuestions(today, level).some((p) => p.key === key)) return 0
  const answers = answersFor(d, today)
  if (key in answers) return 0
  const correct = option === q.q.answer_index
  dailyStore.set({ ...d, day: today, level, answers: { ...answers, [key]: correct } })
  return correct ? DAILY_COINS : 0
}

export function useDaily() {
  const d = dailyStore.use()
  settingsStore.use() // re-render when the question level changes
  const today = dayKey()
  const questions = dailyQuestions(today, levelFor(d, today))
  const answers = answersFor(d, today)
  const answered = questions.filter((p) => p.key in answers).length
  const correct = questions.filter((p) => answers[p.key]).length
  const streak = streakOf(d.visits, today)
  const litToday = d.visits.includes(today)
  /** Back after a break: earlier days exist, but today starts a new streak. */
  const welcomeBack = litToday && streak === 1 && d.visits.length > 1
  return { today, questions, answers, answered, correct, total: questions.length, streak, litToday, welcomeBack }
}
