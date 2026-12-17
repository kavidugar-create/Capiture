import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { gameReducer, initialState } from '../../state/gameReducer'
import { applyGoal, applyPurchase, cleanShop, emptyShop, goalStatus, mergeShop } from '../shopStore'

const dragon = 'shop.pet.auric-star-dragon'
const tabby = 'shop.pet.pocket-tabby'
const none = new Set<string>()

describe('savings goal', () => {
  it('is free to set, change and clear, and never touches coins or equipment', () => {
    let s = gameReducer(initialState, { type: 'shopGoal', itemId: dragon })
    assert.strictEqual(s.shop.goalId, dragon)
    assert.strictEqual(s.account.fiCoins, initialState.account.fiCoins)
    assert.deepStrictEqual(s.shop.owned, [])
    assert.deepStrictEqual(s.shop.equipped, {})
    assert.deepStrictEqual(s.shop.receipts, [])
    s = gameReducer(s, { type: 'shopGoal', itemId: tabby })
    assert.strictEqual(s.shop.goalId, tabby)
    s = gameReducer(s, { type: 'shopGoal', itemId: null })
    assert.strictEqual(s.shop.goalId, null)
  })

  it('refuses owned, unknown, or unpriced items as goals', () => {
    assert.strictEqual(applyGoal(emptyShop, new Set([tabby]), tabby).goalId, null)
    assert.strictEqual(applyGoal(emptyShop, none, 'shop.nope').goalId, null)
  })

  it('tracks the live price and real balance through each state', () => {
    assert.deepStrictEqual(goalStatus(null, none, 50), { kind: 'none' })
    assert.partialDeepStrictEqual(goalStatus(dragon, none, 100), { kind: 'saving', remaining: 500 })
    // Over the price: reached, and nothing is bought.
    assert.partialDeepStrictEqual(goalStatus(dragon, none, 900), { kind: 'reached' })
    assert.partialDeepStrictEqual(goalStatus(dragon, new Set([dragon]), 0), { kind: 'collected' })
    assert.deepStrictEqual(goalStatus('shop.retired.thing', none, 900), { kind: 'unavailable', item: undefined })
  })

  it('recognizes the goal as collected after it is bought in the shop, and keeps the goal', () => {
    const shop = applyGoal(emptyShop, none, dragon)
    const r = applyPurchase(shop, 700, dragon, { equip: false, legacyOwned: false, assetOk: true, now: 1 })
    if (!r.ok) throw new Error('purchase failed')
    assert.strictEqual(r.shop.goalId, dragon)
    assert.strictEqual(goalStatus(r.shop.goalId, new Set(r.shop.owned), 100).kind, 'collected')
  })

  it('survives a save round trip and merges with the newer copy winning', () => {
    const saved = cleanShop(JSON.parse(JSON.stringify(applyGoal(emptyShop, none, dragon))))
    assert.strictEqual(saved.goalId, dragon)
    const older = { ...emptyShop, goalId: tabby, rev: 0 }
    assert.strictEqual(mergeShop(older, saved).goalId, dragon)
    assert.strictEqual(cleanShop({ owned: [], goalId: 42 }).goalId, null)
  })
})
