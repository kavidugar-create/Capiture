import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { cleanName, isPlayableRun, migrate, migrateCollegeRun, rekeyMastery, NAME_MAX } from '../../lib/saveStore'
import { getEvent, lessonForEvent } from '../content'
import { progress } from '../engine'
import { receiptCoins, totalCoins } from '../mastery'
import type { CampaignRun } from '../run'
import { newCtx, play, reconciles } from './helpers'

/** Turn a current college run back into the version 2 save shape (with the seeded loan). */
function asOldSave(run: CampaignRun) {
  return {
    ...run,
    version: 1,
    checking: run.accounts.checking,
    savings: run.accounts.savings,
    loan: 500000,
    opening: { checking: run.opening.checking, savings: run.opening.savings },
    arrears: run.arrears.map(({ bucket: _b, ...a }) => a),
    ledger: run.ledger.map((l) => ({ id: l.id, day: l.day, kind: l.kind, label: l.label, checking: l.accounts.checking ?? 0, savings: l.accounts.savings ?? 0, arrears: l.arrears.personal ?? 0, eventId: l.eventId, detail: l.detail })),
    history: run.history.map(({ lessonKey: _k, ...h }) => ({ ...h, conceptKey: 'old@1' })),
    current: run.current && {
      ...run.current,
      quiz: Object.fromEntries(Object.entries(run.current.quiz).map(([qid, v]) => [`${run.current!.eventId}-Q${qid.endsWith('q1') ? 1 : 2}`, v])),
    },
  }
}

const oldMastery = {
  'budget@1': { completed: true, firstEventId: 'C101', receipts: { 'C101-Q1': { correct: true, coins: 5 }, 'C101-Q2': { correct: false, coins: 0 } } },
  'comparison@1': { completed: false, firstEventId: 'C104', receipts: { 'C104-Q1': { correct: true, coins: 5 } } },
  'emergency@1': { completed: true, firstEventId: 'C107', receipts: {} },
}

describe('save migration', () => {
  it('rekeys old college mastery onto canonical lessons without adding or removing coins', () => {
    const m = rekeyMastery(oldMastery)
    assert.partialDeepStrictEqual(m['budget@1'], { completed: true, source: 'migrated' })
    assert.partialDeepStrictEqual(m['budget@1'].receipts['budget.v1.q1'], { correct: true, coins: 5 })
    assert.strictEqual(m['total_cost@1'].completed, false)
    assert.strictEqual(m['total_cost@1'].receipts['total_cost.v1.q1'].coins, 5)
    // Completed without evidence: kept completed, reward marked used, no coins invented.
    assert.strictEqual(m['emergency@1'].completed, true)
    assert.strictEqual(Object.values(m['emergency@1'].receipts).every((r) => r.coins === 0), true)
    assert.strictEqual(receiptCoins(m), 10)
  })

  it('keeps the displayed FiCoin balance exactly the same through migration', () => {
    const v2 = { version: 2, lives: { freshman: { name: 'Riley', appearance: {}, customized: true } }, account: { appearance: {}, fiCoins: 1260 }, player: { mastery: oldMastery }, runs: {} }
    const v3 = migrate(v2, 1250)!
    assert.strictEqual(v3.version, 3)
    assert.strictEqual(totalCoins({ coinBase: v3.account.coinBase, mastery: v3.player.mastery }), 1260)
    assert.strictEqual(v3.lives.freshman?.name, 'Riley')
  })

  it('upgrades a version 1 save with the shown balance and no runs', () => {
    const v3 = migrate({ version: 1, lives: { athlete: { name: 'Ana', appearance: {}, customized: true } } }, 1250)!
    assert.strictEqual(v3.account.coinBase, 1250)
    assert.deepStrictEqual(v3.runs, {})
    assert.deepStrictEqual(v3.player.mastery, {})
  })

  it('removes only the identifiable seeded college loan, without paying cash, and keeps playing', () => {
    let ctx = play(newCtx('college', 21), { stopAt: 9 })
    ctx = progress(ctx)
    const old = asOldSave(ctx.run)
    const migrated = migrateCollegeRun(JSON.parse(JSON.stringify(old)))
    assert.strictEqual(migrated.debt, 0)
    assert.deepStrictEqual(migrated.accounts, ctx.run.accounts)
    assert.match(migrated.notices[0].text, /not income/)
    assert.strictEqual(isPlayableRun(migrated, 'freshman'), true)
    assert.strictEqual(Object.keys(migrated.current!.quiz).every((q) => lessonForEvent(getEvent(migrated.current!.eventId)).quiz.some((x) => x.id === q)), true)
    assert.strictEqual(reconciles(migrated), true)
    const finished = play({ run: migrated, player: ctx.player })
    assert.strictEqual(finished.run.finished, true)
    assert.strictEqual(reconciles(finished.run), true)
    const odd = migrateCollegeRun({ ...JSON.parse(JSON.stringify(old)), loan: 123400 })
    assert.strictEqual(odd.debt, 123400)
  })

  it('rejects damaged runs and runs that belong to another life', () => {
    const run = play(newCtx('business', 4), { stopAt: 5 }).run
    assert.strictEqual(isPlayableRun(JSON.parse(JSON.stringify(run)), 'entrepreneur'), true)
    assert.strictEqual(isPlayableRun(run, 'athlete'), false)
    assert.strictEqual(isPlayableRun({ ...run, positions: run.positions.slice(1) }, 'entrepreneur'), false)
    assert.strictEqual(isPlayableRun({ ...run, accounts: { ...run.accounts, checking: -1 } }, 'entrepreneur'), false)
    assert.strictEqual(isPlayableRun(null, 'entrepreneur'), false)
  })
})

