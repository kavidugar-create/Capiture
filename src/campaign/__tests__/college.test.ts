import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { PREP_LINE, prepModifierApplies, sceneExtras } from '../callbacks'
import { calendars, dayLabel, inSeries, seriesCount } from '../calendar'
import { getEvent, lessonForEvent } from '../content'
import {
  acknowledgeQuestion,
  answerQuestion,
  choiceBlockers,
  chooseOption,
  continueRun,
  dueItems,
  previewState,
  progress,
  resolveDeadline,
  resolveDraft,
  resolveItem,
  resolveShortfall,
  switchSummerRole,
  switchToFeeFree,
  takeRecovery,
  type Ctx,
} from '../engine'
import { totalCoins } from '../mastery'
import { previewChoice } from '../money'
import { ROLES } from '../roles'
import { bal, chapterOf, createRun, flagOn, netWorth } from '../run'
import { finishLesson, firstFree, force, newCtx, openAt, pick, play, reconciles } from './helpers'

const cal = calendars.college
const roundTrip = (ctx: Ctx): Ctx => JSON.parse(JSON.stringify(ctx))

describe('college calendar', () => {
  it('maps dates on the Aug-to-Aug year', () => {
    assert.strictEqual(cal.toDay(1, '08-25'), 0)
    assert.strictEqual(cal.toDay(1, '09-08'), 14)
    assert.strictEqual(cal.toDay(2, '06-01'), 280)
    assert.strictEqual(cal.toDay(2, '08-25'), 365)
    assert.strictEqual(dayLabel('college', 14, true), 'Sep 8, Year 1')
  })
  it('has 19 paydays, 39 academic and 13 summer weekly charges', () => {
    const [pay, need, summer] = ROLES.college.series
    assert.deepStrictEqual([seriesCount(pay), seriesCount(need), seriesCount(summer)], [19, 39, 13])
  })
})

describe('college v2 corrections', () => {
  it('starts with $250/$150 and zero debt', () => {
    const r = createRun('college', 1)
    assert.deepStrictEqual(r.accounts, { checking: 25000, savings: 15000 })
    assert.strictEqual(r.debt, 0)
    assert.strictEqual(netWorth(r), 40000)
  })
  it('teaches the canonical catalog lesson in its events', () => {
    let ctx = progress(newCtx('college', 7))
    assert.partialDeepStrictEqual(ctx.run.current, { eventId: 'C101', mode: 'new', stage: 'learn' })
    const [q1, q2] = lessonForEvent(getEvent('C101')).quiz
    assert.strictEqual(q1.id, 'budget.v1.q1')
    ctx = answerQuestion(ctx, q1.id, (q1.answer_index + 1) % 3, 1)
    ctx = answerQuestion(ctx, q1.id, q1.answer_index, 2)
    ctx = answerQuestion(ctx, q2.id, q2.answer_index, 3)
    assert.strictEqual(totalCoins(ctx.player), 5)
    ctx = acknowledgeQuestion(acknowledgeQuestion(ctx, q1.id), q2.id)
    assert.strictEqual(ctx.run.current!.stage, 'decide')
  })
})

