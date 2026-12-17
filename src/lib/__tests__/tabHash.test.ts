import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { tabFromHash } from '../tabHash'

describe('tab from URL', () => {
  it('opens ordinary tabs and falls back to home for unknown ones', () => {
    assert.equal(tabFromHash('#/learn', false), 'learn')
    assert.equal(tabFromHash('#/nope', false), 'home')
  })

  it('keeps the showcase sheet out of the public build', () => {
    assert.equal(tabFromHash('#/showcase', false), 'home')
    assert.equal(tabFromHash('#/showcase', true), 'showcase')
  })
})
