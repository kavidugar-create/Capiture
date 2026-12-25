import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { sceneExtras } from '../callbacks'
import { calendars, dayOfYear } from '../calendar'
import { eventsByRole, getEvent } from '../content'
import {
  chooseOption,
  choiceDeltas,
  continueRun,
  previewState,
  progress,
  resolveDeadline,
  resolveShortfall,
  switchToFeeFree,
  upcomingBills,
  type Ctx,
} from '../engine'
import { previewChoice } from '../money'
import { arrearsTotal, bal, cashTotal, chapterStart, createRun, receivablesTotal } from '../run'
import type { RoleId } from '../types'
import { force, newCtx, openAt, play, reconciles } from './helpers'

const md = (m: number, d: number) => dayOfYear(m, d)
const indexOf = (id: string) => chapterStart(getEvent(id).chapter) + getEvent(id).slot - 1
const at = (role: RoleId, id: string, seed = 3, ctx: Ctx = newCtx(role, seed)) => openAt(force(ctx, id), indexOf(id), { shortfall: 'transfer' })
const find = (role: RoleId, pred: (e: ReturnType<typeof getEvent>) => boolean) => eventsByRole[role]!.find(pred)!

describe('working adult', () => {
  it('starts with $900/$600, no debt, and a first-bill gap it asks about', () => {
    const r = createRun('adult', 1)
    assert.deepStrictEqual(r.accounts, { checking: 90000, savings: 60000, tax_reserve: 0 })
    assert.strictEqual(r.debt, 0)
    let ctx = progress(newCtx('adult', 1, { index: 1, day: md(1, 5) }))
    assert.partialDeepStrictEqual(ctx.run.pause, { kind: 'shortfall', billCents: 130000, day: md(1, 8) })
    ctx = resolveShortfall(ctx, { kind: 'transfer' })
    assert.strictEqual(bal(ctx.run, 'savings'), 60000 - 40000)
    assert.strictEqual(arrearsTotal(ctx.run), 0)
    assert.strictEqual(reconciles(ctx.run), true)
  })

  it('applies a confirmed raise only to future paydays, once', () => {
    const work = find('adult', (e) => e.choices.some((c) => 'negotiation.salary_delta_cents' in c.flags))
    let ctx = at('adult', work.id)
    const eventDay = calendars.adult.toDay(1, work.date)
    ctx = chooseOption(ctx, 'A')
    assert.equal((ctx.run.payroll).length, 1)
    ctx = play(continueRun(ctx), { shortfall: 'transfer' })
    const pays = ctx.run.ledger.filter((l) => /^pay:\d+$/.test(l.id))
    assert.strictEqual(pays.filter((l) => l.day <= eventDay).every((l) => l.accounts.checking === 150000), true)
    assert.strictEqual(pays.filter((l) => l.day > eventDay).every((l) => l.accounts.checking === 160000), true)
    assert.strictEqual(new Set(pays.map((l) => l.id)).size, pays.length)
  })
})

describe('business owner', () => {
  it('records each client receipt once as revenue; reserve and draw are transfers that conserve cash', () => {
    const ctx = play(newCtx('business', 2), { stopAt: 3, shortfall: 'transfer' })
    const day = md(1, 15)
    const onDay = ctx.run.ledger.filter((l) => l.day === day)
    const receipt = onDay.filter((l) => l.id === `receipt:${day}`)
    assert.equal((receipt).length, 1)
    assert.partialDeepStrictEqual(receipt[0], { kind: 'earning', accounts: { business_cash: 500000 } })
    const tax = onDay.find((l) => l.id === `tax:${day}`)!
    const draw = onDay.find((l) => l.id === `draw:${day}`)!
    assert.strictEqual(tax.kind, 'transfer')
    assert.strictEqual(draw.kind, 'transfer')
    assert.strictEqual(Object.values(tax.accounts).reduce((s, v) => s! + v!, 0), 0)
    assert.strictEqual(Object.values(draw.accounts).reduce((s, v) => s! + v!, 0), 0)
    assert.strictEqual(tax.accounts.tax_reserve, 50000)
    assert.strictEqual(draw.accounts.checking, 150000)
    assert.equal((onDay.filter((l) => l.kind === 'earning')).length, 1)
    assert.strictEqual(reconciles(ctx.run), true)
  })

  it('settles personal arrears from the owner draw and business arrears from the receipt', () => {
    let ctx = progress(newCtx('business', 2, { index: 1, day: md(1, 5), accounts: { checking: 100000, savings: 0, business_cash: 100000, business_reserve: 0, tax_reserve: 0 } }))
    // Jan 8: studio costs $2,500 with $1,000 in operating cash; the owner could contribute personal money.
    assert.partialDeepStrictEqual(ctx.run.pause, { kind: 'shortfall', account: 'business_cash' })
    ctx = resolveShortfall(ctx, { kind: 'decline' })
    assert.strictEqual(arrearsTotal(ctx.run, 'business'), 150000)
    // Personal necessities $1,300 with $1,000: no savings, so the rest is recorded.
    assert.strictEqual(arrearsTotal(ctx.run, 'personal'), 30000)
    ctx = play(ctx, { stopAt: 3 })
    const settles = ctx.run.ledger.filter((l) => l.kind === 'settlement')
    assert.strictEqual(settles.find((l) => l.id === `receipt:${md(1, 15)}:settle`)!.arrears.business, -150000)
    assert.strictEqual(settles.find((l) => l.id === `draw:${md(1, 15)}:settle`)!.arrears.personal, -30000)
    assert.strictEqual(arrearsTotal(ctx.run), 0)
    assert.strictEqual(reconciles(ctx.run), true)
  })

  it('offers a confirmed owner contribution for a studio shortfall, never automatically', () => {
    let ctx = progress(newCtx('business', 2, { index: 1, day: md(1, 5), accounts: { checking: 400000, savings: 0, business_cash: 100000, business_reserve: 0, tax_reserve: 0 } }))
    assert.partialDeepStrictEqual(ctx.run.pause, { account: 'business_cash' })
    assert.strictEqual(bal(ctx.run, 'checking'), 400000)
    const before = cashTotal(ctx.run)
    ctx = resolveShortfall(ctx, { kind: 'owner' })
    const contribution = ctx.run.ledger.find((l) => l.label.startsWith('Owner contribution'))!
    assert.partialDeepStrictEqual(contribution, { kind: 'transfer', accounts: { checking: -150000, business_cash: 150000 } })
    assert.strictEqual(cashTotal(ctx.run), before - 250000 - 130000)
  })
})

