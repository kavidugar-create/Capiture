import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import '../../campaign/__tests__/helpers'
import { gameReducer, initialState } from '../gameReducer'

describe('first start', () => {
  it('"Start this life" goes straight into the first event', () => {
    const asked = gameReducer(initialState, { type: 'openEvent' })
    assert.equal(asked.creator?.firstTime, true)
    const look = asked.lives[asked.activeLifeId].appearance
    const started = gameReducer(asked, { type: 'saveCharacter', target: asked.activeLifeId, appearance: look })
    assert.equal(started.creator, null)
    assert.equal(started.lives[asked.activeLifeId].customized, true)
    assert.equal(started.eventOpen, true)
  })

  it('editing a look later only saves it', () => {
    const editing = gameReducer(initialState, { type: 'openCreator', target: initialState.activeLifeId })
    const saved = gameReducer(editing, { type: 'saveCharacter', target: initialState.activeLifeId, appearance: editing.lives[initialState.activeLifeId].appearance })
    assert.equal(saved.eventOpen, false)
  })

  it('replaying the tour starts after the welcome card', () => {
    const s = gameReducer(initialState, { type: 'onboardingStart' })
    assert.equal(s.onboarding.step, 1)
  })
})
