import catalogRaw from './content/learn-catalog.json'
import { ROLES } from './roles'
import type { AccountId, Callback, Category, ChoiceDef, Difficulty, EventDef, EventRef, Lesson, MoneyOp, RoleId, Source } from './types'
import { validatePack } from './validate'

// The shared Learn catalog, and the four campaign packs, which load one at a time
// when a life is opened. Events reference catalog lessons by id/version; no event
// owns its own copy of a lesson. The catalog lists every event, so saves, new runs
// and Learn work without any pack.

type Raw = Record<string, any>

const PACKS: Record<RoleId, () => Promise<{ default: unknown }>> = {
  college: () => import('./content/college-v2-events.json'),
  adult: () => import('./content/adult-events.json'),
  business: () => import('./content/business-events.json'),
  athlete: () => import('./content/athlete-events.json'),
}

function normalizeOp(m: Raw): MoneyOp {
  const cents = m.amount_cents as number
  switch (m.type) {
    case 'spend':
      return { op: 'spend', account: m.account, cents }
    case 'earn':
      return { op: 'earn', account: m.account, cents }
    case 'transfer_up_to':
      return { op: 'transfer_up_to', source: m.source, destination: m.destination, cents }
    case 'schedule_income':
      return { op: 'schedule_income', account: m.account, cents, afterDays: m.after_days, note: m.note }
    case 'buy_up_to':
      return { op: 'buy_up_to', account: m.account, asset: m.asset, cents, bufferCents: m.buffer_cents, requiresBrokerage: m.requires_brokerage }
    default:
      return { op: 'sell_up_to', asset: m.asset, destination: m.account as AccountId, cents }
  }
}

function normalizeCallback(cb: Raw): Callback {
  switch (cb.type) {
    case 'workload_modifier':
      return { type: 'workload_modifier', gte: cb.condition.gte, stress: cb.effect.stress, choiceIds: cb.choice_ids }
    case 'prior_choice_text':
      return { type: 'prior_choice_text', eventId: cb.event_id, flags: cb.flags }
    case 'utility_deadline':
      return { type: 'utility_deadline', choiceIds: cb.choice_ids, afterDays: cb.after_days, description: cb.description }
    case 'actual_holdings':
      return { type: 'actual_holdings', eventId: cb.event_id }
    case 'chapter_summary':
      return { type: 'chapter_summary' }
    default:
      return { type: 'note', description: String(cb.description ?? '') }
  }
}

function normalizeEvent(e: Raw, role: RoleId): EventDef {
  const choices: ChoiceDef[] = e.choices.map((c: Raw) => ({
    id: c.id,
    label: c.label,
    money: c.money.map(normalizeOp),
    stats: c.stats,
    reason: c.reason,
    flags: c.flags,
    playstyles: c.playstyles,
    outcomeText: c.outcome_text ?? c.reason,
  }))
  return {
    id: e.id,
    role,
    chapter: e.chapter,
    chapterTitle: e.chapter_title ?? ROLES[role].chapters[e.chapter - 1],
    slot: e.slot,
    title: e.title,
    required: e.required,
    lessonId: e.lesson_id,
    lessonVersion: e.lesson_version,
    mode: e.mode,
    scenario: e.scenario,
    caseTerms: e.case_terms ?? [],
    choices,
    callbacks: (e.callbacks ?? []).map(normalizeCallback),
    date: e.date,
    year: role === 'college' ? e.year : 1,
  }
}

/** Events of the packs loaded so far. */
export const eventsByRole: Partial<Record<RoleId, EventDef[]>> = {}
const eventsById: Record<string, EventDef> = {}

export const storyLoaded = (role: RoleId) => role in eventsByRole

/** Load a life's events. Its run can be created and saved before this, but not played. */
export async function loadStory(role: RoleId): Promise<void> {
  if (storyLoaded(role)) return
  const raw = (await PACKS[role]()).default as Raw
  if (import.meta.env.DEV) {
    const problems = validatePack(raw, ROLES[role], new Map(lessons.map((l) => [l.id, l.version])))
    if (problems.length > 0) throw new Error(`Capiture content failed validation:\n${problems.join('\n')}`)
  }
  const events = (raw.events as Raw[]).map((e) => normalizeEvent(e, role))
  for (const e of events) eventsById[e.id] = e
  eventsByRole[role] = events
}

export const getEvent = (id: string): EventDef => {
  const e = eventsById[id]
  if (!e) throw new Error(`Unknown event ${id}, or its story is not loaded`)
  return e
}

export const CHAPTER_POSITIONS = [15, 15, 10] as const

// ── Learn catalog ───────────────────────────────────────────────────────────

const cat = catalogRaw as Raw

export const lessons: Lesson[] = cat.lessons.map((l: Raw) => ({
  id: l.id,
  version: l.version,
  categoryId: l.category_id,
  title: l.title,
  objective: l.objective,
  sentences: l.sentences,
  quiz: l.quiz,
  difficulty: l.difficulty,
  prerequisites: l.prerequisites ?? [],
  sourceIds: l.source_ids ?? [],
  eventRefs: (l.event_refs ?? []).map((r: Raw) => ({ character: r.character, eventId: r.event_id, chapter: r.chapter, slot: r.slot, required: r.required, title: r.title, lessonId: l.id })),
}))
export const categories: Category[] = cat.categories.map((c: Raw) => ({ id: c.id, title: c.title, lessonIds: c.lesson_ids }))
export const sources: Record<string, Source> = Object.fromEntries(cat.sources.map((s: Raw) => [s.id, { id: s.id, title: s.title, url: s.url }]))
export const lessonsById: Record<string, Lesson> = Object.fromEntries(lessons.map((l) => [l.id, l]))

/** Every event's place in its story, available before the story itself loads. */
export const eventIndex: Record<string, EventRef> = Object.fromEntries(lessons.flatMap((l) => l.eventRefs.map((r) => [r.eventId, r])))
// Ids follow authored order; run selection depends on that order staying the same.
const indexInOrder = Object.values(eventIndex).sort((a, b) => (a.eventId < b.eventId ? -1 : 1))

/** Events that can fill a chapter position, in authored order. */
export const eventsAt = (role: RoleId, chapter: number, slot: number) => indexInOrder.filter((e) => e.character === role && e.chapter === chapter && e.slot === slot)

/** The Library's levels, easiest first. Every lesson stays open; levels suggest an order. */
export const LEVELS: { id: Difficulty; n: number; title: string; about: string }[] = [
  { id: 'starter', n: 1, title: 'Starter', about: 'Everyday money: plans, saving, spending and staying safe' },
  { id: 'builder', n: 2, title: 'Builder', about: 'Borrowing, work, insurance and growing savings' },
  { id: 'expert', n: 3, title: 'Expert', about: 'Investing, retirement and running a business' },
]
export const levelOf = (l: Pick<Lesson, 'difficulty'>) => LEVELS.find((v) => v.id === l.difficulty) ?? LEVELS[0]

export const lessonKey = (l: Pick<Lesson, 'id' | 'version'>) => `${l.id}@${l.version}`
export const lessonForEvent = (e: Pick<EventDef, 'lessonId'>): Lesson => lessonsById[e.lessonId]
export const eventLessonKey = (e: Pick<EventDef, 'lessonId' | 'lessonVersion'>) => `${e.lessonId}@${e.lessonVersion}`
export const lessonByKey = (key: string): Lesson | undefined => lessonsById[key.split('@')[0]]