describe('college calendar processing', () => {
  it('makes same-day earnings available for that day’s bills', () => {
    const ctx = progress(newCtx('college', 1, { accounts: { checking: 0, savings: 0 }, index: 2, day: 13 }))
    assert.strictEqual(ctx.run.current!.eventId, 'C103')
    assert.strictEqual(bal(ctx.run, 'checking'), 18000 - 6000)
    assert.deepStrictEqual(ctx.run.arrears, [])
  })

  it('charges the fee only after choosing the fee account, from the next month', () => {
    let ctx = openAt(newCtx('college', 3), 1)
    assert.strictEqual(ctx.run.current!.eventId, 'C102')
    ctx = chooseOption(ctx, 'C')
    assert.deepStrictEqual(ctx.run.feePlan, { on: true, fromDay: 7 })
    ctx = play(continueRun(ctx), { stopAt: 6 })
    assert.deepStrictEqual(ctx.run.ledger.filter((l) => l.kind === 'fee').map((l) => l.day), [7, 37])
    ctx = switchToFeeFree(ctx)
    ctx = play(ctx, { stopAt: 12 })
    assert.equal((ctx.run.ledger.filter((l) => l.kind === 'fee')).length, 2)
  })

  it('asks before using savings; declining records arrears that the next pay settles first', () => {
    let ctx = progress(newCtx('college', 1, { accounts: { checking: 1000, savings: 10000 }, index: 2, day: 6 }))
    assert.partialDeepStrictEqual(ctx.run.pause, { kind: 'shortfall', billCents: 6000, account: 'checking' })
    ctx = resolveShortfall(ctx, { kind: 'decline' })
    assert.strictEqual(bal(ctx.run, 'savings'), 10000)
    assert.strictEqual(ctx.run.ledger.find((l) => l.kind === 'settlement')!.arrears.personal, -5000)
    // The receipts explain it in plain words: still owed, paid first from the next money, no late fee here.
    assert.match(ctx.run.ledger.find((l) => l.arrears.personal === 5000)!.detail ?? '', /You still owe \$50\.00, and the next money that comes in pays it first\. .*this game does not add any/)
    assert.match(ctx.run.ledger.find((l) => l.kind === 'settlement')!.detail ?? '', /\$50\.00 paid what you still owed/)
    assert.deepStrictEqual(ctx.run.arrears, [])
    assert.strictEqual(reconciles(ctx.run), true)
  })

  it('pauses for the laptop pickup and continues after it', () => {
    let ctx = openAt(newCtx('college', 8), 4)
    assert.strictEqual(ctx.run.current!.eventId, 'C107')
    ctx = chooseOption(ctx, 'A')
    ctx = progress(continueRun(ctx))
    assert.deepStrictEqual(ctx.run.pause, { kind: 'deadline', deadlineId: 'laptop-pickup' })
    ctx = resolveDeadline(ctx)
    assert.strictEqual(ctx.run.current!.index, 5)
  })

  it('pays summer wages from the chosen placement and switches only future periods', () => {
    let ctx = play(newCtx('college', 13), { stopAt: 32, choose: (ev, av, c) => (ev.id === 'C225' ? av.find((x) => x.id === 'A')! : firstFree(ev, av, c)) })
    assert.strictEqual(ctx.run.ledger.find((l) => l.id === `summerpay:${cal.toDay(2, '06-15')}`)?.accounts.checking, 18000)
    ctx = switchSummerRole(ctx, 'local')
    ctx = play(ctx)
    const pays = ctx.run.ledger.filter((l) => l.id.startsWith('summerpay:')).map((l) => l.accounts.checking)
    assert.strictEqual(pays[0], 18000)
    assert.strictEqual(pays[pays.length - 1], 22000)
    assert.equal((pays).length, 6)
  })
})

