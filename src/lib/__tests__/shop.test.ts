import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, it } from 'node:test'
import { hasRenderer, shopItems, itemsById, SLOTS, type Slot } from '../../data/shop'
import { newCatalogRaw } from '../../data/shopCatalog'
import { accountPreset, guardClothing, premiumClothing, randomAppearance } from '../../sprites/catalog'
import { drawCharacter } from '../../sprites/draw'
import { purchase, writeSaved } from '../saveStore'
import { sampleLives } from '../../data/lives'
import { sampleAccount } from '../../data/account'
import { createRun } from '../../campaign/run'
import { roleOfLife } from '../../campaign/roles'
import { lifeOrder } from '../../data/lives'
import {
  applyEquip,
  applyPurchase,
  cleanShop,
  emptyShop,
  mergeShop,
  ownedIds,
  resolveLoadout,
  spentCoins,
  type ShopState,
} from '../shopStore'

const ok = { equip: true, legacyOwned: false, assetOk: true, now: 1 }

describe('catalog', () => {
  it('merges the 35 new items with the originals, ids unique, prices intact', () => {
    assert.equal((newCatalogRaw).length, 35)
    assert.strictEqual(new Set(shopItems.map((i) => i.id)).size, shopItems.length)
    assert.strictEqual(itemsById['teal-cap'].price, 160)
    assert.strictEqual(itemsById['maple'], undefined)
    assert.strictEqual(itemsById['shades'].price, 180)
    assert.strictEqual(itemsById['shop.pet.auric-star-dragon'].price, 600)
  })

  it('counts per new category', () => {
    const n = (s: Slot) => shopItems.filter((i) => i.slot === s && i.id.startsWith('shop.')).length
    assert.deepStrictEqual([n('title'), n('background'), n('pet'), n('frame'), n('effect')], [16, 4, 4, 6, 5])
  })

  it('every item has a renderer or art, and its slot is known', () => {
    for (const i of shopItems) {
      assert.ok((SLOTS).includes(i.slot))
      assert.strictEqual(hasRenderer(i), true)
      assert.ok((i.price) > 0)
    }
  })

  it('effects use at most eight particles', () => {
    for (const i of shopItems) if (i.slot === 'effect') assert.ok((i.maxParticles) <= 8)
  })

  it('premium clothing is wired to real shop items and draws something different from the base', () => {
    for (const [look, id] of Object.entries(premiumClothing)) {
      const item = itemsById[id]
      assert.ok(item, id)
      const patch = item.slot === 'top' || item.slot === 'bottom' ? item.patch : {}
      assert.ok((Object.values(patch)).includes(look))
    }
    const base = { ...accountPreset, top: 'jacket', bottom: 'slacks' } as typeof accountPreset
    const cells = (a: typeof base) => JSON.stringify(drawCharacter(a).cells)
    for (const t of ['starlight', 'royalcoat', 'dragonmail', 'galacoat'] as const) assert.notStrictEqual(cells({ ...base, top: t }), cells(base))
    for (const b of ['gilded', 'starfall', 'royalpants', 'sequin'] as const) assert.notStrictEqual(cells({ ...base, bottom: b }), cells(base))
  })

  it('random looks never roll shop-only clothes', () => {
    for (let s = 1; s < 200; s++) {
      const a = randomAppearance(s * 7919)
      assert.strictEqual(a.top in premiumClothing, false)
      assert.strictEqual(a.bottom in premiumClothing, false)
    }
  })

  it('shop-only clothes fall back unless owned', () => {
    const wearing = { ...accountPreset, top: 'galacoat', bottom: 'sequin' } as typeof accountPreset
    const bare = guardClothing(wearing, new Set(), accountPreset)
    assert.strictEqual(bare.top, accountPreset.top)
    assert.strictEqual(bare.bottom, accountPreset.bottom)
    const owned = new Set([premiumClothing.galacoat, premiumClothing.sequin])
    assert.strictEqual(guardClothing(wearing, owned, accountPreset), wearing)
  })
})

describe('applyPurchase', () => {
  const dragon = 'shop.pet.auric-star-dragon'

  it('Buy & equip debits once, records one receipt, equips only that slot', () => {
    const shop: ShopState = { ...emptyShop, equipped: { title: 'shop.title.penny-planner' } }
    const r = applyPurchase(shop, 700, dragon, ok)
    assert.strictEqual(r.ok, true)
    if (!r.ok) return
    assert.strictEqual(r.charged, 600)
    assert.equal((r.shop.receipts).length, 1)
    assert.partialDeepStrictEqual(r.shop.receipts[0], { itemId: dragon, price: 600, balanceAfter: 100 })
    assert.deepStrictEqual(r.shop.equipped, { title: 'shop.title.penny-planner', pet: dragon })
    assert.strictEqual(spentCoins(r.shop), 600)
  })

  it('Buy only owns without equipping', () => {
    const r = applyPurchase(emptyShop, 700, dragon, { ...ok, equip: false })
    assert.deepStrictEqual(r.ok && r.shop.owned, [dragon])
    assert.deepStrictEqual(r.ok && r.shop.equipped, {})
  })

  it('refuses with the exact shortfall and changes nothing', () => {
    const r = applyPurchase(emptyShop, 560, dragon, ok)
    assert.deepStrictEqual(r, { ok: false, reason: 'insufficient', need: 40, balance: 560 })
  })

  it('does not sell when the art did not load', () => {
    assert.partialDeepStrictEqual(applyPurchase(emptyShop, 9999, dragon, { ...ok, assetOk: false }), { ok: false, reason: 'asset' })
  })

  it('an owned item is a no-charge request, repeated requests are idempotent', () => {
    const first = applyPurchase(emptyShop, 700, dragon, ok)
    if (!first.ok) throw new Error('setup')
    const again = applyPurchase(first.shop, 100, dragon, ok)
    assert.partialDeepStrictEqual(again, { ok: true, charged: 0, alreadyOwned: true })
    assert.ok(again.ok)
    assert.equal(again.shop.receipts.length, 1)
    const burst = [1, 2, 3].reduce((s) => {
      const r = applyPurchase(s, 100, dragon, ok)
      return r.ok ? r.shop : s
    }, first.shop)
    assert.strictEqual(spentCoins(burst), 600)
  })

  it('unknown ids are rejected', () => {
    assert.partialDeepStrictEqual(applyPurchase(emptyShop, 9999, 'shop.nope', ok), { ok: false, reason: 'unknown' })
  })
})

