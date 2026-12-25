import assert from 'node:assert/strict'
import { it } from 'node:test'
import { loadStory, storyLoaded } from '../../campaign/content'
import { createRun } from '../../campaign/run'
import { isPlayableRun } from '../../lib/saveStore'
import { gameReducer, initialState, syncLives } from '../gameReducer'

// This file must not import the campaign helpers: they load every story.
it('saves and new runs work before a story loads, and choosing the life afterwards shows it', async () => {
  assert.equal(storyLoaded('adult'), false)
  assert.equal(isPlayableRun(createRun('adult', 5), 'professional'), true)
  const state = syncLives({ ...initialState, runs: { ...initialState.runs, freshman: { ...initialState.runs.freshman, index: 15 } } })
  assert.equal(state.lives.professional.situation, '')
  await loadStory('adult')
  const chosen = gameReducer(state, { type: 'selectLife', lifeId: 'professional', tab: 'life' })
  assert.equal(chosen.activeLifeId, 'professional')
  assert.equal(chosen.tab, 'life')
  assert.match(chosen.lives.professional.situation, /Net pay/)
  assert.equal(storyLoaded('business'), false)
})
