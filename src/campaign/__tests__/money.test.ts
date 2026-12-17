import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { summerPayCents } from '../engine'
import { previewChoice, type PreviewState } from '../money'

const base: PreviewState = { accounts: { checking: 1000 }, lots: [], prices: { broad: 10000, single: 2000 }, brokerage: false }
const earnThenSpend = {
  money: [
    { op: 'earn' as const, account: 'checking' as const, cents: 2500 },
    { op: 'spend' as const, account: 'checking' as const, cents: 3000 },
  ],
}

describe('choice preview', () => {
  it('lets new income cover a purchase when nothing is unpaid', () => {
    assert.equal(previewChoice(base, earnThenSpend).ok, true)
  })

  it('settles unpaid costs from new income before a later purchase can use it', () => {
    const preview = previewChoice({ ...base, arrears: { personal: 2000 } }, earnThenSpend)
    // $10 + $25 earned − $20 unpaid = $15, which cannot cover $30, so the choice is blocked
    // instead of driving checking below zero.
    assert.equal(preview.ok, false)
    assert.match(preview.ops[0].text, /\$20\.00 goes to unpaid costs first/)
  })

  it('only settles unpaid costs in the same bucket', () => {
    assert.equal(previewChoice({ ...base, arrears: { business: 2000 } }, earnThenSpend).ok, true)
  })
})

describe('summer pay', () => {
  it('uses the known placement rate', () => {
    assert.equal(summerPayCents('local', undefined), 22000)
  })

  it('falls back to the dollar flag for a new placement', () => {
    assert.equal(summerPayCents('studio', 175.5), 17550)
  })

  it('never returns NaN when content gives no usable amount', () => {
    for (const bad of [undefined, 'abc', NaN, -5, Infinity]) {
      assert.equal(summerPayCents('toString', bad), null)
      assert.equal(summerPayCents('studio', bad), null)
    }
  })
})
