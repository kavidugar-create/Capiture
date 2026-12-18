import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { botTimeline, type Rival } from '../league'
import { rivalAt } from '../settings'
import { tabFromHash } from '../tabHash'

const rival = { name: 'Test', appearance: {} as Rival['appearance'], skill: 0.7, pace: 5 } satisfies Rival
const right = (r: Rival) => [...Array(40)].reduce((n, _, i) => n + botTimeline(r, `s${i}`).filter((b) => b.correct).length, 0)

describe('settings', () => {
  it('an easier rival gets fewer right, a harder one more', () => {
    assert.ok(right(rivalAt(rival, 'easier')) < right(rival))
    assert.ok(right(rivalAt(rival, 'harder')) > right(rival))
    assert.deepEqual(rivalAt(rival, 'normal'), rival)
  })

  it('has its own page in the URL', () => {
    assert.equal(tabFromHash('#/settings'), 'settings')
  })
})

describe('question level, kinder streak, life titles', () => {
  it('draws questions only from the chosen level', async () => {
    const { pickQuestions } = await import('../questions')
    for (const level of ['starter', 'builder', 'expert'] as const) {
      const qs = pickQuestions('t', 10, level)
      assert.equal(qs.length, 10)
      assert.ok(qs.every((q) => q.level === level))
    }
  })

  it('forgives two missed days a week, not three', async () => {
    const { streakOf } = await import('../daily')
    // 2026-10-26 is a Monday. Missed Wednesday: still a 3-day streak.
    assert.equal(streakOf(['2026-10-26', '2026-10-27', '2026-10-29'], '2026-10-29'), 3)
    // Missed Tue, Wed and Thu: the streak starts again.
    assert.equal(streakOf(['2026-10-26', '2026-10-30'], '2026-10-30'), 1)
  })

  it('gives every finished life an encouraging title', async () => {
    const { createRun } = await import('../../campaign/run')
    const { lifeTitle } = await import('../../campaign/lifeTitle')
    const run = createRun('college', 1)
    assert.equal(lifeTitle({ ...run, debt: 5000 }).title, 'Every Bill Paid')
    assert.ok(['Debt-Free Saver', 'Every Bill Paid'].includes(lifeTitle(run).title))
  })
})