describe('basketball player', () => {
  it('stops team pay after August while living commitments continue', () => {
    const ctx = play(newCtx('athlete', 4))
    const pays = ctx.run.ledger.filter((l) => /^pay:\d+$/.test(l.id))
    assert.strictEqual(pays.every((l) => l.day <= md(8, 31)), true)
    assert.equal((pays).length, 17)
    const bills = ctx.run.ledger.filter((l) => /^bills:\d+$/.test(l.id))
    assert.strictEqual(bills.some((l) => l.day > md(9, 1)), true)
    assert.equal((bills).length, 25)
    assert.strictEqual(reconciles(ctx.run), true)
  })
})

describe('shared mechanics on the new lives', () => {
  it('a completed task is a receivable until its due date, then settles once', () => {
    const work = find('athlete', (e) => e.choices.some((c) => c.money.some((m) => m.op === 'schedule_income')))
    let ctx = at('athlete', work.id)
    const choice = work.choices.find((c) => c.money.some((m) => m.op === 'schedule_income'))!
    const cash = cashTotal(ctx.run)
    ctx = chooseOption(ctx, choice.id)
    const spend = choice.money.filter((m) => m.op === 'spend').reduce((s, m) => s + m.cents, 0)
    assert.strictEqual(cashTotal(ctx.run), cash - spend)
    assert.ok((receivablesTotal(ctx.run)) > 0)
    const due = ctx.run.pending[0].dueDay
    assert.strictEqual(due, calendars.athlete.toDay(1, work.date) + 7)
    ctx = play(continueRun(ctx), { stopAt: indexOf(work.id) + 3 })
    assert.equal((ctx.run.ledger.filter((l) => l.id === ctx.run.ledger.find((x) => x.id.startsWith('inc:'))?.id)).length, 1)
    assert.equal((ctx.run.pending).length, 0)
  })

  it('the fee plan follows the latest account choice and can be switched off', () => {
    const bank = find('adult', (e) => e.choices.some((c) => c.flags['banking.fee_account'] === true))
    let ctx = at('adult', bank.id)
    const fee = bank.choices.find((c) => c.flags['banking.fee_account'] === true)!
    ctx = chooseOption(ctx, fee.id)
    assert.strictEqual(ctx.run.feePlan.on, true)
    assert.strictEqual(upcomingBills(ctx.run).some((b) => b.label === 'Monthly account fee' && b.cents === 500), true)
    ctx = play(continueRun(ctx), { stopAt: indexOf(bank.id) + 5, shortfall: 'transfer' })
    const charged = ctx.run.ledger.filter((l) => l.kind === 'fee').length
    assert.ok((charged) > 0)
    ctx = switchToFeeFree(ctx)
    ctx = play(ctx, { stopAt: 25, shortfall: 'transfer' })
    assert.equal((ctx.run.ledger.filter((l) => l.kind === 'fee')).length, charged)
  })

  it('a work event that begins with high stress adds the named +1 once, to accepting choices only', () => {
    const work = find('business', (e) => e.callbacks.some((c) => c.type === 'workload_modifier'))
    let ctx = force(newCtx('business', 5), work.id)
    ctx = openAt(ctx, indexOf(work.id), { shortfall: 'transfer' })
    ctx = { ...ctx, run: { ...ctx.run, current: { ...ctx.run.current!, workload: true } } }
    const a = work.choices.find((c) => c.id === 'A')!
    const c = work.choices.find((x) => x.id === 'C')!
    assert.strictEqual(choiceDeltas(ctx.run, work, a).deltas.stress, (a.stats.stress ?? 0) + 1)
    assert.strictEqual(choiceDeltas(ctx.run, work, c).deltas.stress, c.stats.stress)
    assert.notStrictEqual(sceneExtras(ctx.run, work).workload, null)
  })

  it('repairs pause for pickup after three days; supported loans can be extended once', () => {
    const repair = find('adult', (e) => e.callbacks.some((c) => c.type === 'utility_deadline'))
    let ctx = at('adult', repair.id)
    ctx = chooseOption(ctx, 'D')
    assert.partialDeepStrictEqual(ctx.run.deadlines[0], { kind: 'loan_review', day: calendars.adult.toDay(1, repair.date) + 30 })
    ctx = play(continueRun(ctx), { shortfall: 'transfer', stopAt: 39, extend: true })
    const d = ctx.run.deadlines[0]
    assert.strictEqual(d.extended, true)
    let ctx2 = at('adult', repair.id, 9)
    ctx2 = chooseOption(ctx2, 'A')
    ctx2 = continueRun(ctx2)
    let guard = 0
    while (!ctx2.run.pause && guard++ < 5) ctx2 = progress(ctx2)
    assert.partialDeepStrictEqual(ctx2.run.pause, { kind: 'deadline' })
    assert.strictEqual(ctx2.run.day, calendars.adult.toDay(1, repair.date) + 2)
    ctx2 = resolveDeadline(ctx2)
    assert.strictEqual(ctx2.run.deadlines[0].resolved, true)
  })

  it('needs the brokerage lesson to buy and real units to sell', () => {
    const r = createRun('adult', 1)
    const buyLater = find('adult', (e) => e.choices.some((c) => c.money.some((m) => m.op === 'buy_up_to' && m.requiresBrokerage)))
    const choice = buyLater.choices.find((c) => c.money.some((m) => m.op === 'buy_up_to'))!
    assert.strictEqual(previewChoice(previewState({ ...r, accounts: { checking: 500000, savings: 0 } }), choice).ok, false)
    const sell = find('adult', (e) => e.choices.some((c) => c.money.some((m) => m.op === 'sell_up_to')))
    const sellChoice = sell.choices.find((c) => c.money.some((m) => m.op === 'sell_up_to'))!
    assert.match(previewChoice(previewState(r), sellChoice).ops.find((o) => o.op.op === 'sell_up_to')!.reason ?? '', /don't own/)
    const intro = find('adult', (e) => e.mode === 'brokerage')
    const buyNow = intro.choices.find((c) => c.money.some((m) => m.op === 'buy_up_to'))!
    assert.strictEqual(previewChoice(previewState({ ...r, accounts: { checking: 500000, savings: 0 } }), buyNow).ok, true)
  })

  it('names the prior choice only when its flags were actually set', () => {
    const later = find('adult', (e) => e.callbacks.some((c) => c.type === 'prior_choice_text'))
    const cb = later.callbacks.find((c) => c.type === 'prior_choice_text')!
    if (cb.type !== 'prior_choice_text') throw new Error('unexpected')
    const r = createRun('adult', 1)
    assert.ok(!(sceneExtras(r, later).lines.join(' ')).includes('Earlier, in'))
    const prior = getEvent(cb.eventId)
    const withFlag = prior.choices.find((c) => cb.flags.some((f) => f in c.flags))!
    const history = [{ index: 0, chapter: 1, slot: 1, eventId: prior.id, title: prior.title, lessonKey: 'x', day: 4, mode: 'new' as const, choiceId: withFlag.id, choiceLabel: withFlag.label, rationale: '', statChanges: {}, statsAfter: {}, ledgerIds: [], notes: [] }]
    assert.ok((sceneExtras({ ...r, history }, later).lines.join(' ')).includes('Earlier, in'))
  })

  it('records a seven-day delivery as an item-ready notice with no second charge', () => {
    const compare = find('adult', (e) => e.choices.some((c) => Object.entries(c.flags).some(([k, v]) => k.endsWith('purchase_timing') && v === 'delayed')))
    let ctx = at('adult', compare.id, 4, newCtx('adult', 4, { accounts: { checking: 900000, savings: 60000, tax_reserve: 0 } }))
    const delayed = compare.choices.find((c) => Object.values(c.flags).includes('delayed'))!
    ctx = chooseOption(ctx, delayed.id)
    const purchases = ctx.run.ledger.filter((l) => l.eventId === compare.id && l.kind === 'purchase').length
    ctx = play(continueRun(ctx), { stopAt: indexOf(compare.id) + 3, shortfall: 'transfer' })
    assert.strictEqual(ctx.run.utilities.some((u) => u.id === `ready:${compare.id}:ready`), true)
    assert.equal((ctx.run.ledger.filter((l) => l.eventId === compare.id && l.kind === 'purchase')).length, purchases)
  })
})
