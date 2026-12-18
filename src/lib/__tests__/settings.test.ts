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