describe('two open tabs', () => {
  it('merges receipts on write instead of overwriting, and keeps the further-advanced run', async () => {
    const store = new Map<string, string>()
    const g = globalThis as unknown as { window?: unknown }
    g.window = { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } }
    const { writeSaved, readStoredProgress } = await import('../../lib/saveStore')
    const { sampleLives } = await import('../../data/lives')
    const { sampleAccount } = await import('../../data/account')
    const { answerLesson } = await import('../mastery')
    const { lessonsById } = await import('../content')
    const budget = lessonsById.budget
    const [q1] = budget.quiz
    const base = { freshman: newCtx('college', 1).run, professional: newCtx('adult', 1).run, entrepreneur: newCtx('business', 1).run, athlete: newCtx('athlete', 1).run }
    // Tab A answers correctly and advances the adult run; tab B, still stale, answers the same question wrong.
    const tabA = answerLesson({ coinBase: 0, mastery: {} }, budget, q1.id, q1.answer_index, 10, 'learn')
    const tabB = answerLesson({ coinBase: 0, mastery: {} }, budget, q1.id, (q1.answer_index + 1) % 3, 20, 'learn')
    writeSaved(sampleLives, sampleAccount, 0, tabA.mastery, { ...base, professional: { ...base.professional, rev: 5 } })
    writeSaved(sampleLives, sampleAccount, 0, tabB.mastery, { ...base, professional: { ...base.professional, rev: 2 } })
    const stored = readStoredProgress()!
    assert.deepStrictEqual(Object.keys(stored.mastery['budget@1'].receipts), [q1.id])
    assert.partialDeepStrictEqual(stored.mastery['budget@1'].receipts[q1.id], { correct: true, coins: 5, at: 10 })
    assert.strictEqual(totalCoins({ coinBase: 0, mastery: stored.mastery }), 5)
    assert.strictEqual(stored.runs.professional!.rev, 5)
    delete g.window
  })
})

describe('default skin-tone swap', () => {
  it('moves saved lives off their old default tone once, keeping every other choice', async () => {
    const store = new Map<string, string>()
    const g = globalThis as unknown as { window?: unknown }
    g.window = { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } }
    const { loadSaved, writeSaved } = await import('../../lib/saveStore')
    const { sampleLives } = await import('../../data/lives')
    const { sampleAccount } = await import('../../data/account')
    const { lifePresets } = await import('../../sprites/catalog')
    const look = (id: 'freshman' | 'athlete' | 'professional', skin: string) => ({ ...lifePresets[id], skin, glasses: 'round', hair: 'bob' })
    const lives = {
      freshman: { name: 'rfr', appearance: look('freshman', 'beige'), customized: true },
      athlete: { name: 'Marcus Hill', appearance: look('athlete', 'deep'), customized: true },
      professional: { name: 'Maya Torres', appearance: look('professional', 'beige'), customized: true },
    }
    store.set('filife.save.v3', JSON.stringify({ version: 3, lives, account: { appearance: sampleAccount.appearance, coinBase: 0 }, player: { mastery: {} }, runs: {} }))
    const loaded = loadSaved(sampleLives, sampleAccount)
    assert.partialDeepStrictEqual(loaded.lives.freshman.appearance, { skin: 'deep', glasses: 'round', hair: 'bob' })
    assert.partialDeepStrictEqual(loaded.lives.athlete.appearance, { skin: 'beige', glasses: 'round', hair: 'bob' })
    assert.strictEqual(loaded.lives.professional.appearance.skin, 'beige')
    assert.strictEqual(loaded.lives.freshman.name, 'rfr')

    // Once written back, a tone picked later is the player's choice and stays.
    writeSaved({ ...loaded.lives, freshman: { ...loaded.lives.freshman, appearance: { ...loaded.lives.freshman.appearance, skin: 'beige' } } }, loaded.account, 0, {}, {} as never)
    assert.strictEqual(loadSaved(sampleLives, sampleAccount).lives.freshman.appearance.skin, 'beige')
    delete g.window
  })
})

describe('names', () => {
  it('trims, keeps Unicode, caps at 32 characters and falls back when empty', () => {
    assert.strictEqual(cleanName('  Zoë   Ōkafor  ', 'Owner'), 'Zoë Ōkafor')
    assert.strictEqual(cleanName('   ', 'Owner'), 'Owner')
    assert.strictEqual(cleanName(42, 'Rookie'), 'Rookie')
    assert.equal(([...cleanName('名'.repeat(40), 'x')]).length, NAME_MAX)
    assert.strictEqual(cleanName('<b>Sam</b>', 'x'), '<b>Sam</b>') // kept as text; React renders it escaped
  })
})
