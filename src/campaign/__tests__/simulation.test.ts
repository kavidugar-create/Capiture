import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { eventsByRole, lessonsById } from '../content'
import { totalCoins } from '../mastery'
import { arrearsTotal, stat } from '../run'
import { chapterSummary, endingParagraphs, playstyles } from '../summary'
import { ALL_ROLES, newCtx, play, randomChooser, reconciles } from './helpers'

const RUNS = 1000

describe('full-run simulation', () => {
  for (const role of ALL_ROLES) it(
    `${role}: ${RUNS} seeded runs reach the ending with reconciled ledgers`,
    { timeout: 300_000 },
    () => {
      const required = eventsByRole[role]!.filter((e) => e.required).map((e) => e.id)
      const played = new Set<string>()
      for (let seed = 1; seed <= RUNS; seed++) {
        const broke = seed % 5 === 0
        const start = newCtx(role, seed, broke ? { accounts: Object.fromEntries(Object.keys(newCtx(role, seed).run.accounts).map((a) => [a, 0])) } : {})
        const ctx = play(start, {
          choose: randomChooser(seed * 31),
          answer: (ev, i) => (seed % 3 === 0 ? (lessonsById[ev.lessonId].quiz[i].answer_index + 1) % 3 : lessonsById[ev.lessonId].quiz[i].answer_index),
          shortfall: seed % 2 ? 'transfer' : 'decline',
          renew: seed % 4 === 0,
          extend: seed % 7 === 0,
        })
        const r = ctx.run
        assert.strictEqual(r.finished, true)
        assert.equal((r.history).length, 40)
        assert.deepStrictEqual([1, 2, 3].map((c) => r.history.filter((h) => h.chapter === c).length), [15, 15, 10])
        for (const id of required) assert.strictEqual(r.history.some((h) => h.eventId === id), true)
        assert.strictEqual(reconciles(r), true)
        assert.strictEqual(r.debt, 0)
        assert.equal((r.pending).length, 0)
        assert.strictEqual(new Set(r.ledger.map((l) => l.id)).size, r.ledger.length)
        assert.strictEqual(r.items.every((i) => i.status === 'returned'), true)
        for (const k of ['happiness', 'stress'] as const) assert.ok((stat(r, k)) >= 0)
        // No more than 10 FiCoins per lesson met.
        assert.ok((totalCoins(ctx.player)) <= Object.keys(ctx.player.mastery).length * 10)
        if (!broke) assert.ok((arrearsTotal(r)) >= 0)
        r.history.forEach((h) => played.add(h.eventId))
        if (seed <= 10) {
          assert.ok((endingParagraphs(r).length) >= 3)
          const ps = playstyles(r)
          if (ps.shares) assert.strictEqual(ps.shares.reduce((s, x) => s + x.share, 0), 100)
          assert.equal((chapterSummary(r, 2).lines).length, 15)
        }
      }
      assert.strictEqual(played.size, 70)
    },
  )
})
