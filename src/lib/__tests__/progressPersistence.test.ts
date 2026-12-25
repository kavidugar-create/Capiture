import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import '../../campaign/__tests__/helpers'
import { lessonsById } from '../../campaign/content'
import { createRun } from '../../campaign/run'
import { gameReducer, initialState } from '../../state/gameReducer'
import { loadSaved, readStoredProgress, writeSaved, isPlayableRun } from '../saveStore'
import { cleanShop } from '../shopStore'

const key = 'filife.save.v3'
let store: Map<string, string>
const load = () => loadSaved(initialState.lives, initialState.account)
const save = (s = initialState) => writeSaved(s.lives, s.account, s.coinBase, s.mastery, s.runs, s.shop)

describe('player save regressions', () => {
  beforeEach(() => {
    store = new Map()
    Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    } } })
  })
  afterEach(() => { Reflect.deleteProperty(globalThis, 'window') })
  it('keeps unreadable JSON before writing a fresh save', () => {
    store.set(key, '{incomplete')
    assert.deepStrictEqual(load().mastery, {})
    assert.strictEqual(save(), true)
    assert.ok(([...store.values()]).includes('{incomplete'))
  })
  it('rejects incomplete runs and chapter progress without matching decisions', () => {
    const r = createRun('college', 5)
    for (const patch of [{ accounts: null }, { lots: null }, { lots: [null] }, { index: 15 }, { finished: true }, { history: [null] }]) {
      assert.strictEqual(isPlayableRun({ ...r, ...patch }, 'freshman'), false)
    }
  })
  it('discards unknown lesson rewards and handles damaged question receipts', () => {
    save()
    const raw = JSON.parse(store.get(key)!)
    raw.player.mastery = { 'unknown@1': { completed: true, receipts: { x: { coins: 100000 } } },
      'budget@1': { receipts: { 'budget.v1.q1': null }, acknowledged: [] } }
    store.set(key, JSON.stringify(raw))
    assert.strictEqual(load().account.fiCoins, 250)
    assert.deepStrictEqual(load().mastery['budget@1'].receipts, {})
    assert.deepStrictEqual(cleanShop({ owned: ['shop.title.penny-planner'] }).owned, [])
  })
  it('preserves the saved reward and first committed run on a stale write', () => {
    save({ ...initialState, coinBase: 270, runs: { ...initialState.runs, freshman: { ...initialState.runs.freshman, rev: 1, flags: { first: true } } } })
    save({ ...initialState, runs: { ...initialState.runs, freshman: { ...initialState.runs.freshman, rev: 1, flags: { second: true } } } })
    assert.strictEqual(readStoredProgress()?.coinBase, 270)
    assert.deepStrictEqual(load().runs.freshman?.flags, { first: true })
  })
  it('earns a lesson, badge and XP once and preserves the totals across loads', () => {
    let state = initialState
    assert.strictEqual(state.account.lessonsCompleted, 0)
    for (const q of lessonsById.budget.quiz) {
      state = gameReducer(state, { type: 'learnAnswer', lessonId: 'budget', questionId: q.id, option: q.answer_index, now: 1 })
      state = gameReducer(state, { type: 'learnAcknowledge', lessonId: 'budget', questionId: q.id })
    }
    assert.partialDeepStrictEqual(state.account, { lessonsCompleted: 1, xp: 25, fiCoins: 260 })
    assert.equal((state.account.badges).length, 1)
    save(state)
    assert.partialDeepStrictEqual(load().account, { xp: 25, lessonsCompleted: 1 })
  })
})