describe('equip and loadout', () => {
  it('equipping needs ownership and a matching slot; None needs neither', () => {
    const owned = new Set(['shop.title.penny-planner'])
    assert.strictEqual(applyEquip(emptyShop, owned, 'title', 'shop.title.smart-saver'), emptyShop)
    assert.strictEqual(applyEquip(emptyShop, owned, 'pet', 'shop.title.penny-planner'), emptyShop)
    const on = applyEquip(emptyShop, owned, 'title', 'shop.title.penny-planner')
    assert.strictEqual(on.equipped.title, 'shop.title.penny-planner')
    assert.strictEqual(applyEquip(on, owned, 'title', null).equipped.title, null)
  })

  it('an unknown historical owned id survives and renders nothing', () => {
    const shop = cleanShop({ owned: ['retired.hat', 'shop.title.penny-planner'], equipped: { headwear: 'retired.hat' }, receipts: [], rev: 2 })
    assert.ok((shop.owned).includes('retired.hat'))
    const owned = ownedIds(shop, [], shopItems)
    assert.strictEqual(resolveLoadout(shop, owned).headwear, undefined)
  })

  it('owned lists never lose items on merge, and the newer loadout wins', () => {
    const a: ShopState = { owned: ['x'], equipped: { title: 'x' }, receipts: [], goalId: 'x', rev: 1 }
    const b: ShopState = { owned: ['y'], equipped: { title: null }, receipts: [], goalId: null, rev: 3 }
    const m = mergeShop(a, b)
    assert.deepStrictEqual(m.owned.sort(), ['x', 'y'])
    assert.strictEqual(m.equipped.title, null)
  })
})

// ---- the authoritative, lock-protected purchase against a fake browser store -------------------
class FakeStorage {
  data = new Map<string, string>()
  failWrites = false
  getItem(k: string) {
    return this.data.get(k) ?? null
  }
  setItem(k: string, v: string) {
    if (this.failWrites) throw new Error('quota')
    this.data.set(k, v)
  }
  removeItem(k: string) {
    this.data.delete(k)
  }
}

describe('purchase (authoritative store)', () => {
  let store: FakeStorage
  const runs = Object.fromEntries(lifeOrder.map((id) => [id, createRun(roleOfLife[id], 1)])) as Parameters<typeof writeSaved>[4]
  const save = (coinBase: number) => writeSaved(sampleLives, { ...sampleAccount, fiCoins: coinBase }, coinBase, {}, runs)
  beforeEach(() => {
    store = new FakeStorage()
    ;(globalThis as any).window = { localStorage: store }
    save(700)
  })
  afterEach(() => {
    delete (globalThis as any).window
  })
  const req = (itemId: string, equip = true) => ({ itemId, equip, legacyNames: [] as string[], assetOk: true })

  it('charges once even when several requests race', async () => {
    const results = await Promise.all([purchase(req('shop.pet.auric-star-dragon')), purchase(req('shop.pet.auric-star-dragon')), purchase(req('shop.pet.auric-star-dragon'))])
    assert.equal((results.filter((r) => r.ok && r.charged === 600)).length, 1)
    assert.strictEqual(results.every((r) => r.ok), true)
    const saved = JSON.parse(store.getItem('filife.save.v3')!)
    assert.equal((saved.shop.receipts).length, 1)
    assert.strictEqual(spentCoins(cleanShop(saved.shop)), 600)
  })

  it('a stale second window cannot overspend', async () => {
    assert.strictEqual((await purchase(req('shop.pet.auric-star-dragon'))).ok, true)
    const r = await purchase(req('shop.background.gilded-dragon-vault'))
    assert.partialDeepStrictEqual(r, { ok: false, reason: 'insufficient', need: 200, balance: 100 })
  })

  it('a failed write keeps the old wallet, ownership and loadout', async () => {
    const before = store.getItem('filife.save.v3')
    store.failWrites = true
    const r = await purchase(req('shop.title.penny-planner'))
    assert.partialDeepStrictEqual(r, { ok: false, reason: 'storage' })
    assert.strictEqual(store.getItem('filife.save.v3'), before)
  })

  it('does not touch lives, mastery or life money', async () => {
    const before = JSON.parse(store.getItem('filife.save.v3')!)
    await purchase(req('shop.title.penny-planner'))
    const after = JSON.parse(store.getItem('filife.save.v3')!)
    assert.deepStrictEqual(after.lives, before.lives)
    assert.deepStrictEqual(after.runs, before.runs)
    assert.deepStrictEqual(after.player, before.player)
    assert.strictEqual(after.account.coinBase, before.account.coinBase)
  })
})
