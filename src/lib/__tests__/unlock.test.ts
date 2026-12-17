import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createRun } from '../../campaign/run'
import { lifeOrder } from '../../data/lives'
import { streakOf } from '../daily'
import { lifeUnlocked } from '../unlock'
import { roleOfLife } from '../../campaign/roles'
import type { LifeId } from '../../types/game'

const runs = () => Object.fromEntries(lifeOrder.map((id) => [id, createRun(roleOfLife[id], 1)])) as Record<LifeId, ReturnType<typeof createRun>>

describe('life unlocks', () => {
  it('opens each life only after the one before finishes chapter 1', () => {
    const r = runs()
    assert.deepStrictEqual(lifeOrder.map((id) => lifeUnlocked(r, lifeOrder, id)), [true, false, false, false])
    r[lifeOrder[0]] = { ...r[lifeOrder[0]], index: 15 }
    assert.deepStrictEqual(lifeOrder.map((id) => lifeUnlocked(r, lifeOrder, id)), [true, true, false, false])
    r[lifeOrder[2]] = { ...r[lifeOrder[2]], finished: true }
    assert.strictEqual(lifeUnlocked(r, lifeOrder, lifeOrder[3]), true)
  })
})

describe('streak', () => {
  it('counts consecutive visited days, and survives until the end of today', () => {
    assert.strictEqual(streakOf(['2026-10-24', '2026-10-25', '2026-10-26'], '2026-10-26'), 3)
    assert.strictEqual(streakOf(['2026-10-24', '2026-10-25'], '2026-10-26'), 2)
    assert.strictEqual(streakOf(['2026-10-22', '2026-10-26'], '2026-10-26'), 1)
    assert.strictEqual(streakOf([], '2026-10-26'), 0)
  })
})