describe('college story callbacks', () => {
  it('applies the preparation modifier once, only with earlier practice', () => {
    let ctx = play(force(newCtx('college', 3), 'C123'), { stopAt: 13 })
    ctx = { ...ctx, run: { ...ctx.run, flags: { ...ctx.run.flags, peer_study: true } } }
    ctx = finishLesson(progress(ctx))
    assert.strictEqual(prepModifierApplies(ctx.run, 'C123'), true)
    assert.ok((sceneExtras(ctx.run, getEvent('C123')).lines).includes(PREP_LINE))
    const stress = ctx.run.stats.stress!
    ctx = chooseOption(ctx, 'A')
    assert.strictEqual(ctx.run.stats.stress, Math.max(0, stress - 3))
    assert.strictEqual(flagOn(ctx.run, 'prep_modifier_used'), true)
  })

  it('uses the neutral scene when optional flags are absent', () => {
    const r = createRun('college', 1)
    assert.ok(!(sceneExtras(r, getEvent('C123')).lines).includes(PREP_LINE))
    assert.ok(!(sceneExtras(r, getEvent('C109')).lines.join(' ')).includes('welcome dinner'))
    assert.ok((sceneExtras({ ...r, flags: { met_sam: true } }, getEvent('C109')).lines.join(' ')).includes('welcome dinner'))
    assert.ok(!(sceneExtras(r, getEvent('C201')).lines.join(' ')).includes('scholarship'))
    assert.ok((sceneExtras(r, getEvent('C313')).lines.join(' ')).includes('hypothetical'))
  })

  it('offers the C125 draft revision before the reflection, once', () => {
    let ctx = play(force(newCtx('college', 6), 'C124'), { stopAt: 14, choose: pick('B') })
    assert.strictEqual(ctx.run.flags.tight_deadline, true)
    ctx = finishLesson(progress(ctx))
    assert.deepStrictEqual(choiceBlockers(ctx.run), ['draft'])
    assert.strictEqual(chooseOption(ctx, 'A'), ctx)
    const acad = ctx.run.stats.academics!
    ctx = resolveDraft(ctx, 'revise')
    assert.strictEqual(ctx.run.stats.academics, Math.min(100, acad + 2))
    assert.strictEqual(resolveDraft(ctx, 'revise'), ctx)
  })

  it('requires loaners to be resolved at the chapter finale; numbering restarts in chapter 2', () => {
    let ctx = openAt(newCtx('college', 10), 4)
    ctx = chooseOption(ctx, 'D')
    ctx = openAt(continueRun(ctx), 14)
    ctx = chooseOption(ctx, 'A')
    assert.ok((dueItems(ctx.run).map((i) => i.id)).includes('laptop-loaner'))
    assert.strictEqual(continueRun(ctx), ctx)
    ctx = resolveItem(ctx, 'laptop-loaner', 'renew')
    for (const it of dueItems(ctx.run)) ctx = resolveItem(ctx, it.id, 'return')
    ctx = continueRun(ctx)
    assert.deepStrictEqual([ctx.run.index, chapterOf(ctx.run.index), ctx.run.positions[ctx.run.index].slot], [15, 2, 1])
  })

  it('gates sales on actual holdings and purchases on the brokerage lesson', () => {
    const r = createRun('college', 1)
    assert.strictEqual(previewChoice(previewState(r), getEvent('C313').choices[1]).ok, false)
    const buy = previewChoice(previewState({ ...r, accounts: { checking: 20000, savings: 0 } }), getEvent('C219').choices[0])
    assert.strictEqual(buy.ok, false)
    assert.match(buy.ops[0].reason ?? '', /brokerage/)
  })
})

describe('college persistence', () => {
  it('never applies a choice twice, including after a reload', () => {
    let ctx = finishLesson(progress(newCtx('college', 1)))
    ctx = chooseOption(ctx, 'A')
    const once = bal(ctx.run, 'checking')
    assert.strictEqual(chooseOption(ctx, 'A'), ctx)
    const reloaded = roundTrip(ctx)
    reloaded.run.current!.stage = 'decide'
    assert.strictEqual(bal(chooseOption(reloaded, 'B').run, 'checking'), once)
  })

  it('replaying a processed date changes nothing', () => {
    const ctx = progress(play(newCtx('college', 14), { stopAt: 6 }))
    const rewound = roundTrip(ctx)
    rewound.run.current = null
    rewound.run.day = 0
    assert.equal((progress(rewound).run.ledger).length, ctx.run.ledger.length)
  })

  it('caps recovery to once per seven in-game days', () => {
    let ctx = progress(newCtx('college', 1, { stats: { happiness: 50, stress: 80, academics: 70 } }))
    ctx = takeRecovery(ctx)
    assert.strictEqual(ctx.run.stats.stress, 76)
    assert.strictEqual(takeRecovery(ctx), ctx)
  })

  it('every college series date is processed exactly once in a full run', () => {
    const ctx = play(newCtx('college', 5))
    const ids = ctx.run.ledger.map((l) => l.id)
    assert.strictEqual(new Set(ids).size, ids.length)
    assert.equal((ids.filter((i) => /^pay:\d+$/.test(i))).length, 19)
    assert.equal((ids.filter((i) => /^summerpay:\d+$/.test(i))).length, 6)
    assert.equal((ids.filter((i) => /^need:\d+$/.test(i))).length, 52)
    assert.strictEqual(inSeries(14, ROLES.college.series[0]), true)
    assert.strictEqual(reconciles(ctx.run), true)
  })
})
