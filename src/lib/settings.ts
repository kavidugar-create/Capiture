import { makeStore } from './localStore'
import type { Rival } from './league'

export type RivalLevel = 'easier' | 'normal' | 'harder'

export interface Settings {
  /** How often, and how fast, the Compete rival answers. */
  rival: RivalLevel
  /** Default duel length in minutes. */
  duelMinutes: 1 | 10
  /** Turn animations off even when the device allows them. */
  reduceMotion: boolean
}

export const SETTINGS_KEY = 'filife.settings.v1'
const defaults: Settings = { rival: 'normal', duelMinutes: 1, reduceMotion: false }
const LEVELS: RivalLevel[] = ['easier', 'normal', 'harder']

const clean = (raw: unknown): Settings => {
  const r = (raw ?? {}) as Partial<Settings>
  return {
    rival: LEVELS.includes(r.rival as RivalLevel) ? (r.rival as RivalLevel) : defaults.rival,
    duelMinutes: r.duelMinutes === 10 ? 10 : 1,
    reduceMotion: r.reduceMotion === true,
  }
}

export const settingsStore = makeStore<Settings>(SETTINGS_KEY, () => defaults, clean)

export const updateSettings = (patch: Partial<Settings>) => settingsStore.set({ ...settingsStore.get(), ...patch })

/** The rival as they play under the chosen strength: right less (or more) often, and slower (or faster). */
export function rivalAt(rival: Rival, level: RivalLevel): Rival {
  if (level === 'easier') return { ...rival, skill: Math.max(0.3, rival.skill - 0.2), pace: rival.pace * 1.4 }
  if (level === 'harder') return { ...rival, skill: Math.min(0.95, rival.skill + 0.1), pace: rival.pace * 0.8 }
  return rival
}
